// The Lumino One in 3D: loads the Blender model, gives it its materials and light, and draws it at any pose.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { leather } from './leather.js';

const RAD = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const NOFALL = [-2, 0, 1, 0], WHITE = [1, 1, 1], MOVE = { eye: [0, 0, 0], dials: [0, -.46, 0], mode: [0, -.46, 0], knob: [0, -.46, 0], nub: [0, -.5, 0], lug: [.34, 0, 0], stud: [0, 0, -.09], lens: [0, 0, -.42], finder: [0, 0, -.4] }, FACE = .55, FLAT = .22, DEEP = .62, WIDE = .14, PLATE = 2.829, SHIFT = { dials: [-.06, .37, 1, 1.45], mode: [.25, -.07, 1.30, 1.30], knob: [0, 0, 1, 1] }, // frame 2 shows a deeper body, with taller dials further apart: move x, move z, width, height
  REST = { dials: [-1.45, .17], mode: [-.524, -.13], knob: [-1.46, -.34] };
export const PIVOT = [0, 1.5, .5], HERO = { s: 124.2, X: 851.5, Y: 525.7, d: 14.15, w: 1713, h: 918, crop: [530, 295, 650, 435] }; // where the camera sits in the opening artwork

/* ---------- shader additions shared by every solid part ---------- */
const VERT_IN = 'varying vec3 vP;varying vec3 vNo;varying vec3 vG;varying vec3 vGn;varying vec4 vHero;uniform mat4 uLocal,uHero,uSelf;uniform float uRound;\n';
const VERT = '\n{vec4 lp=uLocal*vec4(transformed,1.);vP=lp.xyz;vNo=normalize(mat3(uLocal)*normal);vHero=uHero*lp;mat4 gm=uSelf*modelMatrix;vG=(gm*vec4(transformed,1.)).xyz;vGn=mat3(gm)*normal;}\n';
const FRAG_IN = `varying vec3 vP;varying vec3 vNo;varying vec3 vG;varying vec3 vGn;uniform vec3 uRing;varying vec4 vHero;uniform sampler2D uArt;uniform float uMix,uGrain,uAmber,uRelief,uFold,uCalm,uBase,uRound;uniform vec3 uHide;uniform vec3 uMetal;uniform vec4 uFall;uniform mat3 uRot;uniform vec3 uEye;
float h3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec4 nd(vec3 x){vec3 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
float a=h3(i),b=h3(i+vec3(1,0,0)),c=h3(i+vec3(0,1,0)),d=h3(i+vec3(1,1,0)),e=h3(i+vec3(0,0,1)),g=h3(i+vec3(1,0,1)),h=h3(i+vec3(0,1,1)),k=h3(i+vec3(1,1,1));
float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+h,k6=a-b-e+g,k7=-a+b+c-d+e-g-h+k;
return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));}\n`;
const METAL = `{vec3 q=vP*235.;float w=length(fwidth(q));if(w<1.9){vec3 g=nd(q).yzw*(1.-smoothstep(.6,1.9,w))+(w<.83?nd(q*2.3+7.).yzw*.8*(1.-smoothstep(.26,.83,w)):vec3(0.));g=uRot*g;normal=normalize(normal-uGrain*(g-dot(g,normal)*normal));}}\n`;
// contact shading traced in Blender: it dims bounced light fully and direct light a little
const SHADE = `{float ao=mix(mix(vColor.r,vColor.g,min(uFold,1.)),vColor.b,max(uFold-1.,0.));reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=mix(ao*ao,ao,.5);reflectedLight.directDiffuse*=mix(1.,ao,.45);reflectedLight.directSpecular*=mix(1.,ao,.6);}\n`;
// the lit ring round the shutter: each point is lit by the nearest part of the ring
const RING = `if(uAmber>.002){vec3 d=vG-uRing;vec2 r=normalize(d.xz+1e-5)*.385;vec3 L=vec3(r.x-d.x,-d.y,r.y-d.z);float l=dot(L,L);float nl=max(dot(normalize(vGn),L)/sqrt(l+1e-4)*.85+.15,0.);totalEmissiveRadiance+=uAmber*vec3(1.,.42,.07)*diffuseColor.rgb*nl*(.55/(1.+l*34.)+.085/(1.+l*7.));}\n`;
// at the very top of the page the model wears the pixels of the opening artwork itself, then its own materials take over
const FALL = `outgoingLight*=mix(1.,mix(1.,uFall.z,smoothstep(uFall.x,uFall.y,vP.x)),uFall.w*FW);\n`; // light dying away across the camera: from x, to x, how dark, how much
const ART = `{vec2 a=vHero.xy/vHero.w;float f=smoothstep(.02,.30,dot(normalize(vNo),uEye));vec3 c=texture2D(uArt,a).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,c,uMix*mix(1.,f,.0));}\n`;

