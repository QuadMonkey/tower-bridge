// Both high-level walkways (tools/blender/walkway.py, one model): extra materials, instanced bays and the ceiling mirror.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { canvasTexture } from './textures.js';
import { WALK_X, WALK_Y } from './level.js';
import { REAL } from './look.js';
import { realPaint } from './real-materials.js';
import * as detail from './real-detail.js';
import { loadGz } from './low.js';
import { rivetField, updateRivets } from './rivets.js';
import { indoor, whenBaked, copyOf, setIndoorQuality } from './indoor.js';

const MIRROR = { w: 2.4, l: 11.8, y: 2.6 };

// Board titles and captions. The pictures are our own monochrome drawings.
const BOARDS = [
  ['The Pool of London', 'river', ['The White Tower on the north', 'bank was begun about 1078.']],
  ['Building the bridge', 'works', ['Built 1886 to 1894 with over', '11,000 tons of steel.']],
  ['The bascules', 'bascule', ['Each weighs over', '1,000 tonnes.']],
  ['High walkways', 'girder', ['Closed to the public in 1910,', 'reopened in 1982.']],
  ['Behind the scenes', 'works', ['Cornish granite and Portland', 'stone clad the steel frame.']],
  ['Painting the bridge', 'girder', ['Red, white and blue since', '1977, the Silver Jubilee.']],
];

