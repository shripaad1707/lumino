/* Lumino, a concept website developed by Shripaad Koduri. Design, 3D and code (c) 2026 Shripaad Koduri. All rights reserved.
  Please do not copy or reuse it without written permission. Photos, fonts and libraries belong to their own makers. */
import { HERO, PIVOT } from './camera.js';
import { place, upright, TIME, MOVES } from './shots.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const UP = matchMedia('(max-aspect-ratio:23/20)'), TOUCH = matchMedia('(hover:none),(pointer:coarse)').matches;
const root = document.documentElement, moving = root.classList.contains('motion'); let filmed = root.classList.contains('film-on');
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), win = (t, [a, b]) => clamp((t - a) / (b - a));
const soft = t => t * t * t * (t * (t * 6 - 15) + 10), out = t => 1 - Math.pow(1 - clamp(t), 3);
const film = $('.film'), stage = $('.stage'), nav = $('.nav'), ledge = $('.ledge'), dusk = $('.dusk'), paper = $('.paper'), veil = $('.veil'), shots = $$('.shot'), one = $$('.one h1, .one .small, .one .lead, .one .tick');
const prints = $('.prints'), cards = $$('.print'), light = $('.light'), full = $$('.full'), dial = $('.dial svg');

/* ---------- smooth scrolling, links, form ---------- */
let lenis = null;
if (moving) lenis = new window.Lenis({ respectReducedMotion: false, duration: 1.15, easing: t => 1 - Math.pow(1 - t, 3.2), smoothWheel: true });
const fade = document.createElement('i'); fade.className = 'fade'; fade.setAttribute('aria-hidden', 'true'); document.body.append(fade);
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = $(a.getAttribute('href')); if (!el) return; e.preventDefault();
  const go = () => { const y = el.id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY; lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); if (el.id === 'reserve') $('#email').focus({ preventScroll: true }); };
  if (!lenis) return go();
  const far = Math.abs(el.id === 'top' ? scrollY : el.getBoundingClientRect().top) > innerHeight * 1.5;
  if (!far) { lenis.scrollTo(el.id === 'top' ? 0 : el, { duration: 1.15 }); if (el.id === 'reserve') setTimeout(() => $('#email').focus({ preventScroll: true }), 1200); return; }
  fade.classList.add('on'); setTimeout(() => { go(); setTimeout(() => fade.classList.remove('on'), 120); }, 420); // a long way: dip to paper instead of racing through the film
}));
$('form').addEventListener('submit', e => {
  e.preventDefault(); const i = $('#email'), s = $('form p');
  if (!i.value || !i.checkValidity()) { s.textContent = 'Please enter a full email address, like you@example.com.'; i.focus(); return; }
  s.textContent = 'Thank you. Lumino is a concept brand, so nothing was sent.'; i.value = '';
});

/* ---------- the aperture ring beside the full-screen photos ---------- */
const STOPS = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'], STEP = 15, SET = [5, 2, 4, 6]; // which f-stop each photo is set to
{ let g = ''; for (let i = 0; i < 240; i++) { const a = i * 1.5, big = i % 10 === 0, r = big ? 440 : 458; g += `<path d="M${-r} 0H-478" transform="rotate(${a})" stroke-width="${big ? 2.6 : 1.3}" opacity="${big ? .95 : .5}"/>`; } for (let k = 0; k < 24; k++) g += `<text transform="rotate(${k * STEP}) translate(-398 8)" text-anchor="middle">${STOPS[k % 8]}</text>`; dial.innerHTML = `<g fill="none" stroke="currentColor" stroke-linecap="round">${g}</g>`; $$('text', dial).forEach(t => { t.setAttribute('stroke', 'none'); }); }

/* ---------- words that rise into view further down ---------- */
if (moving) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .25 });
  $$('.giant, .corners, .any, .board').forEach(e => io.observe(e));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('go')));
}

