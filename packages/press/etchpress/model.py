"""Plain Llama and GPT-2 forward passes over a dict of tensors, with hooks for calibration."""
from dataclasses import dataclass, asdict
import math
import torch
import torch.nn.functional as F


@dataclass
class Cfg:
    arch: str          # "llama" or "gpt2"
    vocab: int
    dim: int
    hidden: int
    layers: int
    heads: int
    kv: int
    seq: int
    eps: float = 1e-5
    theta: float = 10000.0
    tied: bool = True
    act: int = 0       # gpt2: 0 = gelu (tanh form), 1 = exact gelu

    def dict(self): return asdict(self)


def names(c):
    """Every tensor in file order: (name, shape, kind). kind picks the statistics in the coder."""
    hd = c.dim // c.heads; o = [("emb", (c.vocab, c.dim), 1)]
    g = c.arch == "gpt2"
    if g: o.append(("pos", (c.seq, c.dim), 2))
    for i in range(c.layers):
        p = f"{i}."
        o += [(p + "q", (c.heads * hd, c.dim), 3), (p + "k", (c.kv * hd, c.dim), 3), (p + "v", (c.kv * hd, c.dim), 4),
              (p + "o", (c.dim, c.heads * hd), 5)]
        if g: o += [(p + "up", (c.hidden, c.dim), 6), (p + "down", (c.dim, c.hidden), 7)]
        else: o += [(p + "gate", (c.hidden, c.dim), 6), (p + "up", (c.hidden, c.dim), 6), (p + "down", (c.dim, c.hidden), 7)]
        o += [(p + "n1", (c.dim,), 8), (p + "n2", (c.dim,), 8)]
        if g:
            o += [(p + x, (n,), 9) for x, n in [("n1b", c.dim), ("n2b", c.dim), ("qb", c.heads * hd), ("kb", c.kv * hd),
                                              ("vb", c.kv * hd), ("ob", c.dim), ("upb", c.hidden), ("downb", c.dim)]]
    o.append(("norm", (c.dim,), 8))
    if g: o.append(("normb", (c.dim,), 9))
    if not c.tied: o.append(("head", (c.vocab, c.dim), 1))
    return o


def rope(c, T, dev):
    hd = c.dim // c.heads
    f = 1.0 / (c.theta ** (torch.arange(0, hd, 2, device=dev).float() / hd))
    a = torch.outer(torch.arange(T, device=dev).float(), f)
    return a.cos(), a.sin()


def rot(x, cs):
    c, s = cs
    a, b = x[..., 0::2], x[..., 1::2]
    return torch.stack((a * c - b * s, a * s + b * c), -1).flatten(-2)


def forward(w, c, idx, tap=None, ckpt=False):
    """tap(name, x, y) -> y sees the input and output of every matrix."""
    B, T = idx.shape
    hd = c.dim // c.heads
    g = c.arch == "gpt2"

    def lin(n, x):
        y = F.linear(x, w[n], w.get(n + "b") if g else None)
        return tap(n, x, y) if tap else y

    def norm(n, x):
        if g: return F.layer_norm(x, (c.dim,), w[n], w[n + "b"], c.eps)
        return x * torch.rsqrt(x.float().pow(2).mean(-1, keepdim=True) + c.eps) * w[n]

    x = F.embedding(idx, w["emb"])
    if tap: x = tap("emb_in", idx, x)
    if g: x = x + w["pos"][:T]
    cs = None if g else rope(c, T, idx.device)
    for i in range(c.layers):
        p = f"{i}."
        h = norm(p + "n1", x)
        q = lin(p + "q", h).view(B, T, c.heads, hd).transpose(1, 2)
        k = lin(p + "k", h).view(B, T, c.kv, hd).transpose(1, 2)
        v = lin(p + "v", h).view(B, T, c.kv, hd).transpose(1, 2)
        if not g: q, k = rot(q, cs), rot(k, cs)
        if c.kv != c.heads:
            k = k.repeat_interleave(c.heads // c.kv, 1); v = v.repeat_interleave(c.heads // c.kv, 1)
        a = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + lin(p + "o", a.transpose(1, 2).reshape(B, T, c.heads * hd))
        h = norm(p + "n2", x)
        if g: h = F.gelu(lin(p + "up", h), approximate="none" if c.act else "tanh")
        else: h = F.silu(lin(p + "gate", h)) * lin(p + "up", h)
        x = x + lin(p + "down", h)
    x = norm("norm", x)
    n = "emb" if c.tied else "head"
    y = F.linear(x, w[n])
    return tap("head", x, y) if tap else y


@torch.no_grad()
def generate(w, c, ids, n, temp=0.8, top_p=0.9, seed=0, stop=()):
    gen = torch.Generator().manual_seed(seed)
    ids = list(ids); dev = w["emb"].device
    win = min(c.seq, 1024); at = 0   # the same window as the engine: when it is full, it goes on from the last half
    for _ in range(n):
        if len(ids) - at > win: at = len(ids) - win // 2
        lg = forward(w, c, torch.tensor([ids[at:]], device=dev))[0, -1].float().cpu()
        if temp == 0: t = int(lg.argmax())
        else:
            p = torch.softmax(lg / temp, -1); s, o = p.sort(descending=True)
            s[(s.cumsum(0) - s) > top_p] = 0
            t = int(o[torch.multinomial(s / s.sum(), 1, generator=gen)])
        if t in stop: break
        ids.append(t)
    return ids
