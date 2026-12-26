// Fine work for the realistic look outside the towers, scripted here so it costs no download: pier masonry, the
// outer girders, the walkway roofs and the chains' joints. Photos TB036, TB083, TB098 and aerials 002 and 014.
// Nothing here is walked on or collided with. `?detail=phone` builds about a third of it.
import * as THREE from 'three';
import PLAN from './deck-plan.js';
import { PHONE as COARSE } from './low.js';

export const PHONE = COARSE || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('detail') === 'phone');
const K = PHONE ? 2 : 1; // spacing multiplier
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

const box = new THREE.BoxGeometry(1, 1, 1);
const hex = new THREE.CylinderGeometry(1, 1, 1, 6);
const rod = new THREE.CylinderGeometry(1, 1, 1, PHONE ? 4 : 8);
const gem = new THREE.OctahedronGeometry(1);

// collects placements, then one InstancedMesh per shape and material
function parts() {
  const all = new Map();
  const add = (geometry, material, matrix) => {
    const key = geometry.uuid + material.uuid;
    if (!all.has(key)) all.set(key, { geometry, material, list: [] });
    all.get(key).list.push(matrix);
  };
  return {
    add,
    // centre, size, and the directions of the local x and y axes
    put(geometry, material, at, size, x = V(1, 0, 0), y = UP) {
      add(geometry, material, new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).scale(V(...size)).setPosition(at));
    },
    // a square bar from a to b
    bar(material, a, b, w, h = w) {
      const d = b.clone().sub(a), length = d.length(), x = d.divideScalar(length);
      const y = Math.abs(x.y) > 0.99 ? V(0, 0, 1) : UP.clone().addScaledVector(x, -x.y).normalize();
      this.put(box, material, a.clone().add(b).multiplyScalar(0.5), [length, h, w], x, y);
    },
    build(group = new THREE.Group()) {
      for (const { geometry, material, list } of all.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, list.length);
        list.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.computeBoundingSphere();
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      return group;
    },
  };
}

// a row of rivets from a to b on a surface facing n
function row(list, a, b, n, step = 0.2, r = 0.028) {
  const count = Math.floor(a.distanceTo(b) / (step * K));
  for (let i = 0; i < count; i++) {
    const p = a.clone().lerp(b, (i + 0.5) / count);
    list.push([p.x, p.y, p.z, n.x, n.y, n.z, r]);
  }
}

// ---------------------------------------------------------------- piers
// Straight-sided lower walls with a faceted pointed cutwater at each end, a half-cone cap on each whose edge runs
// straight up to a point on the wall above, and the round-ended drum (TB098, TB043, aerials 002 and 014).
// Joints are drawn by the material (real-materials.js pierStone): uv = metres along and up / 1.3, colour =
// course height, block length. Heights above water:
const BASE = 4.2, APEX = 7.2, SHOULDER = 18, DECK = 9;

function offsets(path, c, d) { // deck.py offsets(): [x, z] pushed d metres away from c, mitred
  const normals = path.slice(1).map((b, i) => {
    const a = path[i], t = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize(), n = new THREE.Vector2(t.y, -t.x);
    return n.dot(new THREE.Vector2((a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1])) < 0 ? n.negate() : n;
  });
  return path.map((p, i) => {
    const a = normals[Math.max(i - 1, 0)], m = a.clone().add(normals[Math.min(i, normals.length - 1)]).normalize();
    const k = 1 / Math.max(0.5, m.dot(a));
    return [p[0] + m.x * d * k, p[1] + m.y * d * k];
  });
}

function rayHit(poly, c, angle) {
  const d = [Math.cos(angle), Math.sin(angle)];
  let best = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], e = [q[0] - p[0], q[1] - p[1]], den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-9) return;
    const w = [p[0] - c[0], p[1] - c[1]], t = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * d[1] - w[1] * d[0]) / den;
    if (t > best && s >= -1e-6 && s <= 1 + 1e-6) best = t;
  });
  return [c[0] + d[0] * best, c[1] + d[1] * best];
}

