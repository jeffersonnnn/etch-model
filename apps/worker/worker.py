"""The press worker. It shares one folder with the server and needs no network.

It takes one job at a time from queue/, starts the press as a separate process group, copies the progress
lines, and writes one result file. It never reads the model file itself. Only the press does that.

  queue/<seq>-<id>.json   the server writes it      run/<same name>   this worker moves it here
  src/<id>/               the model files           progress/<id>.jsonl, out/<id>.etch, done/<id>.json   this worker writes them
"""
import fcntl, json, math, os, re, shlex, shutil, signal, subprocess, sys, threading, time

SHARED = os.path.abspath(os.environ.get("SHARED_DIR", "/shared"))
CMD = shlex.split(os.environ.get("PRESS_CMD", "python -m etchpress.cli"))
CWD = os.environ.get("PRESS_DIR", "/press")
EXTRA = shlex.split(os.environ.get("PRESS_ARGS", ""))
LIMIT = float(os.environ.get("PRESS_LIMIT_MINUTES", "30")) * 60
MEMORY = float(os.environ.get("PRESS_MEMORY_MB", "2800")) * 1024 * 1024
PASS = ("PATH", "PRESS_DATA", "NUMBA_CACHE_DIR", "OMP_NUM_THREADS", "VIRTUAL_ENV")   # nothing else reaches the press
MAX_LINE, MAX_PROGRESS = 200_000, 1_500_000
DIRS = ("queue", "run", "src", "progress", "out", "done")
NAME = re.compile(r"^\d{10}-([0-9a-f]{32})\.json$")
stopping = threading.Event()
current = {"job": False, "pid": None}


def at(*p): return os.path.join(SHARED, *p)
def log(s): print(time.strftime("%H:%M:%S"), s, flush=True)


def clean(v):
    """JSON has no NaN. Python writes it, and a browser cannot read it."""
    if isinstance(v, float): return v if math.isfinite(v) else None
    if isinstance(v, dict): return {str(k): clean(x) for k, x in v.items()}
    if isinstance(v, list): return [clean(x) for x in v]
    return v


def write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf8") as f:
        json.dump(clean(data), f, allow_nan=False); f.flush(); os.fsync(f.fileno())
    os.replace(tmp, path)


def rss(pgid):
    """Memory of the whole process group in bytes, swap included."""
    n = 0
    if os.path.isdir("/proc/self"):
        for p in os.listdir("/proc"):
            if not p.isdigit(): continue
            try:
                if os.getpgid(int(p)) != pgid: continue
                for line in open(f"/proc/{p}/status"):
                    if line.startswith(("VmRSS:", "VmSwap:")): n += int(line.split()[1]) * 1024
            except (OSError, ValueError): pass
    else:
        for line in subprocess.run(["ps", "-axo", "pgid=,rss="], capture_output=True, text=True).stdout.splitlines():
            a, b = line.split()
            if int(a) == pgid: n += int(b) * 1024
    return n


def kill_group(p):
    """Stops the press and everything that it started."""
    for sig, wait in ((signal.SIGTERM, 3), (signal.SIGKILL, 5)):
        try: os.killpg(p.pid, sig)
        except (ProcessLookupError, PermissionError): pass
        try: p.wait(wait)
        except subprocess.TimeoutExpired: continue
        if sig == signal.SIGTERM: time.sleep(0.1)


