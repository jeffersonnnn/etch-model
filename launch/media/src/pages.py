# Writes motion/03.html, 10.html and 20.html. The pictures are crops of the live captures (760 css px wide, 2x). python3 pages.py
from pathlib import Path
S = Path(__file__).resolve().parent / "motion"
def crop(id, img, x, y, w, h, left, top, k, extra="", cls="", W=760): return f'<div class="crop {cls}" id="{id}" style="left:{left}px;top:{top}px;width:{w*k:.1f}px;height:{h*k:.1f}px;{extra}"><img src="assets/cap/{img}.png" alt="" style="left:{-x*k:.1f}px;top:{-y*k:.1f}px;width:{W*k:.1f}px"></div>'
def clip(id, a, d, inner, tr=2): return f'<div class="clip lay" id="{id}" data-start="{a}" data-duration="{d}" data-track-index="{tr}">{inner}</div>'
def cap(id, a, d, t): return f'<div class="cap clip" id="{id}" data-start="{a}" data-duration="{d}" data-track-index="1">{t}</div>'
CUR = '<path d="M3 2v29l7.500-6.500 5 12 6-2.600-5-11.700h10z" fill="#ff5a1c" stroke="#fff1f1" stroke-width="2.600" stroke-linejoin="round"/>'
cur = lambda id: f'<svg class="cur" id="{id}" viewBox="0 0 32 40" style="left:0;top:0;opacity:0">{CUR}</svg>'
def page(name, title, w, h, dur, body, js, tag, css=""):
    (S / f"{name}.html").write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{title}</title><link rel="stylesheet" href="kit.css"><link rel="stylesheet" href="common.css"><style>html,body,#main{{width:{w}px;height:{h}px;overflow:hidden}}.lay{{position:absolute;inset:0}}{css}</style><script src="assets/gsap.min.js"></script></head><body>
<div id="main" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="{w}" data-height="{h}" data-fps="30"><canvas id="bg"></canvas>
{body}
<div class="brandb" style="bottom:36px"><img src="assets/mark.svg" alt="">Etch a Model</div><div class="tag" style="bottom:48px">{tag}</div></div>
<script src="kit.js"></script><script src="vars.js"></script><script src="common.js"></script><script>
// a card falls, gets flat on the floor, and rings. The box under it gives a little
const land = (id, t, y, w = 1) => {{ tl.to(id, {{ y, duration: .34 * w, ease: "power2.in" }}, t - .34 * w); tl.to(id, {{ scaleY: 1.1, scaleX: .95, duration: .2 * w, ease: "power1.in" }}, t - .22 * w); tl.to(id, {{ scaleY: 1 - .16 * w, scaleX: 1 + .1 * w, duration: .07, ease: "power2.out" }}, t); tl.to(id, {{ scaleY: 1, scaleX: 1, duration: .55, ease: "elastic.out(1.1,.45)" }}, t + .08); }};
const dip = (id, t, d) => {{ tl.to(id, {{ y: d, duration: .07, ease: "power2.out" }}, t); tl.to(id, {{ y: 0, duration: .6, ease: "elastic.out(1,.4)" }}, t + .08); }};
const sink = (id, t, y) => {{ tl.to(id, {{ y: "-=26", duration: .22, ease: "sine.out" }}, t); tl.to(id, {{ y, duration: .42, ease: "power3.in" }}, t + .22); }};
const pop = (id, t, d = 70) => tl.fromTo(id, {{ y: d, opacity: 0 }}, {{ y: 0, opacity: 1, duration: .5, ease: "back.out(1.4)" }}, t);
const press = (id, t) => {{ tl.to(id, {{ scaleY: .9, scaleX: .985, duration: .08, ease: "power2.in" }}, t); tl.to(id, {{ scaleY: 1, scaleX: 1, duration: .4, ease: "elastic.out(1.1,.45)" }}, t + .08); }};
{js}
begin();
</script></body></html>''')
file = lambda id, t, left, top, w=300, h=190, f=36: f'<div class="file" id="{id}" style="left:{left}px;top:{top}px;width:{w}px;height:{h}px;font-size:{f}px;transform-origin:50% 100%">{t}</div>'
BOX = crop("box", "etch-empty", 22, 351, 716, 316, 63, 548, 1.333, "border-bottom:3px solid var(--b)")
# ---- 20: the box and the refusal come from the mainnet site (cap-box.mjs)
BOX20 = crop("box", "main-empty", 22, 289, 716, 316, 63, 548, 1.333, "border-bottom:3px solid var(--b)")
page("20", "What fits", 1080, 1080, 16.2, "\n".join([
  cap("c1", 0, 4.9, "Llama and GPT-2<br>types"), cap("c2", 4.9, 5.2, "A .pt file can hold<br>code, so it stays out"), cap("c3", 10.1, 3, "Up to 30 million<br>parameters"), cap("c4", 13.1, 3.1, "Public and<br>permanent"),
  file("f1", "llama2.c .bin", 390, 358), file("f2", ".safetensors", 350, 328, 380, 220, 44), BOX20,
  file("f3", "model.pt", 390, 358), '<div id="no"><div id="noin">' + crop("nop", "main-pt", 43, 835.6, 645, 72, 24, 22, 1.4) + '</div></div>',
  '<div id="line"></div>', '<p id="perm">What you write stays on the chain. Nobody can edit it later, and anyone can read it.</p>', '<p id="site" class="disp"></p>']), '''
