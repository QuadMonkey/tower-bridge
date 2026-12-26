// REAL only: boats with lofted hulls, cabins with windows, rails and soft wakes. Believable from about 15 m up.
import * as THREE from 'three';

export function boat(kit, [x, z], ang, len, beam, hull, top, { masts = 0, h = 1.6, fast = false } = {}) {
  const C = kit.C, ax = [Math.cos(ang), Math.sin(ang)];
  const at = (u, v, y) => [x + ax[0] * u * len - ax[1] * v * beam, y, z + ax[1] * u * len + ax[0] * v * beam];
  // triangle with its own face normal, turned to point away from the boat's centre line
  const face = (a, b, c, color) => {
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    if (n.x * ((a[0] + b[0] + c[0]) / 3 - x) + n.z * ((a[2] + b[2] + c[2]) / 3 - z) < 0 && Math.abs(n.y) < 0.99) n.negate();
    if (n.y < 0 && Math.abs(n.y) > 0.99) n.negate();
    kit.tri(a, b, c, n.toArray(), [0, 0], [0, 0], [0, 0], color);
  };
  const quad = (a, b, c, d, color) => { face(a, b, c, color); face(a, c, d, color); };
  kit.use('plain');

  // ---- hull: stations from stern to stem, half-beam and sheer (deck height) ----
  const low = !top, S = [[-0.5, low ? 0.36 : 0.4], [-0.46, 0.45], [-0.25, 0.5], [0, 0.5], [0.22, 0.47], [0.36, 0.34], [0.45, 0.18], [0.5, 0.012]];
  const sheer = u => h * (1 + (low ? 0.25 : 0.18) * Math.max(0, u - 0.1) / 0.4 + 0.08 * Math.max(0, -u - 0.3) / 0.2);
  const paint = C(hull), boot = paint.clone().multiplyScalar(0.35), rail = paint.clone().lerp(C('#e8e8e2'), 0.55), deck = C(low ? '#6a655c' : '#a5a29a');
  for (let i = 0; i < S.length - 1; i++) {
    const [u0, w0] = S[i], [u1, w1] = S[i + 1];
    for (const s of [-1, 1]) { // flared side: narrow at the waterline
      const P = (u, w, y, k) => at(u * (y <= 0.4 ? 0.97 : 1), s * w * k, y);
      quad(P(u0, w0, -0.3, 0.78), P(u1, w1, -0.3, 0.78), P(u1, w1, 0.4, 0.92), P(u0, w0, 0.4, 0.92), boot);
      quad(P(u0, w0, 0.4, 0.92), P(u1, w1, 0.4, 0.92), P(u1, w1, sheer(u1), 1), P(u0, w0, sheer(u0), 1), paint);
      quad(P(u0, w0, sheer(u0), 1), P(u1, w1, sheer(u1), 1), P(u1, w1, sheer(u1) + 0.18, 1.02), P(u0, w0, sheer(u0) + 0.18, 1.02), rail); // rubbing strake
    }
    quad(at(u0, -w0, sheer(u0)), at(u1, -w1, sheer(u1)), at(u1, w1, sheer(u1)), at(u0, w0, sheer(u0)), deck);
  }
  quad(at(-0.5, -S[0][1], -0.3), at(-0.5, S[0][1], -0.3), at(-0.5, S[0][1], sheer(-0.5)), at(-0.5, -S[0][1], sheer(-0.5)), paint); // transom

  // a rail round part of the deck: stanchions and a handrail
  const rails = (u0, u1, v, y, color = C('#d7d9d6')) => {
    const run = [at(u0, -v, y), at(u1, -v, y), at(u1, v, y), at(u0, v, y), at(u0, -v, y)];
    for (let i = 0; i < 4; i++) {
      const a = run[i], b = run[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.8)), up = (p, d) => [p[0], p[1] + d, p[2]];
      quad(up(a, 1), up(b, 1), up(b, 1.08), up(a, 1.08), color);
      for (let k = 0; k < n; k++) {
        const p = [0, 1].map(j => a.map((c, m) => c + (b[m] - c) * (k + j * 0.06) / n));
        quad(p[0], p[1], up(p[1], 1), up(p[0], 1), color);
      }
    }
  };
  // a cabin with raked ends, a window band divided by mullions and an overhanging roof
  const cabin = (u0, u1, v, y, tall, color, roof, rake = 0.035) => {
    const ring = k => [[u0 + rake * k, -v], [u1 - rake * 2 * k, -v * 0.96], [u1 - rake * 2 * k + 0.02, 0], [u1 - rake * 2 * k, v * 0.96], [u0 + rake * k, v]];
    const bands = [[0, 0.32, color], [0.32, 0.8, '#25313b'], [0.8, 1, color]];
    for (const [a, b, c] of bands) {
      const A = ring(a), B = ring(b);
      for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; quad(at(...A[i], y + tall * a), at(...A[j], y + tall * a), at(...B[j], y + tall * b), at(...B[i], y + tall * b), C(c)); }
    }
    for (const s of [-1, 1]) for (let u = u0 + 0.04; u < u1 - 0.09; u += 1.7 / len)
      quad(at(u, s * v * 1.012, y + tall * 0.3), at(u + 0.16 / len, s * v * 1.012, y + tall * 0.3), at(u + 0.16 / len, s * v * 1.012, y + tall * 0.82), at(u, s * v * 1.012, y + tall * 0.82), C(color));
    const R = ring(1).map(([u, w]) => [u + (u > (u0 + u1) / 2 ? 0.012 : -0.012), w * 1.07]);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; quad(at(...R[i], y + tall), at(...R[j], y + tall), at(...R[j], y + tall + 0.18), at(...R[i], y + tall + 0.18), C(roof)); }
    face(at(...R[0], y + tall + 0.18), at(...R[1], y + tall + 0.18), at(...R[2], y + tall + 0.18), C(roof));
    face(at(...R[0], y + tall + 0.18), at(...R[2], y + tall + 0.18), at(...R[3], y + tall + 0.18), C(roof));
    face(at(...R[0], y + tall + 0.18), at(...R[3], y + tall + 0.18), at(...R[4], y + tall + 0.18), C(roof));
  };
  const lump = (u, v, l, w, y0, y1, color) => kit.block([at(u, v, 0)[0], at(u, v, 0)[2]], ax, l, w, y0, y1, C(color));

  if (fast) { // river bus: long glazed saloon, white roof with vents, wheelhouse forward, open stern deck
    cabin(-0.3, 0.33, 0.42, h, 2.3, top, '#e9ebea', 0.07);
    cabin(0.02, 0.19, 0.26, h + 2.48, 1.3, '#dfe3e6', '#f0f1ef', 0.04);
    for (let u = -0.24; u < 0; u += 0.07) lump(u, 0, 1.3, beam * 0.3, h + 2.48, h + 2.8, '#b9bec0');
    lump(0.1, 0, 0.2, 0.2, h + 3.9, h + 6.2, '#3a4046');
    rails(-0.49, -0.31, 0.4, h);
    rails(0.34, 0.43, 0.14, sheer(0.4));
  } else if (top && len >= 20) { // tour boat: saloon below, open top deck with benches behind the wheelhouse
    cabin(-0.36, 0.24, 0.4, h, 2.2, top, '#bdbbb4', 0.025);
    rails(-0.35, 0.22, 0.39, h + 2.38);
    for (let u = -0.3; u < 0.02; u += 0.055) for (const v of [-0.19, 0.19]) lump(u, v, 0.45, beam * 0.26, h + 2.38, h + 2.85, '#3f5f7c');
    cabin(0.08, 0.2, 0.22, h + 2.38, 1.7, '#eceee9', '#d8d8d2');
    lump(-0.34, 0, 1.4, 1.1, h + 2.38, h + 4, '#9c3a2e');
    rails(-0.49, -0.37, 0.38, h);
    rails(0.27, 0.4, 0.22, sheer(0.35));
  } else if (top) { // launch or houseboat
    cabin(-0.3, 0.16, 0.36, h, 1.7, top, '#9a978e', 0.05);
    lump(-0.1, 0.1, 1, 0.9, h + 1.88, h + 2.3, '#6a6a66');
    rails(-0.49, 0.3, 0.42, h);
  } else { // barge: coamed hatches under tarpaulin, a small wheelhouse aft, bollards
    for (let u = -0.16; u < 0.3; u += 0.15) {
      lump(u, 0, len * 0.13, beam * 0.68, h, h + 0.5, '#3b3733');
      lump(u, 0, len * 0.12, beam * 0.6, h + 0.5, h + 0.7, masts ? '#7a5c44' : '#5d6660');
    }
    cabin(-0.42, -0.27, 0.3, h, 1.9, '#c9c4b4', '#6b665e', 0.02);
    for (const u of [-0.47, 0.36]) for (const v of [-0.3, 0.3]) lump(u, u > 0 ? v * 0.5 : v, 0.35, 0.35, sheer(u), sheer(u) + 0.45, '#22211f');
  }
  for (let i = 0; i < masts; i++) { // sailing barge: mast, sprit, boom with the brown sail furled on it
    const u = masts === 1 ? 0.1 : -0.2 + i * 0.42, tall = 13 - i * 3;
    lump(u, 0, 0.3, 0.3, h, h + tall, '#5a4330');
    lump(u - 0.13, 0, len * 0.26, 0.55, h + 2.6, h + 3.2, '#7b4632');
    quad(at(u, 0, h + 3), at(u - 0.22, 0, h + tall * 0.9), at(u - 0.22, 0, h + tall * 0.9 + 0.25), at(u, 0, h + 3.4), C('#5a4330'));
    for (const s of [-1, 1]) quad(at(u, 0, h + tall * 0.95), at(u, 0, h + tall), at(u - 0.02, s * 0.45, h + 0.4), at(u - 0.03, s * 0.45, h + 0.4), C('#4a453e'));
  }
}

