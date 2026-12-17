"""Loss per token and per byte of text, on whole stories that start with BOS."""
import torch, torch.nn.functional as F
from .model import forward, generate

@torch.no_grad()
def loss(w, c, tok, texts, T=256, B=32):
    dev = w["emb"].device
    L = min(T, c.seq); seqs = []; nb = 0
    for t in texts:
        i = tok.encode(t)[: L + 1]
        if len(i) < 8: continue
        seqs.append(i); nb += sum(len(tok.toks[k] or b"") for k in i[1:])
    B = max(1, min(B, int(24e6 / (L * c.vocab))))   # keeps the score table small for large vocabularies
    tot = n = 0
    seqs.sort(key=len)
    for k in range(0, len(seqs), B):
        b = seqs[k:k + B]; m = max(map(len, b))
        x = torch.zeros(len(b), m, dtype=torch.long); y = torch.full((len(b), m), -100)
        for r, s in enumerate(b): x[r, :len(s)] = torch.tensor(s); y[r, :len(s) - 1] = torch.tensor(s[1:])
        x, y = x[:, :-1], y[:, :-1]   # the last token is only an answer, and it can be outside the window
        lg = forward(w, c, x.to(dev))
        tot += F.cross_entropy(lg.float().reshape(-1, lg.shape[-1]), y.to(dev).reshape(-1), ignore_index=-100, reduction="sum").item()
        n += int((y >= 0).sum())
        if dev.type == "mps" and k % (B * 4) == 0: torch.mps.empty_cache()
    return {"token": tot / n, "byte": tot / nb, "tokens": n}

def repeats(w, c, tok, prompts=("Once upon a time",) * 4 + ("The",) * 4, n=200):
    r = []
    for s, p in enumerate(prompts):
        i = generate(w, c, tok.encode(p), n, seed=s, stop=(tok.bos, tok.eos))[: c.seq]
        g = [tuple(i[j:j + 4]) for j in range(len(i) - 3)]
        r.append(1 - len(set(g)) / max(1, len(g)))
    return sum(r) / len(r)