let wasDark = null, wasDeep = null, W = 0, H = 0, VH = 0, filmTop = 0, lastY = 0, C = null, prevShot = 0;
const bars = document.createElement('i'); bars.style.cssText = 'position:absolute;visibility:hidden;width:0;height:var(--ex)'; stage.append(bars); // the part of the screen a phone's browser may cover with its own bars
function measure() {
  W = stage.clientWidth; H = stage.clientHeight || innerHeight; VH = H - bars.offsetHeight; filmTop = film.offsetTop;
  if (filmed && UP.matches) for (let n = 2; n <= 6; n++) { const { u, q, f, e } = upright(n, W, VH); stage.style.setProperty('--e' + n, (e * .62).toFixed(1) + 'px'); stage.style.setProperty('--u' + n, u.toFixed(4) + 'px'); stage.style.setProperty('--q' + n, q.toFixed(4)); stage.style.setProperty('--f' + n, f.toFixed(1)); }
  if (moving && TOUCH) stops();
}

/* ---------- on touch screens a flick always ends on a whole scene: if scrolling stops between two, it glides on by itself ---------- */
const DROPS = () => UP.matches ? [[-.24, .01], [.10, .40], [.50, .80]] : [[.04, .30], [.31, .57], [.58, .84]]; // when each print falls, as shares of the section; upright screens bring the first one along with the headline
let gaps = []; const rest = { held: false, done: true, still: 0, y: 0, dir: 1, auto: 0 };
if (moving && TOUCH) { addEventListener('touchstart', () => { rest.held = true; }, { passive: true }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => Object.assign(rest, { held: false, done: false, still: 0 }), { passive: true }); }
function stops() {
  const T = n => TIME[n].map(t => filmTop + t * H), P = prints.offsetTop, pl = prints.offsetHeight - H, L = light.offsetTop, unit = (light.offsetHeight - H) / (full.length - .45); gaps = [];
  if (filmed) for (let n = 1; n <= 5; n++) gaps.push({ a: T(n)[1], b: T(n + 1)[0], on: T(n + 1)[0] + .13 * H, back: n === 1 ? filmTop : T(n)[1] - .13 * H }); // the camera's six shots
  if (filmed) gaps.push({ a: T(6)[1], b: P, on: P, back: T(6)[1] - .1 * H }); let at = 0; for (const [, end] of DROPS()) { if (end < .05) continue; gaps.push({ a: P + at * pl, b: P + (end + .012) * pl, on: P + (end + .012) * pl, back: P + at * pl }); at = end + .012; } // one print after another
  gaps.push({ a: P + pl, b: L, on: L, back: P + (DROPS()[2][1] + .03) * pl }); for (let i = 0; i < full.length - 1; i++) gaps.push({ a: L + (i + .42) * unit, b: L + (i + 1) * unit, on: L + (i + 1.12) * unit, back: L + (i + .22) * unit }); // and one photo after another
}
function land(dt) {
  const y = scrollY, d = y - rest.y, now = performance.now(); rest.y = y; rest.still = Math.abs(d) < .4 ? rest.still + dt : 0; if (Math.abs(d) > .4) { if (now > rest.auto) rest.done = false; rest.dir = Math.sign(d); }
  if (rest.done || rest.held || now < rest.auto || rest.still < .11) return; rest.done = true;
  const g = gaps.find(g => y > g.a + 2 && y < g.b - 2); if (!g) return; const to = (rest.dir > 0 ? y - g.a > 36 : g.b - y < 36) ? g.on : g.back, s = Math.min(1.5, .55 + Math.abs(to - y) / H * 1.15); rest.auto = now + s * 1000 + 80;
  lenis.scrollTo(to, { duration: s, easing: t => .5 - .5 * Math.cos(Math.PI * Math.pow(t, .86)), force: true });
}

