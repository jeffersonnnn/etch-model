#!/usr/bin/env python3
"""Batch 2: writes queue/NN.txt and queue.json from the texts below and checks them. **x** is a bold heading."""
import json, re, shutil, subprocess, sys; from pathlib import Path
B = Path(__file__).resolve().parent.parent; CHECK = Path.home() / ".claude/skills/launch-once/web-copy/check.py"
KEEP = re.compile(r"(https?://\S+|\$ETCH|\S*etchamodel\.xyz\S*|[0-9][\w,.%-]*)")
def style(s): return "".join(p if i % 2 else "".join(chr(0x1D5D4 + ord(c) - 65) if "A" <= c <= "Z" else chr(0x1D5EE + ord(c) - 97) if "a" <= c <= "z" else c for c in p) for i, p in enumerate(KEEP.split(s)))
P = {}
def post(n, kind, media, alt, text): P[n] = dict(kind=kind, media=media, alt=alt, text=text.strip())
PIECE = "19d62744adf289ae04df98dba80e79baf9359dcc8398e9838540ba60defeecaa"; LIST = "1caaf9b4a706375f7c031121f32fa7aeab15224fbca88448d972e8683c6a5a63"; MINT = "jYLKSZvgMKXaYhBjdEwmierdcCd76eAg2UExt6jpump"; PAGE = "https://ordinals.com/content/f179b9eae0ff7bec6dc1bf55aa664d502f1ed382492de766ea85a20c76f273cai0"

exec((Path(__file__).parent / "texts.py").read_text())

def xlen(t): return len(re.sub(r"https?://\S+|(?<!\S)etchamodel\.xyz\S*", "x" * 23, t)) + sum(ord(c) > 0xFFFF for c in t)
bad = 0; q = []; (B / "queue").mkdir(exist_ok=True)
for n in sorted(P):
    p = P[n]; u = re.sub(r"\*\*(.+?)\*\*", lambda m: style(m[1]), p["text"]); f = B / f"queue/{n}.txt"; f.write_text(u + "\n"); g = B / "src/.plain.txt"; res = []
    for body in (u, p["text"].replace("**", ""), p["alt"]): g.write_text(body + "\n"); r = subprocess.run([sys.executable, CHECK, g], capture_output=True, text=True); res += [l for l in r.stdout.splitlines() if l.startswith(("FAIL ", "     ")) and r.returncode]
    g.unlink(); hit = re.findall(r"testnet|—|–|\bBrok\b|Tetsuo|Etchy|\*|`|\bNEED\b|first AI|\b(?:hours?|minutes?|days?|weeks?)\b", re.sub(r'"[^"]*"', "", u + " " + p["alt"])); m = B / "media" / p["media"]; size = m.stat().st_size / 1e6 if m.exists() else 0; lim = {"gif": 15, "mp4": 10, "png": 5}[p["media"][-3:]]
    ok = not res and not hit and 0 < size < lim and (xlen(u) < 280 if p["kind"] == "short" else 880 <= len(p["text"]) <= 1500); bad |= not ok
    print(n, "OK " if ok else "NOT", p["kind"], len(p["text"]), "x:", xlen(u), p["media"], f"{size:.2f} MB", hit, *res, sep="  ")
    q.append(dict(n=str(n), textFile=f"launch/batch2/queue/{n}.txt", media=f"launch/batch2/media/{p['media']}", altText=p["alt"], kind=p["kind"]))
(B / "queue.json").write_text(json.dumps(q, indent=1, ensure_ascii=False) + "\n")
if "--copy" in sys.argv and not bad:
    D = Path.home() / "Desktop/etch-a-model-launch-assets/batch2"; D.mkdir(parents=True, exist_ok=True); shutil.copy(B / "queue.json", D)
    for d in ("queue", "media"): shutil.copytree(B / d, D / d, dirs_exist_ok=True)
sys.exit(bad)