say("#c1", 0, 4.9); say("#c2", 5.0, 10.1); say("#c3", 10.2, 13.1); say("#c4", 13.2);
gsap.set("#f1", { y: -60, rotation: -4 }); gsap.set("#f2", { y: -760 }); gsap.set("#f3", { y: -760 }); gsap.set("#no", { opacity: 0 });
tl.to("#f1", { y: -84, duration: .3, ease: "sine.out" }, .1); tl.to("#f1", { rotation: 0, duration: .3, ease: "power2.in" }, .4); land("#f1", .78, 0, .8); dip("#box", .78, 5); sink("#f1", 1.5, 420); tl.set("#f1", { opacity: 0 }, 2.15);
land("#f2", 2.9, 0, 1.35); dip("#box", 2.9, 16); sink("#f2", 3.8, 420); tl.set("#f2", { opacity: 0 }, 4.45);
land("#f3", 5.75, 0, .9); dip("#box", 5.75, 8);
// the box throws the .pt card back: up on an arc, with a turn, and out of the frame
tl.to("#f3", { x: 900, duration: .95, ease: "none" }, 5.95); tl.to("#f3", { y: -210, duration: .42, ease: "power2.out" }, 5.95); tl.to("#f3", { y: 260, duration: .53, ease: "power2.in" }, 6.37); tl.to("#f3", { rotation: 210, duration: .95, ease: "none" }, 5.95);
tl.fromTo("#no", { opacity: 0, scaleY: .2, scaleX: .9 }, { opacity: 1, scaleY: 1, scaleX: 1, duration: .42, ease: "back.out(1.6)" }, 6.6); tl.to("#no", { y: -30, opacity: 0, duration: .2, ease: "power2.in" }, 9.85);
tl.to("#box", { y: -110, scale: 1.04, duration: .7, ease: "power3.inOut" }, 10.15); tl.fromTo("#line", { scaleX: 0 }, { scaleX: 1, duration: .6, ease: "power3.inOut" }, 10.9); tl.to("#line", { opacity: 0, duration: .15 }, 12.95);
tl.to("#box", { y: 0, scale: 1, duration: .6, ease: "power3.inOut" }, 12.95); pop("#perm", 13.75, 40);
if (window.VARS?.site) { $("#site").textContent = VARS.site + "/etch"; pop("#site", 14.2, 30); }
gsap.set("#perm", { opacity: 0 });''', "From etchamodel.xyz", '''#no{position:absolute;left:64px;top:330px;width:952px;height:146px;background:var(--f);border:3px solid var(--o);transform-origin:50% 0}#line{position:absolute;left:76px;top:852px;width:582px;height:7px;background:var(--o);transform-origin:0 50%;transform:scaleX(0)}#perm{position:absolute;left:66px;top:262px;width:900px;font-size:38px;line-height:1.4}#site{position:absolute;left:66px;top:430px;font-size:54px;color:var(--od);opacity:0}''')
# ---- 03
ST = [(355, 50), (405, 50), (455, 50), (505, 50), (555, 66)]
steps = "".join(crop(f"st{i}", "main/ready", 20, y, 620, h, 64, 290 + i * 118, 1.53, "mix-blend-mode:darken") for i, (y, h) in enumerate(ST))
tries = "".join(crop(f"tr{i:02d}", f"main/try-{n}", 0, 0, 714, 545, 64, 232, 1.333, "opacity:0" if i else "", "tr", 714.4) for i, n in enumerate(["ready", "00", "01", "02", "03", "04", "05"]))
page("03", "Upload a model", 1080, 1080, 22.4, "\n".join([
  cap("c1", 0, 4.6, "Drop all the<br>files at once"), cap("c2", 4.6, 6.2, "The press finds<br>what matters"), cap("c3", 10.8, 5.4, "30,389,560 bytes<br>to 3,812,400"), cap("c4", 16.2, 6.2, "Try it before you pay"),
  clip("s1", 0, 4.6, file("f1", "model .safetensors", 350, 328, 380, 220, 44) + file("f2", "config .json", 390, 358) + file("f3", "tokenizer .json", 390, 358) + BOX20),
  clip("s2", 4.6, 6.2, steps),
  clip("s3", 10.8, 5.4, '<div id="ghost"></div><div class="crop" id="sa" style="left:64px;top:330px;width:560px;height:560px;transform-origin:0 100%"><img src="assets/cap/main/el-sizes.png" alt="" style="left:-1.2px;top:-1px;width:1088px"></div><div class="crop" id="sb" style="left:64px;top:691.7px;width:198.3px;height:198.3px"><img src="assets/cap/main/el-sizes.png" alt="" style="left:-595.5px;top:-362.2px;width:1088px"></div><div id="n1" class="num">30,389,560<br>bytes</div><div id="n2" class="num">3,812,400<br>bytes</div><div id="n3">8.0 times smaller</div>'),
  clip("s4", 16.2, 6.2, '<div id="tw">' + tries + '</div>' + cur("cu"))]), '''
say("#c1", 0, 4.6); say("#c2", 4.7, 10.8); say("#c3", 10.9, 16.2); say("#c4", 16.3);
gsap.set("#f1", { y: -70, rotation: 5 }); gsap.set("#f2,#f3", { y: -760 });
tl.to("#f1", { y: -96, duration: .32, ease: "sine.out" }, .15); tl.to("#f1", { rotation: 0, duration: .32, ease: "power2.in" }, .45); land("#f1", .86, 0, 1); dip("#box", .86, 10); sink("#f1", 1.25, 430); tl.set("#f1", { opacity: 0 }, 1.9); land("#f2", 2.05, 0, .8); dip("#box", 2.05, 5); sink("#f2", 2.4, 430); tl.set("#f2", { opacity: 0 }, 3.05); land("#f3", 3.0, 0, .8); dip("#box", 3.0, 5); sink("#f3", 3.4, 430); tl.set("#f3", { opacity: 0 }, 4.05);
tl.to("#s1", { y: -60, opacity: 0, duration: .24, ease: "power2.in" }, 4.35);
for (let i = 0; i < 5; i++) { tl.fromTo("#st" + i, { x: -90, opacity: 0, scaleX: 1.06 }, { x: 0, opacity: 1, scaleX: 1, duration: .5, ease: "back.out(1.5)", transformOrigin: "0% 50%" }, 4.95 + i * .68); tl.to("#st" + i, { x: 60, opacity: 0, duration: .2, ease: "power2.in" }, 10.5 + i * .03); }
// the large square is heavy: it falls slowly, the number follows, then it pulls back before it gets small
gsap.set("#sb,#ghost,#n2,#n3", { opacity: 0 }); tl.fromTo("#sa", { y: -900 }, { y: 0, duration: .5, ease: "power2.in" }, 10.85); tl.to("#sa", { scaleY: .94, scaleX: 1.03, duration: .08, ease: "power2.out" }, 11.35); tl.to("#sa", { scaleY: 1, scaleX: 1, duration: .6, ease: "elastic.out(1,.45)" }, 11.43);
tl.fromTo("#n1", { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: "back.out(1.6)" }, 11.5);
tl.to("#sa", { scale: 1.035, duration: .3, ease: "sine.out" }, 12.75); tl.set("#ghost", { opacity: 1 }, 13.05); tl.to("#sa", { scale: .3541, duration: .5, ease: "power3.in" }, 13.05); tl.set("#sb", { opacity: 1 }, 13.55); tl.set("#sa", { opacity: 0 }, 13.55); tl.fromTo("#sb", { scaleX: 1.16, scaleY: .84, transformOrigin: "0% 100%" }, { scaleX: 1, scaleY: 1, duration: .7, ease: "elastic.out(1.1,.4)" }, 13.55);
tl.to("#n1", { y: -110, scale: .6, opacity: .75, transformOrigin: "0% 0%", duration: .45, ease: "power3.inOut" }, 13.1); tl.fromTo("#n2", { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "back.out(1.8)" }, 13.62); tl.fromTo("#n3", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: "power3.out" }, 13.85); tl.to("#s3", { y: -60, opacity: 0, duration: .22, ease: "power2.in" }, 15.97);
// the run: the captured frames, in their real order
tl.fromTo("#tw", { y: 900 }, { y: 0, duration: .7, ease: "back.out(1.1)" }, 16.25); click("#cu", 200, 540, 17.9); tl.set("#tr01", { opacity: 1 }, 18.05); tl.set("#tr00", { opacity: 0 }, 18.05);
[2, 3, 4, 5, 6].forEach((n, i) => { tl.set("#tr0" + n, { opacity: 1 }, 18.55 + i * .5); tl.set("#tr0" + (n - 1), { opacity: 0 }, 18.55 + i * .5); });''', "tinyllama-15M on etchamodel.xyz", '''.num{position:absolute;left:668px;top:520px;font:400 62px/1.12 Chonburi}#n2{left:668px;top:560px;font-size:72px}#n1{top:470px}#n3{position:absolute;left:670px;top:742px;font-size:36px;font-weight:700;color:var(--od)}#ghost{position:absolute;left:64px;top:330px;width:560px;height:560px;border:3px dashed var(--b)}''')
# ---- 10
page("10", "Recovery file", 1080, 1350, 21.6, "\n".join([
  cap("c1", 0, 4.3, "Your browser<br>makes the key"), cap("c2", 4.3, 5.6, "Save the file"), cap("c3", 9.9, 6.1, "Prove that<br>you have it"), cap("c4", 16, 5.6, "Finish, or take coins<br>back, with the file"),
  clip("s1", 0, 4.3, '<div id="p1" style="position:absolute;left:84px;top:310px;width:912px;height:690px"><div style="position:absolute;left:828px;top:9px;width:40px;height:664px;background:var(--f)"></div>' + crop("p1c", "main-price", 85, 58, 592, 488, 0, 0, 1.4, W=1280) + "</div>" + crop("b1", "price", 22, 4358, 716, 52, 63, 1070, 1.333) + cur("k1")),
  clip("s2", 4.3, 11.7, crop("p2", "file", 22, 376, 716, 358, 63, 300, 1.333) + crop("b2", "file", 43, 602, 675, 60, 91, 601.3, 1.333) + crop("p3", "file2", 22, 376, 716, 536, 63, 300, 1.333, "opacity:0") + '<div id="stub"><b>Recovery file</b><span>The key and the job, in one file</span><i></i></div>' + cur("k2") + '<div id="payw">' + crop("pay1", "main-pay", 88, 63, 710, 118, 0, 0, 1.333, W=1280) + crop("pay2", "main-pay", 398, 194, 400, 92, 4, 170, 1.333, W=1280) + '</div>'),
  clip("s4", 16, 5.6, '<div id="p5" class="lay">' + crop("p5a", "recover", 22, 230, 716, 180, 63, 330, 1.333, "mix-blend-mode:darken") + crop("p5b", "recover", 22, 420, 716, 144, 63, 583, 1.333) + "</div>" + '<div id="stub2"><b>Recovery file</b><span>The key and the job, in one file</span><i></i></div>')]), '''
say("#c1", 0, 4.3); say("#c2", 4.45, 9.9); say("#c3", 10.0, 16); say("#c4", 16.1);
click("#k1", 540, 1100, 2.1); press("#b1", 2.1); tl.to("#p1", { y: -50, opacity: 0, duration: .25, ease: "power2.in" }, 3.2); tl.to("#b1", { scaleX: 1.04, scaleY: 1.04, duration: .18, ease: "sine.out" }, 3.2); tl.to("#b1", { y: -300, opacity: 0, duration: .4, ease: "power3.in" }, 3.75);
tl.fromTo("#p2,#b2", { y: 1000 }, { y: 0, duration: .75, ease: "back.out(1.05)" }, 4.35); click("#k2", 540, 636, 6.6); press("#b2", 6.6); tl.set("#p3", { opacity: 1 }, 6.95); tl.set("#b2,#p2", { opacity: 0 }, 6.95);
// the stub tears off under the button: it pulls, then it comes free and swings
gsap.set("#stub", { opacity: 0 }); tl.set("#stub", { opacity: 1 }, 6.95); tl.fromTo("#stub", { y: -90, scaleY: .3, rotation: 0 }, { y: 0, scaleY: 1.08, duration: .42, ease: "power3.out" }, 6.95); tl.to("#stub", { scaleY: 1, duration: .25, ease: "back.out(3)" }, 7.37); tl.to("#stub", { y: 226, rotation: 5, duration: .5, ease: "power2.in" }, 7.75); tl.to("#stub", { scaleY: .9, scaleX: 1.05, duration: .07 }, 8.25); tl.to("#stub", { scaleY: 1, scaleX: 1, rotation: -2, duration: .7, ease: "elastic.out(1.1,.4)" }, 8.32);
// the same file goes back into the check box on an arc
tl.to("#stub", { y: 250, duration: .25, ease: "sine.out" }, 10.75); tl.to("#stub", { y: -40, duration: .6, ease: "power2.inOut" }, 11); tl.to("#stub", { x: -150, duration: .3, ease: "sine.out" }, 11); tl.to("#stub", { x: 0, duration: .3, ease: "sine.in" }, 11.3); tl.to("#stub", { rotation: 0, scale: .62, duration: .6, ease: "power2.inOut" }, 11); tl.to("#stub", { scaleY: .5, scaleX: .7, duration: .08 }, 11.6); tl.to("#stub", { scale: .62, duration: .4, ease: "elastic.out(1,.5)" }, 11.68);
tl.to("#p3,#stub", { y: "-=40", opacity: 0, duration: .25, ease: "power2.in", stagger: 0 }, 12.6); tl.fromTo("#payw", { y: 900, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "back.out(1.2)" }, 12.75); tl.to("#payw", { y: -50, opacity: 0, duration: .22, ease: "power2.in" }, 15.76);
tl.fromTo("#p5", { y: 900 }, { y: 0, duration: .7, ease: "back.out(1.1)" }, 16.1); tl.fromTo("#stub2", { y: 700, x: 180, rotation: 14 }, { y: 0, duration: .8, ease: "back.out(1.2)" }, 17.5); tl.to("#stub2", { x: 0, duration: .8, ease: "sine.inOut" }, 17.5); tl.to("#stub2", { rotation: -2, duration: 1, ease: "back.out(2)" }, 17.5);''', "etchamodel.xyz, 17 December, 0.4 sat/vB", '''#stub,#stub2{position:absolute;left:220px;top:800px;width:640px;height:190px;background:var(--o);color:var(--b);border:3px solid var(--b);padding:38px 44px;transform-origin:50% 0}#stub b,#stub2 b{display:block;font:400 48px/1.1 Chonburi}#stub span,#stub2 span{display:block;font-size:30px;font-weight:700;margin-top:14px}#stub i,#stub2 i{position:absolute;left:10px;right:10px;top:8px;border-top:5px dotted var(--b)}#stub2{top:850px}#payw{position:absolute;left:63px;top:470px;width:954.6px;height:306px;border:3px solid var(--b);background:var(--f)}''')