function pageMotion(y) {
  const past = film.offsetHeight - H * .92, onPhotos = y > light.offsetTop - 60 && y < light.offsetTop + light.offsetHeight - 60, dark = y < H * (TIME[2][1] + .24) || onPhotos;
  nav.classList.toggle('ink', !dark); if (dark !== wasDark) { wasDark = dark; $('meta[name=theme-color]').content = dark ? '#0d0c0c' : '#f9ecdf'; } const deep = y < H * .8; if (deep !== wasDeep) { wasDeep = deep; root.style.backgroundColor = deep && filmed ? '#0d0c0c' : ''; }
  const busy = UP.matches && moving && y > prints.offsetTop - H * .5 && y < light.offsetTop + light.offsetHeight - H * .5;
  if (Math.abs(y - lastY) > 3) { nav.classList.toggle('away', busy || (y > lastY && y > 60)); lastY = y; }
  if (!moving) return;
  /* prints land on the pile one after another */
  const drops = DROPS();
  { const r = prints.getBoundingClientRect(), len = prints.offsetHeight - H, p = clamp(-r.top / len, -.4, 1.2), rest = [[-4.5, -1.6, 1], [3.6, 1.8, -1.2], [-1.6, 0, .4]];
    if (r.bottom > 0 && r.top < H) cards.forEach((c, i) => { const t = out(win(p, drops[i])), q = 1 - t; c.style.transform = `translate3d(${rest[i][1] + q * (i % 2 ? 9 : -9)}vw,${rest[i][2] + q * 118}vh,0) rotate(${rest[i][0] + q * (i % 2 ? 16 : -14)}deg)`; }); }
  /* full-screen photos slide up over each other while the ring turns to the next stop */
  { const r = light.getBoundingClientRect(), len = light.offsetHeight - H, p = clamp(-r.top / len) * (full.length - .45), i = Math.min(full.length - 1, Math.floor(p)), f = soft(win(p - i, [.42, 1])), n = Math.min(full.length - 1, i + 1);
    if (r.bottom > 0 && r.top < H) {
      full.forEach((el, k) => { const v = k <= i ? 1 : k === n && n > i ? f : 0; el.style.clipPath = v >= 1 ? 'none' : `inset(${(1 - v) * 100}% 0 0 0)`; el.style.visibility = v > 0 ? 'visible' : 'hidden'; el.firstElementChild.style.transform = `translate3d(0,${k === n && n > i ? lerp(4, -4, f) : lerp(-4, -8, clamp(p - k))}%,0) scale(${k === n && n > i ? lerp(1.12, 1.02, f) : 1.02})`; });
      const a = lerp(SET[i], SET[n], n > i ? f : 0); dial.style.transform = `rotate(${-a * STEP}deg)`;
    } }
}

