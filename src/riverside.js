// London around the bridge: land, river walls, buildings from the map data, landmarks (landmarks.js), trees,
// boats and gulls. One builder batches everything into a few meshes per material and river direction.
// Positions: OpenStreetMap (ODbL). Looks: reference photos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { landmark, scenery } from './landmarks.js';
import { REAL } from './look.js';
import * as D from './detail.js';
import { boat as realBoat, wakeTexture, footprint } from './boats.js';
import PLAN from './deck-plan.js';

const TAU = 2 * Math.PI;

let seed = 11;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];

export const inside = (x, z, r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};

function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// One tile is 12 m wide and 12.8 m high: four bays by four storeys. Vertex colour tints the whole wall.
function facades() {
  const tile = (bg, cell) => texture(512, 512, g => {
    g.scale(2, 2);
    const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    box(bg, 0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) box(`rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.06 * rnd()})`, rnd() * 256, rnd() * 256, 1.5, 1);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) cell(box, g, col * 64, row * 64, row, col);
  });
  const dark = () => { const v = 40 + rnd() * 45; return `rgb(${v},${v + 8},${v + 16})`; };
  return {
    slate: tile('#f2f2f2', (box, g, x, y) => { // courses of slates
      for (let j = 0; j < 64; j += 8) {
        box('rgba(0,0,0,0.28)', x, y + j, 64, 1.5);
        for (let i = (j % 16) / 2; i < 64; i += 8) box('rgba(0,0,0,0.18)', x + i, y + j, 1, 8);
      }
    }),
    brick: tile('#e6e0d8', (box, g, x, y) => { // warehouse: brick courses, arched heads, pale frames and stone sills
      for (let j = 0; j < 64; j += 4) {
        box('rgba(80,60,40,0.16)', x, y + j, 64, 1);
        for (let i = (j % 8) * 1.25; i < 64; i += 10) box('rgba(80,60,40,0.12)', x + i, y + j, 1, 4);
      }
      const arch = (color, r, top, bottom) => { g.fillStyle = color; g.beginPath(); g.arc(x + 32, y + top, r, Math.PI, 0); g.lineTo(x + 32 + r, y + bottom); g.lineTo(x + 32 - r, y + bottom); g.fill(); };
      arch('#a98c6c', 16, 24, 50); arch('#e9e4d8', 13, 24, 50); arch(dark(), 11, 24, 49);
      box('#d9d4c8', x + 31, y + 13, 2, 36); box('#d9d4c8', x + 21, y + 31, 22, 2);
      box('#f4eee0', x + 16, y + 50, 32, 3); box('rgba(0,0,0,0.25)', x + 17, y + 53, 30, 2);
    }),
    stucco: tile('#eeeae2', (box, g, x, y, row) => { // sash windows in pale frames
      for (let j = 0; j < 64; j += 8) box('rgba(0,0,0,0.07)', x, y + j, 64, 0.5); // coursing
      box('#fbf9f4', x + 18, y + 11, 28, 42); box(dark(), x + 21, y + 14, 22, 36); box('#e8e6e0', x + 21, y + 31, 22, 1.5); box('#e8e6e0', x + 31.5, y + 14, 1, 36);
      box('#d5d0c4', x + 16, y + 7, 32, 3);
      box('rgba(0,0,0,0.18)', x + 15, y + 53, 34, 3);
      if (row === 3) box('rgba(0,0,0,0.14)', x, y + 61, 64, 3);
    }),
    glass: tile('#7d929c', (box, g, x, y) => { // curtain wall: tinted panes, thin mullions, pale floor edges
      for (let i = 0; i < 2; i++) { const v = 70 + rnd() * 70; box(`rgb(${v},${v + 22},${v + 32})`, x + i * 32 + 1, y + 12, 30, 52); }
      box('#dde4e6', x, y, 64, 9); box('#566870', x, y + 9, 64, 3);
    }),
    flats: tile('#e9e6e0', (box, g, x, y) => { // apartments: full-height glazing behind long balconies
      box(dark(), x + 5, y + 10, 54, 46); box('#d9d6d0', x + 30, y + 10, 4, 46);
      box('#f8f7f3', x, y + 52, 64, 9); box('rgba(150,185,190,0.55)', x, y + 36, 64, 16); box('#5d666c', x, y + 35, 64, 2);
    }),
    stone: tile('#ece7dc', (box, g, x, y) => { // tall windows with stone surrounds and pilasters
      box('rgba(0,0,0,0.12)', x, y, 7, 64); box('#faf7ef', x + 18, y + 8, 34, 48); box(dark(), x + 22, y + 13, 26, 40);
      box('#ddd8cd', x + 34, y + 13, 2, 40); box('rgba(0,0,0,0.2)', x, y + 60, 64, 4);
    }),
  };
}

