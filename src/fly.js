// Fly mode: limits, movement and collision. No three.js or DOM here, so tools/fly-test.mjs runs the same code.
import PLAN from './deck-plan.js';
import { DECK, ABUT_Z, TOWERS, WALK_X } from './level.js';

// ---- where one may fly: change these. x: -west / +east, z: -north / +south, y: height above high water ----
export const LIMITS = {
  floor: 7, ceiling: 109, // 2 m below the road, 100 m above it
  north: -164, south: 164, // 25 m past the abutment towers
  west: -150, east: 150,
  soft: 12, softFloor: 2.5, // within this distance of an edge, the way out slows gently to nothing
};

export const SPEED = 10, FAST = 30;
const CLEAR = 1, STEP = 0.25;

// Off the west side, looking across the whole bridge: [x, y, z, yaw, pitch]. A narrower window starts further
// south, looking more along the bridge, so both ends still fit (aspect = width / height).
export function start(aspect = 16 / 9) {
  const x = -135, wide = 2 * Math.atan(Math.tan(29 * Math.PI / 180) * aspect) - 0.03;
  const ends = z => [-143, 143].map(end => Math.atan2(end - z, -12 - x)); // near corners of the abutment towers
  let z = 40;
  while (z < 148 && ends(z)[1] - ends(z)[0] > wide) z += 4;
  const [a, b] = ends(z);
  return [x, 28, z, -Math.PI / 2 - (a + b) / 2, 0.02];
}

// ---- shapes. Each has a signed distance d(x, y, z), a bounding box b and the room c the camera keeps from it ----
const box = (x0, x1, y0, y1, z0, z1, c = CLEAR) => ({
  b: [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)], c,
  d(x, y, z) {
    const [a0, b0, c0, a1, b1, c1] = this.b;
    const dx = Math.max(a0 - x, x - a1), dy = Math.max(b0 - y, y - b1), dz = Math.max(c0 - z, z - c1);
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
  },
});
const extrude = (flat, along) => Math.hypot(Math.max(flat, 0), Math.max(along, 0)) + Math.min(0, Math.max(flat, along));
// upright cylinder
const cyl = (cx, cz, r, y0, y1, c = CLEAR) => ({
  b: [cx - r, y0, cz - r, cx + r, y1, cz + r], c,
  d: (x, y, z) => extrude(Math.hypot(x - cx, z - cz) - r, Math.max(y0 - y, y - y1)),
});
// signed distance to a polygon [[u, v]...], negative inside
function polygon(pts, u, v) {
  let best = Infinity, odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], dx = pts[i][0] - ax, dy = pts[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, (u - ax - t * dx) ** 2 + (v - ay - t * dy) ** 2);
    if ((ay > v) !== (ay + dy > v) && u < ax + dx * (v - ay) / dy) odd = !odd;
  }
  return odd ? -Math.sqrt(best) : Math.sqrt(best);
}
const span = (pts, i) => [Math.min(...pts.map(p => p[i])), Math.max(...pts.map(p => p[i]))];
// footprint [x, z] raised from y0 to y1
function prism(pts, y0, y1, c = CLEAR) {
  const [u, v] = [span(pts, 0), span(pts, 1)];
  return { b: [u[0], y0, v[0], u[1], y1, v[1]], c, d: (x, y, z) => extrude(polygon(pts, x, z), Math.max(y0 - y, y - y1)) };
}
// side view [z, y] given a thickness from x0 to x1
function panel(pts, x0, x1, c = CLEAR) {
  const [w, v] = [span(pts, 0), span(pts, 1)];
  return { b: [x0, v[0], w[0], x1, v[1], w[1]], c, d: (x, y, z) => extrude(polygon(pts, z, y), Math.max(x0 - x, x - x1)) };
}