/* ---------- frames 1 to 6 ---------- */
const NUM = ['X', 'Y', 'yaw', 'pitch', 'roll', 'd', 'light', 'room', 'mix', 'lit', 'finder', 'fold', 'knob', 'deep', 'band', 'nub', 'calm', 'round', 'base', 'edge', 'sink', 'apart', 'macro', 'env', 'sun', 'side', 'metal', 'blur', 'focus'];
let base = {};
const layout = () => { base = bases(W, H, VH, UP.matches); };
function bases(W, H, VH, tall) {
  const k = Math.max(W / HERO.w, H / HERO.h), cut = (HERO.h * k - H) * .12, s = tall ? Math.min(W * .1818, VH * .1) : HERO.s * k, ground = tall ? VH * .685 : 709 * k - cut; // the same sums as --cs and --gr in the stylesheet
  const base = { 1: { ...place(4, W, H, VH, tall), p: PIVOT, yaw: 0, pitch: 0, roll: 0, d: HERO.d, light: 0, room: 0, mix: 1, X: W / 2 - (tall ? 0 : 5 * k), Y: tall ? ground - 1.5 * s : HERO.Y * k - cut, s } };
  for (let n = 2; n <= 6; n++) base[n] = place(n, W, H, VH, tall); return base;
}
const drift = (n, t, base) => { const b = base[n]; if (n === 1) return b; const q = t - .5; return { ...b, s: b.s * (1 + .035 * q), yaw: b.yaw + (n === 6 ? 0 : 2.4 * q), roll: b.roll + (n === 4 ? 1.6 * q : 0) }; }; // never quite still while you scroll
function pose(t, of = base, W = stage.clientWidth, H = stage.clientHeight || innerHeight) {
  for (let n = 1; n <= 6; n++) {
    const [a, b] = TIME[n]; if (t <= b || n === 6) return drift(n, clamp((t - a) / (b - a)), of);
    const c = TIME[n + 1][0]; if (t >= c) continue;
    const A = drift(n, 1, of), B = drift(n + 1, 0, of), m = MOVES[n], u = (t - b) / (c - b), e = soft(u) * .82 + u * u * (3 - 2 * u) * .18, dip = m.dip * Math.pow(Math.sin(Math.PI * clamp((e - (m.late || 0)) / (1 - (m.late || 0)))), 2), o = {};
    for (const k of NUM) { const w = m[k]; o[k] = w && w[0].length ? A[k] + (B[k] - A[k]) * (soft(win(u, w[0])) + soft(win(u, w[1]))) / 2 : lerp(A[k], B[k], w ? soft(win(u, w)) : e); }
    o.s = Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)) * (1 - dip); o.X = lerp(o.X, W / 2, dip * 1.3); o.Y = lerp(o.Y, H * .52, dip * 1.3); o.p = [0, 1, 2].map(i => lerp(lerp(A.p[i], B.p[i], e), [0, 1.5, .2][i], dip * 1.7)); o.d = lerp(o.d, 14, dip * 1.5);
    const f = m.fall ? soft(win(u, m.fall)) : e, src = B.fall[3] ? B.fall : A.fall; o.fall = [src[0], src[1], src[2], lerp(A.fall[3], B.fall[3], f)]; for (const k of ['tint', 'hide']) o[k] = [0, 1, 2].map(i => lerp(A[k][i], B[k][i], m.fall ? f : e)); o.n = n; o.u = u; return o;
  }
}
let stowed = false;
function scenery(t) {
  const [, h1] = TIME[1], [a2, h2] = TIME[2], [a3] = TIME[3], z = soft(win(t, [h1, a2])), up = win(t, [lerp(h2, a3, .10), lerp(h2, a3, .86)]);
  if (t < a3 + .1 || !stowed) { stowed = t >= a3 + .1 && root.classList.contains('go');
    ledge.style.transform = `scale(${1 + z * 1.5})`; ledge.style.transformOrigin = `50% 62%`; ledge.style.opacity = 1 - win(z, [.28, .85]); dusk.style.opacity = win(z, [.22, .80]);
    const q = win(t, [h1 * .4, lerp(h1, a2, .40)]); one.forEach((e, i) => { e.style.translate = `0 ${-q * (i ? 9 : 22)}vh`; e.style.opacity = moving && !root.classList.contains('go') ? '' : 1 - win(q, [.10, .72]); });
  }
  paper.style.transform = `translate3d(0,${-180 * up}%,0)`;
  veil.style.opacity = soft(win(t, [lerp(h2, a3, .66), a3])) * (1 - win(t, [TIME[3][1], lerp(TIME[3][1], TIME[4][0], .35)]));
  /* words: come in just before a shot settles, leave as the camera moves on */
  let now = 1; for (let n = 2; n <= 6; n++) if (t > TIME[n][0] - (n === 6 ? .10 : .17)) now = n; const [, end] = TIME[now], gone = now < 6 && t > end + .06;
  const key = now + (gone ? .5 : 0); if (key === prevShot) return; prevShot = key;
  shots.forEach((s, i) => { const n = i + 1; s.classList.toggle('on', n === now && !gone); s.classList.toggle('past', n < now || (n === now && gone)); });
  stage.className = stage.className.replace(/\b[sp]\d\b/g, '').trim(); if (!gone) stage.classList.add('s' + now); for (let n = 1; n <= now; n++) if (n < now || gone) stage.classList.add('p' + n);
}

