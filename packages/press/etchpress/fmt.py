"""The .etch file. Binary only.

"ETCH" 1 | arch, flags, varints for the shape, two floats | then one arithmetic-coded stream:
tokenizer lengths and text, then for each tensor its step exponents and its integers.
"""
import struct
import numpy as np, torch
from .coder import Encoder, Decoder
from .model import Cfg, names
from .tokenizer import Tok
from .quant import Q

MAGIC = b"ETCH\x01"


def _vi(n):
    o = b""
    while n > 127: o += bytes([n & 127 | 128]); n >>= 7
    return o + bytes([n])


def pack(c, tok, ints, exps):
    """ints: name -> integer array. exps: name -> (base, row, col), row and col None for vectors."""
    h = MAGIC + bytes([0 if c.arch == "llama" else 1, (1 if c.tied else 0) | (c.act << 1) | (tok.mode << 2)])
    lens, text = tok.pack()
    for v in (c.vocab, c.dim, c.hidden, c.layers, c.heads, c.kv, c.seq, tok.bos + 1, tok.eos + 1, len(text)): h += _vi(int(v))
    h += struct.pack("<ff", c.eps, c.theta)
    cap = sum(int(np.prod(s)) for _, s, _ in names(c)) * 3 + len(text) * 2 + 100000
    e = Encoder(cap); e.bytes(lens); e.bytes(text)
    sizes = {"tokenizer": e.pos}
    diff = lambda x: np.diff(np.concatenate([[0], np.asarray(x)]))[:, None]
    for n, s, kind in names(c):
        p = e.pos; b, r, k = exps[n]; q = np.asarray(ints[n])
        e.tensor(np.array([[b]]), 0)
        if r is None:
            m = int(np.round(q.mean())); e.tensor(np.array([[m]]), 0); e.tensor((q - m)[None], kind)
        else:
            e.tensor(diff(r), 0); e.tensor(diff(k), 0); e.tensor(q, kind)
        sizes[n] = e.pos - p
    return h + e.finish(), sizes


def unpack(raw, ints=False):
    if raw[:5] != MAGIC: raise ValueError("not an .etch file")
    arch, fl = raw[5], raw[6]; p = 7; v = []
    for _ in range(10):
        x = s = 0
        while True:
            b = raw[p]; p += 1; x |= (b & 127) << s; s += 7
            if b < 128: break
        v.append(x)
    eps, th = struct.unpack_from("<ff", raw, p); p += 8
    c = Cfg("gpt2" if arch else "llama", *v[:7], eps=eps, theta=th, tied=bool(fl & 1), act=fl >> 1 & 1)
    d = Decoder(raw[p:])
    lens = d.bytes(c.vocab); text = d.bytes(v[9]); toks = []; o = 0
    for n in lens: toks.append(text[o:o + n] if n else None); o += n
    tok = Tok(toks, fl >> 2 & 1, v[7] - 1, v[8] - 1)
    w = {}; I = {}
    for n, s, kind in names(c):
        b = int(d.tensor(1, 1, 0)[0, 0])
        if len(s) == 1:
            m = int(d.tensor(1, 1, 0)[0, 0]); I[n] = d.tensor(1, s[0], kind)[0] + m; w[n] = (I[n] * 2.0 ** (b / Q)).astype(np.float32)
        else:
            r = np.cumsum(d.tensor(s[0], 1, 0)[:, 0]); k = np.cumsum(d.tensor(s[1], 1, 0)[:, 0])
            I[n] = d.tensor(s[0], s[1], kind); w[n] = (I[n] * 2.0 ** ((b + r[:, None] + k[None, :]) / Q)).astype(np.float32)
    return (c, tok, w, I) if ints else (c, tok, w)