// ---- the bridge: sizes from level.js, deck-plan.js, tools/blender (deck, tower, chains, walkway) and the models ----
function bridge(add) {
  const H = h => DECK + h; // heights above the road
  const both = fn => { fn(-1); fn(1); };
  const LOW = -10; // nobody gets under the deck: everything below it is solid
  const ROAD = DECK + 0.9; // keeps clear of the rails, fences and barriers that stand on it

  for (const t of TOWERS) {
    const T = (x0, x1, y0, y1, u) => add(box(x0, x1, y0, y1, t.z - u, t.z + u));
    // the road arch stays open: two legs, the shoulders of the arch, then solid above
    both(k => { T(k * 5.35, k * 10.2, DECK, H(9.6), 5.5); T(k * 3.6, k * 5.35, H(7.6), H(9.6), 5.5); });
    T(-10.2, 10.2, H(9.6), H(42), 5.6);
    T(-4, 4, H(18), H(26), 6); // the carved arms and balcony on the road faces
    // steep roof, the four dormers and the gilded cresting
    [[7.8, 4.8], [6.4, 3.8], [5.1, 2.9], [3.8, 1.9]].forEach(([x, z], i) => T(-x, x, H(42 + i * 4.1), H(46.1 + i * 4.1), z));
    T(-3.4, 3.4, H(41), H(47), 5.6);
    T(-10.3, 10.3, H(41), H(46.5), 2.8);
    T(-2.3, 2.3, H(58), H(63.6), 0.4);
    both(e => { add(cyl(0, t.z + e * 5.1, 0.5, H(47), H(50.3))); add(cyl(e * 9.8, t.z, 0.5, H(46), H(49.6))); });
    both(k => both(e => {
      const x = k * PLAN.turret.x, z = t.z + e * PLAN.turret.z;
      for (const [r, y0, y1] of [[2.05, 0, 46.2], [1.6, 46.2, 49.5], [0.9, 49.5, 52.5], [0.25, 52.5, 55.5]]) add(cyl(x, z, r, H(y0), H(y1)));
      add(box(k * 6, k * 7.55, DECK, H(8), t.z, t.z + e * 5.9)); // gabled pilaster
      add(box(k * 7.7, k * 9.2, DECK, H(3.1), t.z, t.z + e * 7.1)); // porch
    }));
  }

  // high walkways, their crests and flagpoles
  both(k => {
    add(box(k * (WALK_X - 2.75), k * (WALK_X + 2.75), 41.3, 46.2, -36.6, 36.6));
    add(box(k * (WALK_X + 1.9), k * (WALK_X + 2.7), 46, 49.5, -3, 3));
    both(e => add(box(k * (WALK_X + 2.2), k * (WALK_X + 2.6), 45, 52.4, e * 6, e * 12.4)));
  });

  PLAN.piers.forEach((pier, i) => {
    const drum = [...pier.paths[0], ...[...pier.paths[1]].reverse()];
    // the domed cutwaters, then the drum and its parapet
    add(prism(pier.lower.map(([x, z]) => [x * 0.92, pier.cz + (z - pier.cz) * 0.97]), LOW, 6.2));
    add(prism(drum, LOW, ROAD));
    for (const path of pier.paths) for (let j = 1; j < path.length; j++) {
      const [ax, az] = path[j - 1], [bx, bz] = path[j], l = Math.hypot(bx - ax, bz - az) || 1, n = [(az - bz) / l * 0.3, (bx - ax) / l * 0.3];
      add(prism([[ax + n[0], az + n[1]], [bx + n[0], bz + n[1]], [bx - n[0], bz - n[1]], [ax - n[0], az - n[1]]], DECK, H(1.15), 0.7));
    }
  });
  const o = PLAN.office;
  add(cyl(o.x, o.z, o.r + 0.4, DECK, H(5.6)));
  for (const pts of PLAN.cabins) add(prism(pts, DECK, H(3.3)));
  for (const [x, z] of PLAN.masts) add(cyl(x, z, 0.3, DECK, H(6), 0.7));
  add(cyl(...PLAN.flagpole, 0.2, DECK, H(9.2), 0.7));
  for (const [x, z] of PLAN.lamps) add(cyl(x, z, 0.3, DECK, H(4.3), 0.7));
  for (const [x, z] of PLAN.signals) add(cyl(x, z, 0.3, DECK, H(4.3), 0.7));

  // lifting span
  add(box(-8.4, 8.4, LOW, ROAD, -31, 31));
  both(k => add(box(k * 7.7, k * 8.35, DECK, H(1.25), -31, 31, 0.8)));

  const [a0] = PLAN.abutment;
  both(e => {
    // side spans, then the approaches behind the abutments, each with its parapets
    add(box(-9.6, 9.6, LOW, ROAD, e * 30.5, e * a0));
    add(box(-9.9, 9.9, LOW, ROAD, e * 142.5, e * 217));
    both(k => {
      add(box(k * 8.85, k * 9.6, DECK, H(1.25), e * 50.5, e * a0, 0.8));
      add(box(k * 9, k * 9.9, DECK, H(1.4), e * 142.5, e * 217, 0.8));
      for (const d of PLAN.stations) add(cyl(k * PLAN.approachX, e * d, 0.4, DECK, H(5.3), 0.8));
    });

    // abutment tower (abutment_fine.py): eight-sided turrets to x 13.1, open arch, steep roof and gable
    const z = e * ABUT_Z, A = (x0, x1, y0, y1, d) => add(box(x0, x1, y0, y1, z - d, z + d));
    A(-13.7, 13.7, LOW, ROAD, 4.7);
    both(k => {
      A(k * 7, k * 13.2, DECK, H(14), 4.4);
      A(k * 4.6, k * 7, H(7), H(9.6), 4.3);
      A(k * 7.1, k * 13.2, H(14), H(18), 4.3);
      add(cyl(k * 7.2, z, 0.4, H(20.9), H(25.2)));
    });
    add(cyl(e * 11.75, z + e * 3.3, 1.55, DECK, H(18.5))); // the round stair turret on the land face
    A(-12, 12, H(9.6), H(14), 4.3);
    A(-9.6, 9.6, H(14), H(17.5), 3.2);
    A(-8.8, 8.8, H(17.5), H(22.6), 2.2);
    A(-1.8, 1.8, H(14), H(20.3), 4.4);

    // suspension chains (chains.py TABLE): a slab from lower to upper chord; open to the deck between the hangers
    const Z = [48.3, 50, 55, 61, 66, 72, 78, 84, 89, 94, 101, 106, 111, 115, 120, 125, 131.5, 135.6];
    const up = [34.5, 32, 26.8, 21.8, 18, 14.4, 11, 8.4, 6, 4.2, 2.3, 2, 3.5, 5.2, 7, 9.5, 12, 13];
    const low = [33.2, 30.5, 24.5, 18.5, 14, 10, 6.7, 4, 2.4, 1.8, 0.9, 0.7, 1.2, 2, 3.7, 6, 9.5, 11];
    both(k => {
      const x = k * 9.2;
      for (let j = 1; j < Z.length; j++)
        add(panel([[e * Z[j - 1], H(low[j - 1] - 0.5)], [e * Z[j], H(low[j] - 0.5)], [e * Z[j], H(up[j] + 1)], [e * Z[j - 1], H(up[j - 1] + 1)]], x - 0.35, x + 0.35));
      for (const hz of [50, 55.6, 61.2, 66.8, 72.4, 78, 83.6, 89.2, 94.8, 100.4, 111.6, 117.2, 122.8, 128.4]) {
        const j = Z.findIndex(v => v > hz), top = low[j - 1] + (low[j] - low[j - 1]) * (hz - Z[j - 1]) / (Z[j] - Z[j - 1]);
        if (top > 1.3) add(cyl(x, e * hz, 0.05, DECK, H(top), 0.5));
      }
      // the land tie falling to its anchorage
      add(panel([[e * 142, H(11.4)], [e * 142, H(12.6)], [e * 167, H(1.6)], [e * 167, H(0)]], k * 8.85 - 0.45, k * 8.85 + 0.45));
    });
  });

  // Engine Rooms buildings and chimney below the south approach (engine-out.glb)
  add(box(-24.4, -14, LOW, 9.2, 142.5, 192));
  add(box(-14.2, 16.4, LOW, 12.2, 142.5, 192));
  add(box(9.3, 22.2, LOW, 27.2, 168, 192));
  add(box(17, 22.2, 27, 33.2, 176, 184));
}

