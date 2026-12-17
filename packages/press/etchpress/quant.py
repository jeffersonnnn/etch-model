"""Where the bits go: step sizes from curvature, and the integers that the file holds.

Each matrix entry (i, j) has the step 2^((base + row[i] + col[j]) / 4). The steps come from a Fisher
estimate of how much the loss moves when that entry moves, so one number D sets the whole model:
entries that matter get a fine step (4 bits), entries that do not get a coarse one (3 levels, or zero).
"""
import math
import numpy as np, torch, torch.nn.functional as F
from .model import forward, names

import os
Q = 4  # steps of 2^(1/4)
# The Fisher estimate is too low for the word table (measured on two models), so it gets finer steps.
EMB = int(os.environ.get('EMB', '5'))


def curvature(w, c, batches, freq=None):
    """Row and column factors of the Fisher diagonal for every matrix. Labels are drawn from the model.
    freq: how often each word is in the whole text. The batches alone miss most of the rare words."""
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
                    if c.arch == "gpt2":   # the position table is added to the same place, so it has the same gradient
                        gp = y.grad.float().pow(2).sum(0); r = torch.zeros(c.seq, device=dev); r[: gp.shape[0]] = gp.sum(1)
                        if "pos" in S: S["pos"][0].add_(r); S["pos"][1].add_(gp.sum(0))
                        else: S["pos"] = [r, gp.sum(0)]
                else: a, b = g2.sum(0), x.detach().float().reshape(-1, x.shape[-1]).pow(2).sum(0)
                if nm in S: S[nm][0].add_(a); S[nm][1].add_(b)
                else: S[nm] = [a.clone(), b.clone()]
    for k in S: S[k] = (S[k][0] / n, S[k][1] / n)
    if freq is not None:
        f = torch.as_tensor(freq, device=dev).float() + 0.5; S["emb_in"] = (f / f.sum(), S["emb_in"][1])
    return S


def steps(S, w, c, D, rows=True, cols=True, clamp=60):
    """base, row and col exponents (ints) for each matrix at distortion D."""
    out = {}
    for nm, sh, kind in names(c):
        if len(sh) == 1:
            m = float(w[nm].abs().mean()) + 1e-8
            out[nm] = (int(round(Q * math.log2(m / 48))), None, None); continue
        if nm == "pos":
            r, k = S["pos"]; seen = r > 0; r = torch.where(seen, r, r[seen].mean())   # places that the text did not reach count as average
            M = torch.outer(r, k) / k.sum()
        elif nm == "emb":
            a, b = S["emb_in"]; M = torch.outer(a, b)
            if c.tied: M = M + torch.outer(*S["head"])
        else: M = torch.outer(*S[nm])
        L = -0.5 * torch.log2(M.cpu().double() + 1e-30) * Q          # log step for D = 1
        # Medians, not means: words that are never used have no curvature at all, and they must not move the others.
        r = L.median(1).values; mid = r.median(); r = (r - mid).clamp(-clamp, clamp)
        k = (L - L.median(1, keepdim=True).values).median(0).values.clamp(-clamp, clamp)
        if not rows: r = r * 0
        if not cols: k = k * 0
        out[nm] = (int(round(float(mid) + 0.5 * Q * math.log2(D))) - (EMB if nm == "emb" else 0), r.round().long(), k.round().long())
    return out


def step_matrix(e, sh, dev="cpu"):
    b, r, k = e
    if r is None: return torch.full(sh, 2.0 ** (b / Q), device=dev)
    return (2.0 ** ((b + r[:, None] + k[None, :]).float() / Q)).to(dev)