# ---- 05: the real boxes of Small Bird. The order of the fills is an animation, and the tag says so
BX = [(40.4, 64, "Piece 1", "94,915 bytes"), (190.4, 391, "The list", "526 bytes"), (340.4, 718, "The page", "HTML")]
page("05", "One box for each piece", 1080, 1080, 7.2, "\n".join([cap("c1", 0, 4.3, "One box for<br>each piece"), cap("c2", 4.3, 2.9, "Three boxes,<br>one block")] + [
  crop(f"l{i}", "main/boxes", x, 674, 132, 24, L, 400, 2.25) + f'<div class="slot" style="left:{L}px"></div>' + crop(f"b{i}", "main/boxes", x, 699.4, 132.4, 132.4, L, 462, 2.25, "transform-origin:50% 100%") + crop(f"k{i}", "main/boxes", x, 837, 132, 23, L, 776, 2.25) + f'<div class="slip" id="s{i}" style="left:{L + 24}px"><b>{n}</b><span>{t}</span></div>' for i, (x, L, n, t) in enumerate(BX)]), '''
say("#c1", 0, 4.3); say("#c2", 4.4);
[0, 1, 2].forEach(i => { const t = 1 + i * 1.15, s = "#s" + i; gsap.set("#b" + i, { scaleY: 0 }); gsap.set("#k" + i, { opacity: 0 }); gsap.set(s, { y: -800, rotation: i % 2 ? 7 : -7 });
  land(s, t, 0, .9); tl.to(s, { rotation: 0, duration: .3, ease: "power2.in" }, t - .3); tl.to(s, { y: -24, duration: .16, ease: "sine.out" }, t + .4); tl.to(s, { y: 120, scaleY: .05, opacity: 0, duration: .24, ease: "power3.in" }, t + .56);
  tl.to("#b" + i, { scaleY: 1, duration: .45, ease: "back.out(1.05)" }, t + .68); pop("#k" + i, 4.5 + i * .09, 34); gsap.set("#k" + i, { opacity: 0 }); });''', "Animation of a real job", '''.slot{position:absolute;top:462px;width:298px;height:298px;border:3px dashed var(--b)}.slip{position:absolute;top:530px;width:250px;height:160px;background:var(--o);border:3px solid var(--b);padding:30px 20px;text-align:center;transform-origin:50% 100%}.slip b{display:block;font:400 38px/1.1 Chonburi}.slip span{display:block;font-size:27px;font-weight:700;margin-top:12px}''')