// ---- London: the drawn buildings and trees that reach into the flying box ----
function surroundings(add, city) {
  const L = LIMITS, m = 10;
  const near = p => Math.max(...p.map(q => q[0])) > L.west - m && Math.min(...p.map(q => q[0])) < L.east + m
    && Math.max(...p.map(q => q[1])) > L.north - m && Math.min(...p.map(q => q[1])) < L.south + m;
  for (const { p, h, k } of city.buildings) {
    if (!near(p)) continue;
    const c = [0, 1].map(i => p.reduce((a, q) => a + q[i], 0) / p.length);
    const tier = (s, y1, room) => add(prism(p.map(q => [c[0] + (q[0] - c[0]) * s, c[1] + (q[1] - c[1]) * s]), -1, y1, room));
    if (k === 'towerhotel') [[1, 13.5], [0.84, 19.5], [0.68, 25.5], [0.52, 31.5], [0.34, 37.5], [0.16, 42.5]].forEach(([s, y]) => tier(s, y));
    else if (k === 'whitetower') tier(1, h + 14.5);
    // landmarks.js gives these fixed heights: the warehouse with its pediments; the brewhouse with cupola and chimney
    else if (k === 'butlers') tier(1, 28.5, 2.4); // room for its balconies
    else if (k === 'anchor') { tier(1, 24); add(cyl(Math.min(...p.map(q => q[0])) + 7, c[1] - 2, 7.4, -1, 38.5)); add(cyl(c[0] + 9, c[1] + 6, 1.7, -1, 40.5)); }
    else if (k) tier(1, h + 7);
    // shortcut: riverside.js gives untagged houses (h = 12) a random height up to 18.6; assume the tallest
    else tier(1, (h === 12 ? 18.6 : h) + 5);
  }
  for (const [x, z] of city.trees) if (near([[x, z]])) add(cyl(x, z, 5, -1, 16));
  // the big planes riverside.js plants along the Tower wharf: one long block behind the river wall
  const wet = (x, z) => city.water.some(r => polygon(r, x, z) < 0), row = [];
  for (let x = L.west - m; x <= -20; x += 10) {
    let z = 0;
    while (z > -400 && wet(x, z - 2)) z -= 2;
    row.push([x, z]);
  }
  add(prism([...row.map(([x, z]) => [x, z - 6]), ...row.map(([x, z]) => [x, z - 26]).reverse()], -1, 19));
}

