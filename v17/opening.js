/* v17 opening (prototype, 2026-11-14): a real envelope in real-time 3D on the guest's phone.
   owner: Tomas | review date: 2026-11-21 | canonical path: projects/wedding-invite/comps/prototype.v17-opening/opening.js
   rollback: rm -rf projects/wedding-invite/comps/prototype.v17-opening

   A cotton envelope lies on a linen cloth under late-afternoon window light that falls through an olive tree (a projected
   light map, so the dappled shadow wraps over the flap as it lifts). The seal is the user's own wax seal, displaced into
   real relief. On the tap the wax presses, the flap peels from its tip, the seal snaps into its two halves (a few crumbs
   jump), the deckled flap swings up toward the camera and over, its liner glowing where the sun shines through the paper,
   and lies back on the cloth; the card slides up out of the pocket with weight, is lifted to the camera and becomes the
   screen. Its face is drawn at run time from the painted world under it (same images, same rects, same type), so the hand
   over to the world reveal is a cut between two identical frames. Motion is one clock (ms from the tap), seekable for tests.

   Geometry contract with tools/make_textures.py (world units, envelope width 1): envelope 1 x 2.2 centred on the origin,
   hinge y=+1.1, flap tip (and the seal centre) at y=0, mouth y=0.66; the table is z=0, the camera looks down -z. */
window.__envModule = true;   // from here the module owns the seal (the inline script in the page steps aside)
let THREE = null;   // three.js r170 (vendor/), imported after the page has loaded: the poster is the first paint

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const env = $('#env'), btn = $('.env-btn'), cv = $('#envgl');
const film = document.querySelector('.env-film');
const worldSeal = document.querySelector('.sheet .seal');      // v16's own seal (hidden): starts the world reveal, or its 2D opening
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);
const TEX = new URL('tex/', import.meta.url).href;              // next to this module, wherever the page is

/* ---- the clock (ms from the tap) ---- */
const T = {
  press: 0, crack: 250,            // press 0-110, the wax gives at 250
  lift0: 250, lift1: 1650,         // the flap: peel and swing, settles to ~1900
  card0: 1300, card1: 2750,        // the card slides up out of the pocket
  rise0: 2560, rise1: 3880,        // the card is lifted to the camera, the camera comes down to it
  unlit0: 2300, unlit1: 3880,      // the grade: the window light, the cloth and the card ease into the page's own paper and light
  hand: 4000,                      // the cut to the world
};
const WORLD_LEAD = 1550;           // v16: the world becomes visible 1.55 s after its seal is pressed

/* ---- the tap ALWAYS opens. Three ways out of the closed envelope:
   3D (the scene is ready and keeps time) / 2D (no WebGL, too slow to start, frames too slow, context lost, or a watchdog:
   the v16 folded-letter opening runs, the safety net) / still (reduced motion: a fade to the world at rest, no movement). */
let mode = null, ended = false, ready = false, pending = false, slow = false, tapAt = 0, abandon = false;
const page = document.getElementById('page');
const hooks = { abort3d: null };
function endEnvelope(ms) {
  // the envelope only leaves once the invitation under it is open (v16 pressed, or forced open): never a bare page behind it
  if (ended) return; ended = true; abandon = true;
  ensureOpened(() => { env.classList.add('env-out'); env.style.transitionDuration = ms + 'ms'; setTimeout(() => { env.hidden = true; root.classList.remove('env-on'); }, ms + 30); });
}
function forceOpen(why) {           // v16 could not be pressed (its script not in yet, an error): open the page by its classes
  console.info('envelope: the invitation was opened directly (' + why + ')');
  root.classList.remove('prego'); root.classList.add('warm', 'warm2', 'env-now');
  page.classList.add('opened'); requestAnimationFrame(() => page.classList.add('go'));
}
function ensureOpened(done) {
  const t0 = performance.now();
  (function check() {
    if (page.classList.contains('opened')) return done();
    const el = performance.now() - t0;
    if (el > 300 && !worldSeal.disabled) worldSeal.click();   // v16's script came in late: press it now
    if (el > 1200) { forceOpen('v16 did not open in 1.2 s'); return done(); }
    setTimeout(check, 50);
  })();
}
function plainHandover() {          // reduced motion
  if (mode) return; mode = 'still'; btn.disabled = true;
  pressWorld(); endEnvelope(400);
}
function fallback2d(why) {          // the v16 opening, from its closed letter (shown under the fading poster)
  if (ended || mode === '2d') return;
  const was = mode; mode = '2d'; btn.disabled = true; note('why2d', why);
  console.info('envelope: 2D opening (' + why + ')');
  if (hooks.abort3d) hooks.abort3d();
  abandon = true;
  if (!worldSeal.disabled) {
    root.classList.remove('env-3d'); root.classList.add('env-2d');
    void worldSeal.getBoundingClientRect();                   // the letter is laid out before its transitions start
    pressWorld();
  } else root.classList.add('env-now');                       // a 3D run past 2.45 s pressed it already: show the world at once
  endEnvelope(was === '3d' ? 160 : 260);
}
function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
root.classList.add('env-on');
const want3d = !reduce && Q.get('gl') !== '0' && webgl();

/* ---- the preload gate: the guest first sees calm blank paper while everything the tap needs is fetched, decoded, compiled
   and drawn once off screen (the 3D scene, the world's first art, the reveal's animations); the closed envelope appears when
   it is truly ready, so the tap moves on the next frame. Capped at GATE_MS after the link opens: then the poster shows and
   the tap still always opens (in 2D while the scene is not ready). CSS shows the envelope by itself at 16 s if this module
   never runs (the gate itself is capped at GATE_MS, 14 s; both were 4 s before 2026-11-15). Reduced motion has no gate. ---- */