// A wake seen from above: churned water behind the stern opening into two fading arms.
export function wakeTexture(texture, rnd) {
  return texture(256, 512, g => {
    g.lineCap = 'round';
    const dab = (x, y, r, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(226,222,204,${a})`); f.addColorStop(1, 'rgba(226,222,204,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (let i = 0; i < 900; i++) { const t = rnd() ** 1.4, half = 12 + 34 * t; dab(128 + (rnd() - 0.5) * 2 * half, 8 + t * 470, 3 + rnd() * 9, 0.34 * (1 - t) ** 1.3); }
    for (const s of [-1, 1]) for (let i = 0; i < 260; i++) { const t = rnd(); dab(128 + s * (16 + 100 * t + (rnd() - 0.5) * 9), 14 + t * 490, 2 + rnd() * 5, 0.4 * (1 - t)); }
  });
}

// ---- mooring clear of everything: footprints as [x, z] rings ----
export function footprint([x, z], ang, len, beam, grow = 0.8) {
  const c = Math.cos(ang), s = Math.sin(ang), l = len + 2 * grow, b = beam + 2 * grow;
  return [[-0.5, -0.45], [0, -0.5], [0.3, -0.44], [0.5, 0], [0.3, 0.44], [0, 0.5], [-0.5, 0.45]].map(([u, v]) => [x + c * u * l - s * v * b, z + s * u * l + c * v * b]);
}
const within = ([x, z], r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
export function overlap(a, b) {
  for (const k of [0, 1]) if (Math.max(...a.map(p => p[k])) < Math.min(...b.map(p => p[k])) || Math.max(...b.map(p => p[k])) < Math.min(...a.map(p => p[k]))) return false;
  if (within(a[0], b) || within(b[0], a)) return true;
  return a.some((p, i) => { const q = a[(i + 1) % a.length]; return b.some((r, j) => { const t = b[(j + 1) % b.length]; return side(p, q, r) * side(p, q, t) < 0 && side(r, t, p) * side(r, t, q) < 0; }); });
}
// all of the footprint on water, with 1.5 m to spare (quay walls and their fender timbers)
export const afloat = (ring, wet) => ring.every(([x, z]) => [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([i, j]) => wet(x + i, z + j)));
