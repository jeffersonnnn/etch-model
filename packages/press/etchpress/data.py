import hashlib, os, re
import numpy as np, torch
W = os.environ.get("PRESS_DATA", os.path.join(os.path.dirname(__file__), "..", "work"))

def stories(f):
    s = [x.strip() for x in open(os.path.join(W, f), encoding="utf8", errors="ignore").read().split("<|endoftext|>")]
    return [x for x in s[1:-1] if len(x) > 100]

def split():
    """(tuning, held-out) from the validation file, by story hash. See QUALITY.md."""
    v = stories("valid.txt"); odd = lambda x: hashlib.sha256(x.encode()).digest()[0] & 1
    return [x for x in v if not odd(x)], [x for x in v if odd(x)]

BIRD = re.compile(r"\b(bird|birds|birdie|robin|sparrow|wren|nest|feather|feathers|wings|chirp\w*|tweet\w*)\b", re.I)
def is_bird(s): return len(BIRD.findall(s)) >= 4

def stream(tok, texts, limit=None):
    out = []; n = 0
    for t in texts:
        i = tok.encode(t); out.append(np.array(i, np.int32)); n += len(i)
        if limit and n > limit: break
    return np.concatenate(out)

def batch(a, B, T, rng, dev="cpu"):
    i = rng.integers(0, len(a) - T - 1, B)
    x = np.stack([a[j:j + T + 1] for j in i]).astype(np.int64)
    x = torch.from_numpy(x).to(dev)
    return x[:, :-1], x[:, 1:]
