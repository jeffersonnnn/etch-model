#!/usr/bin/env python3
"""Build launch/queue from posts.md. python3 launch/queue.py 17 01 ...
The X native text is the source. This makes the Unicode text again, checks it, and adds the post to queue.json."""
import json, re, shutil, subprocess, sys; from pathlib import Path
L = Path(__file__).resolve().parent; P = L / "posts.md"; D = Path.home() / "Desktop/etch-a-model-launch-assets"; CHECK = Path.home() / ".claude/skills/launch-once/web-copy/check.py"
KEEP = re.compile(r"(https?://\S+|\$ETCH|\S*etchamodel\.xyz\S*|[0-9][\w,.%-]*)")
def style(s, up, lo): return "".join(p if i % 2 else "".join(chr(up + ord(c) - 65) if "A" <= c <= "Z" else chr(lo + ord(c) - 97) if "a" <= c <= "z" else c for c in p) for i, p in enumerate(KEEP.split(s)))
def uni(t): t = re.sub(r"\*\*(.+?)\*\*", lambda m: style(m[1], 0x1D5D4, 0x1D5EE), t); return re.sub(r"(?m)^\*(.+?)\*$", lambda m: style(m[1], 0x1D608, 0x1D622), t)
bad = 0
for n in sys.argv[1:]:
    md = P.read_text(); m = re.search(rf"## Post {n}\n.*?(?=\n## |\Z)", md, re.S); s = m[0]; nat = re.search(r"### X native\n\n```text\n(.*?)\n```", s, re.S)[1]; u = uni(nat)
    s2 = re.sub(r"(### Unicode copy-ready\n\n```text\n).*?(\n```)", lambda k: k[1] + u + k[2], s, flags=re.S); P.write_text(md.replace(s, s2))
    f = L / f"queue/{n}.txt"; f.write_text(u + "\n"); r = subprocess.run([sys.executable, CHECK, f], capture_output=True, text=True); media = re.search(r"\| Media \| `launch/(.+?)`", s)[1]; alt = re.search(r"\| Alt text \| (.+?) \|\n", s)[1]
    hit = re.findall(r"testnet|test network|127,709|43,19\d|12,053|155,946|not live|coming soon|—|\bBrok\b|Tetsuo|Etchy|\*", u + alt); ok = r.returncode == 0 and not hit and (L / media).exists(); print(n, "OK" if ok else "NOT READY", len(u), media, round((L / media).stat().st_size / 1e6, 2) if (L / media).exists() else "NO MEDIA", hit, "" if not r.returncode else r.stdout)
    if not ok: bad = 1; continue
    q = L / "queue.json"; a = json.loads(q.read_text()) if q.exists() else []; e = dict(n=n, textFile=f"launch/queue/{n}.txt", media=f"launch/{media}", altText=alt); i = next((i for i, x in enumerate(a) if x["n"] == n), None)
    if i is None: a.append(e)
    else: a[i] = e
    (D / "posts/queue").mkdir(parents=True, exist_ok=True); shutil.copy(f, D / "posts/queue"); shutil.copy(L / media, D / "post-media"); q.write_text(json.dumps(a, indent=1, ensure_ascii=False) + "\n"); shutil.copy(q, D / "posts/queue/queue.json")
sys.exit(bad)