// One display board, w x w pixels for 2.4 x 2.3 m; its top right corner is cut off in the model.
function board(g, w, title, picture, lines) {
  const dark = '#23506e', mid = '#4d82a6', slab = 'Rockwell, "Roboto Slab", Georgia, serif';
  g.fillStyle = '#a9cde3'; g.fillRect(0, 0, w, w);
  const poly = (pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
  const path = (pts, width, color = dark) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  };
  const text = (s, x, y, size, color, weight = 500, max = w - 60, font = 'system-ui, sans-serif') => {
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${weight} ${size}px ${font}`; g.fillText(s, x, y, max);
  };
  // the large monochrome picture
  poly([[0, 500], [w, 470], [w, w], [0, w]], '#7fadc9');
  for (let y = 520; y < w; y += 17) for (let x = (y * 37) % 90; x < w; x += 110) path([[x, y], [x + 40, y]], 2, mid);
  if (picture === 'river') {
    for (const x of [190, 430]) { poly([[x - 45, 520], [x - 45, 250], [x, 170], [x + 45, 250], [x + 45, 520]], mid); for (let y = 280; y < 480; y += 60) for (const d of [-22, 8]) poly([[x + d, y + 34], [x + d, y], [x + d + 7, y - 9], [x + d + 14, y], [x + d + 14, y + 34]], '#a9cde3'); }
    path([[0, 430], [w, 430]], 12, mid); path([[235, 300], [385, 300]], 8, mid);
    for (const [x, y] of [[90, 600], [640, 560]]) { poly([[x - 60, y], [x + 60, y], [x + 42, y + 24], [x - 46, y + 24]], dark); path([[x, y], [x, y - 120]], 4); poly([[x + 4, y - 112], [x + 56, y - 18], [x + 4, y - 18]], mid); }
  } else if (picture === 'bascule') {
    poly([[80, 560], [620, 170], [660, 215], [130, 620]], mid);
    for (let i = 0; i < 9; i++) path([[110 + i * 56, 545 - i * 40], [180 + i * 56, 550 - i * 40]], 6);
    g.strokeStyle = dark; g.lineWidth = 16; for (const r of [70, 130]) { g.beginPath(); g.arc(130, 600, r, -1.7, 0.4); g.stroke(); }
    for (let a = 0; a < 6.28; a += 0.4) path([[130, 600], [130 + 64 * Math.cos(a), 600 + 64 * Math.sin(a)]], 7);
  } else {
    for (const y of [230, 520]) { path([[-10, y], [w, y]], 30, mid); for (let x = 16; x < w; x += 30) { g.fillStyle = '#a9cde3'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }
    for (let x = -40; x < w; x += 190) { path([[x, 230], [x + 190, 520]], 20, mid); path([[x + 190, 230], [x, 520]], 20, mid); }
    // a man at work on the steel
    const x = picture === 'works' ? 250 : 520;
    g.fillStyle = dark; g.beginPath(); g.arc(x, 300, 27, 0, 7); g.fill(); poly([[x - 34, 290], [x + 34, 290], [x + 20, 270], [x - 20, 270]], dark);
    poly([[x - 38, 330], [x + 36, 332], [x + 28, 440], [x - 30, 440]], dark); path([[x - 14, 436], [x - 30, 516]], 24); path([[x + 12, 436], [x + 36, 514]], 24);
    path([[x + 20, 345], [x + 95, 385], [x + 150, 350]], 17);
  }
  // title in white slab serif, clear of the cut corner
  text(title, 250, 66, 54, '#fff', 700, 440, slab);
  // diamond info cards
  const diamond = (x, y, r) => { poly([[x, y - r], [x + r, y], [x, y + r], [x - r, y]], '#fbfaf5'); path([[x, y - r], [x + r, y], [x, y + r], [x - r, y], [x, y - r]], 5, dark); };
  diamond(590, 450, 165);
  lines.forEach((s, i) => text(s, 590, 450 + (i - (lines.length - 1) / 2) * 34, 22, '#163a58', 600, 280));
  diamond(690, 645, 62); path([[665, 660], [690, 620], [715, 660], [665, 660]], 6, '#c8102e');
  // a small screen
  g.fillStyle = '#c7ccd0'; g.fillRect(70, 540, 300, 180); g.fillStyle = '#1b2a33'; g.fillRect(86, 556, 268, 148);
  poly([[86, 704], [86, 660], [170, 630], [250, 668], [354, 640], [354, 704]], '#5d7480');
  path([[96, 650], [344, 650]], 6, '#c9d6dc'); for (const x of [160, 280]) path([[x, 690], [x, 600]], 12, '#c9d6dc');
}

function materials(mats) {
  const M = { ...mats };
  const env = M.glazing.envMap;
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const tint = (base, color, scale = base.userData.scale) => {
    const m = base.clone();
    m.color.set(color);
    m.userData = { scale };
    return m;
  };
  // interior steel: pale grey paint, lifted a little so the room stays bright and airy
  M.steelWhite = tint(M.steelWhite, 0xe4e2dc);
  M.steelWhite.emissive.set(0x50565c);
  M.rivets = tint(M.rivets, 0xdad8d2);
  M.rivets.emissive.set(0x50565c);
  M.timber = M.oak.clone();
  M.timber.userData = { ...M.oak.userData };
  M.timber.color.setRGB(1.25, 1.22, 1.15); // a satin floor catches the daylight
  M.timber.emissive.set(0x2a1c10);
  M.cream = tint(M.steelWhite, 0xddd3bb);
  M.buff = tint(M.steelWhite, 0xbab5a8);

  const dots = canvasTexture(128, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.fillStyle = 'rgba(196,222,218,0.045)'; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(30,40,42,0.34)';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(x * 32 + 16, y * 32 + 16, 3, 0, 7); g.fill(); }
  });
  M.glassFloor = new THREE.MeshBasicMaterial({ map: dots, transparent: true, depthWrite: false, envMap: env, combine: THREE.MixOperation, reflectivity: 0.4 });
  M.glassEdge = new THREE.MeshBasicMaterial({ color: 0x3f7a6a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  M.glassFrame = new THREE.MeshStandardMaterial({ color: 0x777b81, metalness: 0.65, roughness: 0.38, envMap: env });
  M.led = new THREE.MeshBasicMaterial({ color: 0x4a9dff });
  M.alu = lambert(0xa4a6a8, { emissive: 0x50545a });
  M.heater = lambert(0x979ba1, { emissive: 0x3a3c42 });
  M.corrugated = lambert(0x8c857d, { emissive: 0x4c4d4f });
  M.endRed = lambert(0x5a1a20, { side: THREE.DoubleSide, emissive: 0x0c0203 });
  M.tracery = lambert(0x15181b);
  const grid = canvasTexture(64, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.fillStyle = 'rgba(96,146,176,1)';
    for (let i = 0; i < w; i += 16) { g.fillRect(i, 0, 4, w); g.fillRect(0, i, w, 3); }
  });
  M.grating = lambert(0xffffff, { map: grid, transparent: true, side: THREE.DoubleSide });
  // the small screen at each end: a river line on blue
  const art = canvasTexture(128, (g, w) => {
    g.fillStyle = '#3f8fc4'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#f2efe6'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 80); g.bezierCurveTo(40, 40, 80, 100, 128, 56); g.stroke();
  });
  art.flipY = false;
  M.display = lambert(0x999999, { map: art, emissive: 0x8a8a8a, emissiveMap: art });
  const flag = draw => { const t = canvasTexture(256, draw, 160); t.flipY = false; return lambert(0xffffff, { map: t, side: THREE.DoubleSide, emissive: 0x333333, emissiveMap: t }); };
  M.flagUnion = flag((g, w, h) => {
    g.fillStyle = '#1d2a62'; g.fillRect(0, 0, w, h);
    const diag = (c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); };
    diag('#fff', 34); diag('#c8102e', 13);
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 27, 0, 54, h); g.fillRect(0, h / 2 - 27, w, 54);
    g.fillStyle = '#c8102e'; g.fillRect(w / 2 - 16, 0, 32, h); g.fillRect(0, h / 2 - 16, w, 32);
  });
  M.flagCity = flag((g, w, h) => { // City of London: St George's cross, red sword in the upper canton by the hoist (canvas right)
    g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e'; g.fillRect(w / 2 - 14, 0, 28, h); g.fillRect(0, h / 2 - 14, w, 28);
    g.fillRect(w * 0.76, 10, 6, 48); g.fillRect(w * 0.76 - 10, 44, 26, 5);
  });
  // thin trim lying flat on the steel: draw it in front, or the two flicker
  for (const [name, n] of [['glassFrame', 1], ['alu', 1], ['grating', 1], ['led', 2]]) Object.assign(M[name], { polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -4 * n });
  return M;
}

// Cheap mirror: reflect the view ray and intersect it with a box painted like the walkway. No extra render.
function cheapMirror(origin, side) {
  const col = c => ({ value: new THREE.Color(c) });
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), origin: { value: origin }, side: { value: side },
      oak: col(0xa9804f), steel: col(0xbdbab3), sky: col(0xd3dbe0), seen: col(0x6f7a78), blue: col(0x4a9dff), frame: col(0x777b81),
    },
    vertexShader: `#include <fog_pars_vertex>
      varying vec3 w;
      void main(){
        w = (modelMatrix * vec4(position,1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(w,1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 origin, oak, steel, sky, seen, blue, frame; uniform float side; varying vec3 w;
      #include <fog_pars_fragment>
      // 1 inside a line of half width h at distance d, antialiased
      float line(float d, float h){ float a = fwidth(d) + 1e-4; return 1.0 - smoothstep(h - a, h + a, d); }
      float wrap(float x, float p){ return abs(mod(x + p * 0.5, p) - p * 0.5); }
      void main(){
        vec3 p = w - origin, d = normalize(w - cameraPosition);
        d.y = -abs(d.y) - 1e-4;
        float tf = -p.y / d.y, tw = (sign(d.x) * 1.525 - p.x) / (d.x + 1e-5);
        float t = tw > 0.0 ? min(tf, tw) : tf;
        vec3 q = p + d * t, c;
        if (t == tf) {
          float board = floor(q.x / 0.14);
          c = oak * (0.86 + 0.22 * fract(sin(board * 91.7) * 43.7)) * (1.0 - 0.4 * line(wrap(q.x, 0.14), 0.004));
          float ax = abs(q.x), az = abs(q.z);
          if (ax < 1.0 && az < 5.85) c = frame;
          // through the reflected glass: river one side, road the other, and the joists under each joint
          if (ax < 0.9 && az < 5.75) c = mix(q.x * side < 0.2 ? seen : seen * 0.5, steel * 0.6, max(line(wrap(q.z + 5.75, 1.9167), 0.06), line(abs(abs(q.x) - wrap(q.z + 5.75, 3.8333) * 0.47), 0.06)));
          c = mix(c, blue, max(line(abs(ax - 0.95), 0.015) * step(az, 5.8), line(abs(az - 5.8), 0.015) * step(ax, 0.95)));
        } else {
          float m = min(wrap(q.z + 36.2 - 0.905 - q.y, 1.81), wrap(q.z + 36.2 - 0.905 + q.y, 1.81)) * 0.7071;
          c = mix(sky * 0.92, steel, line(m, 0.1));
          c = mix(c, steel * 0.55, max(line(abs(m - 0.11), 0.018), line(abs(m - 0.19), 0.025))); // flange shadow, window frame
          c = mix(c, steel * 0.85, line(abs(q.y - 2.82), 0.14));                               // top chord
          c = mix(c, vec3(0.2, 0.22, 0.25), line(abs(q.y - 0.32), 0.16) * line(wrap(q.z + 36.2 - 0.905, 1.81), 0.62)); // heaters
        }
        gl_FragColor = vec4(c * 0.86, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// The realistic look's insides: the ray-traced daylight shades the steelwork and floor, keeping their average brightness.
// Only faces within the walkway are touched; what is seen from outside stays as it is.
function relight(gltf, M, light) {
  const meshes = ['static', 'bay'].flatMap(k => gltf.scene.getObjectByName(k).children.map(o => [k, o]))
    .filter(([, o]) => !/^(timber|glassFloor|glassEdge|glazing|grating|led)$/.test(o.material.name));
  const inside = (p, i) => Math.abs(p.getX(i)) < 1.5 && p.getY(i) > -0.05 && p.getY(i) < 2.95;
  const values = ([k, o]) => baked[`${k}/${o.material.name}`];
  const copies = new Map();
  for (const m of meshes) {
    const [, o] = m, geo = o.geometry, p = geo.attributes.position, name = o.material.name;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    geo.setAttribute('colorReal', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    if (!copies.has(name)) {
      const copy = copyOf(M[name]); // some are shared with the outside of the bridge
      copy.vertexColors = true;
      copies.set(name, indoor(copy, 'walk', { lit: true, emissive: true, envTexture: M.glazing.envMap }));
    }
  }
  whenBaked(light, baked => {
    let sum = 0, n = 0;
    const found = meshes.map(([k, o]) => {
      const p = o.geometry.attributes.position, raw = baked[`${k}/${o.material.name}`];
      if (raw?.length !== p.count * 3) throw new Error('the baked light does not fit walkway ' + o.material.name);
      for (let i = 0; i < p.count; i++) if (inside(p, i)) { sum += raw[i * 3 + 1]; n++; }
      return [o.geometry, raw];
    });
    const mean = sum / n;
    for (const [geo, raw] of found) {
      const p = geo.attributes.position, factor = geo.attributes.colorReal;
      if (!factor) continue; // the boards keep their old warm wood
      for (let i = 0; i < p.count; i++) if (inside(p, i)) factor.array.fill(THREE.MathUtils.clamp(0.1 + 0.9 * raw[i * 3 + 1] / mean, 0.5, 1.25), i * 3, i * 3 + 3);
      factor.needsUpdate = true;
    }
  });
  return copies;
}

// West walkway as modelled; the east one is the same turned half round, which puts its crest and flags on the east face.
export async function loadWalkways({ loader, mats, detail: level }) {
  const phone = REAL && level === 'low';
  const M = materials(mats);
  const gltf = phone ? await loadGz(loader, './models/phone/walkway.glb.gz') : await loader.loadAsync('./models/walkway.glb');
  const lit = REAL && relight(gltf, M, phone ? 'walkway_low' : 'walkway');
  const sides = [-1, 1].map(k => new THREE.Matrix4().makeRotationY(k > 0 ? Math.PI : 0).setPosition(k * WALK_X, WALK_Y, 0));
  const group = new THREE.Group();
  group.name = 'walkway';
  const material = o => {
    const m = (lit && lit.get(o.material.name)) || M[o.material.name]; // lit is false with the look off
    if (!m) throw new Error('walkway material ' + o.material.name);
    return m;
  };
  for (const o of gltf.scene.getObjectByName('static').children) {
    const m = material(o);
    const mesh = new THREE.InstancedMesh(o.geometry, m, 2);
    sides.forEach((side, k) => mesh.setMatrixAt(k, side));
    mesh.name = o.material.name;
    group.add(mesh);
  }
  const bay = gltf.scene.getObjectByName('bay'), { count, pitch, first } = bay.userData;
  const at = new THREE.Matrix4(), to = new THREE.Matrix4();
  for (const o of bay.children) {
    const inst = new THREE.InstancedMesh(o.geometry, material(o), 2 * count);
    inst.name = o.material.name;
    sides.forEach((side, k) => {
      for (let i = 0; i < count; i++) inst.setMatrixAt(k * count + i, to.multiplyMatrices(side, at.makeTranslation(0, 0, first + i * pitch)));
    });
    group.add(inst);
  }
  const pane = gltf.scene.getObjectByName('mirrorPane');
  const fakes = sides.map((side, k) => {
    const fake = new THREE.Mesh(pane.geometry, cheapMirror(new THREE.Vector3().setFromMatrixPosition(side), k ? -1 : 1));
    side.decompose(fake.position, fake.quaternion, fake.scale);
    group.add(fake);
    return fake;
  });
  // display boards: our own drawings (a period map and a line elevation)
  BOARDS.forEach(([title, picture, lines], k) => {
    const art = canvasTexture(768, (g, w) => board(g, w, title, picture, lines));
    art.flipY = false;
    const node = gltf.scene.getObjectByName('display_' + k), m = new THREE.MeshLambertMaterial({ map: art, color: 0x999999, emissive: 0x8a8a8a, emissiveMap: art });
    for (const side of sides) {
      const mesh = new THREE.Mesh(node.geometry, m);
      side.decompose(mesh.position, mesh.quaternion, mesh.scale);
      group.add(mesh);
    }
  });
  // flags: the node origin is the hoist, the cloth hangs towards local -z
  const flags = ['flag_union', 'flag_city'].map(name => {
    const node = gltf.scene.getObjectByName(name);
    for (const side of sides) {
      const mesh = new THREE.Mesh(node.geometry, material(node));
      side.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.position.copy(node.position).applyMatrix4(side);
      group.add(mesh);
    }
    return { geo: node.geometry, rest: node.geometry.attributes.position.array.slice() };
  });
  const wave = () => {
    const t = performance.now() / 1000;
    flags.forEach(({ geo, rest }, f) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const d = -rest[i * 3 + 2], k = d / 3;
        p.setX(i, rest[i * 3] + 0.22 * k * Math.sin(t * 5 - d * 2.4 + f * 2));
        p.setY(i, rest[i * 3 + 1] + 0.07 * k * Math.sin(t * 4 - d * 1.9 + f));
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    });
  };
  // one real reflection only: it moves to whichever walkway the player is in
  const real = new Reflector(new THREE.PlaneGeometry(MIRROR.w, MIRROR.l), {
    textureWidth: 768, textureHeight: 768, multisample: 0, color: new THREE.Color().setRGB(0.47, 0.48, 0.5),
  });
  real.rotation.x = Math.PI / 2;
  real.visible = false;
  group.add(real);

  // A real reflection costs a second render of the scene: Medium and High only, and only close to the mirror.
  // the realistic look's roof seams, edge rail, plates and rivets (real-detail.js); Low goes without
  const outside = REAL && new THREE.Group();
  if (outside) {
    const blue = M.steelPale, fine = detail.walkway({ roof: M.corrugated, blue, cream: M.cream, white: blue, seams: !phone });
    const under = [], outer = [], p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const side of sides) {
      const copy = fine.group.clone();
      copy.applyMatrix4(side);
      outside.add(copy);
      for (const r of fine.rivets) {
        p.fromArray(r, 0).applyMatrix4(side);
        n.fromArray(r, 3).transformDirection(side);
        (r[1] < -0.45 ? under : outer).push([p.x, p.y, p.z, n.x, n.y, n.z, r[6]]);
      }
    }
    outside.userData.fields = phone ? [] : [rivetField(under, M.cream), rivetField(outer, blue)];
    if (outside.userData.fields.length) outside.add(...outside.userData.fields);
    group.add(outside);
  }
  // phones: the glazing bars and heaters are under a pixel from any distance, and they are half the walkway's triangles
  const bars = phone ? group.children.filter(o => /^(alu|heater)$/.test(o.name)) : [];
  group.userData.update = (camera, quality) => {
    setIndoorQuality(quality);
    const c = camera.position, off = Math.hypot(Math.abs(c.x) - WALK_X, c.y - WALK_Y - 1.5, Math.max(0, Math.abs(c.z) - 36));
    for (const o of bars) o.visible = off < 28;
    if (outside) {
      outside.visible = phone || quality !== 'low';
      if (outside.visible) for (const f of outside.userData.fields) updateRivets(f, camera);
    }
    wave();
    const p = camera.position, k = p.x < 0 ? 0 : 1, x = k ? WALK_X : -WALK_X;
    const near = quality !== 'low' && Math.abs(p.x - x) < 2.2 && Math.abs(p.y - WALK_Y - 1.65) < 1.5 && Math.abs(p.z) < 16;
    real.position.set(x, WALK_Y + MIRROR.y - 0.001, 0);
    real.visible = near;
    fakes.forEach((f, i) => (f.visible = !(near && i === k)));
  };
  return group;
}
