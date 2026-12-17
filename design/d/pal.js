// One palette for each stop. Umber ink and sand come from sondaven.com, willow and plaster from 100yearsmonet.com.
export const KEYS = ["skyT", "skyB", "cloud", "skyL", "fA", "fB", "fC", "far", "gr", "gd", "ink", "hl", "sunC", "wA", "wB"];
const p = (s, o) => ({ ...Object.fromEntries(KEYS.map((k, i) => [k, s.split(" ")[i]])), night: 0, dim: 0, ...o });
export const PAL = [
  p("#b7ccd4 #f7e6b9 #fdf5de #87a0aa #dccb84 #a3ab69 #ecdfae #a3b5b4 #c3b263 #74753a #2b2623 #5d5a35 #fff3c4 #cdb894 #7d6850", { text: "#2b2623", sun: [.47, .58, 46, 1] }),
  p("#7db3cf #e6f0df #fffdf1 #5a93b3 #ecd062 #8dab55 #f6e8a2 #8db2b2 #b7bb55 #577231 #27262a #6a6a2c #fffbe0 #d6bd8f #86694a", { text: "#1f2429", sun: [.9, .18, 34, .8] }),
  p("#97a6af #ccd3cd #e2e6df #62737d #aaa97e #6f8162 #c2c1a0 #8d9ca1 #808c5a #43553a #1f262b #49543f #e8ebe2 #a1998a #595450", { text: "#1a2227", sun: [.5, .2, 30, 0] }),
  p("#bf93a0 #fbc985 #fde4b4 #8f5f78 #d59f60 #927c55 #ebbf78 #9d7d8f #ab8146 #594330 #2c1f28 #5e4232 #fff0b8 #cb9d76 #6f4d45", { text: "#2a1a24", sun: [.64, .655, 58, 1] }),
  p("#26335f #b98a94 #4d4f7c #6474a4 #6d6786 #4b5470 #857a92 #5f668e #565a68 #2b3148 #161729 #2a2d45 #ffe6b4 #8f8390 #454057", { text: "#fbf1dc", night: .35, dim: .35, sun: [.6, .4, 40, 0] }),
  p("#1f2a53 #6b6c93 #4c5680 #6274a8 #4b5375 #364263 #616789 #46507a #444d63 #1f2740 #0e1120 #1c233c #ffe9bd #767790 #353850", { text: "#f8eeda", night: .8, dim: .5, sun: [.6, .4, 40, 0] }),
  p("#131b3a #414c77 #34406a #5366a0 #3f496d #2b3656 #525b80 #364069 #38425b #182038 #0a0d1a #141a30 #ffe9bd #676a86 #2b2f47", { text: "#f8eeda", night: 1, dim: .58, sun: [.6, .4, 40, 0] }),
  p("#141d3f #4b5782 #36416b #5a6da6 #4a547b #324064 #616b92 #414c78 #414b66 #1c2540 #0b0e1c #171e37 #f6e7c0 #6f718c #2f334c", { text: "#f8eeda", night: 1, dim: .54, sun: [.755, .30, 122, 1] }),
  p("#c3d2cf #fbe19c #fff6dc #8ea69f #e2cd7e #9fae6c #f2e3ac #a9bcb2 #c6b85f #6f7939 #2b2623 #5f6035 #fff6cc #cdb894 #7d6850", { text: "#2b2623", sun: [.3, .62, 64, 1] }),
];
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const flat = P => KEYS.flatMap(k => rgb(P[k]));