function builder(maps) {
  const buckets = new Map();
  let mat = 'plain', detail = false, far = false;
  const C = h => new THREE.Color(h);
  function tri(a, b, c, n, ta, tb, tc, color) {
    // wind to match the normal, so double-sided lighting does not turn it inside out
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) [b, c, tb, tc] = [c, b, tc, tb];
    const key = `${mat}|${detail ? 'detail' : ''}|${a[0] < 0 ? 'w' : 'e'}|${far || ''}`;
    let s = buckets.get(key);
    if (!s) buckets.set(key, s = { pos: [], nor: [], uv: [], col: [] });
    s.pos.push(...a, ...b, ...c); s.nor.push(...n, ...n, ...n); s.uv.push(...ta, ...tb, ...tc);
    for (let i = 0; i < 3; i++) s.col.push(color.r, color.g, color.b);
  }
  // walls from ring a at height y0 to ring b at y1; tex 0 leaves them plain
  function walls(a, y0, b, y1, color, tex = 1) {
    const was = mat, foot = y0 === 0 ? -0.5 : y0; // the ground is at -0.4: nothing that stands on it may hover
    if (!tex) mat = 'plain';
    let run = 0;
    for (let i = 0; i < a.length - 1; i++) {
      const j = i + 1, dx = a[j][0] - a[i][0], dz = a[j][1] - a[i][1], len = Math.hypot(dx, dz);
      if (!len) continue;
      const n = [dz / len, 0, -dx / len], u0 = run / 12, u1 = (run += len) / 12, v0 = foot / 12.8, v1 = y1 / 12.8;
      const A = [a[i][0], foot, a[i][1]], B = [a[j][0], foot, a[j][1]], Cc = [b[j][0], y1, b[j][1]], D = [b[i][0], y1, b[i][1]];
      // top corners take their own place along and up the face, or a sloped roof's courses fan out
      const uv = P => [u0 + ((P[0] - A[0]) * dx + (P[2] - A[2]) * dz) / len / 12, v0 + Math.hypot(((P[0] - A[0]) * dz - (P[2] - A[2]) * dx) / len, P[1] - foot) / 12.8];
      tri(A, B, Cc, n, [u0, v0], [u1, v0], uv(Cc), color);
      tri(A, Cc, D, n, [u0, v0], uv(Cc), uv(D), color);
    }
    mat = was;
  }
  // a flat quad from four [x, y, z] corners
  function quad(a, b, c, d, n, color) {
    const was = mat; mat = 'plain';
    tri(a, b, c, n, [0, 0], [0, 0], [0, 0], color); tri(a, c, d, n, [0, 0], [0, 0], [0, 0], color);
    mat = was;
  }
  function cap(p, y, color) {
    const was = mat; mat = 'plain';
    const v = p.slice(0, -1).map(q => new THREE.Vector2(q[0], q[1]));
    for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
      const [a, b, c] = f.map(i => [v[i].x, y, v[i].y]);
      tri(a, b, c, [0, 1, 0], [0, 0], [0, 0], [0, 0], color);
    }
    mat = was;
  }
  const scaled = (p, c, s) => p.map(q => [c[0] + (q[0] - c[0]) * s, c[1] + (q[1] - c[1]) * s]);
  // rings stacked at heights: [height, scale]
  function stack(p, c, levels, color, tex = 1) {
    for (let i = 0; i < levels.length - 1; i++) walls(scaled(p, c, levels[i][1]), levels[i][0], scaled(p, c, levels[i + 1][1]), levels[i + 1][0], color, tex);
    cap(scaled(p, c, levels.at(-1)[1]), levels.at(-1)[0], color);
  }
  const ring = (c, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.cos(i / n * TAU), c[1] + r * Math.sin(i / n * TAU)]);
  // a box lying along the unit vector `ax`, centred on q
  function block(q, ax, len, wid, y0, y1, color, tex = 0) {
    const r = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => [q[0] + (ax[0] * i * len - ax[1] * j * wid) / 2, q[1] + (ax[1] * i * len + ax[0] * j * wid) / 2]);
    walls(r, y0, r, y1, color, tex); cap(r, y1, color);
  }
  const mats = {};
  function meshes() {
    return [...buckets].map(([key, s]) => {
      const [name, flag, , distant] = key.split('|');
      const g = new THREE.BufferGeometry();
      for (const [attr, data, n] of [['position', s.pos, 3], ['normal', s.nor, 3], ['uv', s.uv, 2], ['color', s.col, 3]]) g.setAttribute(attr, new THREE.Float32BufferAttribute(data, n));
      let material = mats[name + distant];
      if (!material) {
        material = mats[name + distant] = new THREE.MeshLambertMaterial({ map: maps[name] ?? null, vertexColors: true, side: THREE.DoubleSide });
        if (distant) { // distant landmarks take the mist of something nearer, so their shapes stay faintly readable
          material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replaceAll('vMistW', `mix(cameraPosition, vMistW, ${distant})`)); };
          material.customProgramCacheKey = () => 'mist' + distant;
        }
      }
      const mesh = new THREE.Mesh(g, material);
      mesh.matrixAutoUpdate = false;
      mesh.userData.detail = !!flag;
      return mesh;
    });
  }
  return {
    tri, quad, walls, cap, stack, scaled, ring, block, C, meshes,
    use(m, d = false) { mat = m; detail = d; },
    far(k) { far = k; }, // share of the true distance the mist sees
  };
}

// A moored or moving boat: pointed hull, deckhouse, dark window band.
function boat(kit, [x, z], ang, len, beam, hull, top, { masts = 0, h = 1.6 } = {}) {
  const ax = [Math.cos(ang), Math.sin(ang)], at = (u, v) => [x + ax[0] * u * len - ax[1] * v * beam, z + ax[1] * u * len + ax[0] * v * beam];
  const shape = [[-0.5, -0.42], [0.22, -0.5], [0.5, 0], [0.22, 0.5], [-0.5, 0.42], [-0.5, -0.42]].map(([u, v]) => at(u, v));
  kit.walls(shape, -0.2, shape, h, kit.C(hull), 0); kit.cap(shape, h, kit.C('#8d8a84'));
  if (top) {
    kit.block(at(-0.08, 0), ax, len * 0.56, beam * 0.78, h, h + 1.9, kit.C(top));
    kit.block(at(-0.08, 0), ax, len * 0.52, beam * 0.8, h + 0.7, h + 1.5, kit.C('#2e3b46'));
    kit.block(at(-0.14, 0), ax, len * 0.3, beam * 0.5, h + 1.9, h + 3, kit.C(top));
  } else kit.block(at(-0.3, 0), ax, len * 0.16, beam * 0.6, h, h + 1.8, kit.C('#c9c4b4'));
  for (let i = 0; i < masts; i++) {
    const q = at(masts === 1 ? 0.1 : -0.25 + i * 0.5, 0);
    kit.block(q, ax, 0.35, 0.35, h, h + 14 - i * 3, kit.C('#4a3a2c'));
    kit.block(q, ax, 6, 0.2, h + 8, h + 8.3, kit.C('#4a3a2c'));
  }
}

