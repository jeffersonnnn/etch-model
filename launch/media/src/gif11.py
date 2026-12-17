# Builds 11-hugging-face-link.gif from the live pictures in cap/states-11 (states.mjs 11, then cap-hub.mjs). Sheets go up with slow in and slow out. python3 gif11.py
from PIL import Image; from pathlib import Path; import subprocess, tempfile
S = Path(__file__).resolve().parent; D = S / "cap/states-11"; W, H, FPS = 720, 405, 12.5
seq = [("00.png", .45, 0), ("01.png", 1.0, 0), ("02.png", 1.25, 1), ("04.png", 1.2, 1), ("r1.png", 1.95, 1)]  # file, seconds, 1 = a new sheet
im = [Image.open(D / f).convert("RGB").resize((W, H), Image.LANCZOS) for f, _, _ in seq]; e = lambda x: 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
out = Path(tempfile.mkdtemp()); n = 0
for i, (f, sec, new) in enumerate(seq):
    for k in range(round(sec * FPS)):
        t = k / FPS; y = round(H * (1 - e(min(1, (t + .04) / .36)))) if new else 0; fr = Image.new("RGB", (W, H), (20, 34, 127))
        if y: fr.paste(im[i - 1], (0, -round((H - y) * .25)))
        fr.paste(im[i], (0, y)); 
        if y: fr.paste((20, 34, 127), (0, y, W, min(H, y + 3)))
        fr.save(out / f"{n:04d}.png"); n += 1
subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", str(out / "%04d.png"), "-vf", "split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", str(S / "../11-hugging-face-link.gif")], check=True); print(n / FPS, "s", (S / "../11-hugging-face-link.gif").stat().st_size)
