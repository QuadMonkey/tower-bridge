// Simple silhouettes for the buildings and the ship that a plain extrusion gets wrong. Positions, footprints and
// heights come from the map data (city.json); the shapes follow reference photos.
// Bridge frame: -x is west, +z is south. `kit` is riverside.js's geometry builder.
import { REAL } from './look.js';
import { DETAIL, windows, railing } from './detail.js';
import { footprint, overlap, afloat } from './boats.js';

const TAU = 2 * Math.PI;
const circle = (c, r, n = 20) => Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.cos(i / n * TAU), c[1] + r * Math.sin(i / n * TAU)]);
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
// part of a closed ring on the side of the line through c that dir points to
function half(p, c, dir) {
  const side = q => (q[0] - c[0]) * dir[0] + (q[1] - c[1]) * dir[1], out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) out.push(add(a, [b[0] - a[0], b[1] - a[1]], sa / (sa - sb)));
  }
  return [...out, out[0]];
}

export function landmark(kind, p, c, h, kit) {
  const { tri, walls, cap, stack, scaled, C } = kit;
  // a box lying along the unit vector `ax`, centred on q
  const block = (q, ax, len, wid, y0, y1, color, tex = 0) => {
    const side = [-ax[1], ax[0]];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => add(add(q, ax, i * len / 2), side, j * wid / 2));
    walls(ring, y0, ring, y1, color, tex); cap(ring, y1, color);
  };

  switch (kind) {
    case 'shard': {
      // The map outline takes in the low "backpack" too, so the spire has its own: eight uneven facets, about
      // 80 m across at the ground and 22 m at 250 m (width over height as measured in TB039, TB041, TB090, TB084).
      const at = [-667, 408], sizes = [1, 0.9, 1.03, 0.92, 1, 0.88, 1.02, 0.94];
      const ring = r => Array.from({ length: 9 }, (_, i) => [at[0] + r * sizes[i % 8] * Math.cos((i + 0.3) / 8 * TAU), at[1] + r * sizes[i % 8] * Math.sin((i + 0.3) / 8 * TAU)]);
      const low = ring(41), top = ring(11.5);
      for (let i = 0; i < 8; i++) walls([low[i], low[i + 1]], 0, [top[i], top[i + 1]], 250, C(i % 2 ? '#a9bccb' : '#93a9bb'));
      cap(top, 250, C('#5d6b76'));
      // separate splinters on every other facet, leaning in but never meeting
      [310, 299, 304, 290].forEach((y, k) => {
        const a = top[k * 2], b = top[k * 2 + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nor = [(b[1] - a[1]) / len, 0, (a[0] - b[0]) / len];
        const tip = add(at, [(a[0] + b[0]) / 2 - at[0], (a[1] + b[1]) / 2 - at[1]], 0.25);
        tri([a[0], 250, a[1]], [b[0], 250, b[1]], [tip[0], y, tip[1]], nor, [0, 0], [0, 0], [0, 0], C('#b9cad6'));
      });
      return true;
    }
    case 'gherkin': { // round, widest a third of the way up, with dark spiral bands
      const n = 24, levels = [[0, 24.5], [18, 26.5], [36, 28], [54, 28.5], [72, 28], [90, 27], [108, 25], [126, 22], [144, 18], [158, 13.5], [170, 8], [h, 0.6]];
      for (let l = 0; l < levels.length - 1; l++) {
        const [y0, r0] = levels[l], [y1, r1] = levels[l + 1], a = circle(c, r0, n), b = circle(c, r1, n);
        for (let i = 0; i < n; i++) walls([a[i], a[i + 1]], y0, [b[i], b[i + 1]], y1, C((i + l) % 6 < 2 ? '#3d566b' : '#8aa6ba'));
      }
      return true;
    }
    case 'fenchurch': { // Walkie Talkie: flares towards a pale-rimmed, rounded top
      const levels = [[0, 0.8], [45, 0.82], [90, 0.92], [125, 1.06], [145, 1.14]];
      stack(p, c, levels, C('#788d9d'));
      walls(scaled(p, c, 1.14), 145, scaled(p, c, 1.1), 151, C('#dfe3e4'), 0);
      stack(scaled(p, c, 1.1), c, [[151, 1], [156, 0.86], [h, 0.6]], C('#cdd3d6'));
      return true;
    }
    case 'cheese': { // Cheesegrater: upright north face, south face leaning back to a narrow top
      const north = [Math.sin(-0.4), -Math.cos(-0.4)]; // the footprint sits about 23 degrees off the grid
      const along = p.map(q => q[0] * north[0] + q[1] * north[1]), max = Math.max(...along);
      const top = p.map((q, i) => add(q, north, (max - along[i]) * 0.78));
      walls(p, 0, top, h, C('#8fa1b2')); cap(top, h, C('#5f6c79'));
      return true;
    }
    case 'bishopsgate': { // 22 Bishopsgate: broad faceted shaft, stepped top highest on the south-west
      const low = scaled(p, c, 0.93), mid = half(low, c, [-0.3, 1]), high = half(mid, c, [-1, 0.2]);
      walls(p, 0, low, h - 45, C('#a3b7c6')); cap(low, h - 45, C('#6f7b85'));
      walls(mid, h - 45, mid, h - 18, C('#b3c5d2')); cap(mid, h - 18, C('#6f7b85'));
      walls(high, h - 18, high, h, C('#a3b7c6')); cap(high, h, C('#6f7b85'));
      return true;
    }
    case 'scalpel': { // glass prism with one sharply slanted roof, peak to the south-west
      const top = scaled(p, c, 0.8), along = top.map(q => -0.7 * q[0] + 0.7 * q[1]);
      const lo = Math.min(...along), hi = Math.max(...along), y = along.map(a => h - 50 * (hi - a) / (hi - lo));
      const color = C('#92a9bb'), roof = C('#c3d0d8');
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (!len) continue;
        const n = [(b[1] - a[1]) / len, 0, (a[0] - b[0]) / len], A = [a[0], 0, a[1]], B = [b[0], 0, b[1]];
        const D = [top[i][0], y[i], top[i][1]], E = [top[i + 1][0], y[i + 1], top[i + 1][1]], u = len / 12;
        tri(A, B, E, n, [0, 0], [u, 0], [u, y[i + 1] / 12], color);
        tri(A, E, D, n, [0, 0], [u, y[i + 1] / 12], [0, y[i] / 12], color);
        const mid = [c[0], h - 50 * (hi - (-0.7 * c[0] + 0.7 * c[1])) / (hi - lo), c[1]];
        tri(D, E, mid, [0, 1, 0], [0, 0], [0, 0], [0, 0], roof);
      }
      return true;
    }
    case 'cityhall': { // leaning glass egg: banded floors stepping back to the south, away from the river
      const floor = h / 10, rad = [21, 23, 24, 24, 23, 21.5, 19.5, 17, 14, 10.5];
      for (let i = 0; i < 10; i++) {
        const ring = circle([c[0], c[1] - 3 + 1.5 * i], rad[i]), next = circle([c[0], c[1] - 3 + 1.5 * (i + 0.75)], rad[i] - 0.5);
        walls(ring, i * floor, next, (i + 0.75) * floor, C('#7f96a4'));
        walls(next, (i + 0.75) * floor, circle([c[0], c[1] - 3 + 1.5 * (i + 1)], rad[i + 1] ?? 9), (i + 1) * floor, C('#d5dbdc'), 0);
        if (REAL && DETAIL) for (let k = 0; k < 40; k++) { // glazing bars
          const at = (r, t) => [r[Math.floor(k / 2)][0] + (r[Math.floor(k / 2) + 1][0] - r[Math.floor(k / 2)][0]) * t, r[Math.floor(k / 2)][1] + (r[Math.floor(k / 2) + 1][1] - r[Math.floor(k / 2)][1]) * t];
          const t = k % 2 ? 0.5 : 0, out = q => [q[0] + (q[0] - c[0]) * 0.006, q[1] + (q[1] - c[1]) * 0.006];
          const a = out(at(ring, t)), b = out(at(ring, t + 0.05)), d = out(at(next, t)), e = out(at(next, t + 0.05)), n = [(a[0] - c[0]) / rad[i], 0, (a[1] - c[1]) / rad[i]];
          kit.quad([a[0], i * floor, a[1]], [b[0], i * floor, b[1]], [e[0], (i + 0.75) * floor, e[1]], [d[0], (i + 0.75) * floor, d[1]], n, C('#c3ccd0'));
        }
      }
      cap(circle([c[0], c[1] + 12], 9), h, C('#8d989e'));
      return true;
    }
    case 'pyramid': stack(p, c, [[0, 1], [h - 30, 1], [h, 0.03]], C('#b4bcc4')); return true;
    case 'whitetower': { // pale keep with battlements and four turrets under lead cupolas (north-east one round)
      kit.use(REAL ? 'stoneBare' : 'plain');
      const stone = C('#d6cfbd'), lead = C('#59666b');
      walls(p, 0, p, h, stone, REAL ? 1 : 0); cap(p, h, REAL ? C('#8b9092') : stone);
      kit.use('plain');
      // a few small dark windows in two rows, not the office grid
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], len = Math.hypot(p[i + 1][0] - a[0], p[i + 1][1] - a[1]);
        if (len < 9) continue;
        const ax = [(p[i + 1][0] - a[0]) / len, (p[i + 1][1] - a[1]) / len];
        for (let d = 4; d < len - 3; d += 5) for (const y of [9, 18]) {
          if (!REAL) block(add(add(a, ax, d), [ax[1], -ax[0]], 0.1), ax, 1.2, 0.3, y, y + 2.4, lead);
          else { const q = add(a, ax, d); kit.put('glass', q[0], y, q[1], Math.atan2(ax[1], -ax[0]), 1.1, 2.3); if (DETAIL) kit.put('surround', q[0], y, q[1], Math.atan2(ax[1], -ax[0]), 1.1, 2.3, 1, '#ece6d6'); }
        }
      }
      const corner = (sx, sz) => p.reduce((best, q) => (q[0] * sx + q[1] * sz > best[0] * sx + best[1] * sz ? q : best));
      const [nw, ne, se, sw] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => add(corner(sx, sz), [-sx, -sz], 2));
      for (const [a, b] of [[nw, ne], [ne, se], [se, sw], [sw, nw]]) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ax = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        for (let d = 6; d < len - 4; d += 4) block(add(a, ax, d), ax, 2, 1.2, h, h + 1.6, stone);
      }
      const west = Math.hypot(sw[0] - nw[0], sw[1] - nw[1]), turn = Math.atan2(sw[1] - nw[1], sw[0] - nw[0]);
      for (const q of [nw, ne, se, sw]) {
        const n = q === ne ? 12 : 4, r = q === ne ? 3.8 : 4.2;
        // squares turned to line up with the walls
        const ring = Array.from({ length: n + 1 }, (_, i) => add(q, [Math.cos(turn + (i + 0.5) / n * TAU), Math.sin(turn + (i + 0.5) / n * TAU)], r * Math.min(1, west)));
        walls(ring, h - 2, ring, h + 6, stone, 0); cap(ring, h + 6, stone);
        stack(circle(q, 2.7, 10), q, [[h + 6, 1], [h + 7.5, 1.15], [h + 9.5, 0.85], [h + 11, 0.3], [h + 14, 0.05]], lead);
      }
      return true;
    }
    case 'belfast': { // hull from the map outline; bow upstream (west). Dazzle-painted: blue-grey with darker and paler patches
      kit.use('plain'); kit.far(0.72); // a little less mist, so she reads from the walkways
      const hull = C('#4f6275'), deep = C('#32404f'), pale = C('#7f909d'), upper = C('#7b8a96'), dark = C('#262d34');
      let far = p[0];
      for (const q of p) if (q[0] < far[0]) far = q;
      const l = Math.hypot(far[0] - c[0], far[1] - c[1]), ax = [(far[0] - c[0]) / l, (far[1] - c[1]) / l]; // towards the bow
      const at = t => add(c, ax, t * l), side = [-ax[1], ax[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9) || 1;
        for (let k = 0; k < n; k++) {
          const ring = [0, 1].map(j => add(a, [b[0] - a[0], b[1] - a[1]], (k + j) / n));
          const t = ((ring[0][0] - c[0]) * ax[0] + (ring[0][1] - c[1]) * ax[1]) / 17;
          walls(ring, 0, ring, h, [hull, deep, hull, pale][((Math.floor(t) % 4) + 4) % 4], 0);
        }
      }
      cap(p, h, C('#5d6062'));
      walls(scaled(p, c, 1.004), 0, scaled(p, c, 1.004), 1.4, dark, 0); // boot topping
      for (const [t, y, dir] of [[0.62, h, 1], [0.47, h + 3.5, 1], [-0.47, h + 3.5, -1], [-0.62, h, -1]]) {
        block(at(t), ax, 11, 11, h, y + 3.6, upper);
        for (const s of [-3, 0, 3]) block(add(add(at(t), ax, dir * 10), side, s), ax, 10, 0.8, y + 1.6, y + 2.4, dark); // triple barrels
      }
      block(at(0), ax, 70, 16, h, h + 4.5, hull);
      block(at(0.23), ax, 22, 14, h + 4.5, h + 11, upper);
      block(at(0.25), ax, 11, 11, h + 11, h + 17, pale); // bridge
      block(at(0.25), ax, 11.2, 11.2, h + 14.5, h + 15.6, dark);
      block(at(-0.24), ax, 18, 12, h + 4.5, h + 9, upper);
      for (const t of [0.08, -0.08]) { // two funnels with black caps
        stack(circle(at(t), 3.8, 10), at(t), [[h + 4.5, 1], [h + 19, 0.9]], upper);
        stack(circle(at(t), 3.6, 10), at(t), [[h + 19, 1], [h + 21, 1]], dark);
      }
      for (const [t, top] of [[0.16, 54], [-0.17, 44]]) { // tripod masts with yards
        block(at(t), ax, 1.2, 1.2, h + 4, top, dark);
        for (const s of [-1, 1]) {
          const foot = add(add(at(t), ax, -7), side, s * 5);
          for (let k = 0; k < 8; k++) block(add(foot, [at(t)[0] - foot[0], at(t)[1] - foot[1]], k / 8), ax, 1.3, 0.8, h + 4 + k * (top - h - 18) / 8, h + 4 + (k + 1) * (top - h - 18) / 8, dark);
        }
        for (const [y, w] of [[top - 12, 18], [top - 5, 12]]) block(at(t), side, w, 0.6, y, y + 0.7, dark);
        block(at(t), ax, 4, 4, top - 14, top - 12.5, upper);
      }
      kit.far(false);
      return true;
    }
    case 'castle': case 'traitors': { // Tower of London: ragstone walls with battlements and slit windows
      const tall = kind === 'traitors' ? 14 : h, stone = C(['#b9ae96', '#ada28a', '#c2b7a0'][Math.abs(Math.round(c[0])) % 3]), dark = C('#3d3a33');
      if (REAL) kit.use('ragstone');
      walls(p, 0, p, tall, stone, REAL ? 1 : 0); cap(p, tall, C(REAL ? '#77766f' : '#8c8474'));
      kit.use('plain', true);
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], len = Math.hypot(p[i + 1][0] - a[0], p[i + 1][1] - a[1]);
        if (len < 1.5 || Math.hypot(...c) > 450) continue;
        const ax = [(p[i + 1][0] - a[0]) / len, (p[i + 1][1] - a[1]) / len];
        for (let d = 0.8; d < len - 0.4; d += 2.4) block(add(add(a, ax, d), [-ax[1], ax[0]], 0.35), ax, 1.3, 0.7, tall, tall + 1.2, stone);
        for (let d = 3; d < len - 2; d += 6) if (tall > 7) block(add(add(a, ax, d), [ax[1], -ax[0]], 0.1), ax, 0.5, 0.25, tall - 4, tall - 2.2, dark);
      }
      if (kind === 'traitors') { // the water gate: a wide low arch in the river face
        kit.use('plain');
        const z = Math.max(...p.map(q => q[1])) + 0.15, arch = Array.from({ length: 13 }, (_, i) => [c[0] - 9 * Math.cos(i / 12 * Math.PI), 2.2 + 5.5 * Math.sin(i / 12 * Math.PI)]);
        for (let i = 0; i < 12; i++) kit.quad([arch[i][0], 0, z], [arch[i + 1][0], 0, z], [arch[i + 1][0], arch[i + 1][1], z], [arch[i][0], arch[i][1], z], [0, 0, 1], dark);
        for (let x = -7.5; x < 8; x += 1.5) block([c[0] + x, z + 0.15], [1, 0], 0.25, 0.2, 0, 5, C('#5d4a35'));
      }
      return true;
    }
    case 'towerhotel': { // brown-grey concrete ziggurat: stepped tiers of ribbon windows with deep pale slab edges
      const conc = C('#a3957e'), edge = C(REAL ? '#e0d4bc' : '#cbbfa8'); // REAL: pale bands against dark ribbons, as in geograph 5082910
      [[1, 0, 13], [0.84, 13, 19], [0.68, 19, 25], [0.52, 25, 31], [0.34, 31, 37], [0.16, 37, 42]].forEach(([s, y0, y1]) => {
        const ring = scaled(p, c, s);
        kit.use(REAL ? 'stoneBare' : 'flats'); walls(ring, y0, ring, y1, conc);
        walls(scaled(p, c, s * 1.012), y1 - 0.9, scaled(p, c, s * 1.012), y1 + 0.5, edge, 0); cap(ring, y1, C(REAL ? '#8a857b' : '#6f695f'));
        if (REAL) { // ribbon windows storey by storey, a slab edge over each, and plant on every terrace
          for (const e of kit.edges(ring)) {
            if (e.len < 1) continue;
            const n = Math.max(1, Math.floor(e.len / 2.6)), yaw = Math.atan2(e.n[0], e.n[2]);
            for (let y = y0 + 1; y + 1.7 < y1; y += 3.1) {
              for (let i = 0; i < n; i++) { const [x, , z] = e.at((i + 0.5) / n, 0.01, 0); kit.put('glass', x, y, z, yaw, e.len / n * 0.94, 1.6, 1); }
              kit.quad(e.at(0, 0.4, y + 1.65), e.at(1, 0.4, y + 1.65), e.at(1, 0.4, y + 3), e.at(0, 0.4, y + 3), e.n, edge); // the whole spandrel
              if (DETAIL) kit.quad(e.at(0, 0, y + 3), e.at(1, 0, y + 3), e.at(1, 0.4, y + 3), e.at(0, 0.4, y + 3), [0, 1, 0], edge);
            }
          }
          if (DETAIL) for (const k of [0, 1, 2]) { const q = ring[Math.floor((k + 0.3) * (ring.length - 1) / 3)]; kit.put(k ? 'rooflight' : 'cabinet', c[0] + (q[0] - c[0]) * 0.86, y1, c[1] + (q[1] - c[1]) * 0.86, k, 0.8, 0.8, 0.8); }
        }
      });
      return true;
    }
    case 'butlers': { // yellow stock-brick warehouse, white attic storey, pediments
      const brick = C('#c9a874'), white = C('#ece7da');
      kit.use(REAL ? 'brickBare' : 'brick');
      walls(p, 0, p, 21, brick); walls(p, 21, p, 21.6, white, 0); cap(p, 21.6, C('#77736c'));
      if (REAL) windows(kit.put, kit.edges(p), 21, 'brick', kit.open, 1.2);
      const attic = scaled(p, c, 0.93);
      kit.use('stucco');
      walls(attic, 21.6, attic, 25, white); cap(attic, 25, C('#5b6066'));
      const zs = Math.min(...p.map(q => q[1])), xs = p.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
      for (const t of [0.22, 0.75]) {
        const x = x0 + (x1 - x0) * t;
        block([x, zs - 0.2], [1, 0], 19, 0.9, 20.5, 24.4, white);
        tri([x - 10, 24.4, zs - 0.6], [x + 10, 24.4, zs - 0.6], [x, 28, zs - 0.6], [0, 0, -1], [0, 0], [0, 0], [0, 0], white);
      }
      kit.use('plain', true); // the stacks of iron balconies on the river front
      for (let x = x0 + 8; x < x1 - 4; x += 9) for (let y = 4; y < 20; y += 3.4) {
        block([x, zs - 0.6], [1, 0], 3, 1.2, y, y + (REAL ? 0.12 : 0.35), C('#2f3337'));
        if (REAL) for (const [dx, h] of [[0, 1], [0, 0.55], [-1.45, 0.5], [0, 0.5], [1.45, 0.5]]) block([x + dx, zs - 1.18], [1, 0], dx || h === 0.5 ? 0.07 : 3, 0.06, y + (h === 0.5 ? 0.12 : h), y + (h === 0.5 ? 1.05 : h + 0.07), C('#2f3337'));
      }
      if (REAL && DETAIL) for (let x = x0 + 12; x < x1 - 8; x += 13) kit.put(x % 2 > 1 ? 'cabinet' : 'rooflight', x, 25, c[1], 0);
      return true;
    }
    case 'anchor': { // Anchor Brewhouse: stock brick, white cupola at the west end, tall chimney
      const brick = C('#c6a270'), white = C('#eeeade');
      kit.use(REAL ? 'brickBare' : 'brick');
      walls(p, 0, p, 20, brick);
      if (REAL) windows(kit.put, kit.edges(p), 20, 'brick', kit.open, 1.2);
      const top = scaled(p, c, 0.8); walls(p, 20, top, 23.5, C('#565b62'), 0); cap(top, 23.5, C('#565b62'));
      const west = Math.min(...p.map(q => q[0])), q = [west + 7, c[1] - 2];
      block(q, [1, 0], 9, 9, 0, 27, brick, 1); // from the ground: its corner can overhang the outline
      stack(circle(q, 3.6, 8), q, [[27, 1], [31, 1]], white, 0);
      for (let i = 0; i < 8; i++) block([q[0] + 3.5 * Math.cos((i + 0.5) / 8 * TAU), q[1] + 3.5 * Math.sin((i + 0.5) / 8 * TAU)], [1, 0], 0.8, 0.8, 27.6, 30.4, C('#3a4248'));
      stack(circle(q, 4, 8), q, [[31, 1], [32.6, 0.82], [34, 0.5], [35, 0.12]], C('#7c8a8c'), 0);
      block(q, [1, 0], 0.3, 0.3, 35, 38, C('#c9a646'));
      const chim = [c[0] + 9, c[1] + 6];
      stack(circle(chim, 1.6, 10), chim, [[18, 1], [39, 0.7], [39.6, 0.9], [40.4, 0.9]], C('#b08760'), 0);
      return true;
    }
    default: return false;
  }
}

