// Mixes the music and the effects on the film clock (T = 0.7 is video time 0). Output: film/assets/audio/mix.wav at -14 LUFS.
import { execFileSync as run } from "node:child_process"; import { fileURLToPath } from "node:url";
const D = fileURLToPath(new URL("..", import.meta.url)), DUR = 30.9, T0 = .7, N = 20, BAD = 12, cues = [], at = (f, T, v, o = 0) => cues.push([f, T - T0 - o, v]);
const LAND = i => i < 3 ? 13.9 + i * .58 : 15.5 + (i - 3) * .145, IN = i => 20.95 + i * .068, place = ["card-place-1", "card-place-2", "card-place-4", "card-place-3"];
at("card-slide-7", 5.15, .5); at("card-shove-4", 6.35, .9); at("card-shove-3", 10.1, .7); at("card-fan-1", 11.36, .75);
at("card-shove-1", 12.85, .9);
for (let i = 0; i < N; i++) { at(place[i % 4], LAND(i), i < 3 ? 1 : .42 + (i === N - 1) * .4); if (i < 3) at("impactSoft_medium_001", LAND(i), .55); }
at("card-slide-1", 13.98, .6); at("card-slide-2", 14.56, .55); at("card-slide-4", 15.12, .6);
at("card-shove-4", 19.95, .9);
for (let i = 0; i < N; i++) if (i !== BAD) at(place[(i + 1) % 4], IN(i), .36);
at("impactPlank_medium_002", 21.9, .7); at("impactWood_medium_003", 22.24, .8); at("card-slide-7", 22.65, .7); at("card-place-1", 23.5, 1); at("impactSoft_heavy_000", 23.6, .9);
at("card-shove-1", 24.1, .6); at("click2", 25.18, .9); at("card-shove-3", 27.4, .8); at("impactSoft_heavy_002", 28.46, .8);
const files = [...new Set(cues.map(c => c[0]))], args = ["-y", "-v", "error", "-ss", "85.36", "-i", D + "audio-src/goldberg-var1-ishizaka-cc0.flac"]; for (const c of cues) args.push("-i", `${D}audio-src/sfx/${c[0]}.ogg`);
let f = `[0:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.03,acompressor=threshold=-26dB:ratio=2:attack=25:release=400:makeup=2.2,adelay=240:all=1,apad[m];`;
cues.forEach(([, t, v], i) => f += `[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${(v * .42).toFixed(3)},adelay=${Math.round(Math.max(0, t) * 1000)}:all=1[c${i}];`);
f += cues.map((_, i) => `[c${i}]`).join("") + `amix=inputs=${cues.length}:normalize=0:duration=longest,apad[fx];[m][fx]amix=inputs=2:normalize=0,atrim=0:${DUR},afade=t=out:st=${DUR - 1.1}:d=1.1`;
run("ffmpeg", [...args, "-filter_complex", f, "-ar", "48000", "-c:a", "pcm_f32le", D + "audio-src/premix.wav"]);
const { spawnSync } = await import("node:child_process"), m = JSON.parse(spawnSync("ffmpeg", ["-hide_banner", "-i", D + "audio-src/premix.wav", "-af", "ebur128=peak=true,loudnorm=print_format=json", "-f", "null", "-"]).stderr.toString().match(/\{[\s\S]*\}/)[0]);
let gain = -14 - m.input_i, I; for (let k = 0; k < 4; k++) { run("ffmpeg", ["-y", "-v", "error", "-i", D + "audio-src/premix.wav", "-af", `volume=${gain}dB,aresample=192000,alimiter=limit=0.8:attack=4:release=80:level=0,aresample=48000`, "-c:a", "pcm_s16le", D + "film/assets/audio/mix.wav"]); const r = JSON.parse(spawnSync("ffmpeg", ["-hide_banner", "-i", D + "film/assets/audio/mix.wav", "-af", "loudnorm=print_format=json", "-f", "null", "-"]).stderr.toString().match(/\{[\s\S]*\}/)[0]); I = +r.input_i; console.log(`gain ${gain.toFixed(2)} dB, ${I} LUFS, ${r.input_tp} dBTP`); if (Math.abs(I + 14) < .2) break; gain += -14 - I; }
