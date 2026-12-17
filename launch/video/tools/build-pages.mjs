// Writes film/ (1920x1080) and film-tall/ (1080x1350). The words of the film are here and in film/words.js.
import fs from "node:fs"; const T0 = .7, DUR = 30.9;
const page = (W, H) => { const tall = H > W, clip = (id, a, b, inner, extra = "") => `<div id="${id}" class="clip cap" data-start="${Math.max(0, a - T0).toFixed(2)}" data-duration="${(Math.min(b - T0, DUR) - Math.max(0, a - T0)).toFixed(2)}" data-track-index="${extra || 2}">${inner}</div>`;
return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${W}, height=${H}"><title>Etch a Model</title>
<style>
@font-face{font-family:Chonburi;src:url("assets/fonts/chonburi-400.woff2") format("woff2");font-weight:400}
@font-face{font-family:"Libre Franklin";src:url("assets/fonts/libre-franklin-500.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Libre Franklin";src:url("assets/fonts/libre-franklin-700.woff2") format("woff2");font-weight:700}
*{box-sizing:border-box;margin:0}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#14227f}
#main{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#14227f;font:500 30px/1.35 "Libre Franklin",sans-serif;color:#14227f}
#page{position:absolute;inset:0;transform-origin:50% 50%}canvas{position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:block}
.cap{position:absolute;inset:0;pointer-events:none}.cap>*{position:absolute}h1,h2,.url,.story{font-family:Chonburi,serif;font-weight:400}
.ln{display:block;white-space:nowrap}.m{display:inline-block;overflow:hidden;padding:.12em .04em .24em;margin:-.12em -.04em -.24em;vertical-align:top}.w,.sw{display:inline-block}
.side{left:${tall ? 70 : 1010}px;width:${tall ? 940 : 850}px}
#c1 h2{top:${tall ? 66 : 190}px;font-size:${tall ? 104 : 112}px;line-height:1.12}#c1 .tag{top:${tall ? 322 : 478}px;font-weight:700;font-size:30px}#c1 .story{top:${tall ? 372 : 548}px;font-size:${tall ? 42 : 54}px;line-height:1.36}
#c2 .card{left:${tall ? 60 : 100}px;bottom:${tall ? 70 : 90}px;width:${tall ? 960 : 1130}px;height:${tall ? 264 : 262}px;background:#14227f}#c2 .in{left:${tall ? 108 : 152}px;bottom:${tall ? 70 : 90}px;width:${tall ? 880 : 1040}px;height:${tall ? 264 : 262}px;color:#f5ccd0;padding-top:46px}#c2 h2{font-size:${tall ? 78 : 92}px;line-height:1.15}#c2 p{font-size:34px;margin-top:14px}
#c3 h2,#c5 h2,#c5b h2{top:${tall ? 66 : 130}px;font-size:${tall ? 78 : 88}px;line-height:1.14}#c3 h2{top:${tall ? 120 : 400}px;font-size:${tall ? 108 : 122}px}
#c4 h2{left:${tall ? 70 : 100}px;top:${tall ? 66 : 88}px;font-size:${tall ? 78 : 78}px;line-height:1.14;color:#f5ccd0}
#slot{left:0;top:0;width:100%;height:${tall ? 372 : 258}px;background:#14227f;border-bottom:2px solid #7c74a8;opacity:0}#count{left:${tall ? 70 : 100}px;top:${tall ? 290 : 194}px;font-size:${tall ? 28 : 30}px;color:#f5ccd0}
#win{position:absolute;left:-3px;top:-67px;width:${W + 6}px;height:${H + 70}px;border:3px solid #f5ccd0;border-radius:16px 16px 0 0;opacity:0}#win .bar{position:absolute;left:0;top:0;width:100%;height:64px;background:#f5ccd0;border-radius:12px 12px 0 0;display:flex;align-items:center;gap:13px;padding:0 24px}#win i{width:17px;height:17px;border-radius:50%;border:3px solid #14227f}#win b{margin-left:24px;flex:1;max-width:${tall ? 620 : 900}px;height:46px;background:#fff1f1;border-radius:23px;font:500 34px/45px "Libre Franklin";padding:0 24px}
#site>*{position:absolute;opacity:0}#site .hd{left:${tall ? 60 : 1010}px;top:${tall ? 44 : 64}px;display:flex;gap:18px;align-items:center;font:400 36px Chonburi}#site .hd img{width:60px;height:60px}
#site .lb{left:${tall ? 60 : 1010}px;top:${tall ? 136 : 226}px;font:400 42px Chonburi}#site .bx{left:${tall ? 60 : 1010}px;top:${tall ? 202 : 296}px;width:${tall ? 650 : 560}px;height:84px;background:#fff1f1;border:2px solid #14227f;font:500 ${tall ? 35 : 32}px/80px "Libre Franklin";padding:0 24px;white-space:nowrap}
#site .bt{left:${tall ? 728 : 1588}px;top:${tall ? 202 : 296}px;width:${tall ? 292 : 262}px;height:84px}#btn{width:100%;height:100%;background:#14227f;color:#fff1f1;font:700 32px/84px "Libre Franklin";text-align:center}
#site .story{left:${tall ? 60 : 1010}px;top:${tall ? 312 : 420}px;width:${tall ? 960 : 840}px;font-size:${tall ? 44 : 60}px;line-height:1.36}#curw{left:${tall ? 900 : 1742}px;top:${tall ? 250 : 346}px;width:64px;height:80px}#cur{width:64px;height:80px;transform-origin:10% 5%}
#c6 h2{left:0;width:100%;text-align:center;top:${tall ? 46 : 42}px;font-size:${tall ? 68 : 84}px;line-height:1.14;color:#f5ccd0}
#c7{color:#f5ccd0}#c7 h1{top:${tall ? 62 : 170}px;font-size:${tall ? 94 : 132}px;line-height:1.1}#c7 .row{top:${tall ? 322 : 668}px;display:flex;align-items:center;gap:26px}#mark{width:${tall ? 84 : 100}px;height:${tall ? 84 : 100}px;outline:3px solid #f5ccd0}#c7 .url{font-size:${tall ? 62 : 70}px;line-height:1.2;color:#ff7a45}#status{top:${tall ? 428 : 812}px;font-size:${tall ? 27 : 29}px;line-height:1.4;white-space:pre-line;max-width:${tall ? 940 : 800}px}
</style>
<script src="assets/gsap.min.js"></script><script src="words.js"></script><script src="data.js"></script><script src="engrave.js"></script></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="${W}" data-height="${H}" data-fps="30">
<div id="page"><canvas id="gl"></canvas><canvas id="ov"></canvas>
<div id="win"><div class="bar"><i></i><i></i><i></i><b>etchamodel.com</b></div></div>
${clip("site", 23.9, END, `<div class="hd"><img src="assets/mark.svg" alt="">Etch a Model</div><div class="lb">Start a story</div><div class="bx">Once there was a small bird who</div><div class="bt"><div id="btn">Write the rest</div></div><div class="story" id="s2">Once there was a small bird who</div><div id="curw"><svg id="cur" viewBox="0 0 32 40"><path d="M3 2v29l7.500-6.500 5 12 6-2.600-5-11.700h10z" fill="#ff5a1c" stroke="#fff1f1" stroke-width="2.600" stroke-linejoin="round"/></svg></div>`, "3")}
</div>
${clip("c1", .7, 5.6, `<h2 class="side">This bird is<br>an AI model.</h2><p class="side tag">Small Bird, 260,032 parameters. It writes stories:</p><p class="side story" id="s1">Once there was a small bird who</p>`)}
${clip("c2", 7.3, 10, `<div class="card"></div><div class="in"><h2>Its ink is numbers.</h2><p>The weights of the model set each line.</p></div>`)}
${clip("c3", 11.3, 13, `<h2 class="side">Cut it into<br>pieces.</h2>`)}
${clip("c4", 13.3, 20, `<div id="slot"></div><h2>${tall ? "Write each piece into<br>a Bitcoin block." : "Write each piece into a Bitcoin block."}</h2><p id="count"></p>`)}
${clip("c5", 19.95, 22.05, `<h2 class="side">${tall ? "Read them back.<br>Check every hash." : "Read them back.<br>Check every<br>hash."}</h2>`)}
${clip("c5b", 21.9, 24.05, `<h2 class="side">${tall ? "One wrong byte and<br>it will not run." : "One wrong<br>byte and it<br>will not run."}</h2>`, "3")}
${clip("c6", 24.3, 27.5, `<h2>It runs in your browser.</h2>`)}
${clip("c7", 27.55, 99, `<h1 class="side">${tall ? "Put your AI<br>model on Bitcoin" : "Put your AI<br>model on<br>Bitcoin"}</h1><div class="side row"><img id="mark" src="assets/mark.svg" alt="Etch a Model"><div class="url">etchamodel.com</div></div><p class="side" id="status"></p>`)}
<audio id="mix" src="assets/audio/mix.wav" data-start="0" data-duration="${DUR}" data-track-index="9" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {};</script><script src="film.js"></script><script>window.__timelines["main"] = window.FILM;</script></body></html>
`; };
const END = 27.6;
const at = p => new URL("../" + p, import.meta.url);
fs.writeFileSync(at("film/index.html"), page(1920, 1080));
// the tall cut is a copy of the same project with its own page
fs.mkdirSync(at("film-tall/"), { recursive: true }); for (const f of ["assets", "words.js", "data.js", "engrave.js", "film.js", "hyperframes.json"]) fs.cpSync(at("film/" + f), at("film-tall/" + f), { recursive: true });
fs.writeFileSync(at("film-tall/index.html"), page(1080, 1350));