export function buildFly(city) {
  const shapes = [];
  const add = s => shapes.push(s);
  bridge(add);
  surroundings(add, city);
  return shapes;
}

// How far the camera is from the nearest keep-out: negative means too close. Never more than 3.
export function clearance(shapes, x, y, z) {
  let best = 3;
  for (const s of shapes) {
    const b = s.b, r = best + s.c;
    if (x < b[0] - r || x > b[3] + r || y < b[1] - r || y > b[4] + r || z < b[2] - r || z > b[5] + r) continue;
    const d = s.d(x, y, z) - s.c;
    if (d < best) best = d;
  }
  return best;
}

const free = (shapes, q) => clearance(shapes, q.x, q.y, q.z) >= 0;
// q if it is free, else q pushed out of what it touched (this is what slides along surfaces)
function settle(shapes, q) {
  for (let i = 0; i < 4; i++) {
    const f = clearance(shapes, q.x, q.y, q.z);
    if (f >= 0) return q;
    const e = 0.01, at = (x, y, z) => clearance(shapes, q.x + x, q.y + y, q.z + z);
    const n = [at(e, 0, 0) - at(-e, 0, 0), at(0, e, 0) - at(0, -e, 0), at(0, 0, e) - at(0, 0, -e)], l = Math.hypot(...n);
    if (!l) return null;
    const k = (0.002 - f) / l;
    q = { x: q.x + n[0] * k, y: q.y + n[1] * k, z: q.z + n[2] * k };
  }
  return free(shapes, q) ? q : null;
}

// the part of a step towards a limit shrinks to nothing as the limit nears
const ease = (d, v, lo, hi, softLo = LIMITS.soft) => d * Math.max(0, Math.min(1, d > 0 ? (hi - v) / LIMITS.soft : (v - lo) / softLo));
const within = p => p.y >= LIMITS.floor - 1e-9 && p.y <= LIMITS.ceiling && p.x >= LIMITS.west && p.x <= LIMITS.east && p.z >= LIMITS.north && p.z <= LIMITS.south;

export function move(shapes, p, dx, dy, dz) {
  const n = Math.ceil(Math.hypot(dx, dy, dz) / STEP);
  for (let i = 0; i < n; i++) {
    const sx = ease(dx / n, p.x, LIMITS.west, LIMITS.east), sz = ease(dz / n, p.z, LIMITS.north, LIMITS.south);
    const sy = ease(dy / n, p.y, LIMITS.floor, LIMITS.ceiling, LIMITS.softFloor);
    const q = settle(shapes, { x: p.x + sx, y: p.y + sy, z: p.z + sz });
    if (q && within(q) && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < STEP * 1.5) Object.assign(p, q);
    else for (const [ax, d] of [['x', sx], ['y', sy], ['z', sz]]) { // a tight corner: take whichever parts are free
      const r = { x: p.x, y: p.y, z: p.z };
      r[ax] += d;
      if (free(shapes, r)) p[ax] = r[ax];
    }
  }
}

// One frame. input: forward, right, up in -1..1 (keys now, touch sticks later) and fast. v is the velocity kept between frames.
export function fly(shapes, p, v, input, yaw, pitch, dt) {
  const { forward: f, right: r, up: u, fast } = input, speed = (fast ? FAST : SPEED) / Math.max(1, Math.hypot(f, r, u));
  const want = {
    x: (-Math.sin(yaw) * Math.cos(pitch) * f + Math.cos(yaw) * r) * speed,
    y: (Math.sin(pitch) * f + u) * speed,
    z: (-Math.cos(yaw) * Math.cos(pitch) * f - Math.sin(yaw) * r) * speed,
  };
  for (const k of ['x', 'y', 'z']) v[k] += (want[k] - v[k]) * Math.min(1, dt * 4);
  move(shapes, p, v.x * dt, v.y * dt, v.z * dt);
}

export const allowed = (shapes, p) => within(p) && free(shapes, p);

// Where to lift off to from a walker's eye: straight up to the first clear spot (inside the limits), else null.
export function takeOff(shapes, eye) {
  const x = Math.max(LIMITS.west, Math.min(LIMITS.east, eye.x)), z = Math.max(LIMITS.north, Math.min(LIMITS.south, eye.z));
  for (let up = 0; up <= 8; up += 0.25) {
    const q = { x, y: Math.max(eye.y, LIMITS.floor) + up, z };
    if (allowed(shapes, q)) return q;
  }
  return null;
}
