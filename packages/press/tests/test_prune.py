import numpy as np
from etchpress.tokenizer import Tok
from etchpress.prune import vocab
from etchpress.model import Cfg

def test_a_word_survives_when_its_parts_are_never_used_alone():
    t = Tok([bytes([i]) for i in range(256)] + [b"th", b"the", b" the", b"zz"], 1, -1, -1)
    ids = t.encode("the the"); c = Cfg("gpt2", 260, 8, 8, 1, 1, 1, 8)
    c2, w2, t2, m = vocab(c, {"emb": np.zeros((260, 8))}, t, np.array(ids))
    assert t2.encode("the the") == [m[i] for i in ids] and b"zz" not in t2.rank
