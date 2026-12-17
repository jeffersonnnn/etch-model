"""Vocabulary: drop the tokens that the text never uses, and renumber the rest."""
import dataclasses
import numpy as np
from .tokenizer import Tok


def vocab(c, w, tok, stream, keep_chars=False):
    used = np.bincount(stream, minlength=c.vocab) > 0
    for s in (tok.bos, tok.eos):
        if s == tok.bos and s >= 0: used[s] = True
    if tok.eos >= 0 and not used[tok.eos]: eos_gone = True
    else: eos_gone = False
    if keep_chars:
        for i, t in enumerate(tok.toks):
            if t is not None and len(t) == 1 and tok.rank.get(t) == i and (tok.mode == 1 or t[0] < 128): used[i] = True
    for i in np.flatnonzero(used):
        if tok.toks[i]: used[tok.parts_of(tok.toks[i])] = True   # the steps on the way to a longer word
    order = getattr(tok, "reorder", None)
    keep = [i for i in range(c.vocab) if used[i]]
    if order:
        pos = {i: k for k, i in enumerate(order)}
        keep.sort(key=lambda i: (pos.get(i, -1), i))
    new = {o: n for n, o in enumerate(keep)}
    t2 = Tok([tok.toks[i] for i in keep], tok.mode, new.get(tok.bos, -1), -1 if eos_gone else new.get(tok.eos, -1))
    w2 = dict(w); w2["emb"] = w["emb"][keep]
    if "head" in w: w2["head"] = w["head"][keep]
    return dataclasses.replace(c, vocab=len(keep)), w2, t2, np.array([new.get(i, -1) for i in range(c.vocab)], np.int32)