function nearest(poly, p) {
  let best, found;
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i], e = [poly[i + 1][0] - a[0], poly[i + 1][1] - a[1]];
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
    const q = [a[0] + e[0] * t, a[1] + e[1] * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!(d >= best)) [best, found] = [d, q];
  }
  return found;
}

// arc-length walk round a polyline of [x, z]
function along(path) {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return {
    length: at[at.length - 1],
    index(s) { // fractional index of the point s metres along
      let i = 0;
      while (i < at.length - 2 && at[i + 1] < s) i++;
      return i + (s - at[i]) / (at[i + 1] - at[i] || 1);
    },
  };
}
const lerpAt = (path, f) => {
  const i = Math.min(Math.floor(f), path.length - 2), t = f - i;
  return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t];
};

// a band of masonry between two matching rows of points; s = metres along at each pair
function band(out, low, high, s, course, length, centre, inward = false) {
  for (let i = 0; i + 1 < low.length; i++) {
    const quad = [[low[i], s[i]], [low[i + 1], s[i + 1]], [high[i + 1], s[i + 1]], [high[i], s[i]]];
    const n = quad[2][0].clone().sub(quad[0][0]).cross(quad[3][0].clone().sub(quad[1][0]));
    const away = n.x * (quad[0][0].x - centre[0]) + n.z * (quad[0][0].z - centre[1]) + Math.max(0, n.y) * 40;
    const order = (away < 0) !== inward ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const k of order) {
      const [p, along] = quad[k];
      out.position.push(p.x, p.y, p.z);
      out.uv.push(along / 1.3, p.y / 1.3);
      out.color.push(course, length, 0);
    }
  }
}

// a closed or open [x, z] line, cut into pieces no longer than `size`, with the length run at each point
function fine(path, size) {
  const points = [path[0]], run = [0];
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / size));
    for (let j = 1; j <= n; j++) {
      points.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
      run.push(run[run.length - 1] + d / n);
    }
  }
  return { points, run };
}

