// The Engine Rooms and the way to them (tools/blender/engine.py -> models/engine-in.glb, engine-out.glb).
// Inside is unlit: lamp light is baked into vertex colours here, so it costs the same on Low as on High.
import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, rnd } from './textures.js';
import { realPaint } from './real-materials.js';
import { indoor, whenBaked, balancer } from './indoor.js';
import { REAL } from './look.js';

const F = 3, DECK = 9;
const ENGINE_Z = [176.8, 184.2], CX = 3.2, CY = F + 1.55, CRANK = 0.45, ROD = 2.2, SIDE = 1.15;
export const RPM = 12;
export const ENGINE_DOOR = { x: -9.9, y: F, z: 157.2 };
export const ENGINE_SOUND_AT = { x: 0, y: CY, z: 180.5 };
// true when the interior should be loaded and drawn: close to the entrance, or already in the Engine Rooms
export const nearEngine = p => Math.hypot(p.x - ENGINE_DOOR.x, p.z - ENGINE_DOOR.z) < 45 && p.y < 25 || (p.y < 8 && p.z > 149 && p.z < 192);

let backdrop = null; // dark panel inside the doorway, shown while the interior is not

// ---------------------------------------------------- collision ----------------------------------------------------
// box / floor are level.js's helpers (level.js itself breaks the parapet at the stairs head).
const GAP = [155.8, 157.2];
export function addEngineLevel({ box, floor }) {
  const solid = (x0, x1, z0, z1, y0 = F, y1 = F + 3) => box(x0, x1, y0, y1, z0, z1, null);
  const fl = (x0, x1, z0, z1) => floor(x0, x1, z0, z1, F);

  // street level; the thin solids are the drawn railings, the abutment plinth and the tower's north face
  fl(-24, -9.9, 143, 164); fl(-10, -9.2, 155.8, 158.6); fl(-10, 10, 143.3, 148.4); fl(9.9, 16, 143, 169);
  solid(-9.5, 9.5, 143.0, 143.3); solid(-9.5, 9.5, 148.4, 148.7);
  for (const [z0, z1] of [[142.75, 143.3], [148.4, 155.8], [158.6, 192]]) solid(-9.9, -9.5, z0, z1);
  for (const [z0, z1] of [[142.75, 143.3], [148.4, 169]]) solid(9.55, 9.9, z0, z1);
  solid(-24.3, -23.95, 143, 164); solid(-24, -9.9, 142.7, 143.4); solid(-24, -14, 163.85, 164.3);
  solid(9.9, 11.8, 143, 143.95); solid(11.8, 16, 143, 143.4); solid(15.85, 16.3, 143, 169);
  solid(9.9, 16.3, 168.75, 169);
  solid(-14, -10, 161, 164);                       // glass building
  solid(-11.66, -11.54, 159.4, 160.6);               // queue posts
  solid(-11.75, -11.68, 154.3, 154.85);
  solid(13.8, 16, 143, 145.2);                     // lift
  // the footway's outer lip is not a ledge to walk along
  solid(9.45, 9.9, 143, GAP[0], DECK, DECK + 1.2); solid(9.45, 9.9, GAP[1], 192, DECK, DECK + 1.2);

  // 37 steps: head through the parapet, 15 down, half landing, 22 down to the forecourt
  const mid = DECK - (6 / 37) * 15;
  floor(9.2, 11.3, ...GAP, DECK);
  floor(9.9, 11.3, 157.2, 161.7, DECK, mid);
  floor(9.9, 13, 161.7, 163.4, mid);
  floor(11.5, 13, 155.1, 161.7, F, mid);
  solid(9.7, 11.3, 155.8, 155.9, DECK - 0.3, DECK + 1.2); solid(11.2, 11.3, 155.8, 157.2, DECK - 0.3, DECK + 1.2);
  // handrails, in short pieces so each is only as tall as the flight beside it
  const rails = (xs, z0, z1, y0, y1) => {
    const n = Math.ceil((z1 - z0) / 0.6), at = k => y0 + (y1 - y0) * k / n;
    for (let k = 0; k < n; k++) for (const x of xs)
      solid(x - 0.06, x + 0.06, z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n, Math.max(F, Math.min(at(k), at(k + 1)) - 0.2), Math.max(at(k), at(k + 1)) + 1.1);
  };
  rails([9.9, 11.3], 157.2, 161.7, DECK, mid);
  rails([11.5, 13], 155.1, 161.7, F, mid);
  rails([9.9, 13], 161.7, 163.4, mid, mid);
  solid(9.9, 13, 163.3, 163.45, mid - 0.3, mid + 1.1);
  for (let z = 155.1; z < 161.65; z += 0.6) { // no walking into the underside of the lower flight
    const low = F + (mid - F) * (z - 155.1) / 6.6;
    if (low + 0.3 > F + 0.45) solid(11.5, 13, z, z + 0.6, F, Math.max(F + 0.4, low - 0.3));
  }
  for (const [x, z] of [[11.2, 157.4], [12.9, 163.2], [10.1, 163.2]]) solid(x - 0.15, x + 0.15, z - 0.15, z + 0.15, F, mid - 0.45);

  // shop
  fl(-9.3, 9.3, 150.5, 163.5);
  solid(-9.6, 9.6, 150.25, 150.5);
  solid(-9.5, -9.3, 150.5, 155.8); solid(-9.5, -9.3, 158.6, 163.5);
  solid(9.3, 9.5, 150.5, 163.5);
  solid(-9.3, 4, 163.5, 164.2); solid(6, 9.3, 163.5, 164.2); fl(4, 6, 163.4, 164.3);
  solid(-7.5, -4.5, 153.5, 154.5); solid(-7.5, -4.5, 160, 161); solid(-3.4, -1.6, 151.6, 152.6); solid(1.5, 3.5, 160.4, 161.4);
  solid(-0.34, 0.34, 154.95, 160.45);
  solid(-3.1, -2.1, 154, 156.2); solid(1.7, 2.5, 152.6, 154.6);
  solid(2.92, 8.08, 155.82, 156.98); solid(6.92, 8.08, 153.32, 155.9);
  solid(-9.3, -8.75, 150.95, 152.05); solid(-9.3, -8.75, 162.15, 163.15);   // hanging shirts
  solid(-9, -4.2, 150.5, 150.85); solid(-0.8, 6.4, 150.5, 150.85); solid(-9, 3.2, 163.15, 163.5);

  // boiler room
  fl(-9.3, 9.3, 164.2, 172.5);
  solid(-9.6, -9.3, 164.2, 191);
  solid(9.3, 10, 164.2, 178.5); solid(9.3, 10, 181, 191);
  solid(-9.3, -2, 172.5, 173.2); solid(0, 9.3, 172.5, 173.2); fl(-2, 0, 172.4, 173.3);
  for (const x of [-3.7, 1.62]) solid(x - 1.65, x + 1.65, 171.1, 172.5);
  solid(3.55, 4.85, 171.75, 172.5); solid(-5.8, -5.3, 171.6, 172.5); solid(-9.3, -6.3, 170.7, 172.5); solid(-9.3, -7.4, 167.6, 170.7);   // pumps, coal behind its rail
  solid(6.15, 8.5, 171.95, 172.5);

  // engine hall
  fl(-9.3, 9.3, 173.2, 191);
  solid(-9.6, 10, 191, 191.25);
  for (const zc of ENGINE_Z) {
    solid(-6.64, 5.84, zc - 1.99, zc + 1.99);
    const z = zc + (zc > 180 ? -2.17 : 2.17);
    solid(-0.92, -0.28, z - 0.22, z + 0.22);
  }

  solid(-9.3, -8.75, 176.5, 177.1); solid(8.75, 9.3, 183.9, 184.5);             // steam mains rising from the floor

  // accumulator viewing floor and drive engine room
  fl(9.2, 10.1, 178.5, 181); fl(10, 16, 178.1, 181);
  solid(10, 16, 178.05, 178.15); solid(16, 16.2, 169, 181.3);
  solid(9.9, 11, 181, 181.32); solid(14, 21.7, 181, 181.32); fl(11, 14, 180.9, 181.4);
  fl(10, 21.5, 181.3, 191);
  solid(21.5, 21.7, 181, 191.25); solid(10, 21.5, 191, 191.25);
  solid(19, 21.5, 181.3, 183.6); solid(21.2, 21.5, 189.5, 189.7);                           // pipe riser
  for (const x of [13, 15.6, 18]) solid(x - 0.8, x + 0.8, 190.45, 190.93);   // last hall panels
  solid(7.72, 8.88, 160.57, 161.23);                         // glass case
  for (const x of [-3.7, 1.62]) solid(x + 1.2, x + 1.6, 170.6, 171.2);        // open fire doors
  solid(11.96, 19.04, 183.46, 187.64);
}

