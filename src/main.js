import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadMaterials } from './materials.js';
import { buildLevel, DECK, WALK_Y, WALK_X, TOWERS, HALF_D, GLASS, tz } from './level.js';
import { move, EYE, WALK, BRISK } from './move.js';
import { buildFly, fly, takeOff, allowed, start as flyStart } from './fly.js';
import { buildScene, loadParts } from './scene.js';
import { createSound } from './sound.js';
import { REAL } from './look.js';
import { createPost } from './post.js';
import { preloadSky } from './sky-real.js';
import { createTouch, usingTouch, governor, tap } from './touch.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const PHONE = matchMedia('(pointer: coarse)').matches; // phones and tablets
// What can hide a point of interest: the two towers (legs, and the stone above the road arch), the walkways and the deck.
const block = (x0, y0, x1, y1, z, d) => new THREE.Box3(new THREE.Vector3(x0, y0, z - d), new THREE.Vector3(x1, y1, z + d));
const BLOCKERS = [
  ...TOWERS.flatMap(t => [block(-10, DECK, -5.35, 65, t.z, HALF_D), block(5.35, DECK, 10, 65, t.z, HALF_D), block(-5.35, 18, 5.35, 65, t.z, HALF_D)]),
  ...[-WALK_X, WALK_X].map(x => block(x - 2.1, 41.2, x + 2.1, 45.3, 0, 36.2)),
  block(-9.4, 7.5, 9.4, DECK - 0.1, 0, 135),
];
const ray = new THREE.Ray(), hit = new THREE.Vector3();
// a blocker the eye is already inside does not count
const hidden = (eye, dir, d) => BLOCKERS.some(b => !b.containsPoint(eye) && ray.set(eye, dir).intersectBox(b, hit) && hit.distanceTo(eye) < d);
// yaw 0 faces north, +PI/2 faces west
const SPOTS = {
  start: [-6.5, DECK, -78, Math.PI + 0.1, 0.4],
  arch: [1.5, DECK, -52, Math.PI, 0.45],
  middeck: [-2, DECK, 6, 0.06, 0.3],
  stairs: [-8.9, DECK + 3 * 3.3, tz(TOWERS[0], -0.2), 0.05, 0.22],
  walkwest: [-7.1, WALK_Y, 9, Math.PI / 2 - 1.05, -0.1],
  walkeast: [7.1, WALK_Y, 9, -Math.PI / 2 + 1.05, -0.1],
  glass: [-7.4, WALK_Y, 3.4, 0, -1.15],
  approach: [-6.5, DECK, -181, Math.PI + 0.09, 0.14],
  halfway: [1.5, 22.2, tz(TOWERS[0], -2.2), 0.3, 0.25],
  toproom: [3.5, WALK_Y, tz(TOWERS[0], -1.0), 1.0, 0.05],
  exit: [14.2, DECK, 46, 1.85, 0.08],
  door: [-18.5, DECK, -35, -0.61, 0.12],
  engines: [6.9, 3, 173.9, 2.32, 0.03],
  boilers: [-1.1, 3, 165.4, 3.14, 0.06],
  entrance: [-19, 3, 163, -0.9, 0.2],
};

const store = JSON.parse(localStorage.getItem('towerbridge') || '{}');
const settings = { sens: 1, volume: 0.6, bob: false, markers: true, ...store };
const save = () => localStorage.setItem('towerbridge', JSON.stringify(settings));

function fail(message) { $('menu').close(); $('info').close(); $('reload').hidden = false; $('start').hidden = false; $('start').firstElementChild.append($('status'), $('bar'), $('choose')); $('status').textContent = message; $('choose').hidden = true; $('bar').hidden = true; }

// Guess a first quality level from the GPU name; the player can change it.
function autoQuality() {
  if (PHONE) return 'phone';
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|basic render|intel(?!.*arc)/i.test(name)) return 'low';
  if (/rtx|radeon rx|apple m\d (pro|max|ultra)/i.test(name)) return 'high';
  return 'medium';
}
const QUALITY = {
  phone: { ratio: 1.5, antialias: true, shadow: 0, mist: 0, aniso: 2 }, // ratio may drop by itself (touch.js governor)
  low: { ratio: 0.75, antialias: false, shadow: 0, mist: 0, aniso: 1 },
  medium: { ratio: 1, antialias: true, shadow: 2048, mist: 1, aniso: 4 },
  high: { ratio: 2, antialias: true, shadow: 4096, mist: 2, aniso: 16 },
};

