"""Command line for the press.

  python -m etchpress.cli press --model M.bin --tokenizer T.bin --out out.etch [--report r.json]
  python -m etchpress.cli press --model DIR --out out.etch          (DIR: config.json, tokenizer.json, *.safetensors)
  python -m etchpress.cli check --model ... (validate only)
  python -m etchpress.cli run out.etch --prompt "Once upon a time"

Progress goes to stdout as one JSON object per line.
"""
import argparse, dataclasses, glob, json, os, sys, time
import numpy as np, torch
from . import load, data, evaluate, quant, gptq, qat, fmt, prune
from .model import names, generate

LIMIT = 0.05            # QUALITY.md: the loss per byte may rise by at most this share
RETRAIN_MAX = 2_000_000


def say(stage, **k): print(json.dumps({"stage": stage, "t": round(time.time() - T0, 1), **k}), flush=True)
T0 = time.time()


def read_model(a):
    if os.path.isdir(a.model):
        for f in os.listdir(a.model):
            if f.endswith((".pt", ".pth", ".pkl", ".ckpt")): raise load.Refused("pickle files are never loaded")
        st = sorted(glob.glob(os.path.join(a.model, "*.safetensors")))
        if not st: raise load.Refused("no .safetensors file found")
        rd = lambda n: open(os.path.join(a.model, n), encoding="utf8").read()
        for n in ("config.json", "tokenizer.json"):
            if not os.path.exists(os.path.join(a.model, n)): raise load.Refused(f"{n} is missing")
        return load.safetensors(st, rd("config.json"), rd("tokenizer.json"))
    return load.llama2c(a.model, a.tokenizer)


def texts():
    """Named text sets: (calibration, tuning, held-out)."""
    tune, held = data.split(); out = {"stories": (data.stories("train.txt") if os.path.exists(os.path.join(data.W, "train.txt")) else tune[2000:], tune[:2000], held)}
    g = os.path.join(data.W, "general.txt")
    if os.path.exists(g):
        s = [x.strip() for x in open(g, encoding="utf8").read().split("\n\n") if len(x) > 200]
        h = [__import__("hashlib").sha256(x.encode()).digest()[0] % 8 for x in s]
        out["general"] = ([x for x, k in zip(s, h) if k > 1], [x for x, k in zip(s, h) if k == 0], [x for x, k in zip(s, h) if k == 1])
    return out


def tensorize(w): return {k: torch.as_tensor(np.asarray(v)) for k, v in w.items()}


def sample(w, c, tok, prompt, n=90, seed=1): return tok.decode(generate(w, c, tok.encode(prompt), n, seed=seed, stop=(tok.bos, tok.eos)))


