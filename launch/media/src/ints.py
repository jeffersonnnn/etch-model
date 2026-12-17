# Reads the live .etch file and writes the real integers, the row and column steps, and the five probabilities of a 3.
# packages/press/.venv/bin/python launch/media/src/ints.py <file.etch> <out.js>
import sys, json, math; from pathlib import Path
R = Path(__file__).resolve().parents[3]; sys.path.insert(0, str(R / "packages/press"))
import numpy as np
from etchpress import fmt, coder
raw = open(sys.argv[1], "rb").read()
I, E = {}, {}; seen = []
orig = coder.Decoder.tensor
def spy(self, r, c, k): s = orig(self, r, c, k); seen.append((r, c, k, s.copy())); return s
coder.Decoder.tensor = spy; fmt.Decoder = coder.Decoder
c, tok, w, ints = fmt.unpack(raw, ints=True)
# order of the calls: base, (mean, vector) or (base, row steps, column steps, matrix)
i = 0; out = {"bytes": len(raw), "tensors": []}
for n, s, kind in fmt.names(c):
    b = int(seen[i][3][0, 0])
    if len(s) == 1: i += 3; continue
    r = np.cumsum(seen[i + 1][3][:, 0]); k = np.cumsum(seen[i + 2][3][:, 0]); q = seen[i + 3][3]; assert (q == ints[n]).all(); 
    out["tensors"].append((n, list(q.shape), b, float((q == 0).mean()), int(r.min()), int(r.max()), int(k.min()), int(k.max()))); E[n] = (b, r, k, kind, i + 3); i += 4
print(len(raw), [t for t in out["tensors"]][:12]); print("zeros", sum((v == 0).sum() for v in ints.values()) / sum(v.size for v in ints.values()), "params", sum(v.size for v in ints.values()))
import pickle; pickle.dump((raw, seen, E, {k: np.asarray(v) for k, v in ints.items()}), open(sys.argv[2], "wb"))
