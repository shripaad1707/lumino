// The camera's path through frames 1 to 6, measured on the storyboard.
// p = the point of the camera a shot holds on to, at = where that point lands in the frame, s = pixels per model unit in that frame,
// ax = which side of the screen the frame hangs on (0 left, .5 middle, 1 right), d = how near the lens stands.
const ALL = {
  2: { p: [-1.51, 3.094, .54], yaw: 48, pitch: 23, d: 9, light: .45, room: 1, lit: 1, knob: 1, deep: 1, fold: 2, calm: .75, edge: .1, blur: .032, focus: -.1 },
  3: { p: [1.517, 2.612, .52], yaw: -28, pitch: -17, roll: 3, d: 7, tint: [.80, .55, .44], calm: 1, light: 1, finder: 1, fold: 2, band: 1, nub: 1, fall: [1.25, 2.15, .13, 1], blur: .15, focus: -.05 },
  4: { p: [0, 1.5, .3], yaw: 6, pitch: 4, roll: 12.5, d: 14, light: 1, tint: [1.44, 1.40, 1.38], base: .34, hide: [1.12, 1.10, .70] },
  5: { p: [-1.75, 2.28, .84], yaw: -21, pitch: -31, roll: -7, d: 7, light: 1, sink: 1, fold: 2, macro: 1, round: 1, env: .42, sun: 3.8, side: 1, metal: .70, tint: [1, .91, .86], hide: [1.0, .85, .74], fall: [-1.9, .4, .05, 1], blur: .03 },
  6: { p: [.30, 1.335, -.78], yaw: 180, pitch: 0, d: 14, light: 1, fold: 0, apart: 1, env: .74, sun: .8 },
};
const mix = (a, b) => Object.fromEntries(Object.keys(a).map(n => [n, { ...a[n], ...b[n] }]));
export const WIDE = { frame: [1500, 778], ...mix(ALL, {
  2: { at: [1066, 437], ax: 1, s: 443 }, 3: { at: [1016, 456], ax: 1, s: 912 }, 4: { at: [688, 384], ax: .5, s: 145 }, 5: { at: [735, 215], ax: 1, s: 440 }, 6: { at: [512, 431], ax: .5, s: 327 },
}) };
// upright screens: every shot has a short and a tall layout, both 620 wide; the real one lies in between, so nothing shrinks or collides
// h = height of the short layout, a = [short, tall] for the point the shot holds on to and its size
export const TALL = mix(ALL, {
  2: { h: 1000, at: [[366, 742], [366, 790]], s: [430, 430], push: .42 },
  3: { h: 1000, at: [[330, 756], [336, 872]], s: [700, 760], nub: 0, push: .40 },
  4: { h: 1060, at: [[316, 596], [316, 668]], s: [108, 112], roll: 10 },
  5: { h: 1000, at: [[220, 716], [220, 800]], s: [400, 410], push: .30 },
  6: { h: 1096, at: [[310, 304], [310, 400]], s: [201, 201] },
});
// how an upright screen of W by H (H without the browser's own bars) shows shot n: u = pixels per unit, q = 0 short .. 1 tall, f = height of the layout, e = room left over at each side
export function upright(n, W, H) { const h = TALL[n].h, f = Math.min(1240, Math.max(h, H / W * 620)); const u = Math.min(W / 620, H / f); return { u, q: (f - h) / (1240 - h), f, e: Math.max(0, W / 2 - 310 * u) }; }
export function place(n, W, H, V = H, tall = W / H <= 1) {
  const base = { yaw: 0, pitch: 0, roll: 0, d: 14.15, light: 1, room: 2, mix: 0, lit: 0, finder: 0, fold: 0, knob: 0, deep: 0, band: 0, nub: 0, calm: 0, round: 0, base: 1, edge: 1, sink: 0, apart: 0, macro: 0, env: 1, sun: 1, side: 0, metal: 1, blur: 0, focus: 0, fall: [-2, 0, 1, 0], tint: [1, 1, 1], hide: [1, 1, 1] };
  if (tall) { const a = TALL[n], { u, q, f, e } = upright(n, W, V), m = (x, y) => x + (y - x) * q; return { ...base, ...a, X: W / 2 + (m(a.at[0][0], a.at[1][0]) - 310) * u + e * (a.push || 0), Y: V / 2 + (m(a.at[0][1], a.at[1][1]) - f / 2) * u, s: m(...a.s) * u }; }
  const a = WIDE[n], [fw, fh] = WIDE.frame, U = Math.min(W / fw, H / fh);
  return { ...base, ...a, X: W * a.ax + (a.at[0] - fw * a.ax) * U, Y: H / 2 + (a.at[1] - fh / 2) * U, s: a.s * U };
}
// when each shot is reached and left, in screens of scrolling
export const TIME = { 1: [0, .09], 2: [.83, 1.22], 3: [1.94, 2.33], 4: [2.98, 3.40], 5: [4.12, 4.50], 6: [5.32, 5.80] };
// how the camera travels between two shots: dip = how far it pulls back on the way, and when each change happens (0 = leaving, 1 = arriving)
// fold can take two windows: the lens first collapses against the body, then slides inside (or the other way round)
export const MOVES = {
  1: { dip: 0, mix: [0, .45], lit: [.70, 1], light: [0, .3], fold: [[.46, .74], [.74, .97]], deep: [.36, 1], knob: [.62, .96] },
  2: { dip: 0, lit: [0, .24], light: [.08, .82], finder: [.60, .96], fall: [.35, .95], blur: [0, .5], knob: [.1, .4], deep: [.05, .62], band: [.30, .92], nub: [.62, .98] }, // along the top plate, past the dials, to the window
  3: { dip: 0, finder: [0, .24], fold: [[0, .20], [.24, .84]], fall: [0, .4], blur: [0, .4], band: [.02, .46], nub: [0, .3] },                                    // back out, and the lens slides forward
  4: { dip: 0, fold: [[.30, .60], [.60, .84]], round: [.62, .98], sink: [.60, .90], macro: [.40, 1], metal: [.4, 1], fall: [.45, 1], side: [.2, 1], base: [.2, .7] },
  5: { dip: .50, late: .10, fold: [[.07, .22], [.24, .56]], round: [.09, .26], sink: [.10, .28], macro: [.04, .34], fall: [.05, .30], metal: [.05, .3], side: [0, .5], env: [0, .4], sun: [0, .4], base: [.3, .6], apart: [.55, .90] }, // round its left side to the screen at the back
};