export async function createCamera(canvas, { base = '', art = true, texSize = 2048, shadow = 2048, steps = 6 } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.setClearColor(0, 0);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .5, 60), rooms = [], room3 = i => rooms[i] ||= studio(gl, i / steps); // each light set is built once, the rest quietly in the first frames
  const key = new THREE.DirectionalLight(0xffffff, 1), rim = new THREE.DirectionalLight(0xffffff, 1);
  key.castShadow = true; key.shadow.mapSize.set(shadow, shadow); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 4, far: 26 });
  const turn = new THREE.Group(), hold = new THREE.Group(); turn.add(hold); scene.add(turn, key, key.target, rim, rim.target);

  const [gltf, tex] = await Promise.all([loadModel(base), textures(gl, base, art)]);
  const root = gltf.scene, skin = await leather(gl, texSize); root.updateMatrixWorld(true);
  const U = { uArt: { value: tex.art }, uMix: { value: 0 }, uAmber: { value: 0 }, uFall: { value: new THREE.Vector4(-2, 0, 1, 0) }, uMetal: { value: new THREE.Vector3(1, 1, 1) }, uFold: { value: 0 }, uCalm: { value: 0 }, uBase: { value: 1 }, uRound: { value: 0 }, uHide: { value: new THREE.Vector3(1, 1, 1) }, uSelf: { value: new THREE.Matrix4() }, uRing: { value: new THREE.Vector3() }, uRelief: { value: .4 }, uRot: { value: new THREE.Matrix3() }, uHero: { value: heroMatrix() }, uEye: { value: new THREE.Vector3(0, 0, 1) } };
  const { groups, mats } = dress(root, tex, skin, U), shapes = []; hold.add(root); root.traverse(o => { if (o.morphTargetInfluences?.length) shapes.push(o); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: haloTex(), color: 0xff7a14, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 })); glow.rotation.x = -Math.PI / 2; glow.position.set(-1.45, 3.03, .17); hold.add(glow);

  const q = new THREE.Euler(0, 0, 0, 'ZXY'), c = new THREE.Color(), m3 = new THREE.Matrix4(), eye = new THREE.Vector2(); let W = 1, H = 1;
  /* pose: p = the point of the camera to hold on to, X/Y = where that point sits on screen, s = pixels per unit there, d = viewing distance */
  function draw(o, j) {
    const { X, Y, s, yaw = 0, pitch = 0, roll = 0, d = 14.15, p = PIVOT, light = 1, mix = 0, lit = 0, finder = 0, sink = 0, apart = 0, macro = 0, env = 1, sun = 1, side = 0, fold = 0, knob = 0, deep = 0, band = 0, nub = 0, calm = 0, round = 0, base = 1, hide = WHITE, edge = 1, room, metal = 1, tint = WHITE, fall = NOFALL } = o;
    cam.fov = 2 * Math.atan(H / (2 * s * d)) / RAD; cam.aspect = W / H; cam.near = Math.max(.3, d - 6); cam.far = d + 12; cam.position.set(eye.x, eye.y, d); cam.setViewOffset(W, H, W / 2 - X, H / 2 - Y, W, H); cam.updateProjectionMatrix();
    hold.position.set(-p[0], -p[1], -p[2]); turn.setRotationFromEuler(q.set(pitch * RAD, yaw * RAD, roll * RAD, 'ZXY')); turn.updateMatrixWorld(true); U.uRot.value.setFromMatrix4(m3.multiplyMatrices(cam.matrixWorldInverse, turn.matrixWorld));
    U.uMix.value = mix;
    /* moving parts: the lens collapses against the body like a pocket camera (fold 1) or slides right in (fold 2), the dials duck for the leather close-up; the body drops back behind the screen for the last shot */
    const k = lerp(1, .47, apart), sz = lerp(1, FLAT, clamp(fold)), away = clamp(fold - 1);
    const kz = 1 + DEEP * deep;
    for (const n in groups) if (n !== 'panel') {
      const g = groups[n], m = MOVE[n] || [0, 0, 0], v = SHIFT[n], a = n === 'lens' ? away : n === 'stud' ? Math.max(sink, away) : n === 'knob' ? Math.max(sink, 1 - knob) : n === 'nub' ? 1 - nub : sink;
      let sx = 1, sy = 1, z = kz, x0 = m[0] * a, y0 = m[1] * a, z0 = m[2] * a;
      if (v) { const [rx, rz] = REST[n]; sx = z = lerp(1, v[2], deep); sy = lerp(1, v[3], deep); x0 += v[0] * deep + rx * (1 - sx); z0 += v[1] * deep + rz * (1 - sx); y0 += PLATE * (1 - sy); }
      else {
        sx = 1 + WIDE * deep; x0 += -2.3 * (1 - sx) - .17 * deep; z0 *= kz;
        if (n === 'lens') { z0 += FACE * (1 - sz) * kz; z = kz * sz; }
        else if (n === 'top') { sy = 1 + .25 * deep; y0 += PLATE * (1 - sy); }
        else if (n === 'lug') { x0 -= .09 * deep; y0 += .09 * deep; }
        else if (n === 'cup' || n === 'shoe') { x0 += .34 * deep + (n === 'shoe' ? .95 * band : 0); y0 += .05 * band - .04 * deep; }
        else if (n === 'win' || n === 'finder' || n === 'eye') { sy = 1 + .14 * band; y0 += 2.612 * (1 - sy); z0 += .09 * band; }
        else if (n === 'skin') { x0 += .06 * deep; sy = 1 - .057 * deep; z = kz * (1 - .035 * deep); }
      }
      g.scale.set(k * sx, k * sy, k * z); g.position.set(x0 * k + .30 * (1 - k), y0 * k + 1.335 * (1 - k), z0 * k + .12 * apart);
    }
    groups.lens.visible = away < .999; for (const n of ['win', 'eye', 'shoe', 'cup']) groups[n].visible = round < .02; groups.stud.visible = Math.max(sink, away) < .999; for (const n of ['dials', 'mode', 'lug']) groups[n].visible = sink < .999; groups.knob.visible = knob > .001 && sink < .999; groups.nub.visible = nub > .001; U.uFold.value = fold; U.uCalm.value = calm; U.uHide.value.set(...hide); U.uBase.value = base; U.uRound.value = round;
    for (const o of shapes) { o.morphTargetInfluences[0] = band; o.morphTargetInfluences[1] = round; } U.uSelf.value.copy(hold.matrixWorld).invert(); U.uRing.value.set(-1.45 + SHIFT.dials[0] * deep, PLATE + .206 * lerp(1, SHIFT.dials[3], deep), .17 + SHIFT.dials[1] * deep); glow.position.set(U.uRing.value.x, U.uRing.value.y - .005, U.uRing.value.z);
    groups.eye.position.z -= .14 * finder;
    /* light: dusk on the ledge, a bright studio on the paper */
    const t = clamp(light); scene.environment = room3(Math.round(clamp(room ?? t * 2, 0, 2) * steps)); scene.environmentIntensity = env; U.uFall.value.set(...fall); U.uRelief.value = macro; U.uMetal.value.set(...tint).multiplyScalar(metal);
    key.color.set(0xfff0e6).lerp(c.set(0xfffaf5), t); key.intensity = lerp(2.3, 2.7, t) * sun; key.position.set(lerp(-5.5, -9.5, side), lerp(8, 5.5, side), lerp(lerp(6.5, 8, t), 4.2, side));
    rim.color.set(0xff7a34).lerp(c.set(0xfff0e4), t); rim.intensity = lerp(2.4, .7, t) * edge; rim.position.set(lerp(-9, 7, t), lerp(-.5, 3, t), lerp(-1.5, -4, t));
    U.uAmber.value = lit; glow.material.opacity = lit * .62; glow.visible = lit > .01; mats.light.color.setRGB(lerp(.10, 1, lit), lerp(.06, .42, lit), lerp(.04, .045, lit)); mats.leather.normalScale.setScalar(lerp(1.0, 2.0, macro) * (1 - .62 * calm));
    mats.finder.opacity = finder; mats.finder.visible = finder > .003; mats.glass.opacity = .10 * (1 - mix);
    if (j) { key.position.x += j.lx; key.position.y += j.ly; }
    gl.setRenderTarget(null); gl.render(scene, cam);
  }
  /* focus: many slightly different viewpoints averaged into one picture, the way a real lens does it */
  const cfg = { samples: 56 }, full = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(); flat.add(sheet); sheet.frustumCulled = false;
  const V2 = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', M2 = (uniforms, fragmentShader, o) => new THREE.ShaderMaterial({ uniforms, vertexShader: V2, fragmentShader: 'varying vec2 v;' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const adder = M2({ t: { value: null } }, 'uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  const shower = M2({ a: { value: null }, b: { value: null }, n: { value: 1 }, k: { value: 0 } }, 'uniform sampler2D a,b;uniform float n,k;void main(){gl_FragColor=mix(texture2D(a,v),texture2D(b,v)/n,k);}', { blending: THREE.NoBlending });
  let sum = null, now = null, still = null, count = 0, shown = 0;
  function focusReset() { count = 0; shown = 0; }
  /* call once per frame while the pose stays the same; returns false once the picture is finished */
  function refine(o, dt) {
    const db = gl.getDrawingBufferSize(new THREE.Vector2());
    if (!sum || sum.width !== db.x || sum.height !== db.y) { sum?.dispose(); now?.dispose(); still?.dispose(); sum = new THREE.WebGLRenderTarget(db.x, db.y, { type: THREE.HalfFloatType, depthBuffer: false }); now = new THREE.FramebufferTexture(db.x, db.y); still = new THREE.FramebufferTexture(db.x, db.y); count = 0; }
    const N = cfg.samples; if (!count) { draw(o); gl.copyFramebufferToTexture(still); gl.setRenderTarget(sum); gl.setClearColor(0, 0); gl.clear(); shown = 0; }
    if (count < N) {
      const r = Math.sqrt((count + .5) / N), a = count * 2.399963, A = o.blur || 0, d = o.d ?? 14.15, f = o.focus || 0, ax = A * r * Math.cos(a), ay = A * r * Math.sin(a), m = o.s * d / (d - f), h = (i, b) => { let x = 0, q = 1 / b; for (i++; i; i = Math.floor(i / b), q /= b) x += (i % b) * q; return x - .5; };
      eye.set(ax, ay); draw({ ...o, X: o.X + m * ax + h(count, 2) * .9, Y: o.Y - m * ay + h(count, 3) * .9 }, { lx: h(count, 5) * 2.4, ly: h(count, 7) * 2.4 }); eye.set(0, 0);
      gl.copyFramebufferToTexture(now); sheet.material = adder; adder.uniforms.t.value = now; gl.setRenderTarget(sum); gl.autoClear = false; gl.render(flat, full); gl.autoClear = true; count++;
    }
    shown = Math.min(1, shown + (count > N * .3 ? dt * 2.2 : 0)); const e = shown * shown * (3 - 2 * shown);
    sheet.material = shower; const u = shower.uniforms; u.a.value = still; u.b.value = sum.texture; u.n.value = Math.max(1, count); u.k.value = e; gl.setRenderTarget(null); gl.render(flat, full);
    return count < N || shown < 1;
  }
  function size(w, h, ratio) { W = w; H = h; gl.setPixelRatio(ratio); gl.setSize(w, h, false); count = 0; }
  /* before anything is shown: build every light set and send every part to the graphics card, a little per frame, so nothing has to load while you scroll */
  async function warm(poses) {
    const next = () => new Promise(requestAnimationFrame); gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2);
    for (const o of poses) { draw(o); await next(); }
    for (const t of Object.values(tex)) if (t.image) gl.initTexture(t);
    for (let i = 0; i <= 2 * steps; i++) if (!rooms[i]) { room3(i); await next(); }
    gl.setScissorTest(false);
  }
  return { gl, scene, cam, warm, draw, refine, focusReset, size, cfg, groups, mats, key, rim, U, tex, rooms };
}