const GATE_MS = +(Q.get('gate') || 14000);   // a phone on mobile data needs seconds for 3.5 MB: the white waits for the 3D (user, 2026-11-15: it opened without the folding)
const T0 = performance.now();
const timing = (window.__envTiming = { gateShown: null, ready3d: null, tap: null, firstMotion: null, mode: null });
const GATE_MIN = 1000;              // never shorter than this after the link opens: a load, not a flash
// the loading screen: pure white, a thin bar and a number that tell the real progress (the 3D's files, the page, the scene)
const LOAD = { three: 10, tex: 40, load: 20, scene: 15, probe: 15 }, got = {}; let shownPct = 0, targetPct = 0, loadRaf = 0;
const loadNum = document.getElementById('envnum'), loadBar = document.getElementById('envbar');
function prog(k, frac = 1) { got[k] = Math.max(got[k] || 0, Math.min(1, frac)); targetPct = Math.round(Object.keys(got).reduce((a, n) => a + (LOAD[n] || 0) * got[n], 0)); }
function paintLoad() {
  targetPct = Math.max(targetPct, Math.min(30, Math.floor(performance.now() / 200)));   // never a bar that looks stuck
  shownPct = Math.min(targetPct, shownPct + Math.max(1, (targetPct - shownPct) * 0.18));
  if (loadNum) loadNum.textContent = Math.round(shownPct) + '%';
  if (loadBar) loadBar.style.transform = 'scaleX(' + (shownPct / 100).toFixed(3) + ')';
  if (shownPct < 100 && !root.classList.contains('env-ready')) loadRaf = requestAnimationFrame(paintLoad);
}
if (loadNum) loadRaf = requestAnimationFrame(paintLoad);
function showEnvelope(why) {
  if (root.classList.contains('env-ready') || showEnvelope.queued) return;
  const wait = GATE_MIN - performance.now();
  if (wait > 0 && why !== 'reduced motion') { showEnvelope.queued = true; return setTimeout(() => { showEnvelope.queued = false; showEnvelope(why); }, wait); }
  if (why !== 'reduced motion' && loadNum && shownPct < 99.5) {          // let the guest see the bar arrive at 100 before the envelope shows
    targetPct = 100; showEnvelope.queued = true; return setTimeout(() => { showEnvelope.queued = false; shownPct = 100; paintLoad(); showEnvelope(why); }, 380);
  }
  root.classList.add('env-ready'); timing.gateShown = Math.round(performance.now()); timing.gateWhy = why;
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', '#F6EFDF');
}
if (!want3d) showEnvelope(reduce ? 'reduced motion' : 'no WebGL');
// the cap: if the 3D is not ready by now, this visit opens in 2D and the 3D boot stops, so no long GPU task can ever stand
// between a visible seal and its tap
else setTimeout(() => { if (!ready) { abandon = true; slow = true; } showEnvelope('cap'); }, Math.max(0, GATE_MS - T0));
const DBG = Q.get('dbg') === '1';
function note(k, v) { timing[k] = v; if (!DBG) return; let d = document.getElementById('env-dbg'); if (!d) { d = document.createElement('pre'); d.id = 'env-dbg'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;margin:0;padding:6px;font:11px/1.3 monospace;background:rgba(0,0,0,.75);color:#fff;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(d); } d.textContent = JSON.stringify(timing); }
function firstMotion(m) { timing.mode = m; requestAnimationFrame(() => { if (timing.firstMotion === null) timing.firstMotion = Math.round(performance.now() - timing.tap); }); }

btn.addEventListener('click', () => {
  if (mode || ended || window.__envTaken) return;
  if (reduce) return plainHandover();
  tapAt = timing.tap = performance.now(); btn.disabled = true; env.classList.add('env-opening');
  if (!want3d || slow) { fallback2d(!want3d ? 'no WebGL' : 'slow frames before the tap'); return firstMotion('2d'); }
  if (ready) return hooks.go();
  fallback2d('the scene was not ready at the tap'); firstMotion('2d');   // never make the guest wait
});
// watchdog: whatever happens, the envelope is gone 7 s after the tap
btn.addEventListener('click', () => setTimeout(() => { if (!ended) fallback2d('watchdog'); }, 7000), { once: true });
if (want3d) {
  start().catch((e) => { console.warn('envelope: 3D failed', e); note('why2d', '3D failed ' + (e && e.message)); slow = true; showEnvelope('3D failed'); });
}
// the world's first reveal, warmed while the gate is up: its art (including the five late pieces) fetched and decoded
function decodeWorld() {
  root.classList.add('warm', 'warm2');
  const urls = new Set();
  document.querySelectorAll('.world .stage *, .world2 .stage *').forEach((el) => {
    if (el.hasAttribute('data-lazy')) return;
    const m = /url\("?([^")]+)"?\)/.exec(getComputedStyle(el).backgroundImage); if (m) urls.add(m[1]);
  });
  return Promise.all([...urls].map((u) => { const im = new Image(); im.src = u; return im.decode().catch(() => {}); }));
}
// and its ~120 CSS animations created now, held paused (html.prego), released the moment v16's seal is pressed
function precreateReveal() { if (reduce) return; root.classList.add('prego'); document.getElementById('page').classList.add('go'); void document.body.offsetHeight; }
function pressWorld() { root.classList.remove('prego'); worldSeal.click(); }
const alive = () => !abandon && !mode && !ended && !window.__envTaken && !page.classList.contains('opened');
// a long main-thread step (GPU programs, the card, the timed frames) may only start with enough gate left: after the gate
// a visible seal must never wait behind one. Too late: this visit opens in 2D.
function roomFor(step, need) { if (!alive()) return false; if (GATE_MS - performance.now() >= need) return true; abandon = true; slow = true; note('why2d', 'no time left for ' + step); console.info('envelope: no time left in the gate for ' + step + ', the tap will open in 2D'); return false; }   // (__envTaken: the inline fallback took a tap before this module ran)   // the 3D boot goes on only while nobody has tapped and the cap has not passed
const until = (ms) => new Promise((r) => setTimeout(r, ms));
const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }))); loaded.then(() => prog('load'));