// ---------------------------------------------------- surfaces ----------------------------------------------------
const paint = (size, draw) => canvasTexture(size, draw);
const shade = (g, x, y, w, h, a) => { g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a * rnd()})` : `rgba(0,0,0,${a * rnd()})`; g.fillRect(x, y, w, h); };
function bricks(base, joint, rows, per, vary, size = 512) {
  return paint(size, (g, w) => {
    g.fillStyle = base; g.fillRect(0, 0, w, w);
    const h = w / rows, bw = w / per;
    for (let r = 0; r < rows; r++) for (let i = -1; i < per; i++) {
      const x = i * bw + (r % 2) * bw / 2;
      shade(g, x, r * h, bw, h, vary);
      g.fillStyle = joint; g.fillRect(x, r * h, 3, h);
    }
    g.fillStyle = joint;
    for (let r = 0; r < rows; r++) g.fillRect(0, r * h, w, 3);
  });
}
function textures() {
  return {
    wbrick: bricks('#e4e1d8', 'rgba(120,112,100,0.35)', 16, 6, 0.07),
    towerbrick_in: bricks('#b8aa90', 'rgba(105,90,68,0.28)', 22, 8, 0.05),
    ybrick: bricks('#9a7447', 'rgba(60,45,30,0.6)', 18, 6, 0.35),
    flag: paint(512, (g, w) => {
      g.fillStyle = '#77736c'; g.fillRect(0, 0, w, w);
      for (let r = 0; r < 4; r++) for (let x = -(r % 2) * 90; x < w; x += 180) {
        shade(g, x, r * 128, 180, 128, 0.07);
        g.fillStyle = '#5f5c56'; g.fillRect(x, r * 128, 3, 128);
      }
      for (let r = 0; r < 4; r++) g.fillRect(0, r * 128, w, 3);
      for (let i = 0; i < 2500; i++) shade(g, rnd() * w, rnd() * w, 3, 3, 0.2);
    }),
    plank: paint(256, (g, w) => {
      g.fillStyle = '#b3aea6'; g.fillRect(0, 0, w, w);
      for (let x = 0; x < w; x += 32) {
        shade(g, x, 0, 32, w, 0.14);
        g.fillStyle = 'rgba(70,65,60,0.5)'; g.fillRect(x, 0, 1, w); g.fillRect(x, rnd() * w, 32, 1);
      }
      for (let i = 0; i < 700; i++) shade(g, rnd() * w, rnd() * w, 1, 14, 0.2);
    }),
    chequer: paint(128, (g, w) => {
      g.fillStyle = '#5a5b5c'; g.fillRect(0, 0, w, w);
      g.lineCap = 'round'; g.lineWidth = 5;
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
        const x = i * 32 + 16, y = r * 32 + 16, d = (i + r) % 2 ? 1 : -1;
        g.strokeStyle = '#8b8d8e'; g.beginPath(); g.moveTo(x - 9, y - 9 * d); g.lineTo(x + 9, y + 9 * d); g.stroke();
      }
    }),
    mesh: paint(64, (g, w) => {
      g.strokeStyle = '#fff'; g.lineWidth = 4;
      for (let k = -w; k <= w; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + w, w); g.moveTo(k + w, 0); g.lineTo(k, w); g.stroke(); }
    }),
    timber: paint(256, (g, w) => {
      g.fillStyle = '#8a6239'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 500; i++) shade(g, rnd() * w, rnd() * w, 1, 50, 0.25);
    }),
  };
}

// name -> colour; kind: none = painted, e = gloss enamel, i = black iron, m = polished metal, g = glows, t = textured
const P = {
  green: ['#a4ea20', 'e'], accgreen: ['#7db41f', 'e'], rivgreen: ['#557d14', 'e'], black: ['#0e100f', 'e'], red: ['#b0231a', 'e'], yellow: ['#e2ae24', 'e'], teal: ['#2f6f62', 'e'], ram: ['#17271f', 'e'],
  iron: ['#191b1d', 'i'], coal: ['#2e2e33', 'i'], lag: ['#4d565e', 'm'], lining: ['#ddd3b8', 'e'], bear: ['#8a5a30'], glowR: ['#ff3a0a', 'g'], glowO: ['#ffa022', 'g'], boiler: ['#1b1c1f', 'i'], trim: ['#50545b', 'i'],
  steel: ['#8b9098', 'm'], rim: ['#c3c8ce', 'm'], brass: ['#c8922f', 'm'], copper: ['#bd5f30', 'm'], oilglass: ['#cdb66a', 'm'], glass: ['#9fb4ad', 'm'],
  cream: ['#ddd3b8'], white: ['#e6e3da'], pipegrey: ['#aeb2b2'], lagging: ['#e4e0d4'], blue: ['#1d3a78'],
  boilervault: ['#ffffff'], ceilboard: ['#b9a078'], counter: ['#2c3033'], shopgreen: ['#4fb23a'], dial: ['#f2efe6'],
  lampw: ['#fff1cf', 'g'], warmstrip: ['#ffc36a', 'g'], glowG: ['#7dff6a', 'g'], screen: ['#9fd0e8', 'g'], daylight: ['#cdd8da', 'g'],
  wbrick: ['#ffffff', 't'], towerbrick_in: ['#ffffff', 't'], ybrick: ['#ffffff', 't'], flag: ['#ffffff', 't'], plank: ['#ffffff', 't'],
  chequer: ['#ffffff', 't'], mesh: ['#141618', 't'], timber: ['#ffffff', 't'],
};
const GLOSS = { e: 'enamel', i: 'iron', m: 'metal' };

// What glossy paint and metal reflect: a dim brick room with warm lamps in it.
export function envMap() {
  const t = canvasTexture(512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#3a332a'); s.addColorStop(0.3, '#8c7c64'); s.addColorStop(0.5, '#2a2620'); s.addColorStop(0.62, '#100f0d'); s.addColorStop(1, '#2b241c');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const spot = (x, y, r, c) => {
      const d = g.createRadialGradient(x, y, 0, x, y, r);
      d.addColorStop(0, c); d.addColorStop(0.35, c); d.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    for (let i = 0; i < 9; i++) spot(20 + i * 59, 44 + (i % 3) * 26, i % 2 ? 11 : 18, i % 2 ? '#fff6dc' : '#ffd28a');
    for (let i = 0; i < 5; i++) spot(60 + i * 104, 104, 22, 'rgba(255,190,120,0.7)');
    spot(130, 60, 44, 'rgba(255,60,30,0.55)'); spot(390, 70, 44, 'rgba(255,60,30,0.45)'); spot(260, 215, 60, 'rgba(90,220,90,0.3)');
  }, 256);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// ---------------------------------------------------- lighting ----------------------------------------------------
// [room box, ambient, lights [x, y, z, colour, strength, reach]]
const WARM = '#ffd49c', GREEN = '#3fe060', RED = '#ff1a0c', DAY = '#dfe8ea';
const row = (xs, y, zs, col, k, r) => xs.flatMap(x => zs.map(z => [x, y, z, col, k, r]));
const ROOMS = [
  { box: [-9.6, 9.45, 150, 163.85], amb: ['#c4b6a4', 0.27], lights: [
    ...row([-7, -3.5, 0, 3.5, 7], 5.6, [154.5, 159.5], '#ffe9c8', 0.62, 4),
    ...row([-8, -5, -2, 1, 4, 7], 5.7, [150.9, 163.1], '#ffc070', 0.55, 3.2),
    ...row([4, 5.7], 4.9, [156.4], WARM, 0.8, 2.6), [-9, 5.5, 157.2, DAY, 0.7, 5]] },
  { box: [-9.6, 9.45, 163.85, 172.85], amb: ['#b0988a', 0.27], lights: [
    ...row([-6, -1, 4], 6.9, [167.2, 169.8], RED, 0.8, 3.8),
    ...row([-5.8, -3.7, -1, 1.6, 3.8], 4.3, [169.6], '#ffd4a0', 1.15, 4.2),
    ...row([-6, -1, 4], 6.2, [170.4], '#ffd8b0', 0.5, 2.2), [5, 5.0, 165, WARM, 0.55, 3.5]] },
  { box: [-9.6, 9.65, 172.85, 191.5], amb: ['#a9a291', 0.2], lights: [
    ...row([-6.6, -0.6, 5.4], 6.3, [174.3, 180.5, 189.6], '#ffe4bc', 1.15, 5.2),
    ...row([-4, 0, 4.2], 6.6, [176.8, 184.2], '#fff2da', 0.85, 4),
    ...row([-5, -1.5, 2], 3.3, [175.1, 178.5, 182.5, 185.9], GREEN, 0.5, 2.6),
    ...row([-7.6, -2.2, 3.4, 8.2], 7.45, [175.4, 183], RED, 0.95, 2.7), [5.5, 5.5, 180.4, WARM, 0.5, 4.5]] },
  { box: [9.65, 16.25, 168.6, 181.15], amb: ['#93886f', 0.23], lights: [
    ...row([10.4, 15.6], 6.4, [170.5, 176.8], WARM, 0.85, 5), ...row([13], 11, [171, 176], GREEN, 0.3, 6),
    ...row([11, 15], 13, [176], DAY, 0.6, 7), ...row([11, 15], 19, [172, 177], DAY, 0.7, 8), ...row([11, 15], 22, [171, 179], DAY, 0.6, 6),
    [13, 5.4, 179.8, WARM, 0.55, 3.2]] },
  { box: [9.65, 22, 181.15, 191.5], amb: ['#8f7c62', 0.24], lights: [
    ...row([12, 15.5, 19], 5.9, [183, 188.8], WARM, 0.8, 4.6), [20.5, 5.2, 186.6, '#bfe0ff', 0.6, 4]] },
];
// what stands on the floor, for contact shading [x0, x1, z0, z1]
const STANDS = [
  ...ENGINE_Z.flatMap(z => [[-6.2, 2.4, z - 1.65, z - 0.7], [-6.2, 2.4, z + 0.7, z + 1.65], [2.1, 5.6, z - 0.7, z + 0.7]]),
  ...ENGINE_Z.flatMap(z => [[-6.6, 5.8, z - 1.97, z - 1.93], [-6.6, 5.8, z + 1.93, z + 1.97], [-6.62, -6.58, z - 1.95, z + 1.95], [5.78, 5.82, z - 1.95, z + 1.95]]),
  [-5.35, -2.05, 171.3, 172.5], [-0.05, 3.25, 171.3, 172.5], [13, 18.2, 184.1, 186.8], [11, 12, 174.5, 175.5], [14, 15, 174.5, 175.5],
  [-7.5, -4.5, 153.5, 154.5], [-7.5, -4.5, 160, 161], [-3.4, -1.6, 151.6, 152.6], [1.5, 3.5, 160.4, 161.4], [-0.3, 0.3, 155, 160.4],
  [3, 8, 155.9, 156.9], [7, 8, 153.4, 155.9], [-3.1, -2.1, 154, 156.2], [1.7, 2.5, 152.6, 154.6],
];
// inner faces of each room [x0, x1, z0, z1, ceiling], for dim edges and corners
const INNER = [[-9.3, 9.3, 150.5, 163.5, 6.9], [-9.3, 9.3, 164.2, 172.5, 7.7], [-9.3, 9.3, 173.2, 191, 7.8], [10, 16, 169, 181, 23], [10, 21.5, 181.3, 191, 8.5]];
const near = d => Math.max(0, 1 - d);
function occlusion(i, x, y, z) {
  const [x0, x1, z0, z1, top] = INNER[i];
  const ex = near(Math.min(x - x0, x1 - x) / 1.5), ez = near(Math.min(z - z0, z1 - z) / 1.5), ey = near((y - F) / 1.1), et = near((top - y) / 1.4);
  let k = (1 - 0.3 * ex) * (1 - 0.3 * ez) * (1 - 0.22 * ey * Math.max(ex, ez)) * (1 - 0.2 * et * Math.max(ex, ez));
  if (y < F + 1) {
    let d = 1;
    for (const [a, b, c, e] of STANDS) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - e)) / 0.7);
    k *= 1 - 0.55 * (1 - d) * (1 - (y - F));
  }
  return k;
}
const linear = hex => new THREE.Color(hex);
for (const r of ROOMS) {
  r.amb = linear(r.amb[0]).multiplyScalar(r.amb[1]);
  for (const l of r.lights) l[3] = linear(l[3]);
}
const roomAt = (x, z) => ROOMS.find(r => x >= r.box[0] && x <= r.box[1] && z >= r.box[2] && z < r.box[3]) ?? ROOMS[2];

const tmp = new THREE.Color();
// light arriving at a point facing n; out is the accumulated RGB multiplier
function light(out, x, y, z, nx, ny, nz) {
  const room = roomAt(x + nx * 0.12, z + nz * 0.12);
  out.copy(room.amb).multiplyScalar(0.85 + 0.15 * ny);
  for (const [lx, ly, lz, col, k, reach] of room.lights) {
    const dx = lx - x, dy = ly - y, dz = lz - z, d = Math.hypot(dx, dy, dz);
    if (d >= reach) continue;
    const facing = 0.3 + 0.7 * Math.max(0, (dx * nx + dy * ny + dz * nz) / (d || 1));
    out.add(tmp.copy(col).multiplyScalar(k * facing * (1 - d / reach) ** 1.5 * 1.6));
  }
  return out.multiplyScalar(occlusion(ROOMS.indexOf(room), x, y, z));
}

// Turn the glb meshes of one node into one mesh per material kind. `at` offsets for lighting; `spin` = lighting that may rotate.
// baked: { key, pending } collects the vertices whose light the ray tracing shades later.
function build(node, mats, at = [0, 0, 0], spin = false, baked = null) {
  const buckets = new Map(), c = new THREE.Color();
  for (const o of node.children) {
    const name = o.material.name, def = P[name];
    if (!def) throw new Error('engine material ' + name);
    const [hex, kind] = def, key = kind === 't' ? name : GLOSS[kind] ?? 'paint';
    let geo = toCreasedNormals(o.geometry, 0.7);
    const p = geo.attributes.position, n = geo.attributes.normal, base = linear(hex);
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { pos: [], nor: [], uv: [], col: [], rec: [] });
    const traced = baked?.key && kind !== 'g' && !spin && !['boilervault', 'mesh', 'glass'].includes(name);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      b.pos.push(x, y, z);
      b.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (kind === 't') b.uv.push(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i));
      if (kind === 'g') c.setRGB(1, 1, 1);
      else if (spin) {
        // turning parts: light that does not change as they rotate
        light(c, at[0], at[1], at[2] + z, 0, 0, Math.sign(n.getZ(i)));
        c.multiplyScalar(Math.abs(n.getZ(i)) > 0.5 ? 1 : 0.85);
      } else light(c, x + at[0], y + at[1], z + at[2], n.getX(i), n.getY(i), n.getZ(i));
      if (traced) b.rec.push({
        at: b.col.length, key: `${baked.key}/${name}`, v: o.geometry.index ? o.geometry.index.getX(i) : i, // the model's index order
        room: ROOMS.indexOf(roomAt(x + at[0], z + at[2])), old: c.toArray(), base: base.toArray(),
        // higher up the old lamp light stays: it is smooth and warm, and the bake there picked up the engines' green
        keep: THREE.MathUtils.smoothstep(y + at[1], F + 1.8, F + 3),
      });
      if (name === 'boilervault') { // deep red over the middle, dying away into the corners
        const f = Math.max(0, 1 - Math.hypot((x + 1) / 10, (z - 168.3) / 4.6) ** 2);
        c.setRGB(0.035 + 0.6 * f, 0.004 + 0.018 * f * f, 0.003 + 0.008 * f * f);
      } else c.multiply(base);
      b.col.push(c.r, c.g, c.b);
    }
  }
  return [...buckets].map(([key, b]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    if (b.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    const mesh = new THREE.Mesh(g, mats[key]);
    mesh.name = key;
    if (baked) {
      const real = new THREE.BufferAttribute(g.attributes.color.array.slice(), 3);
      g.setAttribute('colorReal', real);
      baked.pending.push({ real, rec: b.rec });
    }
    return mesh;
  });
}

// A flat sign facing (nx, nz), drawn here.
function sign(w, h, x, y, z, nx, nz, draw, { px = 256, transparent = false } = {}) {
  const t = canvasTexture(Math.round(w * px), draw, Math.round(h * px));
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent, alphaTest: transparent ? 0.3 : 0 }));
  m.position.set(x, y, z);
  m.rotation.y = Math.atan2(nx, nz);
  return m;
}
// Pack many opaque signs into one texture and one mesh.
function atlas(list) {
  const size = 2048, spots = [];
  let x = 0, y = 0, tall = 0;
  for (const m of [...list].sort((a, b) => b.material.map.image.height - a.material.map.image.height)) {
    const c = m.material.map.image;
    if (x + c.width > size) { x = 0; y += tall + 4; tall = 0; }
    spots.push([m, c, x, y]);
    x += c.width + 4; tall = Math.max(tall, c.height);
  }
  if (y + tall > size) throw new Error('sign atlas is full');
  const t = canvasTexture(size, g => spots.forEach(([, c, cx, cy]) => g.drawImage(c, cx, cy)));
  t.anisotropy = 4;
  const geos = spots.map(([m, c, cx, cy]) => {
    m.updateMatrix();
    const g = m.geometry.applyMatrix4(m.matrix), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i) * c.width) / size, 1 - (cy + (1 - uv.getY(i)) * c.height) / size);
    return g;
  });
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ map: t, fog: false }));
}
const words = (g, text, x, y, size, colour = '#fff', weight = 600, align = 'center', font = 'system-ui, sans-serif') => {
  g.fillStyle = colour; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(text, x, y);
};
const plate = (bg, lines, size, fg = '#fff') => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  lines.forEach((t, i) => words(g, t, w / 2, h * (i + 1) / (lines.length + 1), size, fg));
};
function danger(g, w, h) {
  g.fillStyle = '#1b4a8f'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(16, h * 0.66); g.lineTo(46, h * 0.2); g.lineTo(76, h * 0.66); g.closePath(); g.stroke();
  words(g, '!', 46, h * 0.49, 30);
  words(g, 'Danger', 90, h * 0.36, 40, '#fff', 700, 'left');
  words(g, 'Please keep behind the railings', 90, h * 0.66, 12, '#fff', 500, 'left');
  words(g, 'Do not touch the engines', 90, h * 0.82, 12, '#fff', 500, 'left');
}
function cogs(g, w, h) {
  g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h);
  const cog = (x, y, r, teeth, col) => {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.86; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.fill();
    g.fillStyle = '#e9e4d6';
    for (const rr of [0.62, 0.2]) { g.beginPath(); g.arc(x, y, r * rr, 0, 7); g.fill(); g.fillStyle = col; }
    g.strokeStyle = col; g.lineWidth = r * 0.1;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.66 * Math.cos(i * 1.047), y + r * 0.66 * Math.sin(i * 1.047)); g.stroke(); }
  };
  cog(w * 0.2, h * 0.68, h * 0.34, 22, '#8d7a4a'); cog(w * 0.36, h * 0.24, h * 0.2, 16, '#a8935a'); cog(w * 0.52, h * 0.62, h * 0.15, 12, '#6f6444');
  words(g, 'How the bridge lifted', w * 0.76, h * 0.2, h * 0.085, '#3b3426');
  g.strokeStyle = '#6f6444'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(w * 0.62, h * 0.8); g.lineTo(w * 0.92, h * 0.8); g.moveTo(w * 0.66, h * 0.8); g.lineTo(w * 0.66, h * 0.4); g.lineTo(w * 0.72, h * 0.4); g.lineTo(w * 0.72, h * 0.8);
  g.moveTo(w * 0.72, h * 0.72); g.lineTo(w * 0.9, h * 0.48); g.stroke();
}
// our own drawn portraits: plain figures, nobody's likeness
const portrait = (name, hat) => (g, w, h) => {
  g.fillStyle = '#d9d0bc'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3d352b';
  g.beginPath(); g.ellipse(w * 0.6, h * 0.98, w * 0.42, h * 0.46, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#b79f83'; g.beginPath(); g.ellipse(w * 0.6, h * 0.35, w * 0.19, h * 0.13, 0, 0, 7); g.fill();
  g.fillStyle = '#2b251e';
  if (hat) {
    g.beginPath(); g.ellipse(w * 0.6, h * 0.25, w * 0.19, h * 0.11, 0, Math.PI, 0); g.fill(); g.fillRect(w * 0.33, h * 0.245, w * 0.54, h * 0.022);
    g.fillStyle = '#e8e2d4'; g.beginPath(); g.moveTo(w * 0.5, h * 0.53); g.lineTo(w * 0.7, h * 0.53); g.lineTo(w * 0.6, h * 0.7); g.fill();
    g.fillStyle = '#2b251e'; g.fillRect(w * 0.585, h * 0.55, w * 0.03, h * 0.16); g.fillRect(w * 0.5, h * 0.405, w * 0.2, h * 0.018);
  } else {
    g.beginPath(); g.ellipse(w * 0.6, h * 0.3, w * 0.24, h * 0.11, 0, Math.PI * 0.95, Math.PI * 2.05); g.fill(); g.beginPath(); g.arc(w * 0.6, h * 0.2, w * 0.12, 0, 7); g.fill();
    g.fillStyle = '#e8e2d4'; g.beginPath(); g.ellipse(w * 0.6, h * 0.62, w * 0.2, h * 0.1, 0, 0, 7); g.fill();
  }
  g.save(); g.translate(w * 0.14, h * 0.95); g.rotate(-Math.PI / 2);
  words(g, name, 0, 0, w * 0.17, '#1c1813', 800, 'left');
  g.restore();
};
function jobs(g, w, h) {
  g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h);
  ['STOKER', 'CLERK AND MESSENGER', 'WATCHMAN', 'GATEMAN', 'SIGNALMAN', 'RELIEF MAN', 'LIFTMAN', 'PAINTER', 'NAVVY', 'FOREMAN NAVVY',
    'TIME KEEPER AND STOREKEEPER', "ENGINEER'S CLERK", 'BRIDGE DRIVER', 'SUPERINTENDENT OF MACHINERY', 'GAS AND WATER FITTER', 'LAMPLIGHTER', 'OILER']
    .forEach((t, i) => words(g, t, w * 0.07, h * (0.2 + i * 0.045), w * 0.048, '#f2efe8', 700, 'left'));
  words(g, 'JOBS TO 1976', w / 2, h * 0.09, w * 0.13, '#fff', 800);
}
const screenArt = hue => (g, w, h) => { // the bridge in white over its name
  g.fillStyle = hue; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  for (const x of [0.32, 0.6]) {
    g.fillRect(w * x, h * 0.28, w * 0.08, h * 0.4);
    g.beginPath(); g.moveTo(w * x, h * 0.28); g.lineTo(w * (x + 0.04), h * 0.1); g.lineTo(w * (x + 0.08), h * 0.28); g.fill();
  }
  g.fillRect(w * 0.4, h * 0.33, w * 0.2, h * 0.04); g.fillRect(w * 0.1, h * 0.62, w * 0.8, h * 0.05);
  g.strokeStyle = '#fff'; g.lineWidth = 3;
  for (const [a, b] of [[0.32, 0.1], [0.68, 0.9]]) { g.beginPath(); g.moveTo(w * a, h * 0.3); g.quadraticCurveTo(w * (a + b) / 2, h * 0.62, w * b, h * 0.62); g.stroke(); }
  words(g, 'TOWER BRIDGE', w / 2, h * 0.84, h * 0.13);
};

function signs() {
  return atlas([
    // Danger boards on the engine barriers, on the aisle sides
    ...[[-3.6, ENGINE_Z[0] - 1.99, -1], [2.2, ENGINE_Z[0] + 1.99, 1], [2.2, ENGINE_Z[1] - 1.99, -1], [-3.6, ENGINE_Z[1] + 1.99, 1]]
      .map(([x, z, n]) => sign(0.9, 0.42, x, F + 0.68, z, 0, n, danger)),
    sign(5.2, 1.9, 21.4, 5.15, 186.6, -1, 0, cogs, { px: 150 }),
    ...[153.6, 155.6, 159.8].map((z, i) => sign(1.55, 0.87, 9.23, 5.05, z, -1, 0, screenArt(['#14507a', '#8c2b2b', '#1c6a5a'][i]), { px: 160 })),
    sign(1.42, 2.7, 13, F + 1.45, 190.61, 0, -1, jobs, { px: 180 }),
    sign(1.42, 2.7, 15.6, F + 1.45, 190.61, 0, -1, portrait('HANNAH GRIGGS'), { px: 150 }),
    sign(1.42, 2.7, 18, F + 1.45, 190.61, 0, -1, portrait('JOHN GASS', true), { px: 150 }),
    // the five stages, in order
    sign(1.7, 0.36, 5, 5.95, 163.4, 0, -1, plate('#1f2b33', ['Engine Rooms \u2193'], 46)),
    sign(1.5, 0.36, 6.7, 4.9, 164.26, 0, 1, plate('#7c1f1a', ['1  Boilers'], 48)),
    sign(2.0, 0.36, -1, 5.75, 172.44, 0, -1, plate('#1f2b33', ['2  Steam engines'], 44)),
    sign(2.4, 0.36, -5.5, 5.3, 190.94, 0, -1, plate('#24462a', ['3  Hydraulic pumps'], 44)),
    sign(1.9, 0.36, 9.24, 6.15, 179.75, -1, 0, plate('#24462a', ['4  Accumulators'], 44)),
    sign(2.0, 0.36, 12.5, 6.35, 180.94, 0, -1, plate('#1f4a44', ['5  Drive engine'], 44)),
    sign(1.1, 0.24, 13, F + 0.9, 178.16, 0, 1, plate('#101112', ['The accumulators, weighing', '100 tons each'], 20), { px: 320 }),
    sign(1.5, 0.34, 12.5, 6.3, 181.36, 0, 1, plate('#106b43', ['\u2190 Way out'], 46)),
    sign(1.5, 0.34, 9.24, 4.9, 182.3, -1, 0, plate('#106b43', ['Way out \u2192'], 46)),
    sign(1.5, 0.34, -1, 5.75, 173.26, 0, 1, plate('#106b43', ['Way out'], 46)),
    sign(1.7, 0.34, 5, 5.95, 164.26, 0, 1, plate('#106b43', ['Shop and way out'], 40)),
  ]);
}

/** Load when nearEngine(player) first becomes true. update(t, player) animates, and hides the group when far off. */
export async function loadEngineInside({ loader }) {
  const gltf = await loader.loadAsync('./models/engine-in.glb');
  const tex = textures();
  const env = envMap();
  const basic = extra => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });
  const gloss = reflectivity => basic({ envMap: env, combine: THREE.AddOperation, reflectivity });
  const mats = { paint: basic(), enamel: gloss(0.2), iron: gloss(0.14), metal: gloss(0.6) };
  for (const [name, t] of Object.entries(tex)) {
    mats[name] = name === 'mesh' ? basic({ map: t, alphaTest: 0.4, side: THREE.DoubleSide }) : basic({ map: t });
    // glTF UVs run downwards
    t.flipY = false;
  }
  const baked = REAL && { pending: [] };
  const from = key => baked && { ...baked, key };
  if (baked) { // surface detail, and reflections blurred as the finish allows
    const made = { wbrick: 'brick', towerbrick_in: 'brick', ybrick: 'brick', flag: 'stone', plank: 'wood', timber: 'wood', chequer: 'metal', mesh: 'iron', paint: 'plaster', enamel: 'gloss', iron: 'iron', metal: 'metal' };
    for (const [name, m] of Object.entries(mats)) indoor(m, made[name], { lit: true, reflect: false });
  }
  const nodes = Object.fromEntries(['room', 'engine', 'wheel', 'rod', 'slide'].map(n => [n, gltf.scene.getObjectByName(n)]));

  const group = new THREE.Group();
  group.name = 'engine-inside';
  group.add(...build(nodes.room, mats, [0, 0, 0], false, from('room')), signs());
  const engines = ENGINE_Z.map((zc, i) => {
    const still = new THREE.Group().add(...build(nodes.engine, mats, [0, 0, zc], false, from('engine' + i)));
    still.position.z = zc;
    const wheel = new THREE.Group().add(...build(nodes.wheel, mats, [CX, CY, zc], true, from('')));
    wheel.position.set(CX, CY, zc);
    const sides = [[1, 0], [-1, Math.PI / 2]].map(([s, phase]) => {
      const at = [CX - ROD, CY, zc + s * SIDE];
      const slide = new THREE.Group().add(...build(nodes.slide, mats, at, false, from('')));
      const rod = new THREE.Group().add(...build(nodes.rod, mats, at, false, from('')));
      for (const o of [slide, rod]) o.position.set(...at);
      group.add(slide, rod);
      return { slide, rod, phase };
    });
    group.add(still, wheel);
    return { wheel, sides, offset: i * 1.1 };
  });

  // the bake only shades: colour stays the old lamp light's, and nothing gets more than a touch brighter
  whenBaked('engine', values => {
    const light = balancer(), lum = v => v[0] + v[1] + v[2];
    for (const { rec } of baked.pending) for (const r of rec) {
      r.raw = values[r.key]?.subarray(r.v * 3, r.v * 3 + 3);
      if (r.raw?.length !== 3) throw new Error('no baked light for ' + r.key);
      light.add(r.room, r.old, r.raw);
    }
    for (const { real, rec } of baked.pending) {
      for (const r of rec) {
        const shade = THREE.MathUtils.clamp(lum(light.mix(r.room, r.old, r.raw)) / Math.max(lum(r.old), 1e-6), 0.65, 1.05);
        const f = THREE.MathUtils.lerp(shade, 1, r.keep);
        for (let j = 0; j < 3; j++) real.array[r.at + j] = r.old[j] * f * r.base[j];
      }
      real.needsUpdate = true;
    }
  });
  function update(t, player) {
    if (player) group.visible = nearEngine(player);
    if (backdrop) backdrop.position.y = group.visible ? -20 : F + 1.5; // parked under the floor, out of the way
    if (!group.visible) return;
    const turn = t * RPM / 60 * Math.PI * 2;
    for (const e of engines) {
      e.wheel.rotation.z = turn + e.offset;
      for (const s of e.sides) {
        const a = turn + e.offset + s.phase, px = CX + CRANK * Math.cos(a), py = CRANK * Math.sin(a);
        const x = px - Math.sqrt(ROD * ROD - py * py); // the crosshead slides level with the crankshaft
        s.slide.position.x = s.rod.position.x = x;
        s.rod.rotation.z = Math.atan2(py, px - x);
      }
    }
  }
  update(0);
  return { group, update };
}

// ------------------------------------------------- the blue line -------------------------------------------------
// South Tower east door to the head of the steps: a 0.2 m band, 0.7 m rings, lettered bronze plaques.
const LINE = [[10.14, 44.9], [11.6, 45.4], [12.5, 46.9], [12.4, 48.9], [10.8, 49.8], [8.5, 50.2], [7, 52.2], [6.4, 57], [6.4, 62],
  [6.4, 140], [6.4, 147], [7.2, 152.6], [8.5, 156.2], [9.6, 156.5], [10.6, 156.5]];
// names, trades and years from the official list of the forty people commemorated
const PEOPLE = [['Henry J Collins', 'Fitter', '1896\u20131900'], ['Hannah Griggs', 'Cook', '1911\u20131915'], ['Charles W Benstead', 'Stoker', '1896\u20131901'],
  ['Alice L Bode', 'Junior Clerk', '1930s'], ['John Chalk', 'Rivet Boy', '1890\u20131894'], ['Andrew Dick', 'Blacksmith', '1890\u20131894'],
  ['Laura I Gass', 'Clerk Tracer', '1939'], ['Frederick Loton', 'Signalman', '1890s'], ['Alfred J Wheatley', 'Stonemason', '1890\u20131894'],
  ['Edward G S Knight', 'Painter', '1890s'], ['Oliver Dare', 'Holder Up', '1892'], ['Peter S Adams', 'Gateman', '1900s'],
  ['Joseph Hockey', 'Engine Driver', '1930s'], ['John Heaney', 'Rivetter', '1891\u20131893'], ['Alexander McCallum', 'Carpenter', '1890\u20131894'],
  ['Thomas Clucas', 'Liftman', '1890s'], ['Charles H C Thomas', 'Navvy', '1930s'], ['Matthew Kirkland', 'Plater', '1890\u20131894'],
  ['John Merker', 'Steam Crane Driver', '1890\u20131894'], ['Walter Hirons', 'Relief Man', '1902\u20131938'], ['George Tapper', 'Labourer', 'Around 1938'],
  ['Philip Sutor', 'Engineer', '1930s'], ['Edwin G Boyd', 'Head Watchman', '1897\u20131911'], ['Stanley Fletcher', 'Bridge Foreman', '1960s\u20131980s']];
const plaque = who => (g, w) => {
  const c = w / 2, ring = (r, t, col) => { g.strokeStyle = col; g.lineWidth = t; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); };
  const raised = (fn) => { g.save(); g.translate(2, 2); fn('#14100a'); g.restore(); fn('#c9ab72'); };
  g.fillStyle = '#453622'; g.fillRect(0, 0, w, w);
  raised(col => { ring(c * 0.93, 5, col); ring(c * 0.8, 2, col); });
  if (who) {
    const [name, job, years] = who, i = name.lastIndexOf(' ');
    raised(col => [[name.slice(0, i), 0.34, 0.095], [name.slice(i + 1), 0.47, 0.13], [job, 0.63, 0.085], [years, 0.75, 0.085]]
      .forEach(([t, y, s]) => words(g, t.toUpperCase(), c, w * y, w * s * (t.length > 13 ? 0.75 : 1), col, 700)));
  } else raised(col => {
    g.fillStyle = col;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(c + c * 0.36 * Math.cos(i * Math.PI / 4), c + c * 0.36 * Math.sin(i * Math.PI / 4), c * 0.26, c * 0.085, i * Math.PI / 4, 0, 7); g.fill(); }
    ring(c * 0.66, 4, col);
  });
};
function blueLine(material) {
  // centripetal, so uneven point spacing cannot make the line loop back on itself
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 2000;
  const L = curve.getLength(), Y = DECK + 0.022, R = 0.35, HW = 0.1;
  const rings = [];
  for (let s = 0.9; s < L - R; s += 2.6) rings.push(s);
  const flat = v => new THREE.Vector2(v.x, v.z); // x, and y for the map's z
  const at = s => [flat(curve.getPointAt(s / L)), flat(curve.getTangentAt(s / L))];
  const pos = [], tri = (...q) => q.forEach(([x, z]) => pos.push(x, Y, z));
  const cut = R - 0.012; // where the band's edge meets the ring
  let from = 0;
  for (const c of [...rings, L + cut]) {
    const to = c - cut, n = Math.ceil((to - from) / 0.35);
    let prev;
    for (let i = 0; i <= n && to > from; i++) {
      const [p, d] = at(from + (to - from) * i / n), side = [[p.x - d.y * HW, p.y + d.x * HW], [p.x + d.y * HW, p.y - d.x * HW]];
      if (prev) tri(prev[0], side[0], side[1], prev[0], side[1], prev[1]);
      prev = side;
    }
    from = c + cut;
  }
  for (const c of rings) {
    const [p] = at(c);
    for (let i = 0; i < 40; i++) {
      const P = (k, r) => [p.x + r * Math.cos(k / 40 * 2 * Math.PI), p.y + r * Math.sin(k / 40 * 2 * Math.PI)];
      tri(P(i, 0.235), P(i + 1, R), P(i, R), P(i, 0.235), P(i + 1, 0.235), P(i + 1, R));
    }
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  band.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3));
  const discs = atlas(rings.map((c, i) => {
    const [p, d] = at(c), m = sign(0.46, 0.46, 0, 0, 0, 0, 1, plaque(i % 2 ? null : PEOPLE[i / 2 % PEOPLE.length]), { px: 540 });
    m.geometry = new THREE.CircleGeometry(0.23, 40);
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-d.x, -d.y), 'XYZ'); // read while walking south along the line
    m.position.set(p.x, Y, p.y);
    return m;
  }));
  const lit = new THREE.MeshLambertMaterial({ map: discs.material.map });
  discs.material = lit;
  const line = new THREE.Group().add(new THREE.Mesh(band, material), discs);
  line.name = 'blueline';
  return line;
}

// ---------------------------------------------------- outside ----------------------------------------------------
export async function loadEngineOutside({ loader, mats }) {
  const gltf = await loader.loadAsync('./models/engine-out.glb');
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const tinted = (src, color, extra) => {
    const m = src.clone();
    m.userData = src.userData;
    m.onBeforeCompile = src.onBeforeCompile;
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.color.set(color);
    Object.assign(m, extra);
    return m;
  };
  const two = { side: THREE.DoubleSide };
  // London stock: yellow-grey-brown, 2.7 m to a repeat; the broad weathering comes from the brick material's own shader
  const stock = bricks('#83765b', 'rgba(150,142,122,0.4)', 36, 12, 0.13, 1024);
  stock.repeat.set(0.5, 0.5);
  stock.anisotropy = 4;
  const london = tinted(mats.brick, '#ffffff', { map: stock });
  const M = {
    brick: london, ...(mats.inside ?? { granite: mats.granite, portland: mats.portland, paving: mats.paving }), slate: mats.slate, steelBlue: mats.steelBlue,
    towerbrick: tinted(london, '#d2d0c6'), darkbrick: tinted(london, '#6a665e'), ybrick_out: tinted(london, '#fff0c8'),
    underbrick: tinted(london, '#c2b4a2', { emissive: new THREE.Color('#17120c') }),
    sett: tinted(mats.inside?.paving ?? mats.paving, '#8b8680'),
    iron: lambert('#1c1e20'), bark: lambert('#4a4038'), blue: lambert('#1d3a78'), cream: lambert('#cfc9ba'),
    pane: lambert('#2a3540', { emissive: new THREE.Color('#141a1f') }),
    curtain: lambert('#2c4a58', { envMap: mats.glazing.envMap, combine: THREE.MixOperation, reflectivity: 0.2 }), plate: lambert('#9a9d9c'),
    entryglass: lambert('#9fc0c8', { transparent: true, opacity: 0.16, depthWrite: false, ...two }),
    lampw: new THREE.MeshBasicMaterial({ color: '#ffe2ac' }),
    blueline: lambert('#6cc4ee', { emissive: new THREE.Color('#10303f'), side: THREE.DoubleSide }),
    bronze: lambert('#8a6a34'),
  };
  const group = new THREE.Group();
  group.name = 'engine-outside';
  const meshes = [];
  gltf.scene.traverse(o => o.isMesh && meshes.push(o));
  for (const o of meshes) {
    const m = M[o.material.name];
    if (!m) throw new Error('engine material ' + o.material.name);
    const mesh = new THREE.Mesh(toCreasedNormals(o.geometry, 0.7), m);
    mesh.matrixAutoUpdate = false;
    mesh.name = o.material.name;
    group.add(mesh);
  }
  backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3), new THREE.MeshBasicMaterial({ color: '#151210' }));
  backdrop.position.set(-9.35, F + 1.5, 157.2);
  backdrop.rotation.y = -Math.PI / 2;
  // white lettering and the hexagon mark across the entrance glazing
  group.add(backdrop, blueLine(mats.granite.isMeshStandardMaterial ? realPaint(M.blueline) : M.blueline), // worn like the other road paint
    sign(4.6, 0.55, -9.8, 6.3, 157, -1, 0, (g, w, h) => words(g, 'Engine Rooms & Shop', w / 2, h / 2, h * 0.72, '#fff', 700), { transparent: true }),
    sign(1.15, 1.15, -9.8, 7.2, 157, -1, 0, (g, w, h) => {
      g.fillStyle = '#fff'; g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(w / 2 + w * 0.49 * Math.cos(i * Math.PI / 3), h / 2 + h * 0.49 * Math.sin(i * Math.PI / 3));
      g.fill();
      words(g, 'TOWER', w / 2, h * 0.25, h * 0.14, '#16294a', 800);
      words(g, 'BRIDGE', w / 2, h * 0.77, h * 0.13, '#16294a', 800);
      g.fillStyle = '#16294a';
      for (const [dx, dy] of [[0, -0.11], [0.11, 0], [0, 0.11], [-0.11, 0]]) {
        const x = w * (0.5 + dx), y = h * (0.51 + dy), r = w * 0.065;
        g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.fill();
      }
    }, { transparent: true }),
  );
  return group;
}