/* the opening artwork's own viewpoint, as a texture matrix */
function heroMatrix() {
  const { s, X, Y, d, w, h, crop } = HERO, cam = new THREE.PerspectiveCamera(2 * Math.atan(h / (2 * s * d)) / RAD, w / h, 1, 60); cam.position.set(0, 0, d); cam.setViewOffset(w, h, w / 2 - X, h / 2 - Y, w, h); cam.updateMatrixWorld(true);
  const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(new THREE.Matrix4().makeTranslation(-PIVOT[0], -PIVOT[1], -PIVOT[2])), [x, y, cw, ch] = crop;
  // clip space to artwork pixels to the cropped picture (v counted from the bottom)
  const sx = w / 2 / cw, sy = h / 2 / ch, ox = (w / 2 - x) / cw, oy = 1 - (h / 2 - y) / ch; return new THREE.Matrix4().set(sx, 0, 0, ox, 0, sy, 0, oy, 0, 0, 1, 0, 0, 0, 0, 1).multiply(m);
}
async function loadModel(base) {
  const L = new GLTFLoader();
  try { return await L.loadAsync(base + 'model/lumino.glb'); }
  catch { const { default: t } = await import('./model/lumino.js'); return L.parseAsync(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer, ''); } // hosts that refuse .glb files
}
async function textures(gl, base, art) {
  const L = new THREE.TextureLoader(), an = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const get = async (f, srgb = true, flip = false) => { const t = await L.loadAsync(`${base}img/${f}.webp`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.anisotropy = an; return t; };
  const [glass, screen, finder, dial, a] = await Promise.all([get('glass'), get('screen'), get('finder'), get('dial'), art ? get('art', false, true) : null]);
  return { glass, screen, finder, dial, art: a || new THREE.Texture() };
}
function dress(root, tex, skin, U) {
  const D = THREE.DoubleSide, S = o => new THREE.MeshStandardMaterial(o), P = o => new THREE.MeshPhysicalMaterial(o), B = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o }), mats = {};
  for (const t of [skin.normal, skin.tone]) t.repeat.set(1, 1);
  const make = {
    champagne: () => S({ color: 0xd9b9a6, metalness: .95, roughness: .39 }), gunmetal: () => S({ color: 0x8b7364, metalness: .92, roughness: .40, side: D }), darkmetal: () => S({ color: 0x3a302b, metalness: .75, roughness: .40, side: D }),
    leather: () => mats.leather = P({ color: 0xffffff, map: skin.tone, normalMap: skin.normal, normalScale: new THREE.Vector2(.9, .9), roughness: .5, specularIntensity: 1, specularColor: new THREE.Color(0xffc08a) }),
    bezel: () => S({ color: 0x261d18, roughness: .5, metalness: .12, side: D }), black: () => S({ color: 0x1d1917, roughness: .44, metalness: .15, side: D }), blackmatte: () => S({ color: 0x0c0b0a, roughness: .82, side: D }), satin: () => S({ color: 0x40332c, metalness: .7, roughness: .5 }),
    dial_top: () => S({ color: 0xffffff, map: tex.dial, roughness: .62, metalness: 0, envMapIntensity: .55 }), window: () => P({ color: 0x0b1620, roughness: .06, clearcoat: 1, iridescence: .8, iridescenceIOR: 1.6 }), eyepiece_glass: () => P({ color: 0x1d1030, roughness: .06, clearcoat: 1, iridescence: .7 }),
    engraving: () => B({ color: 0xe6ded4 }), shutter_light: () => (mats.light = B({ color: 0x402010 })), screen: () => B({ map: tex.screen }), lens_coating: () => B({ map: tex.glass }),
    finder: () => (mats.finder = B({ map: tex.finder, transparent: true, opacity: 0 })), glass: () => (mats.glass = P({ color: 0x0a0f0c, transparent: true, opacity: .1, depthWrite: false, roughness: .03, clearcoat: 1 })),
  }, groups = {}, meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const n = o.material.name, [g] = o.name.split('-'), local = o.matrixWorld.clone(), solid = !/glass$|finder/.test(n) || n === 'eyepiece_glass'; const m = o.material = (make[n] || make.black)();
    if (solid) { m.vertexColors = !!o.geometry.getAttribute('color'); patch(m, n, local, U); }
    if (!groups[g]) { groups[g] = new THREE.Group(); groups[g].name = g; }
    o.matrixAutoUpdate = false; o.matrix.copy(local); groups[g].add(o); o.castShadow = o.receiveShadow = !m.transparent && n !== 'engraving'; o.frustumCulled = false;
  }
  while (root.children.length) root.remove(root.children[0]); for (const g in groups) root.add(groups[g]);
  return { groups, mats };
}
function patch(m, name, local, U) {
  const lit = !m.isMeshBasicMaterial, metal = /champagne|gunmetal|darkmetal|satin/.test(name), hide = name === 'leather';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uLocal: { value: local }, uGrain: { value: name === 'champagne' ? .0125 : .010 }, uDark: { value: new THREE.Color(0x2b0b02) }, uLight: { value: new THREE.Color(0xa84d1c) } });
    s.vertexShader = VERT_IN + s.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>' + VERT + (hide ? 'vMapUv.y=mix(vMapUv.y,1.-vP.y/1.55,uRound);vNormalMapUv.y=mix(vNormalMapUv.y,1.-vP.y/1.55,uRound);' : ''));
    let f = s.fragmentShader.replace('#include <color_fragment>', '');
    if (metal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + METAL);
    // from afar the folds run across the grip in loose waves; close up they lie in rows
    if (hide) f = f.replace('#include <map_fragment>', 'mat2 T=mat2(.42,.907,-.907,.42);vec4 L1=texture2D(map,T*vMapUv*1.05),L2=texture2D(map,vMapUv*.68+.13),lt=mix(L1,L2,uRelief);lt.g=mix(lt.g,.62,uCalm*.62);lt.b=mix(lt.b,.92,uCalm*.7);lt.a*=1.-uCalm*.8;diffuseColor.rgb=mix(uDark,uLight,smoothstep(.0,.95,lt.g))*mix(.045,1.,lt.b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.31,.085),lt.a*mix(.30,.36,uRelief));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.40,smoothstep(.45,.95,lt.r)*lt.b);')
      .replace('#include <normal_fragment_maps>', 'vec3 n1=texture2D(normalMap,T*vNormalMapUv*1.05).xyz*2.-1.;n1.xy=n1.xy*T;vec3 mapN=mix(n1,texture2D(normalMap,vNormalMapUv*.68+.13).xyz*2.-1.,uRelief);mapN.xy*=normalScale;normal=normalize(tbn*mapN);');
    if (lit) f = f.replace('#include <opaque_fragment>', (name === 'champagne' ? 'outgoingLight*=uMetal*mix(uBase,1.,smoothstep(.10,.80,vP.y))*mix(1.,(1.+.55*exp(-pow((vP.x+1.86)/.13,2.)))*mix(1.,.50,smoothstep(-1.74,-1.10,vP.x)),uRound);' : hide ? 'outgoingLight*=uHide;' : '') + FALL.replace('FW', name === 'champagne' ? 'mix(1.,.16,uRound)' : '1.') + '#include <opaque_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + RING);
    if (lit && m.vertexColors) f = f.replace('#include <aomap_fragment>', SHADE);
    if (name === 'shutter_light') f = f.replace('#include <opaque_fragment>', '{float e=abs(length(vP.xz-vec2(-1.45,.17))-.372)/.018;outgoingLight*=mix(vec3(1.),mix(vec3(1.,1.75,3.6),vec3(1.,.72,.45),smoothstep(0.,1.,e)),step(.3,diffuseColor.r));}\n#include <opaque_fragment>');
    f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + ART);
    s.fragmentShader = FRAG_IN + (hide ? 'uniform vec3 uDark,uLight;\n' : '') + f;
  };
  m.customProgramCacheKey = () => name;
}
/* soft boxes with feathered edges, the way product photographers light metal. r: 0 = dusk on the ledge, 1 = dark macro set lit from above, 2 = bright studio */
function studio(gl, r) {
  const s = new THREE.Scene(), soft = paint(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, w * .08, w / 2, w / 2, w * .5); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#c0c0c0'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const add = (k, x, y, z, w, h, c, i) => { if (k <= 0) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(c).multiplyScalar(i * k), blending: THREE.AdditiveBlending, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const n = Math.max(0, 1 - r), a = 1 - Math.abs(r - 1), t = Math.max(0, r - 1), C = h => new THREE.Color(h); s.background = C(0x100f0f).multiplyScalar(n).add(C(0x0d0b0a).multiplyScalar(a)).add(C(0x857a72).multiplyScalar(t));
  add(n, -6, 9, 4, 11, 9, 0xffffff, 5.2); add(n, 6, 8, 7, 10, 8, 0xffffff, 2.2); add(n, 0, 10, -4, 15, 8, 0xffffff, 2.0); add(n, -9, -3, 3, 8, 5, 0xff7c36, 1.3); add(n, 2, 1.5, 12, 13, 8, 0xffffff, 1.3); add(n, 9, 0, -2, 7, 8, 0x6e6864, .9);
  add(a, -2, 5.5, -9, 18, 8, 0xfffcfa, 4.6); add(a, -2, 10, 3, 13, 9, 0xfffaf6, 5.4); add(a, -10, 0, -3.5, 7, 17, 0xffa05a, 1.0); add(a, 3, 1, 12, 9, 5, 0xfff4ec, .36); add(a, -8, -5, 7, 3, 7, 0xffe6cf, .9);
  add(t, -6, 9, 5, 13, 10, 0xffffff, 6.0); add(t, 8, 7, 6, 8, 9, 0xffffff, 2.4); add(t, -10, 1, 3, 6, 10, 0xffffff, 3.6); add(t, 0, 6, -10, 16, 8, 0xffffff, 1.9); add(t, 2, 1, 12, 12, 7, 0xffffff, 1.5); add(t, 0, -9, 1, 20, 18, 0xead2c0, .9);
  const g = new THREE.PMREMGenerator(gl), e = g.fromScene(s, .025).texture; g.dispose(); soft.dispose(); return e;
}
function paint(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function haloTex() { return paint(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2), r = .40 / 1.15; g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(r * .74, 'rgba(255,255,255,.14)'); g.addColorStop(r * .90, 'rgba(255,255,255,.55)'); g.addColorStop(r, 'rgba(255,255,255,.90)'); g.addColorStop(r * 1.10, 'rgba(255,255,255,.46)'); g.addColorStop(r * 1.34, 'rgba(255,255,255,.16)'); g.addColorStop(r * 1.8, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }); }
