#!/usr/bin/env python3
"""queue.json in posting order, with a check of each file. Copies the batch to the Desktop."""
import json, shutil; from pathlib import Path
B = Path(__file__).resolve().parent.parent; D = Path.home() / "Desktop/etch-a-model-launch-assets/batch3"; A = [
("41", "41-eight-runs.mp4", "Animation: a large number counts from 1 to 8, then a 30.4 MB square shrinks to 3.8 MB. Both squares are true to scale."),
("42", "42-fifteen-links.gif", "Animation: 15 link cards drop in and 14 of them get a stamp that says No. Then 8 small models land in a row, each with a tick."),
("43", "43-no-no-yes.mp4", "Animation: TinyStories-1M gets a big No, another No, and then a Yes. A 48.6 MB circle shrinks to 0.63 MB, true to scale."),
("44", "44-number-two.png", "Two picture frames. Number 1 holds the engraved robin, Small Bird. Number 2 is empty and open."),
("45", "45-too-big.gif", "Animation: a huge block drops on a tiny picture frame twice and bounces away. Then a tiny block jumps in and fits."),
("52", "52-our-own-no.png", "A ticket for our own model with a big No stamped on it. The reason is: word list not readable."),
("46", "46-three-free-things.png", "Three wide bands with one word each: Talk to a model on Bitcoin, Shrink a model of your choice, Read what both versions write. A round label says Free."),
("48", "48-one-click-run.mp4", "Screen recording of etchamodel.xyz/etch: a click on nickypro/tinyllama-15M, the sizes 30.4 MB and 3.8 MB, and the small model that finishes a typed line."),
("49", "49-a-or-b.gif", "Two stories that start with \"Once upon a time\" take turns. Story A is about Timmy and a field of flowers. Story B is about Lily and a box with a new toy."),
("47", "47-the-bird-on-a-phone.mp4", "Animation: the engraved robin writes a story on a phone. Then two squares compare one screenshot of our site, 340,942 bytes, with the whole bird, 94,915 bytes."),
("50", "50-drop-a-link.png", "A very large, empty link field with the words: Drop a link. Below it: 30 million parameters or less."),
("51", "51-the-receipt.png", "A long receipt for Small Bird: 15,633 sats, paid once, block 980,563, 17 December, and no monthly bill.")]
q = []; (D / "media").mkdir(parents=True, exist_ok=True); lim = dict(gif=15, mp4=10, png=5)
for n, m, alt in A:
    f = B / "media" / m; t = (B / f"queue/{n}.txt").read_text(); x = len(t) + t.count("https://") * 0; ok = f.exists() and f.stat().st_size / 1e6 < lim[m[-3:]]
    print(n, m, f"{f.stat().st_size/1e6:.2f} MB" if f.exists() else "missing", "OK" if ok else "NOT", len(alt)); q.append(dict(n=n, textFile=f"launch/batch3/queue/{n}.txt", media=f"launch/batch3/media/{m}", altText=alt, kind="short"))
    if ok: shutil.copy(f, D / "media")
(B / "queue.json").write_text(json.dumps(q, indent=1, ensure_ascii=False) + "\n"); shutil.copy(B / "queue.json", D); shutil.copytree(B / "queue", D / "queue", dirs_exist_ok=True)
