// Collision and floors inside the two main towers, matching tools/blender/interior.py. No three.js: the walk test runs it.
// Tower-local X is away from the bridge axis on the stair side, u runs towards the door/lift end.
import WINDOWS from './interior-windows.js';
import PLAN from './deck-plan.js';

const CX = 7.675, RI = 0.475, RO = 1.975, FLAT = 1.2, STRAIGHT = 3.45;
const RISERS = [20, 20, 20, 20]; // the leg stair; with the main stair's 126 that is 206
export const HALF_Y = 22.2;

// The main stair, halfway room to top room: the same numbers as tools/blender/interior.py.
const LEG = 4, MR = 19.8 / 126, MG = 0.27, MW = 0.65, HDOOR = [-4.5, -3];
const MSIDES = [[-1.5, 1, 1, 0, 0, -1, 3], [2.15, 1.65, 0, 1, 1, 0, 1.75], [1.5, 4.05, -1, 0, 0, 1, 3], [-2.15, 3.4, 0, -1, -1, 0, 1.75]];
const MCORNERS = [[-2.15, 1], [2.15, 1], [2.15, 4.05], [-2.15, 4.05]];
export function mainFlights() {
  let y = HALF_Y;
  return Array.from({ length: 14 }, (_, i) => {
    const [cx, cu, tx, tu, ox, ou, L] = MSIDES[i % 4], n = i % 2 ? 6 : 12, f = { i, cx, cu, t: [tx, tu], o: [ox, ou], L, n, y0: y, flat: L - (n - 1) * MG };
    y += n * MR;
    return f;
  });
}

export function flight(i) {
  const r = 3.3 / RISERS[i], d = i % 2 ? 1 : -1, us = i % 2 ? -2.925 : 0.525;
  return { y0: 9 + 3.3 * i, r, d, e: -d, us, ue: us + d * STRAIGHT };
}

// The centre line of the stair from its foot, as [X, u, y]: what the walk tests follow.
export function stairRoute() {
  const R = (RI + RO) / 2, route = [];
  for (let i = 0; i < LEG; i++) {
    const f = flight(i), X = CX + f.e * R, y1 = f.y0 + 7 * f.r;
    route.push([X, f.us, f.y0], [X, f.us + f.d * FLAT, f.y0], [X, f.ue, y1]);
    for (let k = 1; k <= 12; k++) route.push([CX + f.e * R * Math.cos(Math.PI * k / 12), f.ue + f.d * R * Math.sin(Math.PI * k / 12), y1 + (3.3 - 7 * f.r) * k / 12]);
  }
  // across the head of the leg stair, through the door and over the halfway room to the foot of the main stair
  for (const [X, u] of [[8.9, -1], [8.9, -3.75], [4.6, -3.75], [3.4, -1], [-2.15, -0.6], [-2.15, 1]]) route.push([X, u, HALF_Y]);
  for (const f of mainFlights()) {
    const y1 = f.y0 + f.n * MR, a = Math.max(0, f.flat - MG), [kx, ku] = MCORNERS[(f.i + 1) % 4];
    route.push([f.cx, f.cu, f.y0], [f.cx + f.t[0] * a, f.cu + f.t[1] * a, f.y0], [f.cx + f.t[0] * f.L, f.cu + f.t[1] * f.L, y1], [kx, ku, y1]);
  }
  route.push([3.7, 4.05, 42]);
  return route;
}