// The one place that says how detailed a quality is: the loaders and every part are given this value.
const detail = quality => (quality === 'phone' ? 'low' : quality);

// The loading bar never goes back. Shares are of the measured load time.
function progress(value, stage) {
  $('bar').value = Math.max($('bar').value, value);
  if (stage && $('status').textContent !== stage) $('status').textContent = stage;
}
const paint = () => new Promise(done => requestAnimationFrame(() => setTimeout(done)));
// Does the work a slice at a time, letting the page paint in between.
async function inSlices(list, work, from, to) {
  let since = performance.now();
  for (let i = 0; i < list.length; i++) {
    work(list[i]);
    if (performance.now() - since > 50) {
      progress(from + (to - from) * (i + 1) / list.length);
      await paint();
      since = performance.now();
    }
  }
  progress(to);
}

async function main() {
  if (!document.createElement('canvas').getContext('webgl2'))
    return fail('Sorry, this experience needs WebGL 2 graphics, which this browser or computer is not providing. Try an up-to-date Chrome or Edge with hardware acceleration switched on.');
  progress(0.02, 'Loading the bridge');
  await paint();
  const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };
  const city = await (await get('./data/city.json')).json();
  // a mapped tree stands in front of the Engine Rooms entrance
  city.trees = city.trees.filter(([x, z]) => !(x > -32 && x < -10 && z > 140 && z < 168));
  // tour.json is optional: without it there are simply no information points
  const tour = await get('./data/tour.json').then(r => r.json()).catch(() => []);
  // far = a landmark out in the mist: offered only from walkway height
  const points = tour.filter(p => p.at).map(p => ({ ...p, pos: new THREE.Vector3(...p.at), far: Math.hypot(p.at[0], p.at[2]) > 200 }));

  // one manager for models, textures and sound drives the loading bar
  const manager = new THREE.LoadingManager(), failed = [], all = new Promise(done => (manager.onLoad = done));
  manager.onProgress = (url, loaded, total) => progress(0.3 * loaded / total);
  manager.onError = url => failed.push(url);
  const sound = createSound(manager);
  const mats = loadMaterials(manager);
  if (REAL) preloadSky(manager); // lit by it from the first compile, not recompiled when it arrives
  await paint();
  const parts = await loadParts({ loader: new GLTFLoader(manager), mats, detail: PHONE ? 'low' : 'high' }); // for lighter phone files
  await all;
  if (failed.length) throw new Error('could not load ' + failed.join(', '));
  const silent = await sound.loaded;
  progress(0.3, 'Building the towers');
  await paint();

  const level = buildLevel();
  const world = buildScene(level, city, mats, parts);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 9000);
  camera.rotation.order = 'YXZ';
  const player = { x: SPOTS.start[0], y: SPOTS.start[1], z: SPOTS.start[2] };
  let yaw = SPOTS.start[3], pitch = SPOTS.start[4], renderer, post, started = false, loading = true, stride = 0, bobY = 0, eyeY = DECK + EYE, riding = false;

  // Everything the first frame needs, a little at a time, so nothing freezes once the bar has gone.
  async function warmUp(name, from) {
    const share = v => from + (1 - from) * v, canvas = renderer.domElement;
    canvas.style.visibility = 'hidden'; // shown only when the first frame is whole
    progress(share(0), 'Preparing light and water');
    await paint();
    place();
    world.update(performance.now() / 1000, camera, detail(name));
    const meshes = [], textures = new Set();
    world.scene.traverseVisible(o => o.material && meshes.push(o));
    world.scene.traverse(o => {
      const m = o.material;
      if (m) for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map(u => u.value)])
        if (v?.isTexture && !v.isRenderTargetTexture && v.image) textures.add(v);
    });
    await inSlices([...textures], t => renderer.initTexture(t), share(0), share(0.15));
    // shaders: start them all, then wait without blocking
    await inSlices(meshes, o => renderer.compile(o, camera, world.scene), share(0.15), share(0.35));
    await renderer.compileAsync(world.scene, camera);
    for (const o of meshes) if (o.getRenderTarget) { // a Reflector's picture is shaded differently: start those too
      renderer.setRenderTarget(o.getRenderTarget());
      const done = renderer.compileAsync(world.scene, camera);
      renderer.setRenderTarget(null);
      await done;
      await paint();
    }
    progress(share(0.6));
    // geometry goes to the graphics card on first draw: draw it in small groups while still hidden
    const culled = meshes.map(o => o.frustumCulled);
    for (const o of meshes) { o.visible = false; o.frustumCulled = false; }
    // mirrors stay in every group: what they reflect needs shaders of its own, compiled here a few at a time
    const mirrors = meshes.filter(o => o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender);
    for (const o of mirrors) o.visible = true;
    const groups = [[]];
    let size = 0;
    for (const o of meshes.filter(o => !mirrors.includes(o))) {
      const n = o.geometry.attributes.position.count;
      if (groups.at(-1).length && (size + n > 120000 || groups.at(-1).length >= 14)) { groups.push([]); size = 0; }
      groups.at(-1).push(o); size += n;
    }
    for (let i = 0; i < groups.length; i++) {
      for (const o of groups[i]) o.visible = true;
      renderer.shadowMap.needsUpdate = true; // so the shadow shaders compile a few at a time too
      draw();
      for (const o of groups[i]) o.visible = false;
      progress(share(0.6 + 0.3 * (i + 1) / groups.length));
      await paint();
    }
    meshes.forEach((o, i) => { o.visible = true; o.frustumCulled = culled[i]; });
    renderer.shadowMap.needsUpdate = true; // the whole bridge casts, not just the last group
    world.update(performance.now() / 1000, camera, detail(name));
    // reveal only when the graphics card has caught up and a frame goes through quickly
    for (let i = 0, t = 0; i < 8 && performance.now() - t > 100; i++) { t = performance.now(); draw(); await paint(); }
    canvas.style.visibility = '';
    progress(1);
  }
  const draw = () => (post ? post.render(world.scene, camera) : renderer.render(world.scene, camera));
  // Flying, player is the eye itself; walking, the feet. walkPlace is where walking resumes.
  const flyShapes = buildFly(city), speed = { x: 0, y: 0, z: 0 };
  let flying = false, walkPlace = null;
  const here = () => [player.x, player.y, player.z, yaw, pitch];
  const goTo = a => { [player.x, player.y, player.z, yaw, pitch] = a; eyeY = player.y + EYE; };
  const rest = () => (speed.x = speed.y = speed.z = 0);
  const place = () => {
    camera.position.set(player.x, flying ? player.y : eyeY + bobY, player.z);
    camera.rotation.set(pitch, yaw, 0);
  };

  // Anti-aliasing is fixed per WebGL context, so a quality change builds a fresh renderer.
  function setQuality(name) {
    const q = QUALITY[name];
    post?.dispose(); post = null; renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
    renderer = new THREE.WebGLRenderer({ antialias: q.antialias, powerPreference: 'high-performance' });
    $('view').append(renderer.domElement);
    renderer.shadowMap.enabled = q.shadow > 0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves
    renderer.shadowMap.needsUpdate = true;
    if (REAL) {
      renderer.toneMapping = THREE.CustomToneMapping; // defined in post.js
      renderer.planar = name === 'high'; // the river mirrors the bridge (water.js)
      if (detail(name) !== 'low') post = createPost(renderer, name === 'high' ? 1.3 : 1); // Low keeps only the tone curve
    }
    world.sun.castShadow = q.shadow > 0;
    world.sun.shadow.map?.dispose(); world.sun.shadow.map = null;
    world.sun.shadow.mapSize.set(q.shadow || 512, q.shadow || 512);
    for (const m of world.lit) m.castShadow = m.receiveShadow = q.shadow > 0;
    world.mist.forEach((m, i) => (m.visible = i < q.mist));
    for (const m of world.materials) {
      if (m.map) { m.map.anisotropy = q.aniso; m.map.needsUpdate = true; }
      // the ticket office's painted lettering (deck.js): heavier, so the thin strokes survive the smaller mip levels
      if (REAL && (m.alphaTest === 0.4 || m.userData.lettering) && m.alphaToCoverage && m.map) { m.alphaTest = 0.14; m.userData.lettering = true; m.emissive.set(0xb0b0b0); }
      // cut-outs seen at a slant need it too, or their edges break into dots
      if (REAL && m.alphaMap) { m.alphaMap.anisotropy = Math.max(4, q.aniso); m.alphaMap.needsUpdate = true; }
      // the sky lights everything: the little stand-in gradient some surfaces reflect would override it
      if (REAL && m.isMeshStandardMaterial) m.envMap = null;
      m.needsUpdate = true;
    }
    resize();
    renderer.domElement.addEventListener('webglcontextlost', e => { if (e.target === renderer.domElement) fail('The graphics stopped. Reload to carry on from the same place.'); });
    // the browser gave the graphics back: a fresh page picks up where the player was
    renderer.domElement.addEventListener('webglcontextrestored', e => { if (e.target === renderer.domElement) location.reload(); });
  }
  const pace = governor(QUALITY.phone.ratio);
  function resize() {
    const name = $('quality').value, q = QUALITY[name];
    renderer.setPixelRatio(name === 'low' ? q.ratio : Math.min(devicePixelRatio, name === 'phone' ? pace.ratio() : q.ratio));
    renderer.setSize(innerWidth, innerHeight);
    post?.setSize();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---- menu ----
  const menu = $('menu'), info = $('info');
  $('quality').value = QUALITY[params.get('q')] ? params.get('q') : settings.quality ?? autoQuality();
  if (!settings.quality && !params.get('q')) { settings.quality = $('quality').value; save(); }
  $('sens').value = settings.sens; $('volume').value = settings.volume;
  $('bob').checked = settings.bob; $('markers').checked = settings.markers;
  // A change while playing: the bar moves into the menu until the new picture is ready.
  let built = $('quality').value;
  $('quality').onchange = async e => {
    settings.quality = e.target.value; save();
    if (loading) return; // picked up by the loop below
    loading = true;
    keys.clear();
    $('resume').disabled = $('look').disabled = $('switch').disabled = true;
    $('menuTitle').after($('status'), $('bar'));
    try {
      while (built !== $('quality').value) {
        built = $('quality').value;
        $('bar').value = 0; $('bar').hidden = false;
        progress(0.02, 'Preparing light and water');
        await paint();
        setQuality(built);
        await warmUp(built, 0.05);
      }
    } catch (error) { console.error(error); return fail('Sorry, something went wrong while loading: ' + error.message); }
    $('start').firstElementChild.append($('status'), $('bar'), $('choose'));
    $('bar').hidden = true; $('status').textContent = 'Ready.';
    $('resume').disabled = $('look').disabled = $('switch').disabled = false;
    loading = false;
  };
  $('look').value = REAL ? 'real' : 'original';
  $('look').onchange = e => { // needs a fresh start; the player's place is kept
    settings.look = e.target.value; save();
    const url = new URL(location.href);
    url.searchParams.delete('look'); url.searchParams.delete('spot');
    location.replace(url);
  };
  $('sens').oninput = e => { settings.sens = +e.target.value; save(); };
  $('volume').oninput = e => { settings.volume = +e.target.value; save(); sound.volume(settings.volume); };
  $('bob').onchange = e => { settings.bob = e.target.checked; save(); };
  $('markers').onchange = e => { settings.markers = e.target.checked; save(); };
  // ---- input ----
  const keys = new Set();
  const held = (...codes) => codes.some(c => keys.has(c));
  // Movement in -1..1, for walking and flying alike; touch controls can add to these values.
  const readInput = () => {
    const t = touch.input();
    return {
      forward: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') + t.forward,
      right: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + t.right,
      up: held('Space', 'KeyR') - held('KeyC', 'KeyF'), // touch flies where it looks
      fast: held('ShiftLeft', 'ShiftRight') || t.fast,
    };
  };
  const paused = () => !started || loading || menu.open || info.open;
  const locked = () => document.pointerLockElement !== null;
  const lock = () => {
    // Refused (or too soon after Esc): dragging with the mouse still looks around.
    if (navigator.webdriver || usingTouch()) return; // automated tests must never capture the real mouse
    try { $('view').requestPointerLock()?.catch?.(() => {}); } catch { /* same */ }
  };
  const modeLabel = () => {
    document.body.classList.toggle('flying', flying); 
    $('switch').textContent = flying ? 'Switch to walking' : 'Switch to flying';
  };
  // lift: from the pause menu outdoors, take off where you stand; otherwise flying begins at its own start.
  function setFlying(on, lift) {
    if (on === flying) return;
    keys.clear(); rest();
    if (on) {
      walkPlace = here();
      const up = lift && !indoors() && takeOff(flyShapes, { x: player.x, y: player.y + EYE, z: player.z });
      if (up) { Object.assign(player, up); speed.y = 6; } else goTo(flyStart(innerWidth / innerHeight));
    } else goTo(walkPlace ?? SPOTS.start);
    flying = on; footY = player.y;
    modeLabel();
  }
  const openMenu = () => { if (paused()) return; keys.clear(); menu.showModal(); sound.pause(true); if (locked()) document.exitPointerLock(); };
  const resume = () => { sound.pause(false); sound.start(settings.volume); lock(); };
  $('resume').onclick = () => { menu.close(); resume(); };
  $('switch').onclick = () => { setFlying(!flying, true); menu.close(); resume(); };
  menu.addEventListener('cancel', e => (loading ? e.preventDefault() : sound.pause(false)));
  tap($('menuButton'), openMenu);
  $('reload').onclick = () => location.reload();
  // a hidden page is silent
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden || menu.open));
  $('close').onclick = () => { info.close(); resume(); };
  // Esc only closes an open panel; it must not also open the menu.
  let escAt = 0;
  document.addEventListener('pointerlockchange', () => { if (!locked() && !paused()) openMenu(); });

  let target = null, lift = null, drag = null;
  function openInfo(p) {
    keys.clear();
    $('infoTitle').textContent = p.title; $('infoDate').textContent = p.date ?? ''; $('infoText').textContent = p.text;
    info.showModal();
    if (locked()) document.exitPointerLock();
  }
  function use() {
    if (paused() || riding) return;
    if (lift) return ride(lift);
    if (target) openInfo(target);
  }
  function ride(l) {
    riding = true; keys.clear();
    $('fade').firstChild.textContent = l.up ? 'Lift going up…' : 'Lift going down…';
    $('fade').style.opacity = 1;
    setTimeout(() => {
      if (!flying) { // switched to flying during the ride: stay out there
        Object.assign(player, { x: l.x, y: l.y, z: l.z });
        eyeY = l.y + EYE;
        yaw = l.yaw ?? (l.z > l.at.z ? Math.PI : 0); // step out of the lift
        pitch = 0;
      }
      $('fade').style.opacity = 0;
      riding = false;
    }, 1600);
  }
  tap($('marker'), () => { if (target && !paused()) openInfo(target); });
  tap($('use'), use);
  addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      if (info.open || menu.open) { escAt = performance.now(); setTimeout(() => sound.pause(false)); }
      else if (performance.now() - escAt > 300) { e.preventDefault(); openMenu(); }
      return;
    }
    if (paused()) return;
    sound.start(settings.volume); // only the first call does anything: needed after a reload
    if (e.code.startsWith('Arrow') || flying && e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat) use();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const look = (dx, dy, k) => {
    yaw -= dx * k * settings.sens;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * k * settings.sens));
  };
  addEventListener('mousemove', e => { if (locked() && !paused()) look(e.movementX, e.movementY, 0.0022); });
  const touch = createTouch({ view: $('view'), sticks: [$('stick'), $('lookStick')], active: () => !paused(), look: (dx, dy) => look(-dx, -dy, 0.005) });
  $('view').addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return sound.start(settings.volume); // touch.js steers
    if (paused()) return;
    if (locked()) return use();
    sound.start(settings.volume);
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    lock();
  });
  addEventListener('pointermove', e => {
    if (!drag || locked() || paused()) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    look(-dx, -dy, 0.004);
  });
  addEventListener('pointerup', () => (drag = null));

  // ---- start ----
  function begin(inAir) {
    setFlying(inAir, false);
    started = true;
    $('start').hidden = true; $('menuButton').hidden = false; $('cross').hidden = false; $('stick').hidden = $('lookStick').hidden = false;
  }
  // On phones the start tap also asks for full screen and sideways; a browser that says no is left alone.
  const fullScreen = () => {
    if (navigator.webdriver || !PHONE) return;
    document.documentElement.requestFullscreen?.()?.then(() => screen.orientation.lock?.('landscape'))?.catch(() => {});
  };
  for (const [id, inAir] of [['enter', false], ['enterFly', true]]) $(id).onclick = () => { begin(inAir); sound.start(settings.volume); lock(); fullScreen(); };
  const spot = SPOTS[params.get('spot')];
  if (spot) {
    [player.x, player.y, player.z, yaw, pitch] = spot;
    eyeY = player.y + EYE;
  }
  // a reload (by hand, a lost context, a restarted server) must not lose the player's place
  const PLACE = 'towerbridge-place';
  const keep = () => { if (started) sessionStorage.setItem(PLACE, JSON.stringify({ flying, at: here(), walk: walkPlace })); };
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(PLACE)); } catch { /* damaged: start afresh */ }
  const whole = a => a?.length === 5 && a.every(Number.isFinite), resumed = !spot && whole(saved?.at);
  if (resumed) {
    if (whole(saved.walk)) walkPlace = saved.walk;
    flying = !!saved.flying;
    goTo(saved.at);
    if (flying && !allowed(flyShapes, player)) goTo(flyStart(innerWidth / innerHeight));
    modeLabel();
  }
  setQuality(built);
  await warmUp(built, 0.4);
  loading = false;
  if (spot || resumed) begin(flying); // sound and mouse look come back with the first click or key
  setInterval(keep, 1000);
  addEventListener('pagehide', keep);
  $('bar').hidden = true;
  $('status').textContent = silent.length ? 'Ready. Some sounds could not be loaded, so it will be quieter.' : 'Ready.';
  $('choose').hidden = false;

  // ---- loop ----
  const forward = new THREE.Vector3(), to = new THREE.Vector3();
  // 0 outdoors, 1 glazed walkway, 2 stone tower
  // the Engine Rooms, below the south approach
  const below = () => player.y < 8.5 && player.z > 149 && player.z < 192;
  const indoors = () => {
    if (flying) return 0;
    if (below()) return 2;
    const inTower = Math.abs(Math.abs(player.z) - 41.5) < 5.3 && Math.abs(player.x) < 9.8;
    if (player.y > WALK_Y - 1) return inTower ? 2 : 1;
    return inTower && (Math.abs(player.x) > 5.5 || player.y > 12) ? 2 : 0;
  };
  // height at the previous footfall: a change since then means stairs
  let footY = player.y;
  const surface = () => {
    const rise = Math.abs(player.y - footY), climbing = rise > 0.2 && rise < 2; // more is a lift ride
    footY = player.y;
    if (climbing) return 'stair';
    if (below()) return player.z < 163.5 ? 'wood' : 'stone';
    if (player.y >= WALK_Y - 0.01)
      return Math.abs(player.z) <= GLASS && Math.abs(Math.abs(player.x) - WALK_X) <= 0.9 ? 'glass' : 'wood';
    return indoors() ? 'wood' : Math.abs(player.x) < 5.35 ? 'road' : 'stone';
  };
  let last = performance.now(), frameAt = last, frames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    if (!paused() && $('quality').value === 'phone' && pace.frame((now - last) / 1000)) resize();
    last = now; frames++;
    // the look stick turns by real time, so a slow phone turns as fast as a quick one
    if (!paused()) { const t = touch.turned(Math.min(0.1, (now - frameAt) / 1000)); look(t.x, t.y, 1); }
    frameAt = now;
    if (paused()) { rest(); touch.reset(); }
    else if (flying) fly(flyShapes, player, speed, readInput(), yaw, pitch, dt);
    else if (!riding) {
      const { forward: f, right: r, fast: brisk } = readInput();
      if (f || r) {
        const d = (brisk ? BRISK : WALK) * dt / Math.max(1, Math.hypot(f, r));
        const x = player.x, z = player.z;
        move(level, player, (-Math.sin(yaw) * f + Math.cos(yaw) * r) * d, (-Math.cos(yaw) * f - Math.sin(yaw) * r) * d);
        const before = Math.floor(stride);
        // counted in paces; running takes longer ones
        stride += Math.hypot(player.x - x, player.z - z) / (brisk ? 1.6 : 1.1);
        if (Math.floor(stride) !== before) sound.step(surface(), brisk);
      }
    }
    // a little smoothing so stair and floor changes never jolt
    eyeY += (player.y + EYE - eyeY) * Math.min(1, dt * 14);
    bobY = settings.bob && !flying ? Math.sin(stride * Math.PI) ** 2 * 0.035 : 0;
    place();
    camera.getWorldDirection(forward);

    // lift in reach, else the information point in view
    lift = flying ? null : level.interact.find(l => Math.hypot(player.x - l.at.x, player.z - l.at.z) < 1.3 && Math.abs(player.y - l.at.y) < 0.5) ?? null;
    target = null;
    if (settings.markers) {
      let best = 0.5;
      for (const p of points) {
        to.copy(p.pos).sub(camera.position);
        const d = to.length(), facing = to.normalize().dot(forward);
        // near and roughly ahead, or looking straight at it; never from inside a tower or through stone or a walkway.
        // Points marked indoors are the other way round: offered only close by, from inside and about the same floor.
        const near = d < (flying ? 20 : 9) && facing > 0.55, inside = indoors() === 2;
        const inReach = p.indoors ? inside && near && Math.abs(camera.position.y - p.pos.y) < 7
          : !inside && (p.far ? (flying || player.y > WALK_Y - 1) && facing > 0.985 : near || (d < (flying ? 150 : 50) && facing > 0.985)) && !hidden(camera.position, to, d);
        if (inReach && facing > best) { best = facing; target = p; }
      }
    }
    const marker = $('marker');
    marker.hidden = !target || paused();
    if (!marker.hidden) {
      to.copy(target.pos).project(camera);
      marker.style.left = `${(to.x + 1) / 2 * innerWidth}px`;
      marker.style.top = `${(1 - to.y) / 2 * innerHeight}px`;
      marker.textContent = 'i';
      marker.setAttribute('aria-label', 'About ' + target.title);
    }
    const prompt = lift ? `E: lift ${lift.up ? 'up' : 'down'}` : target ? `E or click: ${target.title}` : '';
    $('prompt').hidden = $('use').hidden = !prompt || paused();
    if ($('prompt').textContent !== prompt) {
      $('prompt').textContent = prompt;
      $('use').textContent = lift ? `Lift ${lift.up ? 'up' : 'down'}` : target?.title ?? '';
    }

    sound.update(now / 1000, player.y, indoors(), flying ? null : player); // pos: only the engines need it
    if (loading) return; // warmUp is drawing
    world.update(now / 1000, camera, detail($('quality').value));
    draw();
  }
  requestAnimationFrame(frame);
  // for the browser test
  window.tb = {
    player, flying: () => flying, yaw: () => yaw, quality: () => $('quality').value, scene: world.scene, camera, frames: () => frames, look: (y, p) => { yaw = y; pitch = p; },
    gpu: () => { const gl = renderer.getContext(), i = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER); },
    drawn: () => ({ ...renderer.info.render, ratio: renderer.getPixelRatio() }),
  };
}

main().catch(e => { console.error(e); fail('Sorry, something went wrong while loading: ' + e.message); });