export function piers({ stone, moulding, iron, rust }) {
  const group = new THREE.Group();
  for (const pier of PLAN.piers) {
    const c = [0, pier.cz], [west, east] = pier.paths;
    const drum = [...offsets(west, c, 0.55), ...offsets(east, c, 0.55).reverse()];
    drum.push(drum[0]);
    const out = { position: [], uv: [], color: [] };
    const at = (points, y) => points.map(([x, z], i) => V(x, typeof y === 'number' ? y : y[i], z));

    const d = fine(drum, 3);
    band(out, at(d.points, BASE - 0.2), at(d.points, 7.95), d.run, 0.4, 0.95, c);
    const foot = fine([...pier.lower, pier.lower[0]], PHONE ? 4 : 1.2), n = foot.points.length;
    band(out, at(foot.points, -0.8), at(foot.points, BASE), foot.run, 0.4, 0.95, c);

    // the cap: from the top of the foot up to the drum, highest at each tip and falling straight to the shoulders
    const height = foot.points.map(() => BASE + 0.15), total = foot.run[n - 1];
    for (const k of [-1, 1]) {
      let tip = 0;
      foot.points.forEach((p, i) => { if (p[0] * k > foot.points[tip][0] * k) tip = i; });
      for (const step of [-1, 1]) {
        const side = [];
        for (let j = 0, i = tip; j < n && foot.points[i][0] * k >= SHOULDER; j++, i = (i + step + n - 1) % (n - 1)) {
          side.push([i, Math.min((step * (foot.run[i] - foot.run[tip]) + total) % total, total)]);
        }
        const length = side[side.length - 1][1] || 1;
        for (const [i, s] of side) height[i] = BASE + 0.15 + (APEX - BASE - 0.15) * Math.max(0, 1 - s / length);
      }
    }
    height[n - 1] = height[0];
    const inner = foot.points.map(p => { // just inside the drum, so the junction is one clean line
      const q = nearest(drum, p), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [q[0] + (q[0] - p[0]) / l * 0.04, q[1] + (q[1] - p[1]) / l * 0.04];
    });
    band(out, at(foot.points, BASE), at(inner, height), foot.run, 0.3, 0.7, c);
    // parapet wall under the broad coping, inner and outer face
    for (const path of [west, east]) {
      for (const [offset, inward] of [[0.545, false], [0, true]]) {
        const line = fine(offsets(path, c, offset), 3);
        band(out, at(line.points, DECK - 0.02), at(line.points, DECK + 0.92), line.run, 0.47, 1.1, c, inward);
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
    geometry.computeVertexNormals(); // unshared corners: flat facets, crisp arrises
    group.add(new THREE.Mesh(geometry, stone));

    const p = parts();
    // the three string mouldings under the parapet (TB080)
    for (let i = 0; i + 1 < drum.length; i++) {
      for (const [y, h, proud] of [[8.05, 0.14, 0.09], [8.34, 0.14, 0.11], [8.76, 0.18, 0.17], [8.5, 1.2, -0.02]]) {
        const [a, b] = offsets(drum, c, proud).slice(i, i + 2);
        p.bar(moulding, V(a[0], y, a[1]), V(b[0], y, b[1]), proud < 0 ? 0.04 : 0.1, h); // the last is the wall behind them
      }
    }
    // mooring chains looped round the tide band, two rows on ring bolts (TB098)
    const ring = offsets(foot.points, c, 0.14), walk = along(ring), count = Math.floor(walk.length / 3.2);
    const spot = s => { const [x, z] = lerpAt(ring, walk.index(s)); return V(x, 0, z); };
    for (const [y, sag] of PHONE ? [[1.85, 0.5]] : [[1.85, 0.5], [0.85, 0.4]]) { // phones: the upper chain only
      for (let i = 0; i < count; i++) {
        const s = i * walk.length / count;
        const link = u => spot(s + u * walk.length / count).setY(y - sag * 4 * u * (1 - u));
        const n = PHONE ? 2 : 4;
        for (let k = 0; k < n; k++) p.bar(iron, link(k / n), link((k + 1) / n), 0.035);
        p.put(box, iron, link(0), [0.16, 0.16, 0.16]);
      }
    }
    // the rusty fender rail across the face under the side span (TB098)
    const e = Math.sign(pier.cz), face = rayHit(drum.slice(0, -1), c, e * Math.PI / 2)[1];
    p.bar(rust, V(-7, 6.3, face + e * 0.16), V(7, 6.3, face + e * 0.16), 0.2, 0.24);
    for (let x = -6.5; x <= 6.5; x += 2.6) p.bar(rust, V(x, 6.3, face - e * 0.1), V(x, 6.3, face + e * 0.12), 0.1, 0.34);
    p.build(group);
  }
  return group;
}

// ---------------------------------------------------------------- outer girders beside the parapets
export function fascia({ blue, gilt }) {
  const p = parts(), rivets = [];
  const flange = (x, k, z0, z1, y, step) => row(rivets, V(x, y, z0), V(x, y, z1), V(k, 0, 0), step, 0.038);
  const splice = (x, k, z, y0, y1) => {
    if (!PHONE) p.put(box, blue, V(x + k * 0.016, (y0 + y1) / 2, z), [0.045, y1 - y0, 0.34]);
    for (const dz of [-0.11, 0.11]) row(rivets, V(x + k * 0.04, y0 + 0.04, z + dz), V(x + k * 0.04, y1 - 0.04, z + dz), V(k, 0, 0), 0.13, 0.034);
  };
  const { parapetX: px, bascX, bay, firstPost, abutment: [a0] } = PLAN;
  const count = Math.floor((a0 - firstPost) / bay);
  for (const e of [-1, 1]) {
    for (const k of [-1, 1]) {
      const web = px + (k > 0 ? 0.25 : 0.15), x = k * (web + 0.002); // deck.py spans(): the web sits 0.05 off centre
      const [z0, z1] = [e * 51.2, e * 135].sort((a, b) => a - b);
      for (const y of [7.04, 7.38, 7.62, 8.22, 8.53, 8.72]) flange(x, k, z0, z1, y, 0.19);
      for (let i = 0; i < count; i++) {
        const z = e * (firstPost + (i + 0.5) * bay);
        splice(x, k, z, 7.56, 8.29);
        splice(x, k, z, 6.99, 7.44);
        splice(x, k, z, 8.46, 8.79);
      }
      // the gilded square flower on the web under each post (TB036)
      for (let i = 0; i <= count; i++) {
        const z = e * (firstPost + i * bay), at = k * (px + 0.3);
        p.put(box, blue, V(k * (web + px + 0.28) / 2, 7.95, z), [px + 0.28 - web, 0.48, 0.48]);
        if (!PHONE) for (const [dy, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.put(gem, gilt, V(at, 7.95 + dy * 0.09, z + dz * 0.09), [0.05, 0.085, 0.085]);
        if (!PHONE) p.put(hex, gilt, V(at + k * 0.03, 7.95, z), [0.05, 0.05, 0.05], V(0, 1, 0), V(1, 0, 0));
      }
    }
  }
  for (const k of [-1, 1]) { // bascules
    const x = k > 0 ? bascX + 0.252 : -bascX - 0.148;
    for (const y of [8.45, 8.65, 8.9]) flange(x, k, -30.4, 30.4, y, 0.19);
    for (let z = -28; z <= 28; z += 5.6) splice(x, k, z, 8.38, 8.7);
  }
  return { group: p.build(), rivets };
}

// ---------------------------------------------------------------- walkways, outside and above (one side, its own axes)
const HALF = 36.2, PITCH = 2 * HALF / 40, TOP = 1.5 * PITCH, IN = 1.75;
const narrow = x => Math.abs(x) >= 1.1 ? x - Math.sign(x) * 0.225 : x; // walkway.py narrow()

export function walkway({ roof, blue, cream, white, seams = true }) {
  const p = parts(), rivets = [];
  const v = (x, y, z) => V(narrow(x), y, z);
  for (const s of [-1, 1]) {
    // roof sheets: standing seams across each slope, a wider lap every fifth, ridge and eaves
    const slope = x => 3.565 - 0.115 * Math.abs(x) / 2.2;
    for (let i = 0, z = -HALF + 0.1; seams && z < HALF; z += 0.45 * K, i++) {
      p.bar(roof, v(s * 2.2, slope(2.2) + 0.012, z), v(s * 0.06, slope(0.06) + 0.012, z), i % 5 ? 0.035 : 0.1, i % 5 ? 0.035 : 0.05);
    }
    p.bar(roof, v(s * 1.2, slope(1.2) + 0.02, -HALF), v(s * 1.2, slope(1.2) + 0.02, HALF), 0.09, 0.02);
    p.bar(cream, v(s * 2.22, 3.44, -HALF), v(s * 2.22, 3.44, HALF), 0.14, 0.12);
    for (const z of [-33.5, 32]) p.put(box, roof, v(s * 1.15, slope(1.15) + 0.07, z), [0.75, 0.13, 1.3]);
    // blue guard rail along the roof edge (aerial 014)
    p.bar(blue, v(s * 2.34, 3.92, -HALF), v(s * 2.34, 3.92, HALF), 0.06);
    p.bar(blue, v(s * 2.34, 3.66, -HALF), v(s * 2.34, 3.66, HALF), 0.04);
    for (let z = -HALF + PITCH / 2; z < HALF; z += PITCH) {
      p.bar(blue, v(s * 2.34, 3.3, z), v(s * 2.34, 3.95, z), 0.06);
      if (seams) p.bar(blue, v(s * 2.0, 3.32, z), v(s * 2.34, 3.32, z), 0.08);
    }
    // rivets: top chord, both edges of the lower fascia, the edge girder under the floor
    const n = V(s, 0, 0);
    for (const y of [TOP + 0.02, TOP + 0.2]) row(rivets, v(s * (IN + 0.449), y, -HALF), v(s * (IN + 0.449), y, HALF), n, 0.19);
    for (const y of [-0.37, -0.23]) row(rivets, v(s * 2.522, y, -HALF), v(s * 2.522, y, HALF), n, 0.19);
    for (const y of [-0.12, -0.5]) row(rivets, v(s * 1.932, y, -HALF), v(s * 1.932, y, HALF), n, 0.15);
    for (const x of [1.77, 1.9]) row(rivets, v(s * x, -0.566, -HALF), v(s * x, -0.566, HALF), V(0, -1, 0), 0.15);
  }
  // under the floor: transverse beams with riveted flanges, gusset plates where the bracing meets the girders (TB083)
  const panel = 2 * 5.75 / 6;
  for (let i = -16; i < 23; i++) {
    const z = -5.75 + i * panel;
    if (Math.abs(z) >= HALF - 0.1) continue;
    for (const dz of [-0.028, 0.028]) row(rivets, v(-1.7, -0.502, z + dz), v(1.7, -0.502, z + dz), V(0, -1, 0), 0.17, 0.02);
    if (i % 2) continue;
    for (const s of [-1, 1]) {
      p.put(box, cream, v(s * 1.66, -0.548, z), [0.3, 0.02, 0.5]);
      for (const dx of [-0.08, 0.08]) row(rivets, v(s * 1.66 + dx, -0.56, z - 0.2), v(s * 1.66 + dx, -0.56, z + 0.2), V(0, -1, 0), 0.1, 0.022);
    }
  }
  // cover plates and rivet columns on the solid posts
  for (const [s, z] of [[-1, -18.1], [-1, 18.1], [1, -18.1], [1, 0], [1, 18.1]]) {
    for (const y of [0.66, 1.66, 2.66]) p.put(box, white, v(s * 2.52, y, z), [0.03, 0.09, 0.98]);
    for (const dz of [-0.4, 0.4]) row(rivets, v(s * 2.515, 0.7, z + dz), v(s * 2.515, TOP, z + dz), V(s, 0, 0), 0.14);
  }
  return { group: p.build(), rivets };
}

// ---------------------------------------------------------------- chains (one side span: x = 0 the chain line, h above road)
// chains.py TABLE and lift(): abs z, upper and lower chord centres
const TABLE = [[48.3, 34.6, 33.3], [48.45, 34.5, 33.2], [50, 32, 30.5], [55, 26.8, 24.5], [61, 21.8, 18.5], [66, 18, 14], [72, 14.4, 10],
  [78, 11, 6.7], [84, 8.4, 4], [89, 6, 2.4], [94, 4.2, 1.8], [101, 2.3, 0.9], [106, 2, 0.7], [111, 3.5, 1.2],
  [115, 5, 2.1], [120, 7.2, 4], [125, 9.6, 6.2], [135.25, 13.4, 10.9], [135.6, 13.5, 11]];
const HANGERS = [55.6, 61.2, 66.8, 72.4, 78, 83.6, 89.2, 94.8, 100.4, 111.6, 117.2, 122.8, 128.4];
const PIN = 106, CD = 0.46, PARAPET = 1.245;
const smooth = t => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
const lift = z => 1.1 * (z < PIN ? smooth((z - 66) / 28) : Math.min(1, Math.max(0, (135.25 - z) / 24)));

function chord(col) { // monotone cubic through the table, as chains.py pchip()
  const xs = TABLE.map(r => r[0]), ys = TABLE.map(r => r[col]);
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = [d[0], ...d.slice(1).map((b, i) => d[i] * b <= 0 ? 0 : 2 * d[i] * b / (d[i] + b)), d[d.length - 1]];
  return z => {
    let i = 0;
    while (i < d.length - 1 && z >= xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (z - xs[i]) / h;
    return (2 * t ** 3 - 3 * t * t + 1) * ys[i] + (t ** 3 - 2 * t * t + t) * h * m[i] + (-2 * t ** 3 + 3 * t * t) * ys[i + 1] + (t ** 3 - t * t) * h * m[i + 1] + lift(z);
  };
}

export function chain({ blue, white, red }) {
  const p = parts(), rivets = [];
  for (const [f, side] of [[chord(1), 1], [chord(2), -1]]) {
    const frame = z => {
      const slope = (f(Math.min(135.6, z + 0.05)) - f(Math.max(48.3, z - 0.05))) / (Math.min(135.6, z + 0.05) - Math.max(48.3, z - 0.05));
      const t = V(0, slope, 1).normalize();
      return { t, n: V(0, t.z, -t.y), at: V(0, f(z), z) };
    };
    // points about `step` apart along the chord, clear of the disc at the low point on the inner side
    let z = 48.8;
    for (let i = 0; z < 135; i++) {
      const { t, n, at } = frame(z);
      const near = Math.abs(z - PIN) < 5;
      const put = (x, o, nx, ny, r) => rivets.push([x, at.y + n.y * o, at.z + n.z * o, nx.x, nx.y, nx.z, r]);
      for (const flangeSide of [1, -1]) { // rows on the top and bottom flange plates
        if (near && flangeSide !== side) continue;
        const out = n.clone().multiplyScalar(flangeSide);
        for (const x of [-0.3, 0.3]) put(x, flangeSide * (CD / 2 + 0.02), out, 0, 0.032);
      }
      if (at.y >= 4.2) for (const s of [-1, 1]) for (const o of [-0.09, 0.09]) put(s * 0.232, o, V(s, 0, 0), 0, 0.03);
      z += 0.24 * K * t.z;
    }
    // lapped cover plates on the outer flange, so the plate edges and joints show from above
    for (let z0 = 49.6, i = 0; z0 < 133; z0 += 2.9, i++) {
      if (Math.abs(z0 + 1.2 - PIN) < 5) continue;
      for (let u = 0; u < 3; u++) {
        const a = frame(z0 + u * 0.8), b = frame(z0 + (u + 1) * 0.8), o = side * (CD / 2 + (i % 2 ? 0.014 : 0.006));
        p.bar(blue, a.at.clone().addScaledVector(a.n, o), b.at.clone().addScaledVector(b.n, o), 0.76, 0.024);
      }
      const j = frame(z0 - 0.25);
      p.bar(blue, j.at.clone().addScaledVector(j.n, side * (CD / 2 + 0.02)).addScaledVector(j.t, -0.13), j.at.clone().addScaledVector(j.n, side * (CD / 2 + 0.02)).addScaledVector(j.t, 0.13), 0.8, 0.035);
    }
  }
  const low = chord(2), X = V(1, 0, 0), Y = V(0, 1, 0);
  const pin = (material, at, r, length) => p.put(hex, material, at, [r, length, r], Y, X); // axis across the bridge
  // the pin through the low point, with its nut
  const ph = (chord(1)(PIN) + low(PIN)) / 2;
  pin(red, V(0, ph, PIN), 0.15, 1.2);
  pin(white, V(0, ph, PIN), 0.07, 1.34);
  for (const z of HANGERS) {
    const top = low(z) - CD / 2 - 0.02;
    pin(white, V(0, top - 0.68, z), 0.055, 0.36); // pin through the end casting
    for (const s of [-1, 1]) pin(white, V(s * 0.19, top - 0.68, z), 0.085, 0.05);
    p.put(hex, white, V(0, PARAPET + 0.25, z), [0.13, 0.09, 0.13]);
    p.put(rod, white, V(0, PARAPET + 0.34, z), [0.09, 0.08, 0.09]);
    if (top - PARAPET > 2.8) { // the coupler part way up the longer rods (TB036)
      const mid = (PARAPET + top - 0.8) / 2;
      p.put(rod, white, V(0, mid, z), [0.105, 0.34, 0.105]);
      for (const dy of [-0.22, 0.22]) p.put(hex, white, V(0, mid + dy, z), [0.13, 0.08, 0.13]);
    }
  }
  return { group: p.build(), rivets };
}
