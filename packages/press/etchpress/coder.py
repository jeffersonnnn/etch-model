"""Entropy coder made for quantized weights.

A binary arithmetic coder. Each integer becomes a few yes/no decisions (zero? sign? above 1? ...).
Several adaptive contexts (neighbours in the row, neighbours in the column, running row and column
size) each give a probability, and a small online mixer joins them. All maths is integer, so the
JavaScript decoder in packages/engine gives the same bits on every machine.
"""
import numpy as np
from numba import njit

NCTX = 6
CTX = 1024          # slots per context
UNARY = 14          # magnitudes up to this are unary, the rest is Exp-Golomb
NODES = 2 + UNARY + 24
KINDS = 10
LR = 10


def _tables():
    t = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348,
         3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094]
    sq = np.zeros(4096, np.int64)
    for i in range(4096):
        d = i - 2048
        if d > 2047: d = 2047
        w = d & 127
        j = (d >> 7) + 16
        sq[i] = (t[j] * (128 - w) + t[min(j + 1, 32)] * w + 64) >> 7
    st = np.zeros(4096, np.int64)
    pi = 0
    for x in range(-2047, 2048):
        v = sq[x + 2048]
        for k in range(pi, v + 1): st[k] = x
        pi = v + 1
    st[pi:] = 2047
    dt = np.array([65536 * 2 // (2 * n + 3) for n in range(256)], np.int64)
    return sq, st, dt


SQ, ST, DT = _tables()


def new_state():
    return (np.full((KINDS, NODES, NCTX, CTX), 32768, np.int64), np.zeros((KINDS, NODES, NCTX, CTX), np.int64),
            np.full((KINDS, NODES, NCTX), 22000, np.int64), np.array([0, 0xFFFFFFFF, 0, 0], np.int64))


@njit(cache=True)
def _bit(enc, b, k, node, cx, P, N, W, rc, buf, SQ, ST, DT, limit):
    p = P[k, node]; n = N[k, node]; w = W[k, node]
    dot = 0
    s = np.empty(NCTX, np.int64)
    for i in range(NCTX):
        s[i] = ST[p[i, cx[i]] >> 4]
        dot += s[i] * w[i]
    dot >>= 16
    if dot > 2047: dot = 2047
    if dot < -2047: dot = -2047
    px = SQ[dot + 2048]
    if px < 1: px = 1
    if px > 4095: px = 4095
    r = rc[1] - rc[0]
    mid = rc[0] + (r >> 12) * px + (((r & 4095) * px) >> 12)
    if not enc: b = 1 if rc[2] <= mid else 0
    if b: rc[1] = mid
    else: rc[0] = mid + 1
    while ((rc[0] ^ rc[1]) & 0xFF000000) == 0:
        if enc:
            buf[rc[3]] = rc[1] >> 24
        else:
            rc[2] = ((rc[2] << 8) & 0xFFFFFFFF) | (buf[rc[3]] if rc[3] < buf.size else 0)
        rc[3] += 1
        rc[0] = (rc[0] << 8) & 0xFFFFFFFF
        rc[1] = ((rc[1] << 8) & 0xFFFFFFFF) | 255
    err = ((b << 12) - px) * LR
    for i in range(NCTX):
        w[i] += (s[i] * err + 32768) >> 16
        c = cx[i]
        p[i, c] += ((b * 65535 - p[i, c]) * DT[n[i, c]]) >> 16
        if n[i, c] < limit: n[i, c] += 1
    return b


@njit(cache=True)
def _q(v):
    # running size (scaled by 16) to one of 16 levels
    if v < 12: return v >> 1
    if v < 32: return 6 + ((v - 12) >> 2)
    if v < 64: return 11 + ((v - 32) >> 4)
    if v < 128: return 13
    return 14 if v < 320 else 15


@njit(cache=True)
def code_tensor(enc, sym, R, C, k, P, N, W, rc, buf, SQ, ST, DT):
    """Encodes sym (R x C ints) or fills it when enc is false."""
    col = np.zeros(C, np.int64) + 8
    cx = np.zeros(NCTX, np.int64)
    sg = np.zeros(NCTX, np.int64)
    for r in range(R):
        row = 8
        a1 = 0; a2 = 0; s1 = 0
        for c in range(C):
            up = sym[r - 1, c] if r > 0 else 0
            u2 = sym[r - 2, c] if r > 1 else 0
            au = abs(up); a3 = abs(u2)
            qr = _q(row); qc = _q(col[c])
            m1 = min(a1, 3); m2 = min(a2, 3); mu = min(au, 3); m3 = min(a3, 3)
            cx[0] = qr * 16 + qc
            cx[1] = m1 * 64 + m2 * 16 + mu * 4 + m3
            cx[2] = qr * 16 + m1 * 4 + m2
            cx[3] = qc * 16 + mu * 4 + m3
            cx[4] = _q((row + col[c]) >> 1) * 4 + min(m1 + mu, 3)
            cx[5] = min(c * 1024 // C, 1023) if C > 1 else min(r, 1023)
            v = sym[r, c] if enc else 0
            a = abs(v)
            nz = _bit(enc, 1 if a > 0 else 0, k, 0, cx, P, N, W, rc, buf, SQ, ST, DT, 250)
            if nz:
                su = (1 if up > 0 else 2 if up < 0 else 0)
                sg[0] = 0; sg[1] = s1; sg[2] = su; sg[3] = s1 * 3 + su
                sg[4] = cx[5]; sg[5] = 1 if u2 > 0 else 2 if u2 < 0 else 0
                neg = _bit(enc, 1 if v < 0 else 0, k, 1, sg, P, N, W, rc, buf, SQ, ST, DT, 250)
                m = 1
                while m < UNARY:
                    if not _bit(enc, 1 if a > m else 0, k, 1 + m, cx, P, N, W, rc, buf, SQ, ST, DT, 250): break
                    m += 1
                if m == UNARY:
                    x = a - UNARY + 1 if enc else 0
                    nb = 0
                    while _bit(enc, 1 if (x >> (nb + 1)) > 0 else 0, k, 2 + UNARY + min(nb, 11), sg, P, N, W, rc, buf, SQ, ST, DT, 60): nb += 1
                    y = 1
                    for j in range(nb - 1, -1, -1):
                        y = y * 2 + _bit(enc, (x >> j) & 1, k, 2 + UNARY + 12 + min(j, 11), sg, P, N, W, rc, buf, SQ, ST, DT, 60)
                    m = y + UNARY - 1
                if not enc: sym[r, c] = -m if neg else m
                a = m
                s1 = 2 if neg else 1
            else:
                if not enc: sym[r, c] = 0
                a = 0; s1 = 0
            a2 = a1; a1 = a
            z = min(a, 40) * 16
            row += (z - row + 4) >> 3
            col[c] += (z - col[c] + 2) >> 2
    return 0


@njit(cache=True)
def code_bytes(enc, data, n, P, N, W, rc, buf, SQ, ST, DT):
    """Bytes (the tokenizer text) with order 0 to 4 contexts, hashed into the same slots."""
    h = np.zeros(NCTX, np.int64); cx = np.zeros(NCTX, np.int64)
    for i in range(n):
        c1 = data[i - 1] if i > 0 else 0
        c2 = data[i - 2] if i > 1 else 0
        c3 = data[i - 3] if i > 2 else 0
        c4 = data[i - 4] if i > 3 else 0
        h[0] = 0; h[1] = c1 + 1; h[2] = (c1 * 271 + c2 * 37 + 11); h[3] = c1 * 577 + c2 * 101 + c3 * 13 + 5
        h[4] = c1 * 811 + c2 * 211 + c3 * 59 + c4 * 7 + 3; h[5] = c2 + 300
        v = data[i] if enc else 0
        y = 1
        for j in range(7, -1, -1):
            for q in range(NCTX): cx[q] = (h[q] * 8191 + y * 127) & 65535
            b = _bit(enc, (v >> j) & 1, 0, 7 - j, cx, P, N, W, rc, buf, SQ, ST, DT, 60)
            y = y * 2 + b
        data[i] = y & 255
    return 0


def byte_state(rc):
    return (np.full((1, 8, NCTX, 65536), 32768, np.int64), np.zeros((1, 8, NCTX, 65536), np.int64),
            np.full((1, 8, NCTX), 22000, np.int64), rc)


class Encoder:
    def __init__(self, cap):
        self.P, self.N, self.W, self.rc = new_state()
        self.buf = np.zeros(cap, np.uint8)
        self.bs = None

    def tensor(self, sym, kind):
        s = np.ascontiguousarray(np.atleast_2d(sym)).astype(np.int64)
        code_tensor(True, s, s.shape[0], s.shape[1], kind, self.P, self.N, self.W, self.rc, self.buf, SQ, ST, DT)

    def bytes(self, b):
        self.bs = self.bs or byte_state(self.rc)
        d = np.frombuffer(b, np.uint8).astype(np.int64).copy()
        code_bytes(True, d, len(d), self.bs[0], self.bs[1], self.bs[2], self.rc, self.buf, SQ, ST, DT)

    @property
    def pos(self): return int(self.rc[3])

    def finish(self):
        x = int(self.rc[0]); n = self.pos
        # the shortest tail that stays inside the range (the decoder reads zeros after the end)
        for k in range(1, 5):
            s = 8 * (4 - k)
            v = ((x + (1 << s) - 1) >> s) << s
            if v <= int(self.rc[1]): break
        for i in range(k): self.buf[n + i] = (v >> (24 - 8 * i)) & 255
        return self.buf[: n + k].tobytes()


class Decoder:
    def __init__(self, raw):
        self.P, self.N, self.W, self.rc = new_state()
        self.buf = np.frombuffer(raw, np.uint8).copy()
        x = 0
        for i in range(4): x = x << 8 | (int(self.buf[i]) if i < len(self.buf) else 0)
        self.rc[2] = x; self.rc[3] = 4
        self.bs = None

    def tensor(self, R, C, kind):
        s = np.zeros((R, C), np.int64)
        code_tensor(False, s, R, C, kind, self.P, self.N, self.W, self.rc, self.buf, SQ, ST, DT)
        return s

    def bytes(self, n):
        self.bs = self.bs or byte_state(self.rc)
        d = np.zeros(n, np.int64)
        code_bytes(False, d, n, self.bs[0], self.bs[1], self.bs[2], self.rc, self.buf, SQ, ST, DT)
        return d.astype(np.uint8).tobytes()


def coded_size(sym, kind=1):
    e = Encoder(sym.size * 4 + 64); e.tensor(sym, kind)
    return len(e.finish())