async function start3D() {
  const { createCamera } = await import('./camera.js'), phone = Math.min(screen.width, screen.height) < 700;
  C = await createCamera($('.gl'), { texSize: phone ? 1024 : 2048, shadow: phone ? 1024 : 2048, steps: phone ? 3 : 6 });
  let ratio = 0, sc = scrollY, dirty = true, prev = 0, slow = 0, seen = 0, heavy = 0, quiet = 0, mx = 0, my = 0, px = 0, py = 0, cur = null, more = true;
  const resize = () => { const keep = H && sc > filmTop && (sc - filmTop) / H < TIME[6][1] ? (sc - filmTop) / H : -1, was = H; measure(); if (keep >= 0 && H !== was) { sc = filmTop + keep * H; lenis.resize(); lenis.scrollTo(sc, { immediate: true, force: true }); } // same moment, whatever the window does
    const max = Math.min(devicePixelRatio || 1, 1.75), fit = Math.sqrt(3.2e6 / (W * H)); ratio = Math.min(max, fit, ratio && ratio < Math.min(max, fit) ? ratio : 9); C.size(W, H, ratio); layout(); dirty = true; };
  const watch = new ResizeObserver(resize); watch.observe(stage); addEventListener('resize', resize); resize();
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  let hold = null, spin = 0, spinTo = 0, spinV = 0;
  if (TOUCH) {
    stage.addEventListener('pointerdown', e => { const t = at(sc), w = t < .12 ? .16 : t > TIME[4][0] - .12 && t < TIME[4][1] + .12 ? 1 : 0; hold = w && !e.target.closest('a,button') ? { x: e.clientX, y: e.clientY, w, from: spin, id: e.pointerId, on: false } : null; });
    stage.addEventListener('pointermove', e => { if (!hold || e.pointerId !== hold.id) return; const dx = e.clientX - hold.x; if (!hold.on) { if (Math.abs(dx) < 8) return; if (Math.abs(dx) < Math.abs(e.clientY - hold.y)) { hold = null; return; } hold.on = true; stage.setPointerCapture(e.pointerId); } spinTo = clamp(hold.from + dx / W * 170 * hold.w, -70 * hold.w, 70 * hold.w); });
    const drop = () => { hold = null; spinTo = 0; }; stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  }
  const turn = dt => { if (!hold && !spin && !spinV) return false; const k = hold && hold.on ? 190 : 46, c = hold && hold.on ? 25 : 9.5; for (let i = 0; i < 3; i++) { spinV += ((spinTo - spin) * k - spinV * c) * dt / 3; spin += spinV * dt / 3; } if (!spinTo && Math.abs(spin) < .03 && Math.abs(spinV) < .4) { spin = spinV = 0; } return true; };
  const look = t => { const o = { ...pose(t) }, w = (t < .5 ? 1 - win(t, [0, .5]) : 0) * .8 + win(t, [TIME[4][0] - .2, TIME[4][0]]) * (1 - win(t, [TIME[4][1], TIME[4][1] + .25])); if (w) { o.yaw += px * 7 * w; o.pitch += py * 4 * w; } if (spin) o.yaw += spin * (t < .5 ? 1 - win(t, [.09, .4]) : win(t, [TIME[4][0] - .3, TIME[4][0]]) * (1 - win(t, [TIME[4][1], TIME[4][1] + .3]))); return o; };
  const at = y => clamp((y - filmTop) / H, 0, TIME[6][1]);
  const paint = () => { cur = look(at(sc)); C.draw(cur); C.focusReset(); quiet = 0; more = true; };
  await C.gl.compileAsync?.(C.scene, C.cam).catch(() => {}); await C.warm([1, 2, 3, 4, 5, 6].map(n => pose((TIME[n][0] + TIME[n][1]) / 2))); sc = scrollY; paint(); scenery(at(sc)); stage.classList.add('live');

  function frame(now) {
    const gap = now - prev, dt = Math.min(.05, gap / 1000); prev = now;
    const y = scrollY, inView = y < filmTop + film.offsetHeight + 40, d = y - sc;
    if (Math.abs(d) > H * 2.5) { sc = y; dirty = true; } else if (Math.abs(d) > .08) { sc += d * (1 - Math.exp(-dt * 12)); dirty = true; } else if (sc !== y) { sc = y; dirty = true; }
    const calmNow = Math.abs(mx - px) + Math.abs(my - py) > .0015, t = at(sc);
    if (calmNow && (t < .5 || (t > TIME[4][0] - .2 && t < TIME[4][1] + .25))) { const e = 1 - Math.exp(-dt * 4); px += (mx - px) * e; py += (my - py) * e; dirty = true; }
    if (!inView) return; if (turn(dt)) dirty = true;
    if (dirty) { dirty = false; paint(); scenery(t); seen++;
      if (gap < 160 && seen > 14) { slow = slow * .92 + gap * .08; if (slow > 22 && ratio > .7) { ratio = Math.max(.7, ratio * .85); C.size(W, H, ratio); slow = 15; seen = 0; dirty = true; } }
      if (seen > 2 && gap > (ratio > .75 ? 160 : 70)) { if (++heavy > 5) { heavy = 0; if (ratio > .75) { C.size(W, H, ratio = .7); dirty = true; } else return weak(); } } else if (heavy) heavy -= .5; // too much for this computer, even at the smallest size
      return; }
    seen = 0; quiet += dt; if (more && quiet > .09 && t > .02) more = C.refine(cur, dt); // at rest the picture settles into real focus
  }
  const weak = () => { if (tick3D !== frame) return; tick3D = null; watch.disconnect(); removeEventListener('resize', resize); startReel().catch(flat); setTimeout(() => C.gl.dispose(), 500); }; $('.gl').addEventListener('webglcontextlost', weak); // the graphics card gave up
  tick3D = frame;
  window.__lumino = { C, pose, bases, at: t => { sc = filmTop + t * H; scrollTo(0, sc); cur = look(t); C.draw(cur); C.focusReset(); scenery(t); }, still: (t, n = 24) => { cur = look(t); C.cfg.samples = n; C.focusReset(); while (C.refine(cur, .2)); const g = C.gl.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }, info: () => ({ W, H, ratio, slow, calls: C.gl.info.render.calls, tris: C.gl.info.render.triangles }), TIME };
}