// Hand-placed scenery the building footprints do not give: distant landmarks, bridges, piers and moored boats.
export function scenery(kit, { bank, centre, boat, piers, wet, keep = [] }) {
  // REAL: everything solid near the water is noted, and the boats are placed last, each in the nearest clear berth
  const solids = [], queue = [], moored = [], raw = kit, afloatBoat = boat;
  if (REAL) {
    const note = (ring, y0, y1) => { if (y1 > 0.1 && y0 < 6) solids.push(ring); };
    kit = {
      ...raw,
      walls: (a, y0, b, y1, ...rest) => { note(a, y0, y1); raw.walls(a, y0, b, y1, ...rest); },
      stack: (p, c, levels, ...rest) => { note(raw.scaled(p, c, Math.max(...levels.map(l => l[1]))), levels[0][0], levels.at(-1)[0]); raw.stack(p, c, levels, ...rest); },
      block: (q, ax, len, wid, y0, y1, ...rest) => {
        note([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [q[0] + (ax[0] * i * len - ax[1] * j * wid) / 2, q[1] + (ax[1] * i * len + ax[0] * j * wid) / 2]), y0, y1);
        raw.block(q, ax, len, wid, y0, y1, ...rest);
      },
    };
    boat = (_, ...args) => queue.push(args);
  }
  const { walls, cap, stack, C } = kit;
  const block = (q, len, wid, y0, y1, color) => kit.block(q, [1, 0], len, wid, y0, y1, color);
  const round = (q, r, levels, color, n = 16) => stack(circle(q, r, n), q, levels, color, 0);
  kit.use('plain');

  // St Paul's: nave, west towers, colonnaded drum, lead dome, lantern and golden cross (111 m). Drawn 0.7 of the
  // way there and 0.7 size, which looks the same from the bridge and lets it show through the mist.
  {
    const q = [-1828, -233], portland = C('#d9d5ca'), lead = C('#76848c'), gold = C('#c8a64a');
    kit.far(0.45);
    block(q, 150, 36, 0, 32, portland); block(q, 40, 75, 0, 34, portland);
    block(q, 146, 24, 32, 37, lead);
    for (const k of [-1, 1]) {
      const t = [q[0] - 68, q[1] + k * 17];
      block(t, 13, 13, 32, 48, portland); round(t, 5, [[48, 1], [58, 0.8], [63, 0.35], [67, 0.1]], portland, 8);
    }
    round(q, 21, [[32, 1], [44, 1]], portland);
    round(q, 18, [[44, 1], [58, 1]], C('#8e8c86')); // the shaded colonnade
    for (let i = 0; i < 16; i++) block([q[0] + 20 * Math.cos(i / 16 * TAU), q[1] + 20 * Math.sin(i / 16 * TAU)], 2.4, 2.4, 44, 58, portland);
    round(q, 21, [[58, 1], [61, 1]], portland); round(q, 17, [[61, 1], [68, 1]], portland);
    round(q, 17.5, [[68, 1], [75, 0.94], [81, 0.75], [85, 0.52], [87.5, 0.28]], lead);
    round(q, 4.5, [[87, 1.2], [89, 1], [99, 1], [101, 0.6], [104, 0.3]], portland, 8);
    round(q, 2, [[104, 0.6], [105.5, 1.2], [107, 0.6]], gold, 8);
    block(q, 0.8, 0.8, 107, 112, gold); block(q, 3.4, 0.8, 109.4, 110.2, gold);
  }
  // the Monument: square base, Doric column, gallery and gilded urn (62 m)
  {
    const q = [-877, -190], stone = C('#d8d1c0');
    block(q, 9, 9, 0, 13, stone); round(q, 2.7, [[13, 1], [52, 0.85]], stone, 12);
    block(q, 6, 6, 52, 53.5, stone); round(q, 1.8, [[53.5, 1], [57, 1], [58, 0.5]], stone, 8);
    round(q, 1.5, [[58, 0.5], [60, 1.3], [62, 0.2]], C('#d9ae3e'), 8);
  }

  // Bridges upstream. London Bridge is close enough to read: three flat concrete spans with shallow arched soffits.
  const span = (x, width, top, spans, depth, rise, color, pierColor, pierW = 8) => {
    const n = bank(x, -1) - 6, s = bank(x, 1) + 6, len = (s - n) / spans, steps = 10;
    for (let i = 0; i < spans; i++) for (let j = 0; j < steps; j++) {
      const z0 = n + len * (i + j / steps), z1 = n + len * (i + (j + 1) / steps);
      const under = t => top - depth - rise * (2 * t - 1) ** 2;
      const y0 = under(j / steps), y1 = under((j + 1) / steps);
      for (const k of [-1, 1]) kit.quad([x + k * width / 2, y0, z0], [x + k * width / 2, y1, z1], [x + k * width / 2, top, z1], [x + k * width / 2, top, z0], [k, 0, 0], color);
      kit.quad([x - width / 2, top, z0], [x + width / 2, top, z0], [x + width / 2, top, z1], [x - width / 2, top, z1], [0, 1, 0], pierColor);
    }
    for (let i = 1; i < spans; i++) block([x, n + len * i], width * 0.9, pierW, -0.5, top - depth - rise + 0.3, pierColor);
    kit.quad([x + width / 2, top, n], [x + width / 2, top, s], [x + width / 2, top + 1.1, s], [x + width / 2, top + 1.1, n], [1, 0, 0], C('#8f9091'));
  };
  kit.far(0.3);
  span(-890, 32, 13, 3, 3.8, 2.2, C('#8b9db0'), C('#7c8d9f'), 9); // cool greys: the warm sun would turn neutral ones brown
  kit.far(0.65); // the bridges behind are lower and fainter, so London Bridge stays one clean line
  span(-1180, 26, 9, 5, 2, 0, C('#7e868d'), C('#7e868d'), 6); // Cannon Street railway bridge
  span(-1340, 17, 9, 3, 1.4, 2, C('#86929a'), C('#868d92'));
  span(-1650, 4, 8, 3, 0.7, 0.5, C('#b9bec2'), C('#9a9a96'), 4); // Millennium footbridge
  span(-2040, 32, 9, 5, 1.6, 2, C('#8d949a'), C('#989a98'));
  for (const k of [-1, 1]) { // Cannon Street's two brick towers on the north bank
    const q = [-1180 + k * 16, bank(-1180, -1) - 4];
    block(q, 9, 9, 0, 28, C('#8d8a88')); round(q, 4.6, [[28, 1], [33, 0.8], [37, 0.1]], C('#6e7c80'), 8);
  }

  // Canary Wharf around One Canada Square (which comes from the map)
  kit.use('glass');
  for (const [x, z, w, h] of [[3420, -1330, 46, 200], [3720, -1500, 40, 190], [3520, -1620, 36, 155], [3300, -1560, 34, 130], [3860, -1330, 34, 160], [3980, -1220, 30, 230], [3650, -1180, 40, 120], [4150, -1480, 30, 140], [3150, -1300, 36, 100], [3800, -1700, 30, 110]]) {
    walls(circle([x, z], w * 0.7, 4), 0, circle([x, z], w * 0.7, 4), h, C('#b9c8d2')); cap(circle([x, z], w * 0.7, 4), h, C('#8a949c'));
  }
  kit.far(false);
  // the tall blocks of Wapping and Rotherhithe on the far side of the bend
  kit.use('flats');
  for (const [x, z, w, h, color] of [[1280, 40, 22, 92, '#77767a'], [1330, 170, 24, 66, '#e4e0d6'], [1420, 290, 24, 66, '#e4e0d6'], [1750, 420, 24, 60, '#cfcac0'], [1900, 520, 26, 55, '#cfcac0'], [1100, -420, 24, 55, '#d8d4ca']]) {
    block([x, z], w, w, 0, 1, C('#77726a'));
    const r = [[x - w / 2, z - w / 2], [x + w / 2, z - w / 2], [x + w / 2, z + w / 2], [x - w / 2, z + w / 2], [x - w / 2, z - w / 2]];
    walls(r, 0, r, h, C(color)); cap(r, h, C('#77726a'));
  }

  // ---- piers from the map: low pontoons and timber wharves with their piles ----
  kit.use('plain');
  for (const p of piers) {
    const x = p[0][0];
    if (x < -600 || x > 800) continue;
    let area = 0;
    for (let i = 0; i < p.length - 1; i++) area += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1];
    const r = area < 0 ? p.slice().reverse() : p;
    walls(r, 1.2, r, 2.2, C('#4a4a46'), 0); cap(r, 2.2, C('#8b867a'));
    for (let i = 0, run = 9; i < r.length - 1; i++) {
      if (run >= 9) { block(r[i], 0.7, 0.7, -0.5, 4.5, C('#3b342c')); run = 0; }
      run += Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    }
  }

  // ---- Tower Pier: long covered pontoon off the Tower wharf, two gangways, sightseeing boats ----
  {
    const z = bank(-280, -1) + 22;
    block([-285, z], 110, 8, 0.2, 1.4, C('#55585a'));
    for (let x = -330; x <= -245; x += 17) { block([x, z - 1], 12, 5, 4, 4.5, C('#dfe3e6')); block([x - 5, z - 1], 0.3, 0.3, 1.4, 4, C('#2d4f7c')); block([x + 5, z - 1], 0.3, 0.3, 1.4, 4, C('#2d4f7c')); }
    for (const x of [-305, -250]) { block([x, (z + bank(x, -1)) / 2], 3, z - bank(x, -1), 2, 3.4, C('#b9bec2')); block([x, (z + bank(x, -1)) / 2], 3.4, z - bank(x, -1), 4.6, 4.9, C('#2d4f7c')); }
    if (REAL) { // guard rails on the pontoon and both gangways
      for (const dz of [-3.9, 3.9]) railing(kit, kit.put, [-340, z + dz], [-230, z + dz], 1.4);
      for (const x of [-305, -250]) for (const dx of [-1.45, 1.45]) railing(kit, kit.put, [x + dx, bank(x, -1)], [x + dx, z - 4], 3.4);
      kit.use('plain');
    }
    for (const x of [-338, -232]) round([x, z], 0.7, [[-0.5, 1], [6, 1]], C('#3b3b3b'), 8);
    boat(kit, [-315, z + 9], 0, 30, 8, '#eef0f0', '#eef0f0');
    boat(kit, [-262, z + 9], 0.02, 32, 8, '#c5402f', '#eef0f0');
    boat(kit, [-190, z + 2], Math.PI, 24, 6, '#2b4a77', '#e4e8ea');
  }
  // HMS Belfast's gangway from the south bank
  {
    const x = -405, z0 = 62, z1 = bank(x, 1);
    block([x, (z0 + z1) / 2], 3, z1 - z0, 4.2, 5.2, C('#c9ced2'));
    for (let z = z0 + 6; z < z1; z += 14) { block([x - 1.6, z], 0.35, 0.35, -0.5, 7, C('#5a646c')); block([x + 1.6, z], 0.35, 0.35, -0.5, 7, C('#5a646c')); block([x, z], 3.6, 0.3, 6.7, 7, C('#5a646c')); }
    round([x, z1 + 4], 7, [[0, 1], [6, 1], [7, 0.8]], C('#d5d9da'), 12);
  }
  // HMS President's white two-storey base on stilts, east of the bridge on the north bank
  {
    const z = bank(292, -1) + 9;
    for (let x = 270; x <= 314; x += 5.5) for (const dz of [-7, 0, 7]) block([x, z + dz], 0.6, 0.6, -0.5, 4, C('#3a332b'));
    block([292, z], 48, 17, 4, 4.8, C('#4f4a42'));
    block([292, z], 44, 15, 4.8, 10.2, C('#eef0ee'));
    for (const y of [5.6, 8]) for (let x = 272; x <= 312; x += 4) block([x, z], 2.2, 15.2, y, y + 1.3, C('#3b4750'));
    block([292, z], 45, 16, 10.2, 10.7, C('#6d4b42')); block([282, z], 14, 9, 10.7, 13.4, C('#eef0ee'));
    block([300, z + 20], 44, 4, 0.2, 1.2, C('#55585a'));
    for (const x of [276, 282, 318, 324]) round([x, z + 20], 0.8, [[-0.5, 1], [11, 1]], C('#3d2b22'), 8);
    for (let k = 0; k < 6; k++) { // gangway
      const y = 4.6 - k * 0.6, dz = z + 8 + k * 2;
      block([268, dz], 2.6, 2.1, y - 0.3, y, C('#e8eaea'));
      for (const x of [266.7, 269.3]) { block([x, dz], 0.25, 0.25, y, y + 2, C('#e8eaea')); block([x, dz], 0.25, 2.1, y + 2, y + 2.25, C('#e8eaea')); }
    }
  }
  // the white paddle steamer and jetty boats off Butler's Wharf
  boat(kit, [168, 84], Math.PI + 0.06, 34, 9, '#eef0ee', '#f1f1ec', { h: 2.2 });
  if (!REAL) for (const x of [160, 176]) round([x, 82], 0.6, [[4, 1], [12, 1]], C('#23262a'), 8); // from above these read as posts through the deck
  boat(kit, [172, 97], Math.PI, 28, 7, '#3a3f45', '#8b2f2a');

  // ---- moorings: sailing barges and houseboats on both banks below the bridge, lighters above it ----
  const fleet = ['#2c3f66', '#22272d', '#6d2f28', '#24445a', '#3c3c3c'];
  const moor = (x0, x1, side, rows, off, masts) => {
    let i = 0;
    for (let x = x0; x <= x1; x += 24) for (let r = 0; r < rows; r++, i++) {
      const z = bank(x, side) - side * (off + r * 9 + (i % 3) * 2);
      boat(kit, [x + (i * 7) % 9, z], 0.05 * (i % 5 - 2) + (i % 2) * Math.PI, 18 + (i * 5) % 9, 5.5, fleet[i % 5], i % 3 ? '#d8d5cb' : null, { masts: masts && i % 3 === 0 ? 2 : 0 });
    }
    block([(x0 + x1) / 2, bank((x0 + x1) / 2, side) - side * (off + 4)], x1 - x0, 3, 0.2, 1.1, C('#4a463d'));
  };
  moor(510, 680, -1, 3, 30, true);  // Hermitage Moorings
  moor(520, 660, 1, 3, 14, false);  // Downings Roads barges
  moor(330, 400, -1, 1, 16, false);
  moor(760, 840, 1, 2, 22, false);
  // yellow mooring buoys and a couple of lighters in the stream
  for (const [x, dz] of [[190, -48], [260, -55], [340, -50], [140, -60], [-560, -40]]) round([x, centre(x) + dz], 1.6, [[-0.2, 1], [0.9, 1], [1.3, 0.4]], C('#d8b52c'), 8);
  boat(kit, [-520, centre(-520) - 30], 0.1, 26, 7, '#2b2d30', null);
  boat(kit, [430, centre(430) + 34], 3.05, 26, 7, '#33302a', null);
  boat(kit, [-160, centre(-160) + 62], 0.3, 14, 5, '#b9bec2', '#eef0f0');

  const berths = [];
  for (let r = 0; r <= 40; r += 1.5) for (const dx of [0, 4, -4, 9, -9, 16, -16]) berths.push([r, dx]);
  berths.sort((a, b) => a[0] + Math.abs(a[1]) * 0.4 - b[0] - Math.abs(b[1]) * 0.4);
  for (const [[x, z], ang, len, beam, ...look] of queue) {
    const out = Math.sign(centre(x) - z) || 1;
    for (const [r, dx] of berths) {
      const at = [x + dx, z + out * r], ring = footprint(at, ang, len, beam);
      if (!afloat(ring, wet) || [...solids, ...keep, ...moored].some(o => overlap(ring, o))) continue;
      moored.push(ring); afloatBoat(raw, at, ang, len, beam, ...look);
      break; // no clear berth: the boat is left out
    }
  }
  return { solids, moored, asked: queue.length };
}