// A loose spray of leaves: separate leaves in small clusters, sky showing between them, no solid outline.
function leafTexture(clusters = 62) {
  return texture(256, 256, g => {
    for (let c = 0; c < clusters; c++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * (clusters > 62 ? 98 : 104), cx = 128 + r * Math.cos(a), cy = 128 + r * Math.sin(a);
      const light = 1 - cy / 256 + (rnd() - 0.5) * 0.5;
      for (let i = 0; i < 20; i++) {
        const x = cx + (rnd() - 0.5) * 36, y = cy + (rnd() - 0.5) * 30, s = 3 + rnd() * 3.5, turn = rnd() * TAU;
        g.fillStyle = `rgb(${52 + 46 * light + rnd() * 18},${78 + 52 * light + rnd() * 18},${56 + 34 * light + rnd() * 14})`;
        g.beginPath();
        for (let k = 0; k < 10; k++) { const q = turn + k / 10 * TAU, len = k % 2 ? s * 0.6 : s * 1.5; g[k ? 'lineTo' : 'moveTo'](x + len * Math.cos(q), y + len * Math.sin(q) * 0.8); }
        g.fill();
      }
    }
  });
}

// Cards scattered through a unit ball, facing roughly outwards; normals point away from the centre.
function crownGeometry(cards = 17, size = 1.15) {
  const pos = [], nor = [], uv = [], v = new THREE.Vector3(), out = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
  for (let i = 0; i < cards; i++) {
    const y = 1 - 2 * (i + 0.5) / cards, a = i * 2.4, s = Math.sqrt(1 - y * y), far = cards > 17 ? (i % 4 ? 0.45 + rnd() * 0.36 : 0.12) // overlapping: one connected crown
      : i % 4 ? 0.66 + rnd() * 0.18 : 0.25;
    out.set(s * Math.cos(a), y * 0.85, s * Math.sin(a));
    const p = new THREE.PlaneGeometry(size, size).rotateZ(rnd() * TAU).rotateX((rnd() - 0.5) * 1.7).rotateY((rnd() - 0.5) * 1.7).toNonIndexed();
    q.setFromUnitVectors(z, out.clone().normalize());
    const at = p.attributes.position;
    for (let k = 0; k < at.count; k++) {
      v.fromBufferAttribute(at, k).applyQuaternion(q).addScaledVector(out, far);
      pos.push(v.x, v.y, v.z);
      v.y += 0.45; v.normalize();
      nor.push(v.x, v.y, v.z);
    }
    uv.push(...p.attributes.uv.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// Trunk of unit height and the limbs that carry the crown above it.
function trunkGeometry() {
  const reach = REAL ? 1.15 : 0.7;
  const parts = [new THREE.CylinderGeometry(0.2, 0.3, 1, 5, 1, true).translate(0, 0.5, 0)];
  for (const [yaw, lean, len] of [[0, 0.75, 0.9], [1.7, 0.55, 1.05], [3.1, 0.85, 0.85], [4.6, 0.6, 1], [0.8, 0.12, 1.2]])
    parts.push(new THREE.CylinderGeometry(0.04, 0.12, len * reach, 3, 1, true).translate(0, len * reach / 2, 0).rotateZ(lean).rotateY(yaw).translate(0, 0.9, 0));
  if (REAL) parts.push(new THREE.CylinderGeometry(0.05, 0.2, 1.2, 4, 1, true).translate(0, 1.6, 0)); // the leader, up into the crown
  return mergeGeometries(parts.map(p => p.toNonIndexed()));
}

function plantTrees(scene, spots) {
  const leaf = new THREE.MeshLambertMaterial({ map: leafTexture(REAL ? 125 : 62), alphaTest: 0.28, side: THREE.DoubleSide });
  // keep the card's own normal facing: a flipped back face would turn half the crown black
  leaf.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
    // drop cards seen nearly edge-on: they smear the leaves into long streaks
    .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))) < ' + (REAL ? '0.18' : '0.3') + ') discard;'); };
  const bark = new THREE.MeshLambertMaterial({ color: 0x6b6258 });
  const trunk = trunkGeometry();
  const shapes = REAL ? [[28, 0.94], [24, 1], [32, 0.9]].map(([n, s]) => crownGeometry(n, s)) : [crownGeometry()];
  const tints = ['#ffffff', '#e2e8da', '#eae6d0', '#ccd8d4'].map(h => new THREE.Color(h));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), out = [];
  for (const side of [-1, 1]) {
    for (const [kind, crown] of shapes.entries()) {
    const list = spots.filter((s, i) => (s[0] < 0 ? -1 : 1) === side && i % shapes.length === kind).sort(() => rnd() - 0.5); // any prefix is an even thinning
    if (!list.length) continue;
    const crowns = new THREE.InstancedMesh(crown, leaf, list.length), trunks = new THREE.InstancedMesh(trunk, bark, list.length);
    list.forEach(([x, z, y = 0, size = 1], i) => {
      const r = (3.4 + rnd() * 2.4) * size, stem = ((REAL ? 2.5 : 1.8) + rnd() * 1.4) * size;
      q.setFromAxisAngle(up, rnd() * TAU);
      const [wide, high] = [[1, 1], [0.82, 1.28], [1.16, 0.84]][kind]; // round, upright, spreading
      crowns.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + stem + r * (REAL ? 0.66 : 0.8) * high, z), q, new THREE.Vector3(r * wide, r * high * (0.95 + rnd() * 0.3), r * wide)));
      crowns.setColorAt(i, pick(tints));
      trunks.setMatrixAt(i, m.compose(new THREE.Vector3(x, y - 0.4, z), q, new THREE.Vector3(r * 0.42, stem + 0.4, r * 0.42)));
    });
    for (const t of [crowns, trunks]) { t.computeBoundingSphere(); t.userData.full = list.length; scene.add(t); out.push(t); }
    }
  }
  return out;
}

