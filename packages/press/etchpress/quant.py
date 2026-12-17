"""Where the bits go: step sizes from curvature, and the integers that the file holds.

Each matrix entry (i, j) has the step 2^((base + row[i] + col[j]) / 4). The steps come from a Fisher
estimate of how much the loss moves when that entry moves, so one number D sets the whole model:
entries that matter get a fine step (4 bits), entries that do not get a coarse one (3 levels, or zero).
"""
import math
import numpy as np, torch, torch.nn.functional as F
from .model import forward, names

Q = 4  # steps of 2^(1/4)


def curvature(w, c, batches):
    """Row and column factors of the Fisher diagonal for every matrix. Labels are drawn from the model."""
    dev = w["emb"].device
    P = {k: v.detach() for k, v in w.items()}
    S = {}; n = 0
    for idx in batches:
        taps = []
        def tap(nm, x, y):
            if not y.requires_grad: y = y.requires_grad_()
            y.retain_grad(); taps.append((nm, x, y)); return y
        lg = forward(P, c, idx, tap)
        with torch.no_grad(): lab = torch.distributions.Categorical(logits=lg.float()).sample()
        F.cross_entropy(lg.float().reshape(-1, c.vocab), lab.reshape(-1), reduction="sum").backward()
        n += idx.numel()
        with torch.no_grad():
            for nm, x, y in taps:
                g2 = y.grad.float().reshape(-1, y.shape[-1]).pow(2)
                if nm == "emb_in":
                    f = torch.bincount(x.reshape(-1), minlength=c.vocab).float()
                    a, b = f, g2.sum(0)
                else: a, b = g2.sum(0), x.detach().float().reshape(-1, x.shape[-1]).pow(2).sum(0)
                if nm in S: S[nm][0].add_(a); S[nm][1].add_(b)
                else: S[nm] = [a.clone(), b.clone()]
    for k in S: S[k] = (S[k][0] / n, S[k][1] / n)
    return S


def steps(S, w, c, D, rows=True, cols=True, clamp=24):
    """base, row and col exponents (ints) for each matrix at distortion D."""
    out = {}
    for nm, sh, kind in names(c):
        if len(sh) == 1:
            m = float(w[nm].abs().mean()) + 1e-8
            out[nm] = (int(round(Q * math.log2(m / 48))), None, None); continue
        if nm == "pos":
            out[nm] = (int(round(Q * math.log2(float(w[nm].std()) / 2 + 1e-9))), torch.zeros(sh[0]).long(), torch.zeros(sh[1]).long()); continue
        if nm == "emb":
            a, b = S["emb_in"]; M = torch.outer(a, b)
            if c.tied: M = M + torch.outer(*S["head"])
        else: M = torch.outer(*S[nm])
        L = -0.5 * torch.log2(M.cpu().double() + 1e-30) * Q          # log step for D = 1
        # Medians, not means: words that are never used have no curvature at all, and they must not move the others.
        r = L.median(1).values; mid = r.median(); r = (r - mid).clamp(-clamp, clamp)
        k = (L - L.median(1, keepdim=True).values).median(0).values.clamp(-clamp, clamp)
        if not rows: r = r * 0
        if not cols: k = k * 0
        out[nm] = (int(round(float(mid) + 0.5 * Q * math.log2(D))), r.round().long(), k.round().long())
    return out


def step_matrix(e, sh, dev="cpu"):
    b, r, k = e
    if r is None: return torch.full(sh, 2.0 ** (b / Q), device=dev)
    return (2.0 ** ((b + r[:, None] + k[None, :]).float() / Q)).to(dev)
