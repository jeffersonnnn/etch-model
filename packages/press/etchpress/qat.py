"""Retraining at low precision, with the original model as teacher, for small models.

Every matrix is stored as u = w / step and runs as round(u) * step. The training loss is
cross-entropy + distance to the teacher + lambda * (estimated bits). The bits estimate follows what
the entropy coder does: a weight in a quiet row and column costs more when it is not zero.
"""
import math, time
import numpy as np, torch, torch.nn.functional as F
from . import quant, fmt, evaluate, data
from .model import forward, names


def rate(u):
    a = u.abs(); q = u.detach().round().abs()
    m = q.mean() + 1e-6
    mu = (q.mean(1, keepdim=True) + 1e-3) * (q.mean(0, keepdim=True) + 1e-3) / m
    return (a / (mu + 0.12)).sum() / math.log(2) * 0.5 + torch.log2(1 + 2.7 * mu).sum() * a.shape[0] * a.shape[1] / mu.numel()


def train(c, tok, start, teacher, mix, D, lam, iters, dev="mps", B=64, T=256, lr=0.02, ce=0.5, seed=0, log=None, S=None, deadline=None, rows=True, cols=True):
    """mix: [(token array, share of the batch)]. Returns ints and exps for fmt.pack."""
    rng = np.random.default_rng(seed); torch.manual_seed(seed)
    tw = {k: torch.as_tensor(v, device=dev) for k, v in teacher.items()}
    w0 = {k: torch.as_tensor(v, device=dev) for k, v in start.items()}
    if S is None:
        S = quant.curvature(w0, c, [data.batch(mix[i % len(mix)][0], 32, T, rng, dev)[0] for i in range(16)])
    ex = quant.steps(S, w0, c, D, rows, cols)
    st = {n: quant.step_matrix(ex[n], s, dev) for n, s, _ in names(c)}
    U = {n: (w0[n] / st[n]).detach().requires_grad_() for n, _, _ in names(c)}
    mats = [n for n, s, _ in names(c) if len(s) == 2]
    opt = torch.optim.Adam(U.values(), lr, (0.9, 0.98)); N = sum(u.numel() for u in U.values()); t = time.time()
    ste = lambda u: u + (u.round() - u).detach()
    for i in range(iters):
        # with a deadline, the schedule follows the clock, so the run always cools down in time
        z = max(i / iters, (time.time() - t) / (deadline - t) if deadline else 0)
        if z >= 1: break
        f = min(1, (i + 1) / 100) * (0.5 * (1 + math.cos(math.pi * z)) + 0.005)
        for g in opt.param_groups: g["lr"] = lr * f
        xs, ys = zip(*[data.batch(a, max(1, int(B * p)), T, rng, dev) for a, p in mix])
        x, y = torch.cat(xs), torch.cat(ys)
        W = {n: ste(U[n]) * st[n] for n in U}
        lg = forward(W, c, x).float().reshape(-1, c.vocab)
        lce = F.cross_entropy(lg, y.reshape(-1)); kl = lce * 0
        if ce < 1:
            with torch.no_grad(): tl = forward(tw, c, x).float().reshape(-1, c.vocab).log_softmax(-1)
            kl = F.kl_div(lg.log_softmax(-1), tl, log_target=True, reduction="batchmean")
        R = sum(rate(U[n]) for n in mats) / N
        loss = ce * lce + (1 - ce) * kl + lam * min(1, z / 0.2) * R
        opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(U.values(), 5.0); opt.step()
        if log and (i + 1) % log == 0: print(f"  {i+1} ce {lce.item():.4f} kl {kl.item():.4f} est {R.item():.3f} b  {time.time()-t:.0f}s", flush=True)
    return {n: u.detach().round().cpu().numpy().astype(np.int64) for n, u in U.items()}, ex, S
