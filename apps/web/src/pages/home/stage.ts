// The scroll, the pointer, the film and the frame loop around scene.js. The page works without it.
import { fill } from "../../lib/format";
import { h } from "../ui";
import { BAD, cl, createScene, N, ss } from "./scene.js";
import { text } from "./text";

export const TILES: number = N;
export const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
type Rect = { x: number; y: number; w: number; h: number };
export type StageOptions = { root: HTMLElement; ints: Int16Array; ratio: number; signal: AbortSignal; size: (share: number) => void; boxes: (n: number) => void; pick: (tile: number) => void; filmEnd: () => void };
export type Stage = Awaited<ReturnType<typeof startStage>>;

export async function startStage(o: StageOptions) {
  const still = reduced(), touch = matchMedia("(hover:none)").matches, light = touch || innerWidth < 1120;
  const $ = <T extends HTMLElement>(s: string) => o.root.querySelector<T>(s)!;
  const gl = h("canvas", { class: "home-canvas", "aria-hidden": "true" }), ov = h("canvas", { class: "home-canvas", "aria-hidden": "true" });
  document.body.prepend(gl, ov);
  const body = document.body.classList;
  const drop = () => { gl.remove(); ov.remove(); body.remove("home-live", "home-film", "home-apart", "home-drawn"); };
  o.signal.addEventListener("abort", drop, { once: true });
  let scene: any;
  try { scene = await createScene(gl, ov, { ints: o.ints, pr: Math.min(devicePixelRatio, 1.5), light }); } catch (e) { drop(); throw e; }
  if (o.signal.aborted) { scene.close(); throw new Error("closed"); }

  if (still) scene.S.nextBlink = Infinity;
  const x: any = { drag: 0, ratio: o.ratio, bad: -1, badT: 0, shake: 0, cost: 0.5, part: 0.13, pieces: 1, filled: 0, bar: 96 };
  const secs = [...o.root.querySelectorAll<HTMLElement>("[data-bg]")], pins = secs.map((s, i) => (i ? (s.firstElementChild as HTMLElement) : s)), stages = secs.map((s) => s.querySelector<HTMLElement>(".stage")!);
  const texts = secs.map((s, i) => (i ? [...s.querySelectorAll<HTMLElement>(".tx,.notes,.gal__title")] : [])), seenAt: number[] = [], last = secs.length - 1;
  const foot = document.querySelector<HTMLElement>("body .footer");
  let geo: { top: number; h: number }[] = [], ys = scrollY, seen = 0, mx: number | undefined, my: number | undefined, met = false, hover = false, live = false, lost = false, now0 = 0;
  let film: { t: number; r: Rect } | null = null, dragTo = 0, costTo = 0.5;
  const wake = () => void (seen = performance.now());
  const rectOf = (i: number, pinned: boolean): Rect => {
    const a = stages[i]!.getBoundingClientRect(), b = pins[i]!.getBoundingClientRect();
    if (!pinned) return { x: a.left, y: a.top, w: a.width, h: a.height };
    // The portrait of the first screen fits in the window with a free line under it for the hint. It scrolls until the section ends.
    if (!i) { const y = geo[0]!.top + a.top - b.top; return { x: a.left, y: y - Math.min(scrollY, Math.max(0, geo[0]!.top + geo[0]!.h - scene.vh)), w: a.width, h: Math.min(a.height, scene.vh - y) - 30 }; }
    return { x: a.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  function measure() {
    live = !still && innerWidth >= 1120 && innerHeight >= 640;
    body.toggle("home-live", live);
    const top = secs[0]!.getBoundingClientRect().top + scrollY;
    o.root.style.setProperty("--top", `${Math.round(top)}px`);
    geo = secs.map((s) => ({ top: s.getBoundingClientRect().top + scrollY, h: s.offsetHeight }));
    wake();
  }
  const fade = (i: number, v: number) => { if (seenAt[i] === v) return; seenAt[i] = v; for (const t of texts[i]!) { t.style.opacity = String(v); t.style.pointerEvents = v < 0.4 ? "none" : ""; } };

  function frame(dt: number) {
    const vh: number = scene.vh, y = live ? ys : scrollY;
    let k = 0; geo.forEach((g, i) => { if (y >= g.top - 1) k = i; }); now0 = k;
    const n = Math.min(k + 1, last), footY = foot ? foot.getBoundingClientRect().top : 1e6;
    const v: any = { up: secs[k]!.dataset.bg, lo: k < last ? secs[n]!.dataset.bg : "paper", edge: k < last ? geo[n]!.top - scrollY : footY, floor: film ? undefined : footY, scroll: scrollY, mx, my };
    let list: any[] = [];
    x.drag += (dragTo - x.drag) * Math.min(1, dt * 9); x.cost += (costTo - x.cost) * Math.min(1, dt * 8); x.badT += dt; x.shake *= Math.exp(-dt * 5);
    if (film) {
      v.up = "paper"; v.edge = 1e6;
      film.t += still ? 0 : dt;
      x.home = scene.states[0](film.r, 0, { drag: 0 });
      const q = scene.film(film.t, x), s = fill(text.film.phases[q.info.phase]!, { I: Math.min(q.info.n + 1, N), N, BAD: BAD + 1 });
      list = [q];
      if ($(".bar h3").textContent !== s) $(".bar h3").textContent = s;
      if (q.info.end) stop();
    } else if (live) {
      const g = geo[k]!, end = g.top + g.h - vh, p = k ? cl((y - g.top) / Math.max(1, end - g.top)) : 0, t = k < last ? cl((y - end) / vh) : 0;
      const r = rectOf(k, true); if (k === last) r.y -= Math.max(0, y - end); // the last picture leaves with its section
      const a = scene.states[k](r, p, x);
      list = [t > 0.001 ? scene.blend(a, scene.states[n](rectOf(n, true), 0, x), ss(0.1, 0.9, t)) : a];
      const rt = k < last ? cl((scrollY - end) / vh) : 0;
      secs.forEach((_, i) => i && fade(i, i === k ? 1 - ss(0.02, 0.3, rt) : i === n ? ss(0.66, 0.92, rt) : 0));
      if (rt > 0.5) now0 = n;
      $(".hint").style.visibility = k || rt > 0.005 ? "hidden" : ""; // the portrait stays in the window, so the hint must not scroll over it
      o.size(k === 1 ? ss(0.36, 0.88, p) : k > 1 ? 1 : 0);
    } else {
      $(".hint").style.visibility = "";
      secs.forEach((_, i) => {
        const r = rectOf(i, false);
        if (i) fade(i, 1);
        if (r.y > vh || r.y + r.h < 0) return;
        const p = still ? +(i > 0) : i === 3 ? 1 : ss(vh * 0.95, vh * 0.12, r.y);
        if (i === 1) o.size(ss(0.36, 0.88, p));
        list.push(scene.states[i](r, p, x));
      });
      list.sort((a, b) => b.lens - a.lens);
    }
    if (now0 === 2 || !live) o.boxes(x.filled);
    // Until a pointer comes, the loupe drifts over the bird by itself.
    const l = scene.S.lens, q = list[0];
    if (!met && !still && q?.lens && k === 0 && !film) { const T = scene.S.time, s = q.s, cx = q.a[0] + 1.5 * 240 * s, cy = q.a[1] + 2 * 240 * s; l.tx = cx + (Math.sin(T * 0.37 - 0.5) * 190 + 20) * s; l.ty = cy + (110 + Math.sin(T * 0.53 + 0.6) * 200) * s; l.on = +(T > 1.4); }
    if (live) l.on = +(l.on && (met ? hover : 1));
    scene.render(list, dt, v);
  }

  // ---- the film
  const rest = [...o.root.children, ...document.querySelectorAll(".header,.footer,.notices,.skip")].filter((e) => !e.classList.contains("bar")) as HTMLElement[];
  function play() {
    if (film || lost) return;
    scrollTo({ top: 0, behavior: "instant" });
    ys = 0;
    x.bar = $(".bar").offsetHeight;
    film = { t: still ? 14.6 : 0, r: rectOf(0, live) };
    body.add("home-film");
    rest.forEach((e) => (e.inert = true));
    $(".bar button").focus({ preventScroll: true });
    wake();
  }
  function stop() {
    if (!film) return;
    film = null;
    body.remove("home-film");
    rest.forEach((e) => (e.inert = false));
    $(".bar h3").textContent = "";
    $("[data-action=show]").focus({ preventScroll: true });
    wake();
    o.filmEnd();
  }

  // ---- input
  const on = (t: EventTarget, names: string, f: (e: any) => void) => names.split(" ").forEach((n) => t.addEventListener(n, f, { passive: true, signal: o.signal }));
  on(window, "pointermove pointerdown", (e: PointerEvent) => {
    wake(); mx = e.clientX; my = e.clientY;
    const st = (e.target as Element).closest?.(".stage"), l = scene.S.lens;
    hover = !!st && !film;
    if (st) { met = true; $(".hint").style.opacity = "0"; l.on = 1; l.tx = mx; l.ty = my; } else if (met) l.on = 0;
  });
  on(window, "pointerup pointercancel", (e: PointerEvent) => { if (e.pointerType === "touch") setTimeout(() => { scene.S.lens.on = 0; met = false; wake(); }, 900); });
  on(document.documentElement, "pointerleave", () => { hover = false; if (met) scene.S.lens.on = 0; });
  on(window, "scroll keydown wheel", wake);
  on(window, "keydown", (e: KeyboardEvent) => { if (e.key === "Escape") stop(); });
  on(window, "resize", () => { scene.size(); measure(); });
  on(stages[3]!, "click", (e: MouseEvent) => {
    const q = scene.shown; if (!q) return;
    let b = -1, d = 1e9;
    for (let i = 0; i < N; i++) { const z = Math.hypot(q.a[i * 4] - e.clientX, q.a[i * 4 + 1] - e.clientY); if (z < d) { d = z; b = i; } }
    if (d < 200 * q.s) o.pick(b);
  });
  gl.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (o.signal.aborted) return; lost = true; stop(); texts.forEach((_, i) => i && fade(i, 1)); body.remove("home-drawn"); drop(); }, { signal: o.signal });

  measure();
  const watch = new ResizeObserver(() => measure()); // a notice, a font or a gallery entry can move every section
  watch.observe(o.root); for (const e of document.querySelectorAll(".notices,.header")) watch.observe(e);
  let then = performance.now(), raf = 0;
  const loop = (t: number) => {
    if (lost || o.signal.aborted) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) { then = t; return; }
    const busy = film || t - seen < 2500 || (live && Math.abs(ys - scrollY) > 0.3);
    if (still && !busy) { then = t; return; }
    if (t - then < (busy ? 14 : light ? 48 : 30)) return;
    const dt = Math.min(0.05, (t - then) / 1000); then = t;
    ys += (scrollY - ys) * (1 - Math.exp(-11 * dt)); if (Math.abs(ys - scrollY) < 0.2) ys = scrollY;
    frame(dt);
  };
  frame(0.016);
  // Two frames later the picture is really on the screen. Then it takes the place of the still one.
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!lost && !o.signal.aborted) body.add("home-drawn"); }));
  raf = requestAnimationFrame(loop);
  o.signal.addEventListener("abort", () => { cancelAnimationFrame(raf); watch.disconnect(); rest.forEach((e) => (e.inert = false)); body.remove("home-drawn"); scene.close(); }, { once: true });
  return {
    play, stop, speak: () => scene.speak() as void,
    get busy() { return !!film || (live && now0 > 0 && now0 < last); },
    drag(v: boolean) { dragTo = +v; body.toggle("home-apart", v); wake(); },
    tamper(i: number) { x.bad = i; if (i >= 0) { x.badT = 0; x.shake = 1; } wake(); },
    cost(scale: number, part: number, pieces: number) { costTo = scale; x.part = part; x.pieces = pieces; wake(); },
  };
}
