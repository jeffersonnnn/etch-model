# Makes data07.js and data14.js from the live 127,709-byte file: real integers, real steps, real probabilities. Run: packages/press/.venv/bin/python launch/media/src/data.py
import sys, json, math; from pathlib import Path
S = Path(__file__).resolve().parent; R = S.parents[2]; sys.path.insert(0, str(R / "packages/press"))
import numpy as np
from etchpress import fmt, coder
raw = (S / "assets/stories260K.etch").read_bytes(); seen = []; orig = coder.Decoder.tensor
def spy(self, r, c, k): s = orig(self, r, c, k); seen.append((r, c, k, s.copy())); return s
coder.Decoder.tensor = spy; c, tok, w, I = fmt.unpack(raw, ints=True)
i = 0; T = {}; 
for n, s, kind in fmt.names(c):
    b = int(seen[i][3][0, 0])
    if len(s) == 1: i += 3; continue
    T[n] = (b, np.cumsum(seen[i + 1][3][:, 0]), np.cumsum(seen[i + 2][3][:, 0]), i + 3); i += 4
# 07: 16 rows x 16 columns of "emb" (one row for each word piece). Rows are picked for a spread of steps, then kept in file order.
b, r, k, _ = T["emb"]; q = I["emb"]; order = np.argsort(r, kind="stable"); rows = sorted(int(order[j]) for j in np.linspace(0, len(r) - 1, 14).round().astype(int)); cols = list(range(14))
step = lambda a, d: 2 ** ((b + r[a] + k[d]) / 4)
toks = [tok.toks[a] if hasattr(tok, "toks") else None for a in rows]
d7 = dict(rows=rows, ints=[[int(q[a, d]) for d in cols] for a in rows], row=[int(r[a]) for a in rows], col=[int(k[d]) for d in cols], base=b, zeros=round(float(sum((v == 0).sum() for v in I.values()) / sum(v.size for v in I.values())), 4), zerosEmb=round(float((q == 0).mean()), 4), bytes=len(raw))
(S / "data07.js").write_text("window.D7=" + json.dumps(d7) + ";\n"); print(d7["row"], d7["col"], d7["zeros"], d7["zerosEmb"]); print(np.array(d7["ints"]))
# 14: code the same stream again with plain Python, and log the cost of every answer. The bytes must come out the same.
def costs(stop):
    P, N, W, rc = coder.new_state(); SQ, ST, DT = coder.SQ, coder.ST, coder.DT; log = []
    f = coder._bit.py_func; NC = coder.NCTX
    def bit(enc, b_, kk, node, cx, P, N, W, rc, buf, SQ, ST, DT, lim):
        dot = int(sum(int(ST[P[kk, node, z, cx[z]] >> 4]) * int(W[kk, node, z]) for z in range(NC))) >> 16; px = min(4095, max(1, int(SQ[min(2047, max(-2047, dot)) + 2048]))); p = px / 4096 if b_ else 1 - px / 4096
        log.append((node, int(b_), p)); return coder._bit(enc, b_, kk, node, cx, P, N, W, rc, buf, SQ, ST, DT, lim)
    return P, N, W, rc, bit, log
P, N, W, rc, bit, log = costs(None); buf = np.zeros(len(raw) * 2, np.uint8); SQ, ST, DT = coder.SQ, coder.ST, coder.DT
tgt = "0.gate"; ti = T[tgt][3]; lens = [len(t) if t else 0 for t in tok.toks] if hasattr(tok, "toks") else None
# bytes of the tokenizer use their own tables, so the integer tables start fresh at the first tensor
import types
for j, (rr, cc, kk, s) in enumerate(seen[:ti]): coder.code_tensor(True, s.astype(np.int64), rr, cc, kk, P, N, W, rc, buf, SQ, ST, DT)
g = dict(coder.code_tensor.py_func.__globals__); g["_bit"] = bit; slow = types.FunctionType(coder.code_tensor.py_func.__code__, g)
rr, cc, kk, s = seen[ti]; s = s[:60].astype(np.int64); slow(True, s, s.shape[0], cc, kk, P, N, W, rc, buf, SQ, ST, DT)
# split the log into numbers
st = [z for z, y in enumerate(log) if y[0] == 0] + [len(log)]; out = [(int(v), log[st[z]:st[z + 1]]) for z, v in enumerate(s.reshape(-1))]; assert len(st) == s.size + 1
best = [(a, round(sum(-math.log2(x[2]) for x in l), 2)) for a, (v, l) in enumerate(out) if v == 3 and a > 1500 and 5 <= a % cc <= cc - 8]; print(best[:30])
a = int(sys.argv[1]) if len(sys.argv) > 1 else best[len(best) // 2][0]; v, l = out[a]; x = a - 5
d14 = dict(tensor=tgt, row=a // cc, col=a % cc, strip=[out[j][0] for j in range(a - 5, a + 6)], stripBits=[round(sum(-math.log2(y[2]) for y in out[j][1]), 3) for j in range(a - 5, a + 6)], answers=[dict(node=y[0], bit=y[1], p=round(y[2], 4), bits=round(-math.log2(y[2]), 3)) for y in l], bytes=len(raw), head=raw[4000:4400].hex())
d14["total"] = round(sum(y["bits"] for y in d14["answers"]), 2); (S / "data14.js").write_text("window.D14=" + json.dumps(d14) + ";\n"); print(d14["strip"], d14["answers"], d14["total"])