/* the same film without 3D graphics: finished pictures of the camera, placed by the same sums */
async function startReel() {
  const { createReel } = await import('./reel.js'), was = $('.gl'), canvas = was.cloneNode(), REF = [1500, 778], ref = bases(...REF, REF[1], false); was.replaceWith(canvas); // a canvas that has held 3D can't hold pictures
  const hero = $('.herocam'), at = y => clamp((y - filmTop) / H, 0, TIME[6][1]), reel = createReel(canvas, t => pose(t, ref, ...REF)); stage.classList.remove('live');
  let R = null, sc = scrollY, dirty = true, prev = 0, speed = 0, soft = 0, slow = 0, spare = false;
  const resize = () => { const keep = H && sc > filmTop && (sc - filmTop) / H < TIME[6][1] ? (sc - filmTop) / H : -1, old = H; measure(); if (keep >= 0 && H !== old) { sc = filmTop + keep * H; lenis.resize(); lenis.scrollTo(sc, { immediate: true, force: true }); }
    layout(); R?.size(W, H, spare ? .75 : Math.min(devicePixelRatio || 1, 1.25)); dirty = true; };
  new ResizeObserver(resize).observe(stage); addEventListener('resize', resize); resize(); hero.style.transition = 'opacity .2s linear';
  const tick = now => {
    const gap = now - prev, dt = Math.min(.05, gap / 1000), y = scrollY, d = y - sc, from = sc; prev = now; if (y > filmTop + film.offsetHeight + 40) return;
    sc = Math.abs(d) > H * 2.5 || Math.abs(d) < .08 ? y : sc + d * (1 - Math.exp(-dt * 12)); speed += (Math.abs(sc - from) / H / Math.max(dt, .004) - speed) * .25; const t = at(sc), mix = spare ? 0 : clamp(speed * 3 - .1); // pictures melt into each other only while things move
    if (sc === from && !dirty && Math.abs(mix - soft) < .01 && !R?.fresh()) return; dirty = false; soft = mix;
    const shown = R && t > TIME[1][1] && R.draw(t, pose(t), soft); stage.classList.toggle('live', !!shown); hero.style.opacity = shown || t <= TIME[1][1] ? '' : 1 - win(t, [TIME[1][1], .4]); scenery(t);
    if (gap < 200) { slow = slow * .94 + gap * .06; if (slow > 34 && !spare && shown) { spare = true; resize(); } }
  };
  tick3D = tick; R = await reel; resize();
}
/* real 3D graphics, or a slow stand-in worked out by the processor? */
function strong() {
  try {
    const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!g) return false;
    const info = g.getExtension('WEBGL_debug_renderer_info'), name = String(info ? g.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''); g.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch { return false; }
}

let tick3D = null; measure();
if (moving) {
  layout(); scenery(clamp((scrollY - filmTop) / H, 0, TIME[6][1]));
  addEventListener('resize', () => { if (!tick3D) { measure(); layout(); } });
  let was = 0; const loop = now => { lenis.raf(now); pageMotion(scrollY); if (TOUCH) land(Math.min(.05, (now - was) / 1000)); was = now; if (tick3D) tick3D(now); else scenery(clamp((scrollY - filmTop) / H, 0, TIME[6][1])); requestAnimationFrame(loop); };
  requestAnimationFrame(loop); (strong() ? start3D().catch(e => { console.warn(e); return startReel(); }) : startReel()).catch(e => { console.warn(e); flat(); });
} else { flat(); addEventListener('scroll', () => pageMotion(scrollY), { passive: true }); pageMotion(scrollY); }
function flat() { filmed = false; tick3D = null; root.classList.remove('film-on'); $('.herocam').removeAttribute('style'); $$('.still').forEach(i => { i.src = UP.matches ? i.dataset.src.replace('.webp', '-tall.webp') : i.dataset.src; }); $$('.ledge,.one h1,.one .small,.one .lead').forEach(e => e.removeAttribute('style')); }