def press(job):
    """Runs one job. Returns the result for the server, or None when the worker itself must stop."""
    i = job["id"]; src = at("src", i); out = at("out", i + ".etch"); rep = at("out", i + ".json"); prog = at("progress", i + ".jsonl")
    for f in (out, rep): os.path.exists(f) and os.remove(f)
    open(prog, "w").close()
    model = os.path.join(src, "model.bin") if job["kind"] == "bin" else src
    args = CMD + ["press", "--model", model, "--out", out, "--report", rep, "--minutes", f"{LIMIT / 60 * 0.7:.1f}"]
    if job["kind"] == "bin" and job.get("tokenizer"): args += ["--tokenizer", os.path.join(src, "tokenizer.bin")]
    env = {k: os.environ[k] for k in PASS if k in os.environ}; env.update(HOME="/tmp", LANG="C.UTF-8", PYTHONUNBUFFERED="1", PYTHONDONTWRITEBYTECODE="1")
    p = subprocess.Popen(args + EXTRA, cwd=CWD, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True, close_fds=True)
    current["pid"] = p.pid
    try: open(f"/proc/{p.pid}/oom_score_adj", "w").write("1000")   # when memory ends, the press stops and not this worker
    except OSError: pass
    said = {"refused": None, "done": False}; tail = []

    def read_out():
        size = 0
        with open(prog, "a", encoding="utf8") as f:
            while True:
                line = p.stdout.readline(MAX_LINE)
                if not line: return
                try: j = json.loads(line)
                except ValueError: continue
                if not isinstance(j, dict) or not isinstance(j.get("stage"), str): continue
                if j["stage"] == "refused": said["refused"] = str(j.get("reason", ""))[:300]
                if j["stage"] == "done": said["done"] = True; continue     # the report file holds the same data
                s = json.dumps(clean(j)) + "\n"; size += len(s)
                if size < MAX_PROGRESS: f.write(s); f.flush()

    def read_err():
        while True:
            b = p.stderr.read1(4096)
            if not b: return
            tail.append(b); del tail[:-4]

    readers = [threading.Thread(target=t, daemon=True) for t in (read_out, read_err)]
    for t in readers: t.start()
    end = time.monotonic() + LIMIT; why = None; n = 0
    while p.poll() is None:
        if stopping.is_set(): why = "stop"
        elif time.monotonic() > end: why = "time"
        elif n % 4 == 0 and rss(p.pid) > MEMORY: why = "memory"
        if why: break
        n += 1; time.sleep(0.25)
    kill_group(p)   # also after a normal end, so nothing stays behind
    current["pid"] = None
    for t in readers: t.join(5)
    if why == "stop": return None
    if why == "time": return {"state": "failed", "reason": f"The press did not finish in {LIMIT / 60:g} minutes. Try a smaller model."}
    if why == "memory" or (p.returncode == -signal.SIGKILL): return {"state": "failed", "reason": "The press used too much memory. Try a smaller model."}
    if said["refused"] is not None: return {"state": "refused", "reason": plain(said["refused"])}
    if p.returncode == 0 and said["done"] and os.path.isfile(out) and os.path.getsize(out):
        with open(rep, encoding="utf8") as f: return {"state": "ready", "report": json.loads(f.read(250_000))}
    log(f"job {i}: exit {p.returncode}: " + b"".join(tail).decode("utf8", "replace")[-600:].replace("\n", " | "))
    return {"state": "failed", "reason": "The press could not read this model. Check the files and try again."}


def plain(s):
    """The press gives its reason as a part of a sentence. Make it a full sentence."""
    s = s.strip() or "the press refused this model"
    s = s[0].upper() + s[1:]
    return s if s.endswith((".", "!", "?")) else s + "."


def recover():
    """A job that was running when the worker stopped goes back in the queue, one time only."""
    for f in sorted(os.listdir(at("run"))):
        m = NAME.match(f)
        if not m: continue
        if os.path.exists(at("done", m[1] + ".json")): os.remove(at("run", f)); continue
        try: job = json.load(open(at("run", f), encoding="utf8"))
        except ValueError: job = {"id": m[1], "attempts": 9}
        if job.get("attempts", 0) >= 1:
            write(at("done", m[1] + ".json"), {"state": "failed", "reason": "The press stopped two times on this model. Send it again later."}); os.remove(at("run", f)); log(f"job {m[1]}: stopped two times")
        else:
            job["attempts"] = 1; write(at("run", f), job)
            p = at("progress", m[1] + ".jsonl"); os.path.exists(p) and os.remove(p)
            os.replace(at("run", f), at("queue", f)); log(f"job {m[1]}: back in the queue")


def take():
    """The oldest job in the queue, moved to run/, or None."""
    for f in sorted(os.listdir(at("queue"))):
        m = NAME.match(f)
        if not m: continue
        os.replace(at("queue", f), at("run", f))
        try:
            job = json.load(open(at("run", f), encoding="utf8"))
            if job.get("id") != m[1] or job.get("kind") not in ("bin", "dir"): raise ValueError
        except ValueError:
            os.remove(at("run", f)); log(f"{f}: not a valid job"); continue
        return f, job
    return None


def heartbeat():
    while True:
        try: write(at("worker.json"), {"t": time.time(), "job": current["job"]})
        except OSError as e: log(f"heartbeat: {e}")
        time.sleep(10)


def main():
    os.umask(0o027)
    for d in DIRS: os.makedirs(at(d), exist_ok=True)
    lock = open(at("worker.lock"), "w")
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError: log("another worker runs in this folder"); return 1
    for s in (signal.SIGTERM, signal.SIGINT): signal.signal(s, lambda *_: stopping.set())
    recover(); threading.Thread(target=heartbeat, daemon=True).start(); log("ready")
    while not stopping.is_set():
        t = take()
        if not t: stopping.wait(1); continue
        f, job = t; current["job"] = True; start = time.time(); log(f"job {job['id']}: start")
        try: r = press(job)
        except Exception as e: log(f"job {job['id']}: {type(e).__name__}: {e}"); r = {"state": "failed", "reason": "The press stopped with an error. Try again."}
        current["job"] = False
        if r is None: log(f"job {job['id']}: stopped with the worker"); break   # it stays in run/, see recover()
        write(at("done", job["id"] + ".json"), r); os.remove(at("run", f)); shutil.rmtree(at("src", job["id"]), ignore_errors=True)
        log(f"job {job['id']}: {r['state']} after {time.time() - start:.0f} s")
    return 0


if __name__ == "__main__": sys.exit(main())
