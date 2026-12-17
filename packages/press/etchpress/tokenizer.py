"""One small tokenizer for both families: a list of byte strings in merge order.

Encoding starts from single bytes (or characters) and joins the pair whose joined string is in the
list with the lowest rank. That equals BPE for GPT-2 and for Llama vocabularies, so no merge table
is stored. mode 0: Llama style (a space is put in front, no word split). mode 1: GPT-2 word split.
"""
import json, struct
import regex

GPT2 = regex.compile(r"'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+")
CHUNK = regex.compile(rb" *[^ ]+| +")


class Tok:
    def __init__(self, toks, mode, bos, eos):
        self.toks, self.mode, self.bos, self.eos = toks, mode, bos, eos
        self.rank = {}
        for i, t in enumerate(toks):
            # a letter can be in a Llama list twice, as a raw byte and as a character: the character wins
            if t is not None and (t not in self.rank or (mode == 0 and len(t) == 1)): self.rank[t] = i
        self.cache = {}; self.prio = self.rank   # merge priority, the same as the order in a packed file

    def _merge(self, w):
        if w in self.cache: return self.cache[w]
        R = self.rank; M = self.prio
        parts = []
        if self.mode == 0:
            for ch in w.decode("utf8", "replace"):
                b = ch.encode()
                parts += [b] if b in R else [bytes([x]) for x in b]
        else: parts = [bytes([x]) for x in w]
        while len(parts) > 1:
            best, at = 1 << 30, -1
            for i in range(len(parts) - 1):
                r = M.get(parts[i] + parts[i + 1])
                if r is not None and r < best: best, at = r, i
            if at < 0: break
            parts[at:at + 2] = [parts[at] + parts[at + 1]]
        ids = [R[p] for p in parts if p in R]
        if len(self.cache) < 300000: self.cache[w] = ids
        return ids

    def parts_of(self, word):
        """Every list entry that the merge of `word` passes through. A smaller list must keep them all."""
        R, M, seen = self.rank, self.prio, set(); parts = []
        if self.mode == 0:
            for ch in word.decode("utf8", "replace"): b = ch.encode(); parts += [b] if b in R else [bytes([x]) for x in b]
        else: parts = [bytes([x]) for x in word]
        seen.update(parts)
        while len(parts) > 1:
            r, at = min((M.get(a + b, 1 << 30), i) for i, (a, b) in enumerate(zip(parts, parts[1:])))
            if r == 1 << 30: break
            parts[at:at + 2] = [parts[at] + parts[at + 1]]; seen.add(parts[at])
        return [R[p] for p in seen if p in R]

    def encode(self, text, bos=True):
        out = [self.bos] if bos and self.bos >= 0 else []
        if self.mode == 0:
            for m in CHUNK.finditer(b" " + text.encode()): out += self._merge(m.group())
        else:
            for m in GPT2.finditer(text): out += self._merge(m.group().encode())
        return out

    def decode(self, ids):
        b = b"".join(self.toks[i] or b"" for i in ids)
        if self.mode == 0 and b[:1] == b" ": b = b[1:]
        return b.decode("utf8", "replace")

    def pack(self):
        """Lengths, then text. Specials have length 0."""
        return bytes(min(len(t or b""), 255) for t in self.toks), b"".join((t or b"")[:255] for t in self.toks)


def from_llama2c(path, vocab):
    raw = open(path, "rb").read()
    off, toks, scores = 4, [], []
    for _ in range(vocab):
        s, n = struct.unpack_from("<fi", raw, off); off += 8
        if not 0 <= n <= 512 or off + n > len(raw): raise ValueError("bad tokenizer file")
        toks.append(raw[off:off + n]); scores.append(s); off += n
    for i in range(3): toks[i] = None
    for i in range(3, min(259, vocab)):
        t = toks[i]
        if len(t) == 6 and t[:3] == b"<0x": toks[i] = bytes([int(t[3:5], 16)])
    # merge order is score order; ids above the bytes already follow it, except single characters
    return Tok(toks, 0, 1, 2)


def _bytes_to_unicode():
    bs = list(range(33, 127)) + list(range(161, 173)) + list(range(174, 256))
    cs, n = bs[:], 0
    for b in range(256):
        if b not in bs: bs.append(b); cs.append(256 + n); n += 1
    return {chr(c): b for b, c in zip(bs, cs)}


def from_hf(tokenizer_json, vocab, cfg):
    t = json.loads(tokenizer_json)
    m = t["model"]
    if m.get("type") != "BPE": raise ValueError(f"tokenizer type {m.get('type')} is not supported, only BPE")
    special = {a["id"] for a in t.get("added_tokens", [])}
    pre = json.dumps(t.get("pre_tokenizer")) + json.dumps(t.get("decoder"))
    bytelevel = "ByteLevel" in pre
    norm = json.dumps(t.get("normalizer"))
    if bytelevel:
        pt = t.get("pre_tokenizer") or {}
        if pt.get("type") != "ByteLevel" or pt.get("use_regex") is False or pt.get("add_prefix_space") or t.get("normalizer"):
            raise ValueError("this tokenizer splits words in its own way, only the plain GPT-2 split is supported")
    else:
        inner = any("\u2581" in s.lstrip("\u2581") for s in m["vocab"])
        front = '"Prepend"' in norm or "Metaspace" in pre
        if inner or not front or not m.get("byte_fallback", True): raise ValueError("this tokenizer joins words in its own way, only the plain Llama type is supported")
    toks = [None] * vocab
    u2b = _bytes_to_unicode()
    for s, i in m["vocab"].items():
        if i >= vocab or i in special: continue
        if bytelevel:
            if all(c in u2b for c in s): toks[i] = bytes(u2b[c] for c in s)
        elif len(s) == 6 and s[:3] == "<0x": toks[i] = bytes([int(s[3:5], 16)])
        else: toks[i] = s.replace("\u2581", " ").encode()
    one = lambda v: v[0] if isinstance(v, list) else v
    bos, eos = one(cfg.get("bos_token_id")), one(cfg.get("eos_token_id"))
    # rank by merge order, not by id, when they differ
    order = None
    merges = m.get("merges") or []
    r = {}
    for k, x in enumerate(merges):
        a, b = x.split(" ", 1) if isinstance(x, str) else x
        r.setdefault(a + b, k)
    ids = [(r[s], i) for s, i in m["vocab"].items() if s in r and i < vocab and i not in special]
    ids.sort()
    if any(a[1] > b[1] for a, b in zip(ids, ids[1:])): order = [i for _, i in ids]
    tk = Tok(toks, 1 if bytelevel else 0, -1 if bos is None else bos, -1 if eos is None else eos)
    tk.reorder = order
    if order: tk.prio = {toks[i]: k for k, i in enumerate(order)}
    return tk
