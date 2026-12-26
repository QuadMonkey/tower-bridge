// REAL only: the near-bank surfaces (bare masonry, paving, shingle), instanced windows with real depth, roof
// furniture, embankment railings and lamps, and the roofscape further off. Everything is scripted; nothing to download.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Detail level for a later phone build: ?detail=0 leaves out window surrounds, railings, lamps and roof furniture.
export const DETAIL = +(new URLSearchParams(location.search).get('detail') ?? 1);

let seed = 97;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
// windows get real depth only where the flight area or the bridge can see them closely
export const near = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - 150), Math.max(0, Math.abs(z) - 164)) < 200;

// One tile is 12 m by 12.8 m (the same as the painted facades).
export function surfaces(texture) {
  const speck = (g, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,240' : '30,24,16'},${a * rnd()})`; g.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 3, 1 + rnd() * 2); } };
  // courses `ch` px high of blocks about `bw` px long, each its own shade
  const courses = (bg, ch, bw, shade, joint) => texture(512, 512, g => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += ch) for (let x = -rnd() * bw; x < 512; ) {
      const w = bw * (0.7 + 0.6 * rnd());
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,245,225' : '40,28,16'},${shade * rnd()})`; g.fillRect(x, y, w, ch);
      g.fillStyle = joint; g.fillRect(x, y, 1.5, ch); g.fillRect(x, y, w, 1.5);
      x += w;
    }
    speck(g, 2500, 0.1);
    for (let i = 0; i < 40; i++) { // weather streaks
      const x = rnd() * 512, y = rnd() * 400, f = g.createLinearGradient(0, y, 0, y + 110);
      f.addColorStop(0, 'rgba(45,38,28,0.12)'); f.addColorStop(1, 'rgba(45,38,28,0)');
      g.fillStyle = f; g.fillRect(x, y, 3 + rnd() * 12, 110);
    }
  });
  return {
    brickBare: courses('#e6e0d8', 5, 14, 0.2, 'rgba(225,215,195,0.3)'),
    stuccoBare: courses('#eeeae2', 128, 300, 0.07, 'rgba(0,0,0,0.07)'),
    stoneBare: courses('#e9e4d9', 20, 48, 0.14, 'rgba(60,52,40,0.22)'),
    ashlar: courses('#e8e4da', 16, 56, 0.22, 'rgba(40,34,24,0.4)'), // quay walls
    ragstone: courses('#e2ddd0', 11, 17, 0.34, 'rgba(235,228,208,0.55)'),
    paving: courses('#e4e2dc', 26, 34, 0.12, 'rgba(50,48,44,0.3)'),
    shingle: texture(512, 512, g => {
      g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 5000; i++) { g.fillStyle = pick(['#f4eee2', '#8d8272', '#b0a690', '#6e6656', '#e0d4bc']); g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
    }),
  };
}

