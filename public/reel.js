/* Lumino, a concept website developed by Shripaad Koduri. Design, 3D and code (c) 2026 Shripaad Koduri. All rights reserved.
  The camera film as finished pictures, for browsers without 3D graphics (or with only a slow stand-in for them).
  Each picture was taken once from the same 3D camera. Where it sits on screen comes from the same sums the live camera uses,
  so it glides, grows and tilts smoothly even between two pictures; only its turning is stepped, and those steps are blended. */
const RAD = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const SIZE = [2000, 1018], PAD = [300, 120], KEEP = 26; // the pictures were taken on a 1500 by 778 screen with this much extra around it

/* ref(t) = the camera's pose on that 1500 by 778 screen */
export async function createReel(canvas, ref, base = 'film/') {
  const list = await fetch(base + 'film.json').then(r => { if (!r.ok) throw new Error('no film'); return r.json(); }); // [time, 1 = a resting shot, which edges the camera runs over, and the part of the screen the picture holds: x, y, width, height]
  const N = list.length, T = list.map(p => p[0]), R = T.map(ref), blobs = Array(N), pics = new Map(), asked = new Set(), opening = new Set();
  const ctx = canvas.getContext('2d'), open = b => window.createImageBitmap ? createImageBitmap(b) : new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b); });
  const pass = i => list[i][1] || i % 8 === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3; // a rough film first, then everything in between
  let W = 1, H = 1, ratio = 1, here = 0, way = 1, busy = 0, fails = 0, news = false, ready, broken;
  const begun = new Promise((ok, no) => { ready = ok; broken = no; });

  function load() {
    while (busy < 6) {
      let best = -1, low = 1e9; for (let i = 0; i < N; i++) if (!asked.has(i)) { const d = (i - here) * way, v = pass(i) * 1000 + (d < 0 ? 4 - d * 2 : d); if (v < low) { low = v; best = i; } }
      if (best < 0) return; const i = best; asked.add(i); busy++;
      fetch(base + String(i).padStart(3, '0') + '.webp').then(r => { if (!r.ok) throw new Error('missing'); return r.blob(); }).then(b => { blobs[i] = b; if (Math.abs(i - here) < 10) unpack(i); })
        .catch(() => { if (++fails > 12) broken(new Error('the film could not be loaded')); else setTimeout(() => { asked.delete(i); load(); }, 1500); }).finally(() => { busy--; load(); });
    }
  }
  function unpack(i) {
    if (!blobs[i] || pics.has(i) || opening.has(i)) return; opening.add(i);
    open(blobs[i]).then(p => { pics.set(i, p); news = true; ready(); while (pics.size > KEEP) { let far = -1, d = -1; for (const k of pics.keys()) if (Math.abs(k - here) > d) { d = Math.abs(k - here); far = k; } pics.get(far).close?.(); pics.delete(far); } }).catch(() => {}).finally(() => opening.delete(i));
  }

  /* where the point that picture i holds on to is at this moment, and how large things are there */
  function spot(o, i) {
    const r = R[i], q = [0, 1, 2].map(k => r.p[k] - o.p[k]), cy = Math.cos(o.yaw * RAD), sy = Math.sin(o.yaw * RAD), cx = Math.cos(o.pitch * RAD), sx = Math.sin(o.pitch * RAD), cz = Math.cos(o.roll * RAD), sz = Math.sin(o.roll * RAD);
    const x = q[0] * cy + q[2] * sy, z = q[2] * cy - q[0] * sy, y = q[1] * cx - z * sx, k = o.s * o.d / (o.d - (q[1] * sx + z * cx)); return [o.X + k * (x * cz - y * sz), o.Y - k * (x * sz + y * cz), k];
  }
  function put(o, i, alpha) {
    const r = R[i], [x, y, s] = spot(o, i), ax = r.X + PAD[0], ay = r.Y + PAD[1], [, , cut, px, py, pw, ph] = list[i]; let k = s / r.s;
    /* on an unusual window the camera must still run off the screen, never end in a straight edge */
    const need = Math.max(cut & 1 ? x / ax : 0, cut & 2 ? y / ay : 0, cut & 4 ? (W - x) / (SIZE[0] - ax) : 0, cut & 8 ? (H - y) / (SIZE[1] - ay) : 0); if (need > k) k = Math.min(need * 1.004, k * 1.6);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.translate(x, y); ctx.rotate((r.roll - o.roll) * RAD); ctx.scale(k, k); ctx.globalAlpha = alpha; ctx.drawImage(pics.get(i), px - ax, py - ay, pw, ph);
  }
  /* o = the pose now; blend = 0 at rest .. 1 while moving fast */
  function draw(t, o, blend = 0) {
    let b = T.findIndex(v => v >= t); if (b < 0) b = N - 1; const a = Math.max(0, b - 1), f = b === a ? 0 : clamp((t - T[a]) / (T[b] - T[a])), now = f > .5 ? b : a;
    if (now !== here) { way = now > here ? 1 : -1; here = now; } news = false;
    for (const i of [a, b]) unpack(i); for (let n = 1; n < 10; n++) { const i = here + n * way; if (i >= 0 && i < N) unpack(i); } for (let n = 1; n < 4; n++) { const i = here - n * way; if (i >= 0 && i < N) unpack(i); }
    let A = a, B = b; while (A >= 0 && !pics.has(A)) A--; while (B < N && !pics.has(B)) B++; if (A < 0 && B >= N) return false; if (A < 0) A = B; if (B >= N) B = A;
    const near = A === a && B === b, w = near ? clamp((f - .5) / Math.max(blend, .001) + .5) : t - T[A] > T[B] - t ? 1 : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.globalCompositeOperation = 'lighter';
    if (w < 1) put(o, A, 1 - w); if (w > 0) put(o, B, w); return true;
  }
  function size(w, h, r) { W = w; H = h; ratio = r; canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); ctx.imageSmoothingQuality = 'medium'; }
  load(); await begun; return { draw, size, fresh: () => news };
}
