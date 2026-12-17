"""Error-aware rounding (GPTQ type) with a price on bits, for models that are too large to retrain here.

Columns are rounded one after another. Each rounding error is pushed into the columns that are not
rounded yet, weighted by the input statistics, so the output of the matrix moves as little as
possible. The rounding itself leans toward zero, because small integers cost less to store.
Layers are done in order, and each layer sees the inputs that the rounded layers before it produce.
"""
import numpy as np, torch
from . import quant
from .model import forward, names


@torch.no_grad()
def solve(W, H, st, lean=0.12, damp=0.01, block=128):
    W = W.double().clone(); H = H.double().clone(); n = H.shape[0]
    dead = H.diagonal() <= 0; H[dead, dead] = 1; W[:, dead] = 0
    d = H.diagonal().mean() * damp
    H.diagonal().add_(d)
    while True:
        L, bad = torch.linalg.cholesky_ex(H)
        if not bad: break
        H.diagonal().add_(d * 10); d *= 10
    U = torch.linalg.cholesky(torch.cholesky_inverse(L), upper=True)
    Qi = torch.zeros_like(W)
    for a in range(0, n, block):
        b = min(a + block, n); Wb = W[:, a:b].clone(); E = torch.zeros_like(Wb); Ub = U[a:b, a:b]
        for j in range(b - a):
            s = st[:, a + j]; u = Wb[:, j] / s
            q = u.sign() * (u.abs() + 0.5 - lean).floor().clamp(min=0)
            Qi[:, a + j] = q
            e = (Wb[:, j] - q * s) / Ub[j, j]; E[:, j] = e
            if j + 1 < b - a: Wb[:, j + 1:] -= torch.outer(e, Ub[j, j + 1:])
        if b < n: W[:, b:] -= E @ U[a:b, b:]
    return Qi.long()


def quantize(w, c, batches, D, S, lean=0.12):
    """batches: list of token tensors. Returns ints and exps for fmt.pack."""
    ex = quant.steps(S, w, c, D); P = {k: v.clone() for k, v in w.items()}; ints = {}
    for n, s, _ in names(c):
        if len(s) == 1 or n == "pos":
            st = quant.step_matrix(ex[n], s); ints[n] = (w[n] / st).round().long(); P[n] = (ints[n] * st).float()
    groups = [["emb"]] + [[f"{i}.{x}" for x in g] for i in range(c.layers) for g in ([["q", "k", "v"], ["o"], ["gate", "up"] if c.arch == "llama" else ["up"], ["down"]])]
    if not c.tied: groups.append(["head"])

    class Stop(Exception): pass
    for g in groups:
        want = {("head" if n == "emb" else n): n for n in g}; H = None; cnt = 0
        if g == ["emb"] and not c.tied:
            st = quant.step_matrix(ex["emb"], w["emb"].shape); u = w["emb"] / st
            ints["emb"] = (u.sign() * (u.abs() + 0.5 - lean).floor().clamp(min=0)).long(); P["emb"] = (ints["emb"] * st).float(); continue
        last = list(want)[0]   # matrices in one group share their input
        for idx in batches:
            def tap(nm, x, y):
                nonlocal H, cnt
                if nm == last:
                    f = x.reshape(-1, x.shape[-1]).float(); H = f.T @ f if H is None else H + f.T @ f; cnt += f.shape[0]
                    raise Stop
                return y
            try:
                with torch.no_grad(): forward(P, c, idx, tap)
            except Stop: pass
        for nm, n in want.items():
            st = quant.step_matrix(ex[n], w[n].shape)
            ints[n] = solve(w[n], H / cnt, st, lean); P[n] = (ints[n] * st).float()
    return {k: v.numpy() for k, v in ints.items()}, ex