// Returns { update(seconds, quality) } with quality 'low' | 'medium' | 'high'.
export function addRiverside(scene, city) {
  seed = 11;
  const { water, buildings } = city, maps = facades(), kit = builder(maps), { C, walls, cap, quad, scaled, ring, block } = kit;
  if (REAL) Object.assign(maps, D.surfaces(texture));
  const pieces = D.parts(texture), put = pieces.put;
  // a quad with a tiling surface: texture follows the run of a wall, or the ground plan
  const face = (name, a, b, c, d, n, color) => {
    if (!REAL) return quad(a, b, c, d, n, color);
    const flat = n[1] > 0.5, uv = p => (flat ? [p[0] / 12, p[2] / 12.8] : [(p[0] * -n[2] + p[2] * n[0]) / 12, p[1] / 12.8]);
    kit.use(name);
    kit.tri(a, b, c, n, uv(a), uv(b), uv(c), color); kit.tri(a, c, d, n, uv(a), uv(c), uv(d), color);
    kit.use('plain');
  };
  const wet = (x, z) => water.some(r => inside(x, z, r));

  // ---- where the river is: its middle every 40 m, followed outwards from the bridge ----
  const mid = new Map([[0, 0]]);
  const edge = (x, z, dir) => { let d = 0; while (d < 400 && (wet(x, z + dir * (d + 4)) || wet(x, z + dir * (d + 10)))) d += 4; /* steps over the seam between the two river outlines */ return z + dir * (d + 2); };
  for (const dir of [-1, 1]) for (let i = 1, z = 0; i <= 60; i++) {
    const x = dir * i * 40;
    for (let off = 0; off < 300; off += 10) { if (wet(x, z + off)) { z += off; break; } if (wet(x, z - off)) { z -= off; break; } }
    if (wet(x, z)) z = (edge(x, z, -1) + edge(x, z, 1)) / 2;
    mid.set(dir * i, z);
  }
  const centre = x => { const i = Math.max(-60, Math.min(59, Math.floor(x / 40))), t = Math.max(0, Math.min(1, x / 40 - i)); return mid.get(i) * (1 - t) + mid.get(i + 1) * t; };
  const bank = (x, side) => edge(x, centre(x), side); // side -1 north, +1 south

  // ---- ground, river walls, quays and foreshore ----
  // jogs of a metre or two in the mapped bank stick out of the strips as dark triangular scraps: drop them
  const straighten = ring => {
    const r = ring.slice();
    for (let i = 0; i < r.length && r.length > 3;) {
      const a = r.at(i - 1), p = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const short = Math.min(Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(b[0] - p[0], b[1] - p[1])) < 2.5;
      if (short && Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz) < 2.5) { r.splice(i, 1); i = Math.max(0, i - 1); } else i++;
    }
    return r;
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2).translate(0, -0.4, 0), new THREE.MeshLambertMaterial({ color: REAL ? 0x8c887f : 0x86827a, map: REAL ? D.groundTexture(texture) : null }));
  // The ground is only a backdrop: drawn first, writing no depth. Under the river it lies 0.4 m down, which a 16 km
  // triangle cannot resolve from the air, so it showed through the water in blocks as the camera moved.
  ground.material.depthWrite = false;
  ground.renderOrder = -0.5; // after the sky, before everything else
  scene.add(ground);
  const quayTrees = [];
  kit.use('plain');
  for (const ring of water) for (let i = 0, r = straighten(ring); i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.5) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    let nx = -dz / len, nz = dx / len; // made to point into the water
    const w1 = wet(mx + nx * 3, mz + nz * 3), w2 = wet(mx - nx * 3, mz - nz * 3);
    if (w1 === w2) continue; // the seam where the two river outlines overlap
    const sense = w2 ? -1 : 1;
    nx *= sense; nz *= sense;
    // mitre each end with its neighbour, or the offset strips overlap and gape at every bend as dark triangles
    const mitre = (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ox = -sense * (q[1] - p[1]) / l, oz = sense * (q[0] - p[0]) / l, k = 1 + ox * nx + oz * nz;
      return k > 0.5 ? [(nx + ox) / k, (nz + oz) / k] : [nx, nz];
    };
    const ma = mitre(r.at(i - 1), a), mb = mitre(b, r[(i + 2) % r.length]);
    const at = (p, off, y) => { const m = p === a ? ma : mb; return [p[0] + m[0] * off, y, p[1] + m[1] * off]; }, out = [nx, 0, nz];
    face('ashlar', at(a, 0, -0.5), at(b, 0, -0.5), at(b, 0, 1), at(a, 0, 1), out, C('#3f4338')); // weed line
    face('ashlar', at(a, 0, 1), at(b, 0, 1), at(b, 0, 2.9), at(a, 0, 2.9), out, C(Math.abs(mx) < 600 ? '#77736a' : '#8a857a'));
    face('paving', at(a, 0, 2.9), at(b, 0, 2.9), at(b, -1, 2.9), at(a, -1, 2.9), [0, 1, 0], C('#c4beb0')); // coping
    if (REAL && Math.abs(mx) < 600) { // the tide mark, ragged along the top, a projecting coping edge, railings and lamps
      const runs = Math.ceil(len / 2.5), lerp = (t, off, y) => { const p = at(a, off, y), q = at(b, off, y); return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]; };
      for (let i = 0; i < runs; i++) {
        const t0 = i / runs, t1 = (i + 1) / runs, h0 = 1.25 + 0.55 * Math.abs(Math.sin((mx + i) * 7.13)), h1 = 1.25 + 0.55 * Math.abs(Math.sin((mx + i + 1) * 7.13));
        face('ashlar', lerp(t0, 0.03, 0.9), lerp(t1, 0.03, 0.9), lerp(t1, 0.03, h1), lerp(t0, 0.03, h0), out, C('#565848'));
      }
      face('ashlar', at(a, 0.18, 2.62), at(b, 0.18, 2.62), at(b, 0.18, 2.92), at(a, 0.18, 2.92), out, C('#b4ad9e'));
      face('paving', at(a, 0.18, 2.92), at(b, 0.18, 2.92), at(b, 0, 2.92), at(a, 0, 2.92), [0, 1, 0], C('#c4beb0'));
      if (D.near(mx, mz) && Math.abs(mx) > 14) {
        const p = at(a, -0.25, 2.9), q = at(b, -0.25, 2.9);
        D.railing(kit, put, [p[0], p[2]], [q[0], q[2]], 2.9);
        for (let d = 4; d < len; d += 19) { if (D.DETAIL) put('lamp', p[0] + (q[0] - p[0]) * d / len - nx * 0.55, 2.9, p[2] + (q[2] - p[2]) * d / len - nz * 0.55); }
        kit.use('plain');
        for (let d = 9; d < len; d += 31) { const s = lerp(d / len, 0.45, 0); block([s[0], s[2]], [dx / len, dz / len], 0.45, 0.45, -0.5, 3.4, C('#3d352b')); } // fender timbers
      }
    }
    if (Math.abs(mx) > 900) continue;
    face('paving', at(a, -1, 2.2), at(b, -1, 2.2), at(b, -11, 2.2), at(a, -11, 2.2), [0, 1, 0], C('#9a958b')); // promenade
    quad(at(a, -11, -0.5), at(b, -11, -0.5), at(b, -11, 2.2), at(a, -11, 2.2), [-nx, 0, -nz], C('#807b72'));
    rnd(); // keeps the later random choices as they were
    // the beach width belongs to the corner, so neighbouring strips meet
    const beach = p => 3 + 5 * Math.abs(Math.sin(p[0] * 12.9 + p[1] * 78.2));
    if (Math.abs(mx) > 40) face('shingle', at(a, 0, 0.7), at(b, 0, 0.7), at(b, beach(b), -0.1), at(a, beach(a), -0.1), [nx * 0.1, 1, nz * 0.1], C(pick(['#6d6455', '#756b58', '#625c4e'])));
  }
  // park grass; the Tower's dry moat is one of these
  for (const p of city.parks) {
    cap(p, -0.25 + rnd() * 0.05, C(pick(['#5f7040', '#66753f', '#576a3c'])));
  }

  // ---- mapped buildings ----
  // each wall of a ring: direction, outward normal and a point `t` along it, `off` metres out
  const edges = p => p.slice(0, -1).map((a, i) => {
    const dx = p[i + 1][0] - a[0], dz = p[i + 1][1] - a[1], len = Math.hypot(dx, dz) || 1, ax = [dx / len, dz / len];
    return { len, ax, n: [ax[1], 0, -ax[0]], at: (t, off, y) => [a[0] + dx * t + ax[1] * off, y, a[1] + dz * t - ax[0] * off] };
  });
  const centroid = p => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
  const boxes = buildings.map(b => { const xs = b.p.map(q => q[0]), zs = b.p.map(q => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), b.p, b.h]; });
  const open = ([x, , z]) => boxes.reduce((top, [x0, z0, x1, z1, p, h]) => (h > top && x > x0 && x < x1 && z > z0 && z < z1 && inside(x, z, p) ? h : top), 0); // party walls
  Object.assign(kit, { put, open, edges });
  for (const b of buildings) {
    let p = b.p;
    if (p[0][0] !== p.at(-1)[0] || p[0][1] !== p.at(-1)[1]) p = [...p, p[0]];
    let area = 0; // wind so wall normals point outwards
    for (let i = 0; i < p.length - 1; i++) area += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1];
    if (area < 0) p = p.slice().reverse();
    area = Math.abs(area) / 2;
    const c = centroid(p.slice(0, -1)), [x, z] = c, dist = Math.hypot(x, z);
    kit.use('glass');
    kit.far(x > 2500 && 0.45); // Canary Wharf
    if (landmark(b.k, p, c, b.h, kit)) { kit.far(false); continue; }

    kit.far(false);
    let h = b.h, style, color;
    if (h === 12 && x > -40 && x < -10 && z < -150 && z > -180) h = 5.5; // the low barracks building beside the north approach
    else if (h === 12) h = 9 + Math.floor(rnd() * 4) * 3.2; // untagged in the map: vary the storeys
    if (h > 55) [style, color] = ['glass', pick(['#c9d6de', '#aebfca', '#d8dee2'])];
    else if (x < -190 && x > -640 && z > 60 && z < 320 && h >= 18) [style, color] = ['glass', pick(['#b4ccc4', '#a8c0bd', '#c2d2d0'])]; // More London
    else if (x > -140 && x < -8 && z > 140 && z < 340 && h > 18) [style, color] = ['flats', pick(['#e4dfd4', '#cfc9bd', '#d9d4ca'])];
    else if (x > 25 && x < 560 && z > 90 && z < 420) [style, color] = rnd() < 0.8 ? ['brick', pick(['#c9a874', '#bd9c6b', '#c4a67c', '#a8704f'])] : ['flats', '#d8d8d2']; // Shad Thames
    else if (b.h === 12 && x > -40 && x < -10 && z < -150 && z > -180) [style, color] = ['stone', '#b9ad94']; // the range beside the north approach
    else if (x > 160 && z < -60) [style, color] = rnd() < 0.8 ? ['brick', pick(['#b78d58', '#9c5f42', '#a87c50'])] : ['flats', pick(['#dcdcd8', '#c6cbcd'])];
    else {
      const k = rnd();
      if (h >= 24) [style, color] = k < 0.5 ? ['glass', pick(['#c9d6de', '#b0c2c4'])] : ['stone', pick(['#d6d0c2', '#c9c6be'])];
      else if (k < 0.4) [style, color] = ['brick', pick(['#b98e68', '#a5694e', '#c4a678'])];
      else if (k < 0.75) [style, color] = ['stucco', pick(['#e2ddd0', '#d0c6b4', '#c3c0b8', '#d8cbb6'])];
      else [style, color] = ['stone', pick(['#cfc9ba', '#bcb6aa'])];
    }
    const col = C(color), pitched = h === 5.5 || (style === 'brick' || style === 'stucco') && h < 27 && area < 2500 && rnd() < 0.65;
    const close = REAL && D.near(x, z), sash = close && ['brick', 'stucco', 'stone'].includes(style);
    kit.use(sash ? style + 'Bare' : style);
    walls(p, 0, p, h, col);
    if (sash) D.windows(put, edges(p), h, style, open);
    else if (close) D.relief(kit, edges(p), h, style, open);
    if (pitched) { // mansard roof with chimneys
      const low = h === 5.5, rise = low ? 2.4 : 3; // the low range beside the approach is all roof from above: give it a ridge and rooflights
      const top = scaled(p, c, low ? 0.6 : Math.max(0.55, 1 - 5 / Math.sqrt(area))), slate = C(low ? '#6b737b' : pick(['#6a7078', '#777b80', '#5f646b', '#8d6c5c']));
      kit.use('slate'); walls(p, h, top, h + rise, slate); cap(top, h + rise, slate.clone().multiplyScalar(0.8));
      for (const e of edges(p)) quad(e.at(0, 0.3, h), e.at(1, 0.3, h), e.at(1, 0.3, h + 0.3), e.at(0, 0.3, h + 0.3), e.n, C('#cbc5b6')); // eaves stone
      if (low) {
        for (const e of edges(top)) block([(e.at(0, 0, 0)[0] + e.at(1, 0, 0)[0]) / 2, (e.at(0, 0, 0)[2] + e.at(1, 0, 0)[2]) / 2], e.ax, e.len, 0.4, h + rise - 0.1, h + rise + 0.25, C('#9aa0a4')); // lead ridge
        for (const t of [0.25, 0.5, 0.7]) block([c[0] + (top[0][0] - c[0]) * t, c[1] + (top[0][1] - c[1]) * t], [1, 0], 1.6, 1.1, h + rise, h + rise + 0.35, C('#aab7c0'));
      }
      if (close && h > 6) { // dormers in the lower slope, chimney stacks on the ridge
        for (const e of edges(p)) for (let d = 3; d < e.len - 2.5; d += 4.5) {
          const q = e.at(d / e.len, -0.55, 0), inward = [c[0] - q[0], c[1] - q[2]], l = Math.hypot(...inward) || 1;
          if (D.DETAIL && open(e.at(d / e.len, 0.8, h)) < h) put('dormer', q[0] + inward[0] / l * 0.3, h + 0.35, q[2] + inward[1] / l * 0.3, Math.atan2(e.n[0], e.n[2]), 0.85, 0.85, 0.85);
        }
        if (D.DETAIL) for (let i = 0; i < 4; i++) { const q = pick(top); put('chimney', (q[0] * 3 + c[0]) / 4, h + rise - 1.2, (q[1] * 3 + c[1]) / 4, 0); }
      } else if (dist < 450 && h > 6) { kit.use('plain', true); for (let i = 0; i < 3; i++) { const q = pick(top); block([(q[0] * 3 + c[0]) / 4, (q[1] * 3 + c[1]) / 4], [1, 0], 1.8, 0.9, h + 2, h + 5, C('#8a5f4a')); } }
    } else { // flat roof behind a coped parapet, plant on top
      walls(p, h, p, h + 0.9, C(color).lerp(C('#a49d90'), 0.6), 0); cap(p, h + 0.15, C(pick(['#63666a', '#74736f', '#585c61'])));
      if (dist < 450) for (const e of edges(p)) quad(e.at(0, 0.12, h + 0.92), e.at(1, 0.12, h + 0.92), e.at(1, -0.45, h + 0.92), e.at(0, -0.45, h + 0.92), [0, 1, 0], C('#cbc5b6'));
      if (REAL && area > 150) {
        for (let i = 0, n = D.DETAIL ? (close ? 2 + Math.min(6, Math.floor(area / 220)) : 1) : 0; i < n; i++) {
          const k = pick(p), t = 0.2 + rnd() * 0.55, q = [c[0] + (k[0] - c[0]) * t, c[1] + (k[1] - c[1]) * t];
          if (![-2, 0, 2.6].every(u => inside(q[0] + u, q[1], p) && inside(q[0], q[1] + u * 0.8, p))) continue;
          put(i ? pick(['cabinet', 'cabinet', 'rooflight', 'rooflight', 'lift']) : 'lift', q[0], h + 0.15, q[1], rnd() < 0.5 ? 0 : Math.PI / 2, 1, 0.8 + rnd() * 0.5, 1);
        }
      } else if (dist < 600 && area > 150) {
        kit.use('plain', true);
        for (let i = 0; i < 4; i++) {
          const k = pick(p), t = 0.3 + rnd() * 0.4, q = [c[0] + (k[0] - c[0]) * t, c[1] + (k[1] - c[1]) * t], w = 2 + rnd() * 3, top = h + 0.9 + rnd();
          // cabinet and duct must stand on this roof, or they hang in the air beside it
          if (![-0.6, 0, 0.5, 1, 1.45].every(u => [-0.35, 0.35].every(v => inside(q[0] + u * w, q[1] + v * w, p)))) continue;
          block(q, [1, 0], w, w * 0.6, h, top, C('#8e918f')); // cabinet, louvres, lid
          block(q, [1, 0], w + 0.1, w * 0.6 + 0.1, h + 0.45, top - 0.25, C('#4b4f52'));
          block([q[0] + w, q[1]], [1, 0], w * 0.8, 0.5, h + 0.3, h + 0.7, C('#a6a8a6')); // duct
        }
      }
    }
    if (dist < 300) { // ground floor darker: doors and shopfronts, as seen from the deck and approaches
      kit.use('plain', true);
      for (const e of edges(p)) {
        quad(e.at(0, 0.12, -0.5), e.at(1, 0.12, -0.5), e.at(1, 0.12, 3.2), e.at(0, 0.12, 3.2), e.n, C('#8d877c'));
        for (let d = 0.6; d + 2.4 < e.len; d += 3.6) quad(e.at(d / e.len, 0.15, 0.3), e.at((d + 2.4) / e.len, 0.15, 0.3), e.at((d + 2.4) / e.len, 0.15, 2.7), e.at(d / e.len, 0.15, 2.7), e.n, C('#2f363c'));
        quad(e.at(0, 0.18, 3.2), e.at(1, 0.18, 3.2), e.at(1, 0.18, 3.6), e.at(0, 0.18, 3.6), e.n, C('#cfc9bd'));
      }
    }
    if (style === 'brick' && x > 150 && x < 620 && z < -60 && z > -260) { // St Katharine's and Wapping: blue iron balconies on the river fronts
      kit.use('plain');
      for (const e of edges(p)) if (e.n[2] > 0.5) for (let d = 3; d < e.len - 2; d += 5.5) for (let y = 4; y < h - 1; y += 3.2) {
        const q = e.at(d / e.len, 0.6, 0);
        block([q[0], q[2]], e.ax, 2.6, 1.2, y, y + 1, C('#2a6a9e'));
      }
    }
  }

  // ---- beyond the mapped area: a low roofscape so the ground never runs bare to the horizon ----
  const covered = new Set(buildings.map(b => centroid(b.p).map(v => Math.round(v / 90)).join()));
  const farTrees = [];
  for (let x = -2700; x < 2900; x += 46) for (let z = -950; z < 950; z += 46) {
    const q = [x + rnd() * 30, z + rnd() * 30], r = Math.hypot(...q);
    if (r < 420 || covered.has(q.map(v => Math.round(v / 90)).join()) || [[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28]].some(([i, j]) => wet(q[0] + i, q[1] + j))) continue;
    if (Math.abs(q[0]) < 30 && Math.abs(q[1]) < 420) continue;
    const k = rnd();
    if (k < 0.1) { if (farTrees.length < 500) farTrees.push([q[0], q[1], 0, 1.5]); continue; }
    if (REAL) { D.cell(kit, put, q); continue; }
    const h = k > 0.97 ? 30 + rnd() * 25 : 8 + rnd() * 14, ang = rnd() * 0.6 - 0.3;
    kit.use(k > 0.97 ? 'flats' : pick(['brick', 'stucco', 'flats']), rnd() < 0.4);
    const color = C(pick(['#b5966f', '#cfc8ba', '#9a7662', '#bdbab2', '#d6d2c8']));
    const ax = [Math.cos(ang), Math.sin(ang)], len = 18 + rnd() * 22, wid = 14 + rnd() * 12;
    const rg = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => [q[0] + (ax[0] * i * len - ax[1] * j * wid) / 2, q[1] + (ax[1] * i * len + ax[0] * j * wid) / 2]);
    walls(rg, 0, rg, h, color); cap(rg, h, C(pick(['#63666b', '#77726c', '#565a60'])));
  }

  // the river buses' tracks: always through the clear opening between the piers
  const course = (x, lane) => (centre(x) + lane - 14 * Math.sign(lane)) * Math.min(1, Math.abs(x) / 250) + lane * (1 - 0.3 * Math.max(0, 1 - Math.abs(x) / 250));
  const runs = [{ dir: 1, lane: 14, phase: 0.36, speed: 6 }, { dir: -1, lane: -16, phase: 0.33, speed: 4.5 }];
  const heading = (x, lane, dir) => Math.atan2(course(x + dir * 5, lane) - course(x, lane), dir * 5);
  const tracks = runs.map(o => Array.from({ length: 276 }, (_, i) => -1100 + i * 8).map(x => footprint([x, course(x, o.lane)], heading(x, o.lane, o.dir), 34, 9)));
  const fixed = [...PLAN.piers.map(p => p.lower), ...buildings.filter(b => b.k === 'belfast').map(b => b.p)];
  const mooring = scenery(kit, { bank, centre, boat: REAL ? realBoat : boat, piers: city.piers, wet, keep: REAL ? [...fixed, ...tracks.flat()] : [] });

  // ---- trees: mapped ones, the park by City Hall and the Tower wharf row ----
  for (let x = -330; x < -30; x += 9) quayTrees.push([x + rnd() * 3, bank(x, -1) - 8 - rnd() * 6, 2, 1.1 + rnd() * 0.3]); // the big planes on the Tower wharf
  for (let x = -340; x < -150; x += 12) quayTrees.push([x + rnd() * 5, bank(x, 1) + 14 + rnd() * 6, 0, 0.9]);
  const trees = plantTrees(scene, [...city.trees.map(([x, z]) => [x, z, 0, 0.95]), ...quayTrees, ...farTrees]);

  const statics = [...kit.meshes(), ...pieces.meshes()];
  scene.add(...statics);

  // signs: place names that read from the walkways and the deck
  const signs = texture(512, 128, g => {
    g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#23272c'; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BUTLERS WHARF', 256, 34); g.fillText('HMS PRESIDENT', 256, 98);
  });
  const sign = (row, w, h, x, y, z, ry) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 2 + row / 2);
    return g.rotateY(ry).translate(x, y, z);
  };
  const signMat = new THREE.MeshLambertMaterial({ map: signs });
  const butlers = buildings.find(b => b.k === 'butlers');
  if (butlers) {
    const zs = Math.min(...butlers.p.map(q => q[1])), xs = butlers.p.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (const t of [0.22, 0.75]) scene.add(new THREE.Mesh(sign(1, 17, 2.4, x0 + (x1 - x0) * t, 22.6, zs - 0.8, Math.PI), signMat));
  }
  scene.add(new THREE.Mesh(sign(0, 14, 1.6, 292, 9.2, bank(292, -1) + 17.2, 0), signMat));

  // ---- two river buses passing under the bridge, with wakes ----
  const hullKit = builder(maps);
  if (REAL) realBoat(hullKit, [0, 0], 0, 34, 9, '#1f3552', '#e4e8ea', { h: 1.5, fast: true });
  else {
    boat(hullKit, [0, 0], 0, 30, 9, '#e9edf0', '#dfe6ea', { h: 1.4 });
    hullKit.block([0, 0], [1, 0], 24, 9.1, 0.5, 0.9, hullKit.C('#2f5a86'));
  }
  const parts = hullKit.meshes();
  const wakeMap = REAL ? wakeTexture(texture, rnd) : texture(64, 256, g => {
    const fade = g.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, 'rgba(225,228,222,0.75)'); fade.addColorStop(1, 'rgba(225,228,222,0)');
    g.fillStyle = fade; g.beginPath(); g.moveTo(24, 0); g.lineTo(40, 0); g.lineTo(62, 256); g.lineTo(2, 256); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 220; i++) { g.beginPath(); g.arc(rnd() * 64, rnd() * 256, 1 + rnd() * 4, 0, TAU); g.fill(); }
  });
  const wakeMat = new THREE.MeshBasicMaterial({ map: wakeMap, transparent: true, depthWrite: false });
  const wakeGeo = new THREE.PlaneGeometry(REAL ? 26 : 17, 90).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(REAL ? -60 : -58, 0.06, 0);
  const clippers = runs.map(o => {
    const g = new THREE.Group();
    for (const m of parts) g.add(new THREE.Mesh(m.geometry, m.material));
    g.add(new THREE.Mesh(wakeGeo, wakeMat));
    scene.add(g);
    return { ...o, g };
  });

  // ---- gulls ----
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.18, 0, 0, 0.2, -0.75, 0.28, 0.06, 0, 0, 0.2, 0, 0, -0.18, 0.75, 0.28, 0.06], 3));
  wing.computeVertexNormals();
  const gulls = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0xe4e6e6, side: THREE.DoubleSide }), 14);
  gulls.frustumCulled = false;
  scene.add(gulls);
  const flock = Array.from({ length: 14 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (35 + rnd() * 90), z: (rnd() - 0.5) * 150, y: 7 + rnd() * (i < 4 ? 45 : 18), r: 8 + rnd() * 22, w: (0.12 + rnd() * 0.15) * (rnd() < 0.5 ? -1 : 1), a: rnd() * TAU }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

  let shown;
  function update(t, quality) {
    if (quality !== shown) setQuality(shown = quality);
    for (const c of clippers) {
      const u = (c.phase + t * c.speed / 2200) % 1, x = c.dir * (u * 2200 - 1100);
      const z = course(x, c.lane), dz = course(x + c.dir * 5, c.lane) - z;
      c.g.position.set(x, 0, z);
      c.g.rotation.y = Math.atan2(-dz, c.dir * 5);
    }
    flock.forEach((b, i) => {
      const a = b.a + t * b.w, s = Math.sign(b.w), flap = Math.sin(t * 7 + b.a * 3) * Math.max(0, Math.sin(t * 0.7 + b.a));
      q.setFromAxisAngle(up, Math.atan2(Math.sin(a) * s, -Math.cos(a) * s));
      gulls.setMatrixAt(i, m.compose(new THREE.Vector3(b.x + Math.cos(a) * b.r, b.y + Math.sin(a * 2) * 2, b.z + Math.sin(a) * b.r), q, new THREE.Vector3(0.9, 0.4 + 1.6 * flap, 0.9)));
    });
    gulls.instanceMatrix.needsUpdate = true;
  }
  update(0);

  function setQuality(name) {
    const low = name === 'low';
    for (const o of statics) if (o.userData.detail) o.visible = !low;
    for (const t of trees) t.count = Math.ceil(t.userData.full * (low ? 0.5 : 1));
    gulls.count = low ? 6 : 14;
  }
  return { update, check: { ...mooring, tracks, fixed, wet } };
}