/* ---------------------------------------------------------------------------------------------------------------- */
async function start() {
  const TEXFILES = ['paper.webp', 'paper_n.webp', 'liner.webp', 'linen.webp', 'linen_n.webp', 'flap_a.webp', 'back.webp', 'back_a.webp', 'back_n.webp', 'card_a.webp', 'seal.webp', 'seal_h.webp', 'seal_top.webp', 'seal_bot.webp', 'seal_top_h.webp', 'seal_bot_h.webp', 'sprig.webp', 'gobo.webp', 'flap_out.webp', 'flap_shadow.webp'];
  let nTex = 0; TEXFILES.forEach((f) => { const im = new Image(); im.onload = im.onerror = () => prog('tex', ++nTex / TEXFILES.length); im.src = TEX + f; });          // the network starts now, in parallel
  THREE = await import('./vendor/three.module.min.js'); prog('three');
  // the GPU work waits for the page's load and v16's 600 ms frame probe (it picks the world's motion tier), so it never skews it
  await loaded; await until(650);
  if (!roomFor('the scene', 1200)) return;
  const worldArt = decodeWorld();
  // (?prec=mediump: tests only, renders as a GPU with no high-precision fragment shaders would)
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', precision: Q.get('prec') || 'highp' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = +(Q.get('exp') || 1.26);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const loader = new THREE.TextureLoader();
  const load = (f, srgb = true, rep) => new Promise((res, rej) => loader.load(TEX + f, (t) => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, maxAniso);
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    res(t);
  }, undefined, rej));
  const [paper, paperN, liner, linen, linenN, flapA, back, backA, backN, cardA, seal, sealH, sealTop, sealBot, sealTopH, sealBotH, sprig, gobo, flapOutTex, flapShadow] = await Promise.all([
    load('paper.webp', true, [1, 1]), load('paper_n.webp', false, [1, 1]), load('liner.webp', true, [1, 1]), load('linen.webp', true, [5, 5]),
    load('linen_n.webp', false, [10, 10]), load('flap_a.webp', false), load('back.webp'), load('back_a.webp', false), load('back_n.webp', false),
    load('card_a.webp', false), load('seal.webp'), load('seal_h.webp', false), load('seal_top.webp'), load('seal_bot.webp'),
    load('seal_top_h.webp', false), load('seal_bot_h.webp', false), load('sprig.webp'), load('gobo.webp'), load('flap_out.webp'), load('flap_shadow.webp', false),
  ]);

  /* ---- scene, light ---- */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcdbd9f);
  // near 0.8 (was 0.05): the depth buffer's precision goes to the scene, not to the first few centimetres in front of the
  // lens. With a 16-bit depth buffer (some phones) near 0.05 left ~8 mm steps at the envelope, coarser than the wax's lift
  // off the paper, so the paper could win over the wax. The nearest thing ever drawn is the card at ~4.5 units.
  const camera = new THREE.PerspectiveCamera(24, 1, 0.8, 24);
  const KEY = new THREE.Vector3(-2.3, 3.1, 4.4);                  // the window: upper left, low enough to rake
  const sun = new THREE.SpotLight(0xfff0dc, +(Q.get('sun') || 3.2), 0, 0.62, 0.75, 0);
  sun.position.copy(KEY); sun.target.position.set(0.15, 0.35, 0); sun.map = Q.get('v') === 'c' ? null : gobo;   // variant C: open daylight, no window
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.004;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 9; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xf7f5ef, 0xd2c8b4, +(Q.get('amb') || 1.25)); scene.add(hemi);
  const SUN0 = sun.intensity, HEMI0 = hemi.intensity, BG0 = new THREE.Color(0xcdbd9f), BG1 = new THREE.Color(0xf6efdf), SUNC0 = sun.color.clone(), SUNC1 = new THREE.Color(0xfff8ee);
  const fill = new THREE.DirectionalLight(0xfff2e0, 0.18); fill.position.set(2.5, -1, 3); scene.add(fill);

  /* ---- materials ---- */
  const paperMat = (map, normal, opts = {}) => new THREE.MeshStandardMaterial({ map, normalMap: normal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.93, metalness: 0, ...opts });
  const depthFor = (alphaMap, extra = {}) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap, alphaTest: 0.5, ...extra });

  const table = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: linen, normalMap: linenN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.97, color: 0xf4eadb }));
  table.receiveShadow = true; scene.add(table);
  const TABLE0 = table.material.color.clone(), TABLE1 = new THREE.Color(1.16, 1.2, 1.3);   // linen x this ~ the page's paper

  const env3 = new THREE.Group(); scene.add(env3);
  // the inside wall of the envelope, lined (seen above the mouth once the flap is up)
  const linerWall = liner.clone(); linerWall.wrapS = linerWall.wrapT = THREE.RepeatWrapping; linerWall.repeat.set(1.0, 2.2); linerWall.needsUpdate = true;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), paperMat(linerWall, paperN, { color: 0xe9e1d3 }));
  wall.position.z = 0.0015; wall.receiveShadow = true; env3.add(wall);
  // the near panel (side and bottom flaps), cut at the mouth
  const backMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), paperMat(back, backN, { alphaMap: backA, alphaTest: 0.5 }));
  backMesh.position.z = 0.0065; backMesh.castShadow = backMesh.receiveShadow = true; backMesh.customDepthMaterial = depthFor(backA);
  env3.add(backMesh);
  // a hairline of shade where the pocket opens (the inside is darker than the outside)
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.05), new THREE.MeshBasicMaterial({ color: 0x3b2f25, transparent: true, opacity: 0, depthWrite: false,
    alphaMap: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c); return t; })() }));
  lip.position.set(0, 0.66 + 0.025, 0.0062); env3.add(lip);

  /* ---- the card: its face is the world's first screen, drawn at run time (see paintCard) ---- */
  const CARD_W = 0.94, CARD_H = 2.1;
  const faceCanvas = document.createElement('canvas');
  const faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = Math.min(8, maxAniso);
  const card = new THREE.Group(); env3.add(card);
  const cardLit = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), paperMat(faceTex, paperN, { alphaMap: cardA, alphaTest: 0.5, normalScale: new THREE.Vector2(0.35, 0.35) }));
  cardLit.castShadow = cardLit.receiveShadow = true; cardLit.customDepthMaterial = depthFor(cardA); card.add(cardLit);
  const cardFlat = new THREE.Mesh(cardLit.geometry, new THREE.MeshBasicMaterial({ map: faceTex, alphaMap: cardA, alphaTest: 0.004, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  // (alphaTest is compared after opacity: at .5 the overlay popped in half way through the fade, the step guests saw; now .004)
  cardFlat.position.z = 0.0004; card.add(cardFlat);
  const CARD_Y0 = 1.04 - CARD_H / 2, CARD_Z0 = 0.004;

  /* ---- the flap: a grid bent row by row (the paper curls, the tip peels), outer face paper, inner face lined ---- */
  const NX = 20, NS = 72, D = 1.1, HY = 1.1, ZF = 0.0098;
  const fg = new THREE.BufferGeometry();
  const nv = (NX + 1) * (NS + 1), fpos = new Float32Array(nv * 3), fnor = new Float32Array(nv * 3), fuv = new Float32Array(nv * 2), fidx = [];
  for (let j = 0; j <= NS; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; fuv[k * 2] = i / NX; fuv[k * 2 + 1] = 1 - j / NS; }
  for (let j = 0; j < NS; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; fidx.push(a, c, b, b, c, d); }
  fg.setIndex(fidx); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(fnor, 3)); fg.setAttribute('uv', new THREE.BufferAttribute(fuv, 2));
  const linerFlap = liner.clone(); linerFlap.wrapS = linerFlap.wrapT = THREE.RepeatWrapping; linerFlap.repeat.set(1.0, 1.1); linerFlap.offset.set(0.0, 0.0); linerFlap.needsUpdate = true;
  const flapOut = new THREE.Mesh(fg, paperMat(flapOutTex, paperN, { alphaMap: flapA, alphaTest: 0.42, side: THREE.FrontSide }));
  const flapIn = new THREE.Mesh(fg, paperMat(linerFlap, paperN, { alphaMap: flapA, alphaTest: 0.42, side: THREE.BackSide, emissive: 0xffd9a8, emissiveMap: linerFlap, emissiveIntensity: 0 }));
  flapOut.castShadow = true; flapOut.receiveShadow = flapIn.receiveShadow = true;
  flapOut.customDepthMaterial = depthFor(flapA, { side: THREE.DoubleSide });
  flapOut.frustumCulled = flapIn.frustumCulled = false;
  env3.add(flapOut, flapIn);
  // the closed flap's deckle throws a hairline shadow on the panel under it (baked; the shadow map takes over once it lifts)
  const edgeShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, D), new THREE.MeshBasicMaterial({ color: 0x5a4632, alphaMap: flapShadow, transparent: true, opacity: 0.55, depthWrite: false }));
  edgeShadow.position.set(0, HY - D / 2, 0.0069); env3.add(edgeShadow);
  const rowY = new Float32Array(NS + 1), rowZ = new Float32Array(NS + 1), rowT = new Float32Array(NS + 1);
  function bendFlap(th0, curl) {
    let y = HY, z = ZF, prev = th0;
    for (let j = 0; j <= NS; j++) {
      const s = (j / NS) * D, th = th0 + curl * (s / D) * (s / D);
      if (j > 0) { const m = (prev + th) / 2, ds = D / NS; y -= Math.cos(m) * ds; z += Math.sin(m) * ds; }
      prev = th; rowY[j] = y; rowZ[j] = z; rowT[j] = th;
      const sn = Math.sin(th), cs = Math.cos(th);
      for (let i = 0; i <= NX; i++) { const k = (j * (NX + 1) + i) * 3; fpos[k] = -0.5 + i / NX; fpos[k + 1] = y; fpos[k + 2] = z; fnor[k] = 0; fnor[k + 1] = sn; fnor[k + 2] = cs; }
    }
    fg.attributes.position.needsUpdate = true; fg.attributes.normal.needsUpdate = true; fg.computeBoundingSphere();
  }
  function flapFrame(s) { // position (x=0) and angle at distance s from the hinge
    const f = Math.min(NS, Math.max(0, (s / D) * NS)), j = Math.min(NS - 1, Math.floor(f)), u = f - j;
    return { y: rowY[j] + (rowY[j + 1] - rowY[j]) * u, z: rowZ[j] + (rowZ[j + 1] - rowZ[j]) * u, th: rowT[j] + (rowT[j + 1] - rowT[j]) * u };
  }
  function ride(obj, x, s, lift, rz) { const f = flapFrame(s); obj.position.set(x, f.y + Math.sin(f.th) * lift, f.z + Math.cos(f.th) * lift); obj.rotation.set(-f.th, 0, rz); }

  /* ---- the seal (the user's wax, in relief) and the pressed olive sprig under it ---- */
  const SEAL = 0.30, HH = 0.63, WAX_H = +(Q.get('wax') || 0.026);
  const waxMat = (map, h) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, displacementMap: h, displacementScale: WAX_H, roughness: 0.38, metalness: 0, color: 0xf2f2f2 });
  // the broken halves (they tilt with the flap) are matte: diffuse light only, no specular or Fresnel term that a phone GPU
  // could blow out to white as they turn toward the window; the photo carries the wax's own sheen. They are drawn a step
  // toward the camera (polygon offset) so the paper under them never wins the depth test, whatever the depth buffer.
  // ?seal=flat (a diagnostic for a phone): the halves unlit, plain photo, no relief; ?seal=std: the old glossy halves.
  const SEALQ = Q.get('seal') || '';
  const halfMat = (map, h) => {
    const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
    if (SEALQ === 'flat') return new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, ...off });
    if (SEALQ === 'std') return waxMat(map, h);
    return new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, displacementMap: h, displacementScale: WAX_H, color: +(Q.get('halfc') || 0xffffff), ...off });
  };
  const waxDepth = (map, h) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, displacementMap: h, displacementScale: WAX_H });
  const sealWhole = new THREE.Mesh(new THREE.PlaneGeometry(SEAL, SEAL, 128, 128), waxMat(seal, sealH));
  const sealUp = new THREE.Group(), sealUpM = new THREE.Mesh(new THREE.PlaneGeometry(SEAL, SEAL * HH, 128, 80), halfMat(sealTop, sealTopH));
  const sealLo = new THREE.Mesh(new THREE.PlaneGeometry(SEAL, SEAL * HH, 128, 80), halfMat(sealBot, sealBotH));
  const SDX = 0.003, SDY = -0.005;   // the wax's visual centre (its photo carries a shadow to the lower right) on the screen centre, measured
  // the top half is laid onto the flap vertex by vertex (see conformUp): a rigid half on a curling flap went under the paper
  // near its broken edge, a white band that came and went as the flap peeled (user, 2026-11-15)
  sealUp.add(sealUpM); sealUpM.frustumCulled = false;
  const upGeo = sealUpM.geometry, upPos = upGeo.attributes.position, upNor = upGeo.attributes.normal;
  const upBase = Float32Array.from(upPos.array);
  const UP_DY = SEAL * (0.5 - HH / 2) + SDY;                  // the half's centre, up the flap from the tip
  for (const [m, map, h] of [[sealWhole, seal, sealH], [sealUpM, sealTop, sealTopH], [sealLo, sealBot, sealBotH]]) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = waxDepth(map, h); }
  sealWhole.position.set(SDX, SDY, ZF + 0.0022); sealLo.position.set(SDX, -SEAL * (0.5 - HH / 2) + SDY, 0.0071);
  sealUp.visible = sealLo.visible = false;
  env3.add(sealWhole, sealUp, sealLo);
  const SPRIG_W = 0.40, SPRIG_H = SPRIG_W * 512 / 495;
  const sprigM = new THREE.Mesh(new THREE.PlaneGeometry(SPRIG_W, SPRIG_H), new THREE.MeshStandardMaterial({ map: sprig, alphaTest: 0.5, roughness: 0.72, side: THREE.DoubleSide }));
  sprigM.castShadow = true; sprigM.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sprig, alphaTest: 0.5 });
  const sprigG = new THREE.Group(); sprigG.add(sprigM); sprigM.position.set(-0.15, 0.155, 0); // relative to the tip
  env3.add(sprigG);
  // crumbs: little flakes of wax thrown off at the crack
  const crumbs = [];
  const crumbMat = new THREE.MeshStandardMaterial({ color: 0x8e4a33, roughness: 0.45 });
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0045 + rnd() * 0.004, 0), crumbMat);
    m.scale.set(1, 0.6 + rnd() * 0.5, 0.45); m.castShadow = true; m.visible = false;
    const a = (rnd() - 0.5) * Math.PI * 1.1 + (i % 2 ? 0 : Math.PI);
    m.userData = { x0: (rnd() - 0.5) * SEAL * 0.8, vx: Math.cos(a) * (0.05 + rnd() * 0.12), vy: -0.02 - rnd() * 0.08 + Math.sin(a) * 0.04, vz: 0.12 + rnd() * 0.12, spin: rnd() * 20 };
    crumbs.push(m); env3.add(m);
  }

  // lay the top wax half onto the flap as it is bent now: each vertex sits on the flap at its own distance from the tip,
  // lifted along the flap's normal (the wax relief is then displaced along that same normal in the shader); the part of
  // the wax that overhangs the tip carries on along the tip's direction
  function conformUp(rz, lift) {
    const cz = Math.cos(rz), sz = Math.sin(rz), a = upPos.array, n = upNor.array;
    const tip = flapFrame(D), tsn = Math.sin(tip.th), tcs = Math.cos(tip.th);
    for (let i = 0; i < a.length; i += 3) {
      const bx = upBase[i], by = upBase[i + 1];
      const x = bx * cz - by * sz + SDX, d = bx * sz + by * cz + UP_DY;   // across, and up the flap from the tip
      let y, z, sn, cs;
      if (d >= 0) { const f = flapFrame(D - d); sn = Math.sin(f.th); cs = Math.cos(f.th); y = f.y; z = f.z; }
      else { sn = tsn; cs = tcs; y = tip.y + cs * d; z = tip.z - sn * d; }   // beyond the tip: straight on (d < 0)
      a[i] = x; a[i + 1] = y + sn * lift; a[i + 2] = z + cs * lift;
      n[i] = 0; n[i + 1] = sn; n[i + 2] = cs;
    }
    upPos.needsUpdate = true; upNor.needsUpdate = true;
  }

  /* ---- timing helpers ---- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const bez = (x1, y1, x2, y2) => (x) => { // cubic-bezier, solved by Newton
    let t = x; for (let i = 0; i < 6; i++) { const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x; const dx = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t; if (Math.abs(dx) < 1e-6) break; t = clamp(t - cx / dx); }
    return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  };
  const eFlap = bez(0.5, 0.0, 0.3, 1.0);     // unsticks slowly, swings, lands soft
  const eCard = bez(0.55, 0.0, 0.12, 1.0);     // stiction, then a glide that runs out on friction
  const eRise = bez(0.45, 0.0, 0.15, 1.0);
  const eCam = bez(0.42, 0.0, 0.2, 1.0);
  const TH_END = Math.PI - 0.03;

  function flapAt(t) {
    // until the wax gives, the flap lies flat. (It used to bow up under the press, but a bowed flap rose about 3 cm above the
    // still-flat whole seal, so the paper covered the seal's top for the first quarter second, then the halves came back at
    // the crack: the white blip the user saw on the top of the seal, 2026-11-15.)
    if (t < T.crack) return { th0: 0, curl: 0 };
    const p = span(t, T.lift0, T.lift1), th0 = lerp(0, TH_END, eFlap(p));
    const h = 0.004, a = (eFlap(clamp(p + h)) - 2 * eFlap(p) + eFlap(clamp(p - h))) / (h * h); // the swing's acceleration
    let curl = -0.11 * a / 10;                    // the tip lags while it speeds up, runs on while it slows
    const after = Math.max(0, t - T.lift1);       // landing: the paper springs and settles
    curl += 0.05 * smooth(span(t, T.lift1 - 300, T.lift1 + 200)) + (after > 0 ? 0.09 * Math.exp(-after / 170) * Math.cos(after / 300 * Math.PI * 2) : 0);
    curl = Math.max(curl, -th0 * 0.92);           // the tip never goes through the paper: it drags, then peels
    return { th0, curl: Math.min(curl, Math.PI + 0.004 - th0) };   // nor through the cloth when it lands
  }
  function smooth(x) { return x * x * (3 - 2 * x); }

  /* ---- camera: closed framing fills the screen with the envelope (cover), centred on the seal ---- */
  const FOV = 24, tanH = Math.tan((FOV / 2) * Math.PI / 180);
  let aspect = 1, d0 = 5, vwEnd = 0.9, vhEnd = 1.9, view = { w: 390, h: 844 };
  const REF_W = 0.97, REF_A = 390 / 844;             // the reference frame of the poster (390 x 844)
  function framing() {
    view = { w: innerWidth, h: innerHeight }; aspect = view.w / view.h;
    // cover the reference frame (like object-fit: cover on the poster): the visible height is the smaller of the two fits
    const refH = REF_W / REF_A, visH = aspect > REF_A ? REF_W / aspect : refH;
    const wide = aspect > 0.75;                        // a desktop: show the whole envelope on its cloth instead
    d0 = (wide ? 2.6 : visH) / 2 / tanH;
    vwEnd = Math.min(CARD_W - 0.04, (CARD_H - 0.05) * aspect); vhEnd = vwEnd / aspect;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    renderer.setSize(view.w, view.h, false);
    if (dof) dof.size();
  }
  const CARD_LIFT = 0.55, CARD_RISE_Y = 1.82, MOUTH = 0.66;
  const cam = new THREE.Vector3(), look = new THREE.Vector3();
  function cameraAt(t, cy, cz) {
    // keys: closed / the flap is up (pulled back a little, tipped to look up the cloth) / following the card / on the card
    const dEnd = vhEnd / 2 / tanH;
    const k = [
      { t: 60, p: [0, 0, d0], l: [0, 0, 0] },
      Q.get('v') === 'b'   // variant B: the camera stays square above the table (calmer, closest to the reference videos)
        ? { t: 900, p: [0, 0.55, d0 * 1.18], l: [0, 0.55, 0] }
        : { t: 900, p: [0, -1.75, d0 * 0.98], l: [0, 0.95, 0] },    // back, and tipped ~13deg up the cloth: the flap stands up toward us mid-frame
      Q.get('v') === 'b' ? { t: 2350, p: [0, 1.3, d0 * 1.12], l: [0, 1.3, 0.1] } : { t: 2350, p: [0, 0.4, d0 * 1.1], l: [0, 1.5, 0.12] },     // still tipped, following the card out over the flap
      { t: T.rise1, p: [0, cy, cz + dEnd], l: [0, cy, cz] },
    ];
    if (t >= T.rise1) { cam.set(...k[3].p); look.set(...k[3].l); return; }
    // Catmull-Rom through the keys; the key index runs linearly in time between keys, eased in at the start and out at the end
    let seg = 0; while (seg < k.length - 2 && t > k[seg + 1].t) seg++;
    let lf = clamp((t - k[seg].t) / (k[seg + 1].t - k[seg].t));
    if (seg === 0) lf = lf * lf * (1.6 - 0.6 * lf); else if (seg === k.length - 2) lf = 1 - (1 - lf) * (1 - lf);
    const u = seg + lf, i = seg, f = lf;
    const P = (a) => k[clamp(a, 0, k.length - 1)];
    const cr = (key, out) => {
      const p0 = P(i - 1)[key], p1 = P(i)[key], p2 = P(i + 1)[key], p3 = P(i + 2)[key];
      out.set(...[0, 1, 2].map((c) => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f)));
    };
    cr('p', cam); cr('l', look);
  }

  /* ---- one frame of the opening at time t (ms from the tap; t<0 is the closed, idle state) ---- */
  let idleT = 0;
  function pose(t) {
    const tt = Math.max(0, t);
    // press: the wax gives a little
    const press = t < 0 ? 0 : Math.sin(Math.PI * span(t, 0, 220)) * (t < T.crack ? 1 : 0);
    const { th0, curl } = t < 0 ? { th0: 0, curl: 0 } : flapAt(tt);
    bendFlap(th0, curl);
    const cracked = t >= T.crack;
    sealWhole.visible = !cracked; sealUp.visible = sealLo.visible = cracked;
    sealWhole.scale.set(1 - press * 0.012, 1 - press * 0.012, 1 - press * 0.25);
    // the top half and the sprig ride the flap near its tip; the bottom half stays, nudged by the break
    if (cracked) conformUp(-0.012 * smooth(span(tt, T.crack, T.crack + 160)), 0.0026);
    // the half's lit gloss is calmed as it tips toward the window (a phone GPU can blow a grazing highlight out to white)
    const tipTh = rowT[NS];
    if (sealUpM.material.roughness !== undefined) sealUpM.material.roughness = Q.get('wr') ? +Q.get('wr') : 0.38 + 0.32 * smooth(span(tipTh, 0.06, 0.6));
    ride(sprigG, 0, D, 0.0011, -0.04);
    sealLo.position.y = -SEAL * (0.5 - HH / 2) + SDY - 0.004 * smooth(span(tt, T.crack, T.crack + 140));
    sealLo.rotation.z = 0.02 * smooth(span(tt, T.crack, T.crack + 140));
    // crumbs: a short hop off the break, one bounce, rest
    for (const m of crumbs) {
      const u = (tt - T.crack) / 1000; m.visible = cracked && u < 3;
      if (!m.visible) continue;
      const g = 2.4, d = m.userData; let z = d.vz * u - 0.5 * g * u * u, uu = u;
      const land = (2 * d.vz) / g;
      if (u > land) { const u2 = u - land, v2 = d.vz * 0.28; z = Math.max(0, v2 * u2 - 0.5 * g * u2 * u2); uu = land + Math.min(u2, (2 * v2) / g) * 0.4; }
      m.position.set(d.x0 + d.vx * Math.min(uu, land * 1.3), -0.01 + d.vy * Math.min(uu, land * 1.3), 0.0075 + Math.max(0, z));
      m.rotation.set(d.spin * Math.min(uu, land), d.spin * 0.7 * Math.min(uu, land), 0);
    }
    // the sun through the paper: the lined face glows when the light is behind the flap
    const mid = flapFrame(D * 0.5), nOut = new THREE.Vector3(0, Math.sin(mid.th), Math.cos(mid.th));
    const L = KEY.clone().sub(new THREE.Vector3(0, mid.y, mid.z)).normalize();
    flapIn.material.emissiveIntensity = 0.32 * clamp(nOut.dot(L)) * smooth(span(mid.th, 0.3, 1.2));
    lip.material.opacity = 0.22 * smooth(span(th0, 0.4, 1.6));
    edgeShadow.material.opacity = 0.55 * (1 - smooth(span(th0, 0.0, 0.22)));
    // the card: slides up out of the pocket (weight: stiction then glide), then is lifted to the camera
    const slide = eCard(span(tt, T.card0, T.card1)), rise = eRise(span(tt, T.rise0, T.rise1));
    const cy = CARD_Y0 + CARD_RISE_Y * slide, cz = CARD_Z0 + CARD_LIFT * rise;
    // while it slides, the card pivots on the mouth: its free end rides up over the open flap lying on the cloth
    const tilt = 0.032 * smooth(span(cy + CARD_H / 2, HY - 0.05, HY + 0.4)) * (1 - rise);
    card.position.set(0, MOUTH + (cy - MOUTH) * Math.cos(tilt), cz + (cy - MOUTH) * Math.sin(tilt));
    card.rotation.x = tilt - 0.04 * Math.sin(Math.PI * rise);    // and tips a touch toward the eye as it is lifted
    // one grade, one slow sine ease over 1.6 s (no step anywhere): the window light whitens and softens, the cloth turns to the
    // page's paper tone, the lens falloff and grain lift, and the card's own colours take over from its lit render
    const gr = t < 0 ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * span(tt, T.unlit0, T.unlit1));
    cardFlat.material.opacity = gr;
    if (film) film.style.opacity = (0.9 * (1 - gr)).toFixed(3);
    sun.intensity = SUN0 * (1 - 0.45 * gr); hemi.intensity = HEMI0 * (1 + 0.3 * gr); sun.color.copy(SUNC0).lerp(SUNC1, gr);
    scene.background.copy(BG0).lerp(BG1, gr); table.material.color.copy(TABLE0).lerp(TABLE1, gr);
    cardLit.material.opacity = 1;
    // camera (the idle breathes: a breath of drift so the light feels alive)
    cameraAt(tt, CARD_Y0 + CARD_RISE_Y, CARD_Z0 + CARD_LIFT);
    camera.position.copy(cam); camera.up.set(0, 1, 0); camera.lookAt(look);
    // the leaves outside the window stir (the light, not the paper, moves)
    const w = idleT / 1000;
    sun.position.set(KEY.x + Math.sin(w * 0.53) * 0.05 + Math.sin(w * 1.31) * 0.02, KEY.y + Math.sin(w * 0.71 + 1) * 0.03, KEY.z);
  }

  /* ---- depth of field as the card is lifted to the eye: everything but the card is drawn to a half-size target, blurred
     (two separable passes) and laid under the sharp card, as a lens focused on the card would. Off before the lift. ---- */
  let dof = null;
  function makeDof() {
    const opt = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
    const a = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: 4 }), b = new THREE.WebGLRenderTarget(4, 4, opt), c = new THREE.WebGLRenderTarget(4, 4, opt);
    const blur = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D src; uniform vec2 dir; varying vec2 v; void main(){ vec4 s = vec4(0.); float w[5]; w[0]=.2270; w[1]=.1946; w[2]=.1216; w[3]=.0541; w[4]=.0162; s += texture2D(src, v) * w[0]; for (int i = 1; i < 5; i++){ s += texture2D(src, v + dir * float(i)) * w[i]; s += texture2D(src, v - dir * float(i)) * w[i]; } gl_FragColor = s; }' });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur), qs = new THREE.Scene(); qs.add(quad);
    const show = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: c.texture, depthTest: false, depthWrite: false }));
    show.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'gl_Position = vec4(position.xy, 0., 1.);'); };
    const ss = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); ss.add(show);
    const o = {
      size() { const pr = renderer.getPixelRatio(), w = Math.max(2, Math.round(view.w * pr / 2)), h = Math.max(2, Math.round(view.h * pr / 2)); a.setSize(w, h); b.setSize(w, h); c.setSize(w, h); },
      render(amount) {
        const hide = [cardLit.material, cardFlat.material];
        hide.forEach((m) => { m.colorWrite = false; m.depthWrite = false; });
        renderer.setRenderTarget(a); renderer.render(scene, camera);
        hide.forEach((m) => { m.colorWrite = true; }); cardLit.material.depthWrite = true;
        const px = amount * 2.2;
        blur.uniforms.src.value = a.texture; blur.uniforms.dir.value.set(px / a.width, 0); renderer.setRenderTarget(b); renderer.render(qs, oc);
        blur.uniforms.src.value = b.texture; blur.uniforms.dir.value.set(0, px / a.height); renderer.setRenderTarget(c); renderer.render(qs, oc);
        renderer.setRenderTarget(null); renderer.autoClear = false; renderer.clear();
        renderer.render(ss, oc);
        // the card alone, sharp, over the soft world (other objects drawn depth-only so the card is never overdrawn wrongly)
        const vis = []; scene.traverse((n) => { if (n.isMesh && n !== cardLit && n !== cardFlat && n.visible) { vis.push(n); n.visible = false; } });
        const bg = scene.background; scene.background = null;
        renderer.render(scene, camera);
        scene.background = bg; vis.forEach((n) => { n.visible = true; }); renderer.autoClear = true;
      },
    };
    o.size(); return o;
  }
  function draw(t) {
    const amount = t < 0 ? 0 : smooth(span(t, T.rise0 + 150, T.rise0 + 1000));
    if (amount < 0.02 || Q.get('dof') === '0') { renderer.render(scene, camera); return; }
    if (!dof) dof = makeDof();
    dof.render(amount);
  }

  /* ---- the card's face: the world's first screen, from the live DOM (same images, rects, fonts, colours) ---- */
  const imgCache = new Map();
  const getImg = (url) => { if (!imgCache.has(url)) imgCache.set(url, new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; })); return imgCache.get(url); };
  // CSS linear-gradient masks (the land's soft top, the grass roots), applied to a copy of the image
  function maskedImage(im, w, h, mask, m) {
    const mm = /^linear-gradient\((.*)\)$/.exec(mask || ''); if (!mm) return null;
    const parts = mm[1].split(/,(?![^(]*\))/).map((x) => x.trim());
    let ang = 180;
    if (/^(to |-?[\d.]+deg)/.test(parts[0])) { const d = parts.shift(); ang = /deg/.test(d) ? parseFloat(d) : { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 }[d] ?? 180; }
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * m)); c.height = Math.max(1, Math.round(h * m));
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    const rad = ang * Math.PI / 180, sx = Math.sin(rad), sy = -Math.cos(rad), half = (Math.abs(c.width * sx) + Math.abs(c.height * sy)) / 2;
    const gr = x.createLinearGradient(c.width / 2 - sx * half, c.height / 2 - sy * half, c.width / 2 + sx * half, c.height / 2 + sy * half);
    parts.forEach((st, i) => {
      const pm = /\s([\d.]+)%$/.exec(st), col = pm ? st.slice(0, pm.index) : st, pos = pm ? +pm[1] / 100 : i / Math.max(1, parts.length - 1);
      const am = /rgba?\(([^)]+)\)/.exec(col), alpha = col === 'transparent' ? 0 : am ? (am[1].split(/[ ,\/]+/).filter(Boolean)[3] ?? 1) : 1;
      gr.addColorStop(Math.min(1, Math.max(0, pos)), `rgba(0,0,0,${alpha})`);
    });
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  async function paintCard() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = view.w, Hh = view.h;
    const m = dpr, k = (W * m) / vwEnd;                 // canvas px per world unit on the card
    const left = (CARD_W - vwEnd) / 2, top = (CARD_H - vhEnd) / 2;
    faceCanvas.width = Math.round(CARD_W * k); faceCanvas.height = Math.round(CARD_H * k);
    const g = faceCanvas.getContext('2d');
    g.setTransform(m, 0, 0, m, left * k, top * k);       // draw in the page's CSS px; (0,0) = the screen's top left
    const x0 = -left * k / m, y0 = -top * k / m, x1 = x0 + faceCanvas.width / m, y1 = y0 + faceCanvas.height / m;
    // paper tile, the world's wash
    const pimg = await getImg(TEX + 'paper.webp');
    g.fillStyle = '#F6EFDF'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (pimg) { const pc = document.createElement('canvas'); pc.width = pc.height = 341; pc.getContext('2d').drawImage(pimg, 0, 0, 341, 341); g.fillStyle = g.createPattern(pc, 'repeat'); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    const worldEl = document.getElementById('world'), wh = worldEl.getBoundingClientRect().height || Hh * 2;
    g.save(); g.scale(1, 0.45 * wh / (0.9 * W)); const rg = g.createRadialGradient(0, 0, 0, 0, 0, 0.9 * W * 0.7 / 0.7);
    rg.addColorStop(0, 'rgba(235,221,160,.22)'); rg.addColorStop(0.7, 'rgba(235,221,160,0)'); rg.addColorStop(1, 'rgba(235,221,160,0)');
    g.fillStyle = rg; g.fillRect(x0, y0 / (0.45 * wh / (0.9 * W)), x1 - x0, (y1 - y0) * 4); g.restore();
    const lg = g.createLinearGradient(0, 0, 0, Hh * 0.55); lg.addColorStop(0, 'rgba(151,170,189,.10)'); lg.addColorStop(1, 'rgba(151,170,189,0)');
    g.fillStyle = lg; g.fillRect(x0, 0, x1 - x0, Hh * 0.55);
    // every painted piece of the world that shows before the reveal starts, in DOM order
    const els = Array.from(worldEl.querySelectorAll('.stage *'));
    for (const el of els) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      let op = 1; for (let n = el; n && n !== worldEl; n = n.parentElement) op *= +getComputedStyle(n).opacity;
      if (op < 0.01) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < y0 || r.top > y1 || r.width < 1) continue;
      const mm = /url\("?([^")]+)"?\)/.exec(cs.backgroundImage);
      if (mm) {
        const im = await getImg(mm[1]); if (!im) continue;
        const flip = /matrix\(-/.test(cs.transform) || cs.scale.startsWith('-') || (el.parentElement && /matrix\(-/.test(getComputedStyle(el.parentElement).transform));
        g.save(); g.globalAlpha = op;
        if (el.classList.contains('panel')) { g.shadowColor = 'rgba(107,79,52,.22)'; g.shadowBlur = 10; g.shadowOffsetX = 2; g.shadowOffsetY = 4; }
        const src = maskedImage(im, r.width, r.height, cs.maskImage || cs.webkitMaskImage, m) || im;
        if (flip) { g.translate(r.left + r.width, r.top); g.scale(-1, 1); g.drawImage(src, 0, 0, r.width, r.height); }
        else g.drawImage(src, r.left, r.top, r.width, r.height);
        g.restore();
      }
    }
    // type: every text node of the names block that shows, word by word (wrapping and centring come from the page)
    const names = document.getElementById('names');
    const walker = document.createTreeWalker(names, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement; if (!p || p.closest('.vh')) continue;
      const cs = getComputedStyle(p); let op = 1; for (let q = p; q && q !== worldEl; q = q.parentElement) op *= +getComputedStyle(q).opacity;
      if (op < 0.01 || cs.display === 'none') continue;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color; g.globalAlpha = op; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      const text = n.textContent, up = cs.textTransform === 'uppercase';
      const re = /\S+/g; let w;
      while ((w = re.exec(text))) {
        const rg2 = document.createRange(); rg2.setStart(n, w.index); rg2.setEnd(n, w.index + w[0].length);
        const rr = rg2.getClientRects()[0]; if (!rr) continue;
        const met = g.measureText(up ? w[0].toUpperCase() : w[0]);
        const asc = met.fontBoundingBoxAscent ?? rr.height * 0.8, desc = met.fontBoundingBoxDescent ?? rr.height * 0.2;
        g.fillText(up ? w[0].toUpperCase() : w[0], rr.left, rr.top + (rr.height - asc - desc) / 2 + asc);
      }
    }
    g.globalAlpha = 1;
    faceTex.needsUpdate = true;
  }

  /* ---- run ---- */
  framing();
  root.classList.add('warm');                          // the painted world's images are named from here (v16 does this at load)
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  if (!roomFor('the card', 1000)) return;
  await paintCard().catch((e) => console.warn('card face', e));
  if (!roomFor('the GPU programs', 1000)) return;
  // warm up before the canvas shows: compile every material (the wax halves and crumbs appear only at the crack) and the
  // depth-of-field passes, so no shader compiles during the opening
  sealUp.visible = sealLo.visible = true; crumbs.forEach((m) => { m.visible = true; });
  renderer.compile(scene, camera); draw(3200); prog('scene');
  sealUp.visible = sealLo.visible = false; crumbs.forEach((m) => { m.visible = false; });
  pose(-1); draw(-1);
  await Promise.race([worldArt, until(Math.max(0, GATE_MS - 600 - performance.now()))]);
  if (!alive()) return;
  precreateReveal();
  let tap = null, raf = 0, handed = false, worldGo = false, seekT = null;
  let lastNow = 0, slowFrames = 0;
  const t0 = performance.now();
  function frame(now) {
    if (abandon && mode !== '3d') return;                       // the 2D took over: no more 3D work
    idleT = now - t0;
    if (tap !== null && seekT === null && mode === '3d') {      // frame budget: two frames over 250 ms in a row -> 2D
      const pn = performance.now();
      if (lastNow && pn - lastNow > 400) return fallback2d('a frame over 400 ms');
      if (lastNow && pn - lastNow > 250) { if (++slowFrames >= 2) return fallback2d('frames over 250 ms'); } else slowFrames = 0;
      lastNow = pn;
    }
    const t = seekT !== null ? seekT : tap === null ? -1 : now - tap;
    if (t >= T.hand - WORLD_LEAD && !worldGo && seekT === null) { worldGo = true; pressWorld(); lastNow = 0; }   // (its style work is not a stall)
    if (t >= T.hand + 60 && !handed && seekT === null) return handover();
    if (seekT !== null) return;
    pose(t); draw(t);
    if (tap !== null && timing.firstMotion === null && seekT === null) timing.firstMotion = Math.round(performance.now() - timing.tap);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  function handover() {
    handed = true; ended = true; env.classList.add('env-cut');
    setTimeout(() => { cancelAnimationFrame(raf); env.hidden = true; root.classList.remove('env-on'); renderer.dispose(); }, 260);
  }
  // the world's motion tier can change while the envelope waits (v16's frame-time probe); the card must show that tier's first frame
  let tier = root.classList.contains('lite-motion');
  function go() {
    if (tap !== null || mode) return; mode = '3d'; root.classList.add('env-3d');
    tap = performance.now(); btn.disabled = true; env.classList.add('env-opening'); lastNow = 0; slowFrames = 0; timing.mode = '3d';
    if (tier !== root.classList.contains('lite-motion')) { tier = !tier; setTimeout(() => paintCard(), 60); }   // the card shows from ~0.9 s
    setTimeout(() => { if (mode === '3d' && lastNow === 0) fallback2d('no frame 1.5 s after the tap'); }, 1500);
    // a stall watchdog on the clock, not on frames (a frame that never comes cannot report itself)
    const dog = setInterval(() => { if (mode !== '3d' || ended) return clearInterval(dog); if (lastNow && performance.now() - lastNow > 1200) { clearInterval(dog); fallback2d('a frame stalled over 1.2 s'); } }, 150);
  }
  hooks.go = go;
  hooks.abort3d = () => { cancelAnimationFrame(raf); handed = true; };
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); slow = true; if (mode === '3d') fallback2d('WebGL context lost'); });
  // before the tap (the canvas is still hidden by the gate, so the compositor's frame rate says nothing): time the real GPU
  // work of three frames of the opening, each forced to finish (the closed scene, the flap up, the lift with depth of field).
  // Over 90 ms for any of them: the 3D is stopped (the poster stays, the page stays responsive) and the tap opens in 2D.
  (function probe() {
    if (!roomFor('the timed frames', 500)) { root.classList.remove('prego'); return; }
    const gl = renderer.getContext(), budget = +Q.get('budget') || 90, pr0 = renderer.getPixelRatio();
    let cost = [];
    // a phone GPU may need fewer pixels: step the resolution down (never the look of the scene) before giving up on the 3D
    for (const pr of [pr0, 1.5, 1.25, 1, 0.8].filter((v, i, a) => v <= pr0 && a.indexOf(v) === i)) {
      if (pr !== renderer.getPixelRatio()) { renderer.setPixelRatio(pr); framing(); draw(-1); gl.finish(); }
      cost = [];
      for (const tp of [-1, 900, 3200]) { const a = performance.now(); pose(tp); draw(tp); gl.finish(); cost.push(Math.round(performance.now() - a)); }
      note('pr', pr);
      if (Math.max(...cost) <= budget) break;
    }
    pose(-1); draw(-1);
    timing.probe = cost; prog('probe');
    if (Math.max(...cost) > budget) { slow = true; cancelAnimationFrame(raf); note('why2d', 'frames too slow ' + cost.join('/')); console.info('envelope: the 3D is too slow here (frames ' + cost.join(', ') + ' ms), the tap will open in 2D'); }
    ready = !slow; timing.ready3d = Math.round(performance.now());
    if (ready) root.classList.add('env-gl-on');
    showEnvelope(ready ? '3D ready' : '3D too slow');
    if (ready && Q.get('live') !== '0') live(0, 0);   // (?live=0: tests only, forces the 3D past the on-screen probe)
  })();
  // and once the canvas shows: the drawn frames must also reach the screen. If the first second of the idle scene runs under
  // ~10 frames per second (a slow compositor, a busy phone), the 3D stops before the tap and the tap opens in 2D.
  function live(n, t0) {
    if (tap !== null || seekT !== null || slow) return;
    const el = n ? performance.now() - t0 : 0;
    if (n >= 12 || el > 1000) {
      if (n < 12 || el / n > 100) { slow = true; ready = false; note('why2d', 'idle fps ' + n + ' in ' + Math.round(el)); cancelAnimationFrame(raf); root.classList.remove('env-gl-on'); console.info('envelope: frames reach the screen too slowly here (' + n + ' in ' + Math.round(el) + ' ms), the tap will open in 2D'); }
      return;
    }
    requestAnimationFrame(() => live(n + 1, n === 0 ? performance.now() : t0));
  }
  addEventListener('resize', () => { if (tap === null) { framing(); paintCard(); } });
  // test hooks: freeze the clock at a time (ms from the tap) and render that frame
  window.__env = { seek(ms) { seekT = ms; idleT = 0; cancelAnimationFrame(raf); root.classList.add('env-gl-on'); env.classList.toggle('env-opening', ms >= 0); env.classList.add('env-seeking'); pose(ms); draw(ms); }, live() { seekT = null; }, ready: true, scene, render: () => draw(seekT === null ? -1 : seekT),
    // the top wax half's box on the screen (CSS px), for tools/sealtest.cjs
    sealBox() {
      if (!sealUp.visible) return null;
      const a = upPos.array, v = new THREE.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < a.length; i += 3 * 97) { v.set(a[i], a[i + 1], a[i + 2]).project(camera);
        const x = (v.x + 1) / 2 * view.w, y = (1 - v.y) / 2 * view.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    } };
}