// One call per tower. api: { t: {s, a, z}, floors, walls, interact, windows, doors, box, floor, volume } as in level.js.
export function addInteriorLevel({ t, floors, walls, interact, windows, doors, box, floor, volume }) {
  const { s, a } = t, x = X => s * X, z = u => t.z + a * u;
  const solid = (X0, X1, y0, y1, u0, u1) => box(x(X0), x(X1), y0, y1, z(u0), z(u1), null);
  const fl = (X0, X1, u0, u1, y, y2) => floor(x(X0), x(X1), z(u0), z(u1), y, y2);
  const wall = (X0, u0, X1, u1, y0, y1) => walls.push([x(X0), z(u0), x(X1), z(u1), y0, y1, 0.02, 'inside']);
  // a handrail only stops someone standing at its own level, not someone on the flight underneath
  const rail = (X0, u0, X1, u1, y) => wall(X0, u0, X1, u1, y + 0.95, y + 1.05);

  // ---- stair ----
  fl(5.7, 9.65, -4.9, 4.9, 9);
  for (let i = 0; i < LEG; i++) {
    const { y0, r, d, e, us, ue } = flight(i), X0 = CX + e * RI, X1 = CX + e * RO;
    fl(X0, X1, us, us + d * FLAT, y0);
    fl(X0, X1, us + d * FLAT, ue, y0, y0 + 7 * r);
    wall(CX + e * (RO - 0.17), us, CX + e * (RO - 0.17), ue, y0 - 0.4, y0 + 7 * r + 1.1); // outer handrail
    // the winder: height follows the angle round its centre
    const y1 = y0 + 7 * r, rise = 3.3 - 7 * r;
    const ex = [x(CX - RO), x(CX + RO)], ez = [z(ue), z(ue + d * RO)];
    floors.push({
      x0: Math.min(...ex), x1: Math.max(...ex), z0: Math.min(...ez), z1: Math.max(...ez), y: y1,
      at(px, pz) {
        const dX = s * px - CX, du = a * (pz - t.z) - ue, rad = Math.hypot(dX, du), th = Math.atan2(d * du, e * dX);
        return rad < 0.4 || rad > 2.05 || th < -0.02 ? null : y1 + rise * Math.max(0, th) / Math.PI;
      },
    });
    for (const rad of [RI, RO - 0.17]) for (let k = 0; k < 12; k++) {
      const p = j => [CX + e * rad * Math.cos(Math.PI * j / 12), ue + d * rad * Math.sin(Math.PI * j / 12)];
      wall(...p(k), ...p(k + 1), y1 + rise * k / 12 - 0.4, y1 + rise * (k + 1) / 12 + 1.1);
    }
  }
  // balustrades either side of the leg's well
  for (const X of [CX - RI, CX + RI]) wall(X, -2.925, X, 0.525, 9, HALF_Y - 0.5);
  wall(CX - RI, 0.525, CX + RI, 0.525, 9, 11);
  solid(5.7, 7.2, 9, 11.5, -2.08, -2.0); // panelled partition under the first flight
  fl(5.7, 9.65, -4.9, 0.525, HALF_Y);
  rail(5.7, 0.49, CX + RI, 0.49, HALF_Y);
  for (const u of [-2.925, 0.525]) solid(CX - 0.085, CX + 0.085, HALF_Y, 28, u - 0.085, u + 0.085); // the leg's posts
  wall(5.7, HDOOR[0] - 0.03, 6.85, HDOOR[0] - 0.03, HALF_Y, HALF_Y + 2.45); // the open door

  // ---- main stair ----
  for (const f of mainFlights()) {
    const y1 = f.y0 + f.n * MR, ramp = q => f.y0 + MR * Math.min(f.n, Math.max(0, (q - f.flat + MG) / MG));
    const P = (q, off) => [f.cx + f.t[0] * q + f.o[0] * off, f.cu + f.t[1] * q + f.o[1] * off];
    const [X0, u0] = P(0, -MW), [X1, u1] = P(f.L, MW);
    floors.push({
      x0: Math.min(x(X0), x(X1)), x1: Math.max(x(X0), x(X1)), z0: Math.min(z(u0), z(u1)), z1: Math.max(z(u0), z(u1)), y: f.y0,
      at: (px, pz) => ramp((s * px - f.cx) * f.t[0] + (a * (pz - t.z) - f.cu) * f.t[1]),
    });
    const base = f.i < 2 ? HALF_Y : null; // panelled in to the floor under the first two flights
    for (const off of [-MW, MW]) for (let k = 0; k < 4; k++) {
      const q = f.L * k / 4, q1 = f.L * (k + 1) / 4;
      wall(...P(q, off), ...P(q1, off), base ?? ramp(q) - 0.4, ramp(q1) + 1.1);
    }
    const [kx, ku] = MCORNERS[(f.i + 1) % 4], sx = Math.sign(kx), su = ku > 2 ? 1 : -1, ex = kx + sx * MW, eu = ku + su * MW;
    fl(kx - MW, kx + MW, ku - MW, ku + MW, y1);
    wall(kx - sx * MW, eu, ex, eu, base ?? y1 - 0.4, y1 + 1.1);
    if (f.i < 13) wall(ex, ku - su * MW, ex, eu, base ?? y1 - 0.4, y1 + 1.1);
    else wall(kx - sx * MW, ku - su * MW, kx - sx * MW, eu, y1 - 0.4, y1 + 1.1);
  }
  wall(-2.8, 0.29, 2.8, 0.29, 29.8, 41.5); // the partition above the halfway ceiling
  wall(1.5, 3.4, 2.8, 3.4, HALF_Y, 24.8); // the end of the boxing under the second flight
  solid(2.69, 2.83, 42, 43.2, 3.37, 3.51); // the top newel
  // the two posts under the -X landings
  for (const u of [0.42, 4.59]) solid(-2.76, -2.62, HALF_Y, 26, u - 0.07, u + 0.07);
  // the newels at the inner corner of every landing, and the pair at the foot
  const newel = (X, u, y) => solid(X - 0.065, X + 0.065, y - 0.25, y + 1.1, u - 0.065, u + 0.065);
  for (const u of [0.39, 1.61]) newel(-1.5, u, HALF_Y);
  for (const f of mainFlights()) {
    const [kx, ku] = MCORNERS[(f.i + 1) % 4];
    newel(kx - Math.sign(kx) * (MW - 0.04), ku - (ku > 2 ? 1 : -1) * (MW - 0.04), f.y0 + f.n * MR);
  }

  // ---- lift: ground to top ----
  solid(5.7, 7.65, 9, 41.5, 3.5, 4.9);
  solid(5.6, 7.65, 41.5, 45, 3.5, 4.9);
  // the South lift also stops at the halfway floor: up, up, then down to the foot
  const south = t.z > 0, door = { 9: 8.3, 22.2: 4.7, 42: 4.9 };
  for (const [y, to] of south ? [[9, HALF_Y], [HALF_Y, 42], [42, 9]] : [[9, 42], [42, 9]]) {
    interact.push({ x: x(door[to]), y: to, z: z(4.2), at: { x: x(door[y]), y, z: z(4.2) }, up: to > y, yaw: to === 9 ? (a > 0 ? 0 : Math.PI) : s > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  doors.push(volume(x(7.6), x(7.72), 9, 11.45, z(3.52), z(4.88)), volume(x(5.55), x(5.65), 42, 44.45, z(3.52), z(4.88)));
  if (south) doors.push(volume(x(5.3), x(5.4), HALF_Y, HALF_Y + 2.45, z(3.52), z(4.88)));

  // ---- halfway room: end walls, the door from the leg, the toilet enclosure ----
  solid(5.35, 5.7, 18, HALF_Y, -4.9, 4.9);
  solid(5.35, 5.7, HALF_Y + 2.5, 29.8, -4.9, 4.9);
  solid(5.35, 5.7, HALF_Y, HALF_Y + 2.5, -4.9, HDOOR[0]);
  solid(5.35, 5.7, HALF_Y, HALF_Y + 2.5, HDOOR[1], 4.9);
  solid(-5.55, -5.35, 18, 29.8, -4.9, 4.9);
  solid(2.85, 3.95, HALF_Y, HALF_Y + 3, 3.5, 4.9);
  doors.push(volume(x(5.3), x(5.75), HALF_Y, HALF_Y + 2.5, z(HDOOR[0]), z(HDOOR[1])));
  fl(-5.35, 5.7, -4.9, 4.9, HALF_Y);

  // the ticket office feature wall (interior.js) stands just off the tower face
  if (t.name === 'north') {
    // the feature wall, the blue columns and the two queue lanes with their notices
    const o = PLAN.office, [x0, z0, , z1] = o.counter;
    walls.push([-10.24, o.z - 2.1, -10.24, o.z + 3.1, 9, 12.5, 0.02, 'office']);
    for (const [x, z] of PLAN.columns) walls.push([x, z - 0.01, x, z + 0.01, 9, 13, 0.18, 'office']);
    for (const z of [z0 - 0.15, z1 + 0.15]) walls.push([x0 - 2.25, z, x0 - 0.1, z, 9, 10.1, 0.02, 'office'], [x0 - 2.25, z - 0.26, x0 - 2.25, z + 0.26, 9, 10.8, 0.02, 'office']);
  }

  // window sills and reveals stand a little proud of the walls: keep shoulders off them
  for (const u of [-4.72, 4.72]) wall(-5.35, u, 5.35, u, HALF_Y, HALF_Y + 2.4);

  // ---- halfway room furniture (against the mid-span window wall) ----
  const stand = (X0, X1, u0, u1, y = HALF_Y) => solid(X0, X1, y, y + 1.2, u0, u1);
  for (const k of [-1, 1]) stand(Math.min(k * 2.7, k * 4.2), Math.max(k * 2.7, k * 4.2), -4.9, -4.22); // the arch's feet
  if (south) {
    stand(-2.4, 2.4, -4.9, -3.1);       // cabinet
    stand(-0.4, 0.4, -3.4, -2.4);   // lamp post
    stand(4.9, 5.1, -2.15, -1.35);      // arrow sign
    stand(5.1, 5.35, -2.85, -2.1);      // timber screen
    stand(-5.35, -5.1, -3.3, -2.75);    // extinguishers
    stand(-4.75, -4.05, 1.65, 1.75);    // the cat
  } else {
    stand(4.05, 5.35, -1.55, -0.35);    // diver
    stand(4.52, 5.35, -2.75, -1.4);      // cabinet
  }
  solid(5.7, 7.66, HALF_Y, HALF_Y + 2.45, -2.57, 0.45); // Site Office screen

  // ---- top room: floor round the stair well, its rails, the cream walls and vestibules ----
  fl(-5.8, 5.8, -4.9, 0.35, 42);
  fl(-5.6, -2.8, 0.35, 4.9, 42);
  fl(2.8, 5.6, 0.35, 4.9, 42);
  fl(-2.8, 2.8, 4.7, 4.9, 42);
  rail(-2.8, 0.35, 2.8, 0.35, 42);
  rail(-2.8, 0.35, -2.8, 4.7, 42);
  rail(-2.8, 4.7, 2.8, 4.7, 42);
  rail(2.8, 0.35, 2.8, 3.4, 42);
  for (const k of [-1, 1]) {
    const box2 = (X0, X1, u0, u1) => solid(Math.min(k * X0, k * X1), Math.max(k * X0, k * X1), 42, 44.7, u0, u1);
    fl(Math.min(k * 5.6, k * 9.1), Math.max(k * 5.6, k * 9.1), -4.9, -2.7, 42);
    box2(5.6, 5.8, -4.9, -4.4);
    box2(5.6, 5.8, -2.9, k > 0 ? 3.5 : 4.9);
    box2(5.8, 9.3, -2.7, -2.5);
    box2(9.1, 9.3, -4.9, -2.7);
    // walkway doorway jambs and the cantilever node's foot
    box2(5.655, 5.875, -5.2, -4.78);
    box2(8.925, 9.145, -5.2, -4.78);
    stand(k * 5.25 - 0.15, k * 5.25 + 0.15, -1.75, 0.1, 42);
  }
  stand(5.1, 5.4, 1.9, 3.5, 42);          // the node's sloping far arm, below head height
  stand(-5.6, -5.3, -0.65, 4.45, 42);     // curtain
  wall(-5.35, -4.45, 5.35, -4.45, 42, 44.7); // braces on the mid-span wall
  stand(0.7, 2.6, -0.2, 0.25, 42);       // benches, stools, the north screen
  stand(-5.35, -4.5, 2.1, 2.6, 42);
  for (const [X, u] of [[-4.9, 0.9], [4.9, 1.6], [-2, -4.3], [2, -4.3]]) stand(X - 0.2, X + 0.2, u - 0.2, u + 0.2, 42);
  if (!south) stand(-0.95, 0.95, -4.35, -4.14, 42);
  wall(-5.6, 4.72, 5.6, 4.72, 42, 44.7); // picture frames and plaques on the land wall

  for (const [room, X0, X1, y0, y1, u0, u1] of WINDOWS) {
    if (room.endsWith('N') && t.name !== 'north' || room.endsWith('S') && t.name !== 'south') continue;
    const v = volume(x(X0), x(X1), y0, y1, z(u0), z(u1));
    windows.push({ kind: room, u: z(u0) - t.z, t, ...v });
  }
}
