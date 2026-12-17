"""Loads llama2.c .bin and .safetensors. Never pickle: .pt, .pth, .ckpt and pickle .bin are refused."""
import json, os, struct
import numpy as np
from .model import Cfg, names
from . import tokenizer

MAX_PARAMS = 30_000_000


class Refused(ValueError): pass


def _check(c):
    ok = (1 <= c.vocab <= 200_000 and 8 <= c.dim <= 4096 and 1 <= c.hidden <= 16384 and 1 <= c.layers <= 64
          and 1 <= c.heads <= 64 and 1 <= c.kv <= c.heads and c.heads % c.kv == 0 and c.dim % c.heads == 0 and 8 <= c.seq <= 131072)
    if not ok or (c.arch == "llama" and (c.dim // c.heads) % 2): raise Refused("the model shape is not valid")
    n = sum(int(np.prod(s)) for _, s, _ in names(c))
    if n > MAX_PARAMS: raise Refused(f"the model has {n:,} parameters, the limit is {MAX_PARAMS:,}")
    return n


def llama2c(path, tok_path):
    size = os.path.getsize(path)
    with open(path, "rb") as f:
        head = f.read(28)
        if len(head) < 28 or head[:2] in (b"PK", b"\x80\x02", b"\x80\x03", b"\x80\x04"): raise Refused("this is a pickle file, not a llama2.c file")
        if head[:4] == b"42ka": raise Refused("only the original llama2.c format (version 0) is supported")
        d, h, L, H, kv, V, S = struct.unpack("<7i", head)
        c = Cfg("llama", abs(V), d, h, L, H, kv, S, tied=V > 0)
        _check(c)
        hd = d // H
        w = {}
        def rd(*s):
            n = int(np.prod(s)); b = f.read(4 * n)
            if len(b) != 4 * n: raise Refused("the file is shorter than its header says")
            return np.frombuffer(b, "<f4").reshape(s).astype(np.float32)
        w["emb"] = rd(c.vocab, d)
        n1 = rd(L, d); q = rd(L, H * hd, d); k = rd(L, kv * hd, d); v = rd(L, kv * hd, d); o = rd(L, d, H * hd)
        n2 = rd(L, d); g = rd(L, h, d); dn = rd(L, d, h); up = rd(L, h, d)
        w["norm"] = rd(d); f.seek(S * hd * 4, 1)   # the stored rope table is not needed
        if not c.tied: w["head"] = rd(c.vocab, d)
        if abs(f.tell() - size) > 0: raise Refused("the file size does not match its header")
    for i in range(L):
        for n, t in (("n1", n1), ("q", q), ("k", k), ("v", v), ("o", o), ("n2", n2), ("gate", g), ("down", dn), ("up", up)): w[f"{i}.{n}"] = t[i]
    return c, w, tokenizer.from_llama2c(tok_path, c.vocab)


def _st_read(paths):
    """Own safetensors reader: a JSON header and raw little-endian numbers, nothing executed."""
    T = {"F32": "<f4", "F16": "<f2", "F64": "<f8", "BF16": "<u2"}
    out = {}
    for p in paths:
        size = os.path.getsize(p)
        with open(p, "rb") as f:
            n = struct.unpack("<Q", f.read(8))[0]
            if n > min(size, 50_000_000): raise Refused("this is not a safetensors file")
            try: head = json.loads(f.read(n))
            except Exception: raise Refused("this is not a safetensors file")
            for k, m in head.items():
                if k == "__metadata__" or m["dtype"] not in T: continue
                a, b = m["data_offsets"]
                if not 0 <= a <= b <= size - 8 - n: raise Refused("a tensor points outside the file")
                if b - a > 4 * MAX_PARAMS * 2: raise Refused("a tensor is too large")
                f.seek(8 + n + a)
                x = np.frombuffer(f.read(b - a), T[m["dtype"]])
                if m["dtype"] == "BF16": x = (x.astype(np.uint32) << 16).view(np.float32)
                out[k] = x.astype(np.float32).reshape(m["shape"])
    return out


def safetensors(paths, config, tokenizer_json):
    j = json.loads(config) if isinstance(config, (str, bytes)) else config
    mt = j.get("model_type")
    if mt == "llama":
        if j.get("attention_bias") or j.get("mlp_bias"): raise Refused("Llama models with bias terms are not supported")
        rs = j.get("rope_scaling") or j.get("rope_parameters") or {}
        if rs.get("rope_type", rs.get("type", "default")) != "default": raise Refused("scaled RoPE is not supported")
        if j.get("hidden_act", "silu") != "silu": raise Refused("only the SiLU activation is supported for Llama")
        d, H = j["hidden_size"], j["num_attention_heads"]
        if j.get("head_dim") not in (None, d // H): raise Refused("a custom head size is not supported")
        c = Cfg("llama", j["vocab_size"], d, j["intermediate_size"], j["num_hidden_layers"], H, j.get("num_key_value_heads") or H,
                min(j.get("max_position_embeddings", 2048), 131072), j.get("rms_norm_eps", 1e-6), j.get("rope_theta") or rs.get("rope_theta") or 10000.0, bool(j.get("tie_word_embeddings", False)))
    elif mt == "gpt2":
        d = j["n_embd"]
        a = j.get("activation_function", "gelu_new")
        if a not in ("gelu_new", "gelu", "gelu_pytorch_tanh"): raise Refused(f"activation {a} is not supported")
        if j.get("scale_attn_by_inverse_layer_idx") : raise Refused("layer-scaled attention is not supported")
        c = Cfg("gpt2", j["vocab_size"], d, j.get("n_inner") or 4 * d, j["n_layer"], j["n_head"], j["n_head"], j.get("n_positions", 1024),
                j.get("layer_norm_epsilon", 1e-5), act=1 if a == "gelu" else 0, tied=j.get("tie_word_embeddings", True))
    elif mt == "gpt_neo":
        # GPT-Neo is GPT-2 with three differences: no attention scale, no bias on q, k and v, and local layers that
        # look back window_size tokens. Inside one window a local layer is a normal layer, so we cut the context to it.
        d, H = j["hidden_size"], j["num_heads"]
        a = j.get("activation_function", "gelu_new")
        if a not in ("gelu_new", "gelu", "gelu_pytorch_tanh"): raise Refused(f"activation {a} is not supported")
        kinds = {k for ks, _ in j.get("attention_types") or [] for k in ks} | set(j.get("attention_layers") or [])
        if not kinds <= {"global", "local"}: raise Refused("this attention type is not supported")
        T = j.get("max_position_embeddings", 2048)
        if "local" in kinds: T = min(T, int(j.get("window_size", 256)))
        c = Cfg("gpt2", j["vocab_size"], d, j.get("intermediate_size") or 4 * d, j["num_layers"], H, H, T,
                j.get("layer_norm_epsilon", 1e-5), act=1 if a == "gelu" else 0, tied=j.get("tie_word_embeddings", True))
    else: raise Refused(f"model type {mt!r} is not supported, only llama, gpt2 and gpt_neo")
    _check(c)
    t = _st_read(paths)
    w = {}
    def get(*ks):
        for k in ks:
            if k in t: return t[k]
        raise Refused(f"the tensor {ks[0]} is missing")
    hd = d // c.heads
    if mt == "llama":
        def un(x, h):  # Hugging Face stores rotary pairs apart, we keep them side by side
            return x.reshape(h, 2, hd // 2, x.shape[1]).swapaxes(1, 2).reshape(x.shape)
        w["emb"] = get("model.embed_tokens.weight", "lm_head.weight"); w["norm"] = get("model.norm.weight")
        for i in range(c.layers):
            p = f"model.layers.{i}."
            w[f"{i}.q"] = un(get(p + "self_attn.q_proj.weight"), c.heads); w[f"{i}.k"] = un(get(p + "self_attn.k_proj.weight"), c.kv)
            for a, b in (("v", "self_attn.v_proj"), ("o", "self_attn.o_proj"), ("gate", "mlp.gate_proj"), ("up", "mlp.up_proj"), ("down", "mlp.down_proj"),
                         ("n1", "input_layernorm"), ("n2", "post_attention_layernorm")): w[f"{i}.{a}"] = get(p + b + ".weight")
        if not c.tied: w["head"] = get("lm_head.weight")
    elif mt == "gpt_neo":
        g = lambda k: get("transformer." + k, k)
        w["emb"], w["pos"], w["norm"], w["normb"] = g("wte.weight"), g("wpe.weight")[:c.seq].copy(), g("ln_f.weight"), g("ln_f.bias")
        if not c.tied: w["head"] = get("lm_head.weight")
        for i in range(c.layers):
            p = f"h.{i}."
            for n in "qkv": w[f"{i}.{n}"] = g(p + f"attn.attention.{n}_proj.weight"); w[f"{i}.{n}b"] = np.zeros(d, np.float32)
            w[f"{i}.q"] = w[f"{i}.q"] * np.float32(hd ** 0.5)   # our attention divides by sqrt(head size), GPT-Neo does not
            for n, s in (("o", "attn.attention.out_proj"), ("up", "mlp.c_fc"), ("down", "mlp.c_proj")): w[f"{i}.{n}"] = g(p + s + ".weight"); w[f"{i}.{n}b"] = g(p + s + ".bias")
            for n, s in (("n1", "ln_1"), ("n2", "ln_2")): w[f"{i}.{n}"] = g(p + s + ".weight"); w[f"{i}.{n}b"] = g(p + s + ".bias")
    else:
        g = lambda k: get("transformer." + k, k)
        w["emb"], w["pos"], w["norm"], w["normb"] = g("wte.weight"), g("wpe.weight"), g("ln_f.weight"), g("ln_f.bias")
        if not c.tied: w["head"] = get("lm_head.weight")
        for i in range(c.layers):
            p = f"h.{i}."
            a, ab = g(p + "attn.c_attn.weight").T, g(p + "attn.c_attn.bias")
            for j2, n in enumerate("qkv"): w[f"{i}.{n}"] = a[j2 * d:(j2 + 1) * d].copy(); w[f"{i}.{n}b"] = ab[j2 * d:(j2 + 1) * d].copy()
            for n, s in (("o", "attn.c_proj"), ("up", "mlp.c_fc"), ("down", "mlp.c_proj")): w[f"{i}.{n}"] = g(p + s + ".weight").T.copy(); w[f"{i}.{n}b"] = g(p + s + ".bias")
            for n, s in (("n1", "ln_1"), ("n2", "ln_2")): w[f"{i}.{n}"] = g(p + s + ".weight"); w[f"{i}.{n}b"] = g(p + s + ".bias")
    if not c.tied and np.array_equal(w["head"], w["emb"]): c.tied = True; del w["head"]   # a duplicate
    for n, s, _ in names(c):
        if w[n].shape != tuple(s): raise Refused(f"the tensor {n} has shape {w[n].shape}, expected {s}")
        if not np.isfinite(w[n]).all(): raise Refused(f"the tensor {n} holds values that are not numbers")
    return c, w, tokenizer.from_hf(tokenizer_json, c.vocab, j)