def press(a):
    torch.manual_seed(0); rng = np.random.default_rng(0); end = T0 + a.minutes * 60
    c0, w0, tok0 = read_model(a); w0 = tensorize(w0); n0 = sum(v.numel() for v in w0.values())
    src = sum(os.path.getsize(f) for f in (glob.glob(os.path.join(a.model, "*.safetensors")) if os.path.isdir(a.model) else [a.model]))
    say("loaded", arch=c0.arch, params=n0, bytes=src, vocab=c0.vocab, layers=c0.layers, dim=c0.dim)
    ne = max(24, min(400, int(400 * 1.5e6 / n0)))
    sets = texts(); sc = {k: evaluate.loss(w0, c0, tok0, v[1][:24], B=8)["byte"] for k, v in sets.items()}
    kind = min(sc, key=sc.get); cal, tune, held = sets[kind]; say("text", chosen=kind, loss_per_byte=sc)
    if sc[kind] > 2.2: raise load.Refused("the model does not predict English text, so quality cannot be measured")
    np.random.default_rng(1).shuffle(cal)
    A = data.stream(tok0, cal, 6_000_000 if n0 <= RETRAIN_MAX else 3_000_000)
    c, w, tok, m = prune.vocab(c0, w0, tok0, A, keep_chars=True); A = m[A]; n1 = sum(v.numel() for v in w.values())
    say("pruned", vocab_before=c0.vocab, vocab=c.vocab, params=n1)
    base = evaluate.loss(w0, c0, tok0, tune[:ne])["byte"]; S = None
    T = min(256, c.seq); cb = [data.batch(A, 8, T, rng)[0] for _ in range(16 if n1 < 3e6 else 8)]
    def score(raw):
        c3, t3, w3 = fmt.unpack(raw); w3 = tensorize(w3); l = evaluate.loss(w3, c3, t3, tune[:ne])["byte"]
        return l / base - 1, (c3, t3, w3)
    best = None; tried = []; good = []
    def consider(method, raw, info=None):
        nonlocal best
        dl, mdl = score(raw); ok = dl <= LIMIT * 0.96
        tried.append(dict(method=method, bytes=len(raw), bpp=round(len(raw) * 8 / n0, 3), loss_rise=round(dl, 4), ok=ok)); say("tried", **tried[-1])
        if ok: good.append((raw, method))
        if ok and (best is None or len(raw) < len(best[0])): best = (raw, mdl, method)
        return dl, ok
    S = quant.curvature(w, c, cb[:8], np.bincount(A, minlength=c.vocab)); say("curvature")
    # error-aware search: the loss rises smoothly with D, so a few tries find the largest D that passes
    lo, hi, prev = None, None, None; D = 1e-6; left = a.tries
    while left and (time.time() < end - 60 or best is None):
        ints, ex = gptq.quantize(w, c, cb, D, S); raw, _ = fmt.pack(c, tok, ints, ex); dl, ok = consider("gptq", raw, D); left -= 1
        if ok: lo = (D, dl)
        else: hi = (D, dl)
        if lo and hi:
            if hi[0] / lo[0] < 1.12: break
            f = (np.log(LIMIT * 0.92) - np.log(max(lo[1], 1e-3))) / (np.log(hi[1]) - np.log(max(lo[1], 1e-3))); D = float(np.exp(np.log(lo[0]) + np.clip(f, 0.15, 0.85) * np.log(hi[0] / lo[0])))
        else:
            slope = 0.9   # loss ~ D^slope; after two tries the slope is measured
            if prev and prev[0] != D and dl > 0 and prev[1] > 0: slope = float(np.clip(np.log(dl / prev[1]) / np.log(D / prev[0]), 0.15, 1.5))
            prev = (D, dl); D = D * float(np.clip((LIMIT * 0.85 / max(abs(dl), 2e-3)) ** (1 / slope), 0.02, 12))
    if n1 <= RETRAIN_MAX and a.retrain and time.time() < end - 120:
        lam, D = a.lam, a.D; mixd = [(A, 1.0)]; k = 0; start = w
        rounds = max(1, a.rounds)
        # A retrained model is only good for the length that it was trained on. The file says so, and the engine moves its window in time.
        T = min(256, c.seq); cq = dataclasses.replace(c, seq=T); wq = dict(w)
        if c.arch == "gpt2": wq["pos"] = w["pos"][:T]; S = dict(S); S["pos"] = (S["pos"][0][:T], S["pos"][1])
        start = wq
        B = int(np.clip(20 * 2000 / c.vocab, 4, 20))   # the memory grows with batch x vocabulary; a batch that swaps is far slower
        for k in range(rounds):
            stop = time.time() + (end - time.time() - 30) / (rounds - k)
            ints, ex, _ = qat.train(cq, tok, start, wq, mixd, D, lam, a.iters, "cpu", B=B, T=T, ce=1, lr=0.03, S=S, deadline=stop)
            raw, _ = fmt.pack(cq, tok, ints, ex); dl, ok = consider("retrain", raw)
            if dl > 1 and good: break   # far from the limit: there is not enough time for this model, and other jobs wait
            start = tensorize(fmt.unpack(raw)[2])   # the next round goes on from here, so no training is lost
            f = float(np.clip((LIMIT * 0.9 / max(dl, 5e-3)) ** 0.7, 0.4, 2.2)); lam *= f; D *= f
    if best is None: raise load.Refused("no file passed the quality limit in the time allowed")
    b = evaluate.loss(w0, c0, tok0, held[:ne])["byte"]; r0 = evaluate.repeats(w0, c0, tok0, n=120)
    prompt = "Once upon a time" if kind == "stories" else "The history of"
    # The final test uses text that no choice was made on. When the smallest file fails it, the next larger one gets its turn.
    for raw, method in sorted(good, key=lambda g: len(g[0])):
        c3, t3, w3 = fmt.unpack(raw); w3 = tensorize(w3)
        h = evaluate.loss(w3, c3, t3, held[:ne])["byte"]; r1 = evaluate.repeats(w3, c3, t3, n=120)
        say("final", bytes=len(raw), loss_rise=round(h / b - 1, 4))
        if h / b - 1 <= LIMIT and r1 <= 1.5 * r0 + 0.05: break
    rep = dict(method=method, bytes_before=src, bytes=len(raw), params=n0, params_kept=n1, bpp=round(len(raw) * 8 / n0, 3), text=kind,
               held_out_before=round(b, 4), held_out_after=round(h, 4), loss_rise=round(h / b - 1, 4), repeats_before=round(r0, 3), repeats_after=round(r1, 3),
               passed=bool(h / b - 1 <= LIMIT and r1 <= 1.5 * r0 + 0.05), sample_before=sample(w0, c0, tok0, prompt), sample_after=sample(w3, c3, t3, prompt),
               prompt=prompt, tried=tried, arch=c0.arch, vocab=c.vocab, layers=c.layers, dim=c.dim, seconds=round(time.time() - T0))
    open(a.out, "wb").write(raw)
    if a.report: json.dump(rep, open(a.report, "w"), indent=1)
    say("done", **rep)
    if not rep["passed"]: raise load.Refused("the result did not pass the held-out quality limit")


def main():
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest="cmd", required=True)
    for n in ("press", "check"):
        q = s.add_parser(n); q.add_argument("--model", required=True); q.add_argument("--tokenizer", default=os.path.join(data.W, "tok512.bin"))
    q = s.choices["press"]; q.add_argument("--out", required=True); q.add_argument("--report"); q.add_argument("--minutes", type=float, default=30)
    q.add_argument("--tries", type=int, default=9); q.add_argument("--no-retrain", dest="retrain", action="store_false"); q.add_argument("--rounds", type=int, default=3)
    q.add_argument("--iters", type=int, default=100000); q.add_argument("--lam", type=float, default=0.2); q.add_argument("--D", type=float, default=3e-5)
    q = s.add_parser("run"); q.add_argument("file"); q.add_argument("--prompt", default=""); q.add_argument("--n", type=int, default=200); q.add_argument("--temp", type=float, default=0.8)
    a = p.parse_args()
    try:
        if a.cmd == "run":
            c, tok, w = fmt.unpack(open(a.file, "rb").read()); print(tok.decode(generate(tensorize(w), c, tok.encode(a.prompt), a.n, a.temp, stop=(tok.bos, tok.eos)))); return
        if a.cmd == "check": c, w, _ = read_model(a); say("ok", params=int(sum(v.size for v in w.values())), **c.dict()); return
        press(a)
    except ValueError as e: say("refused", reason=str(e)); sys.exit(2)


if __name__ == "__main__": main()
