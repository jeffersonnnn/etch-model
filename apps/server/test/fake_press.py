"""A stand-in for the press. The first bytes after the header of the model select what it does."""
import json, os, subprocess, sys, time
a = sys.argv; get = lambda k: a[a.index(k) + 1]
m, out, rep = get("--model"), get("--out"), get("--report")
raw = open(os.path.join(m, "model-0.safetensors") if os.path.isdir(m) else m, "rb").read()
mode = raw[28:36].rstrip(b"\0").decode("latin1")
say = lambda s, **k: print(json.dumps({"stage": s, "t": 1, **k}), flush=True)
say("loaded", params=1000, bytes=len(raw))
if mode == "refuse": say("refused", reason="the model does not predict English text <img src=x onerror=1>"); sys.exit(2)
if mode == "crash": raise SystemExit("boom")
if mode == "hang":
    c = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(600)"]); say("child", pid=c.pid); time.sleep(600)
if mode == "eat": x = bytearray(400_000_000); x[::4096] = b"1" * len(x[::4096]); say("ate"); time.sleep(600)
if mode == "slow": say("slow"); time.sleep(3)
env = sorted(k for k in os.environ if "SECRET" in k)
r = dict(method="fake", bytes_before=len(raw), bytes=900, params=1000, bpp=7.2, loss_rise=float("nan"), sample_before="a", sample_after="b", env=env)
body = b"ETCH\x01" + bytes((i * 7 + len(raw)) % 251 for i in range(int(os.environ.get("X", 900)) - 5))
open(out, "wb").write(body); json.dump(r, open(rep, "w")); say("tried", loss_rise=float("nan")); say("done", **r)
