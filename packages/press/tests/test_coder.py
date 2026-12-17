import numpy as np
from etchpress.coder import Encoder, Decoder

def test_roundtrip():
    r = np.random.default_rng(1)
    ts = [(np.round(r.laplace(0, s, (n, m))).astype(int), k) for s, n, m, k in
          [(.6, 64, 172, 1), (2, 50, 64, 2), (60, 1, 64, 3), (3000, 3, 9, 4), (.1, 300, 33, 1), (5, 400, 1, 5)]]
    txt = b"once upon a time there was a small bird " * 9
    e = Encoder(10**6); e.bytes(txt)
    for s, k in ts: e.tensor(s, k)
    raw = e.finish()
    d = Decoder(raw)
    assert d.bytes(len(txt)) == txt
    for s, k in ts: assert (d.tensor(*s.shape, k) == s).all()

def test_near_entropy():
    r = np.random.default_rng(2)
    s = np.round(r.laplace(0, .6, (512, 512))).astype(int)
    _, c = np.unique(s, return_counts=True); p = c / c.sum(); H = -(p * np.log2(p)).sum()
    e = Encoder(10**6); e.tensor(s, 1)
    assert len(e.finish()) * 8 / s.size < H * 1.02