// The ground between the buildings: paving and yards of different ages (no streets: none are mapped), one tile 240 m across.
export function groundTexture(texture) {
  const t = texture(1024, 1024, g => {
    g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 420; i++) { g.fillStyle = pick(['#f6f2e8', '#cfc9bd', '#dcd4c2', '#c6c8c4', '#d4cbb8']); g.fillRect(rnd() * 1000, rnd() * 1000, 20 + rnd() * 90, 20 + rnd() * 70); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.09 * rnd()})`; g.fillRect(rnd() * 1024, rnd() * 1024, 3, 3); }
  });
  t.repeat.set(16000 / 240, 16000 / 240);
  return t;
}

// ---- instanced pieces ----
const colored = (g, color) => {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};
const box = (w, h, d, x, y, z, color = '#ffffff') => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

// A window surround standing 0.22 m proud of the glass: lintel, jambs and a deeper sill. x -0.5..0.5, y 0..1.
function surround() {
  const q = [], quad = (a, b, c, d) => q.push(...a, ...b, ...c, ...a, ...c, ...d);
  const o = [[-0.62, -0.03], [0.62, -0.03], [0.62, 1.09], [-0.62, 1.09]], i = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]], D = 0.22;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    quad([...o[k], D], [...o[j], D], [...i[j], D], [...i[k], D]); // face
    quad([...i[k], D], [...i[j], D], [...i[j], 0], [...i[k], 0]); // reveal
    quad([...o[j], D], [...o[k], D], [...o[k], 0], [...o[j], 0]); // outer edge
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(q.length / 3 * 2).fill(0), 2));
  const sill = box(1.34, 0.07, 0.34, 0, -0.04, 0.17);
  return mergeGeometries([colored(g, '#ffffff'), sill]);
}

export function parts(texture) {
  const lists = new Map();
  const put = (name, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, color = '#ffffff') => {
    const key = `${name}|${x < 0 ? 0 : 1}${z < 0 ? 0 : 1}`; // by quarter, so what is behind is culled
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push([x, y, z, yaw, sx, sy, sz, color]);
  };
  function meshes() {
    const pane = texture(64, 96, g => {
      g.fillStyle = '#e4e0d6'; g.fillRect(0, 0, 64, 96);
      const sky = g.createLinearGradient(0, 0, 40, 96);
      sky.addColorStop(0, '#8d9aa4'); sky.addColorStop(0.45, '#48535d'); sky.addColorStop(1, '#2c333a');
      g.fillStyle = sky; g.fillRect(5, 5, 54, 86);
      g.fillStyle = '#d8d4ca'; g.fillRect(5, 45, 54, 4); g.fillRect(31, 5, 2, 86); g.fillRect(5, 24, 54, 1); g.fillRect(5, 70, 54, 1);
    });
    const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
    const glazed = new THREE.MeshStandardMaterial({ map: pane, roughness: 0.18, metalness: 0 });
    const dormer = mergeGeometries([
      box(1.5, 1.5, 1.4, 0, 0.75, -0.55, '#d9d5ca'), box(1, 1, 0.1, 0, 0.75, 0.16, '#323b44'),
      colored(new THREE.CylinderGeometry(1.05, 1.05, 1.6, 3, 1).rotateX(-Math.PI / 2).scale(1, 0.55, 1).translate(0, 1.75, -0.55), '#666c74'),
    ]);
    const kinds = {
      glass: [new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0.03), glazed, false],
      surround: [surround(), plain, true],
      dormer: [dormer, plain, true],
      chimney: [mergeGeometries([box(1.8, 2.6, 0.8, 0, 1.3, 0, '#8a5f4a'), box(1.95, 0.2, 0.95, 0, 2.65, 0, '#b9b0a0'),
        ...[-0.6, 0, 0.6].map(x => colored(new THREE.CylinderGeometry(0.13, 0.17, 0.55, 5).translate(x, 3, 0), '#a0644a'))]), plain, true],
      // plant: a louvred cabinet on rails, with duct and fans; a lift house; a rooflight
      cabinet: [mergeGeometries([box(3, 1.3, 1.8, 0, 0.85, 0, '#989b99'), box(3.06, 0.55, 1.86, 0, 0.8, 0, '#55595c'), box(3.2, 0.15, 2, 0, 0.1, 0, '#4a4b4c'),
        box(2.2, 0.4, 0.55, 2.4, 0.6, 0.4, '#a9abaa'), ...[-0.7, 0.7].map(x => colored(new THREE.CylinderGeometry(0.5, 0.55, 0.22, 8).translate(x, 1.6, 0), '#6d7072'))]), plain, true],
      lift: [mergeGeometries([box(3.4, 2.7, 4.2, 0, 1.35, 0, '#a7a297'), box(3.7, 0.2, 4.5, 0, 2.8, 0, '#6e6d69'), box(0.9, 1.9, 0.1, 0.6, 0.95, 2.12, '#4a5258')]), plain, true],
      rooflight: [mergeGeometries([box(2.6, 0.35, 1.7, 0, 0.18, 0, '#8d8e8c'), box(2.3, 0.2, 1.4, 0, 0.42, 0, '#9fb3bd')]), plain, true],
      lamp: [mergeGeometries([box(0.45, 0.5, 0.45, 0, 0.25, 0, '#2b3032'), box(0.13, 3.6, 0.13, 0, 2.2, 0, '#2b3032'), box(0.6, 0.07, 0.07, 0, 3.6, 0, '#2b3032'),
        colored(new THREE.OctahedronGeometry(0.33, 1).translate(0, 4.3, 0), '#e8e0c4'), box(0.14, 0.2, 0.14, 0, 4.7, 0, '#2b3032')]), plain, true],
      post: [box(0.09, 1.1, 0.09, 0, 0.55, 0, '#34393b'), plain, true],
    };
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    return [...lists].map(([key, list]) => {
      const [geo, mat, detail] = kinds[key.split('|')[0]];
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, yaw, sx, sy, sz, color], i) => {
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(sx, sy, sz)));
        mesh.setColorAt(i, c.set(color));
      });
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      mesh.userData.detail = detail;
      mesh.layers.set(1); // left out of the river's mirror pass (water.js)
      return mesh;
    });
  }
  return { put, meshes };
}

// Sash windows in rows along every open wall of `p`. `edges` come from riverside.js; `open` rejects party walls.
const STYLES = { brick: [1.35, 1.9, '#8f7457'], stucco: [1.25, 2.05, '#f4f1e8'], stone: [1.55, 2.25, '#e6e0d0'] };
export function windows(put, edges, h, style, open, foot = 4.1) {
  const [w, tall, frame] = STYLES[style];
  for (const e of edges) {
    if (e.len < 2.6) continue;
    const over = open(e.at(0.5, 0.8, 0)); // height of a neighbour built against this wall
    const n = Math.max(1, Math.floor(e.len / 3)), yaw = Math.atan2(e.n[0], e.n[2]);
    for (let y = foot; y + tall < h - 0.15; y += 3.2) if (y > over) for (let i = 0; i < n; i++) {
      const [x, , z] = e.at((i + 0.5) / n, 0.01, 0);
      put('glass', x, y, z, yaw, w, tall, 1);
      if (DETAIL) put('surround', x, y, z, yaw, w, tall, 1, frame);
    }
  }
}

// Balcony slabs with rails (flats) or projecting floor edges and fins (glass): depth for the two modern styles.
export function relief(kit, edges, h, style, open) {
  const C = kit.C, flats = style === 'flats';
  kit.use('plain', true);
  const slab = (e, y, out, t, color) => {
    const a = e.at(0, out, y), b = e.at(1, out, y), a0 = e.at(0, 0, y), b0 = e.at(1, 0, y);
    const up = p => [p[0], p[1] + t, p[2]];
    kit.quad(a, b, up(b), up(a), e.n, color);
    kit.quad(up(a0), up(b0), up(b), up(a), [0, 1, 0], color);
    kit.quad(a0, b0, b, a, [0, -1, 0], color);
  };
  for (const e of edges) {
    if (e.len < 2.6 || open(e.at(0.5, 1.6, 0)) > h * 0.6) continue;
    for (let y = 3.2; y < h - 1; y += 3.2) {
      if (flats) { slab(e, y, 0.9, 0.18, C('#e4e1d8')); kit.quad(e.at(0, 0.88, y + 1.05), e.at(1, 0.88, y + 1.05), e.at(1, 0.88, y + 1.15), e.at(0, 0.88, y + 1.15), e.n, C('#4c555a')); kit.quad(e.at(0, 0.86, y + 0.18), e.at(1, 0.86, y + 0.18), e.at(1, 0.86, y + 0.8), e.at(0, 0.86, y + 0.8), e.n, C('#8aa0a6')); }
      else slab(e, y - 0.1, 0.22, 0.3, C('#c8d0d2'));
    }
    const n = Math.floor(e.len / 3);
    for (let i = 0; i <= n; i++) { // piers between flats, mullions on glass
      const t = i / Math.max(1, n), d = 0.5 / e.len * (flats ? 0.5 : 0.18), o = flats ? 0.95 : 0.2, color = C(flats ? '#d9d6cc' : '#9aa9b0');
      if (flats && i % 2) continue;
      kit.quad(e.at(t - d, o, 0), e.at(t + d, o, 0), e.at(t + d, o, h), e.at(t - d, o, h), e.n, color);
      for (const s of [-d, d]) kit.quad(e.at(t + s, 0, 0), e.at(t + s, o, 0), e.at(t + s, o, h), e.at(t + s, 0, h), [e.ax[0], 0, e.ax[1]], color);
    }
  }
}

// Iron railing along a run of the embankment: two rails and thin posts.
export function railing(kit, put, a, b, y) {
  if (!DETAIL) return;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / len, 0, (a[0] - b[0]) / len];
  kit.use('plain', true);
  for (const h of [0.55, 1.05]) kit.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [b[0], y + h + 0.08, b[1]], [a[0], y + h + 0.08, a[1]], n, kit.C('#34393b'));
  for (let d = 0; d < len; d += 2) put('post', a[0] + (b[0] - a[0]) * d / len, y, a[1] + (b[1] - a[1]) * d / len, Math.atan2(n[0], n[2]));
}

// A rectangle block with its own roof: pitched with gables, or flat behind a parapet with plant.
export function block(kit, put, [x, z], ang, len, wid, h, style, color, pitched) {
  const C = kit.C, ax = [Math.cos(ang), Math.sin(ang)], at = (u, v, y) => [x + (ax[0] * u * len - ax[1] * v * wid) / 2, y, z + (ax[1] * u * len + ax[0] * v * wid) / 2];
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => { const p = at(u, v, 0); return [p[0], p[2]]; });
  kit.use(style, false); kit.walls(ring, 0, ring, h, color);
  if (pitched) {
    const rise = Math.min(4, wid * 0.24), roof = C(pick(['#656b73', '#73767a', '#5c6067', '#86695b', '#6f7a72'])), l = Math.hypot(wid / 2, rise);
    for (const s of [-1, 1]) {
      const n = [-ax[1] * s * rise / l, wid / 2 / l, ax[0] * s * rise / l];
      kit.use('slate'); // eaves just proud of the wall
      const a = at(-1, s * 1.05, h - 0.1), b = at(1, s * 1.05, h - 0.1), c = at(1, 0, h + rise), d = at(-1, 0, h + rise), u = len / 12, v = l / 12.8;
      kit.tri(a, b, c, n, [0, 0], [u, 0], [u, v], roof); kit.tri(a, c, d, n, [0, 0], [u, v], [0, v], roof);
      kit.use('plain');
      kit.tri(at(s, -1, h), at(s, 1, h), at(s, 0, h + rise), [ax[0] * s, 0, ax[1] * s], [0, 0], [0, 0], [0, 0], color.clone().multiplyScalar(0.85));
    }
    if (DETAIL && rnd() < 0.6) { const p = at(rnd() * 1.4 - 0.7, 0, 0); put('chimney', p[0], h + rise - 1.6, p[2], -ang, 1, 1, 1); }
  } else {
    kit.walls(ring, h, ring, h + 0.9, color.clone().lerp(C('#b0aa9c'), 0.5), 0);
    kit.cap(ring, h + 0.2, C(pick(['#63666a', '#74736f', '#585c61', '#807b72', '#6a5f58'])));
    if (DETAIL && Math.min(len, wid) > 9) for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) {
      const p = at((i - 1) * 0.55 + rnd() * 0.15, rnd() * 0.8 - 0.4, 0);
      put(pick(['cabinet', 'cabinet', 'lift', 'rooflight']), p[0], h + 0.2, p[2], -ang + (rnd() < 0.5 ? Math.PI / 2 : 0), 0.9, 0.8 + rnd() * 0.5, 0.9);
    }
  }
}

// One cell of the city beyond the mapped area: a terrace, a pair of slabs or a court, never one plain box.
export function cell(kit, put, q) {
  const ang = rnd() * 0.6 - 0.3, ax = [Math.cos(ang), Math.sin(ang)];
  const color = () => kit.C(pick(['#a88c68', '#bdb6a8', '#8e7264', '#a9a69f', '#c4c0b6', '#9a958c', '#b39a7c']));
  const off = (u, v) => [q[0] + ax[0] * u - ax[1] * v, q[1] + ax[1] * u + ax[0] * v];
  const k = rnd();
  if (k < 0.04) block(kit, put, q, ang, 18 + rnd() * 10, 16, 34 + rnd() * 26, 'flats', color(), false);
  else if (k < 0.45) for (const v of [-11, 11]) { // two terraces back to back
    const h = 7 + rnd() * 7, style = pick(['brick', 'brick', 'stucco']), c = color();
    for (let u = -14; u <= 14; u += 14) block(kit, put, off(u, v), ang, 13.6, 11, h + rnd() * 2.5, style, c, true);
  } else if (k < 0.75) { // offices: a tall wing and a low one
    const h = 12 + rnd() * 14;
    block(kit, put, off(-7, 0), ang, 20, 24 + rnd() * 8, h, pick(['flats', 'stucco', 'brick']), color(), false);
    block(kit, put, off(12, (rnd() - 0.5) * 8), ang, 17, 16, h * (0.35 + rnd() * 0.4), pick(['brick', 'flats']), color(), rnd() < 0.3);
  } else block(kit, put, q, ang + (rnd() < 0.3 ? Math.PI / 2 : 0), 28 + rnd() * 14, 13 + rnd() * 7, 8 + rnd() * 11, pick(['brick', 'stucco', 'flats']), color(), rnd() < 0.55);
}
