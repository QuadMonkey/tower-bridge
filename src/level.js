// Bridge layout in metres: x = right facing north, z = south along the axis, y = 0 at high water.
// Collision (solids, walls, floors) and the plain boxes drawn by scene.js come from here.
// The road level is drawn from models/deck.glb (deck.js); its collision is built here from deck-plan.js.
import PLAN from './deck-plan.js';
import { addInteriorLevel } from './interior-level.js';
import { addEngineLevel } from './engine.js';
import { addChainsLevel } from './chains.js';
export const DECK = 9, WALK_Y = 42, TOWER_Z = 41.5, HALF_D = 5.3, HALF_W = 10, ABUT_Z = 139, END_N = -190, END_S = 195;
export const WALK_X = 7.4, WALK_HALF = 1.525, GLASS = 5.75, FLIGHT = 3.3, FLIGHTS = 10, RUN = 3.1, MID = 7.675;

// Per tower: z centre, which side the stair leg is on (s), and which end (a) holds the door and lift.
export const TOWERS = [
  { z: -TOWER_Z, s: -1, a: -1, mid: 4, name: 'north' },
  { z: TOWER_Z, s: 1, a: 1, mid: 6, name: 'south' },
];
// In a tower, u runs along z towards end a.
export const tz = (t, u) => t.z + t.a * u;

export function buildLevel() {
  const solids = [], floors = [], boxes = [], interact = [], walls = [];
  // Painted windows and the doorways/doors they must not cover (walk-test.mjs checks); scene.js draws the windows.
  const windows = [], doors = [];
  const volume = (x0, x1, y0, y1, z0, z1) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const span = (a, b) => [Math.min(a, b), Math.max(a, b)];
  // box: draw and/or collide. mat null = collision only.
  const box = (x0, x1, y0, y1, z0, z1, mat, solid = true) => {
    [x0, x1] = span(x0, x1); [z0, z1] = span(z0, z1);
    if (mat) boxes.push({ x0, x1, y0, y1, z0, z1, mat });
    if (solid) solids.push([x0, y0, z0, x1, y1, z1]);
  };
  const floor = (x0, x1, z0, z1, y, y2) => {
    [x0, x1] = span(x0, x1);
    floors.push({ x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), y: z0 <= z1 ? y : (y2 ?? y), y2: y2 === undefined ? undefined : z0 <= z1 ? y2 : y });
  };
  // Mirror helper for things on both sides of the road.
  const both = fn => { fn(-1); fn(1); };

  // ---- road level: everything here is drawn by deck.js; walls stop the player on the drawn faces ----
  // A wall is a line segment [x0, z0, x1, z1, y0, y1, half thickness, kind]; a post is one with no length.
  const line = (pts, h, kind, y1 = DECK + 1.2) => { for (let i = 1; i < pts.length; i++) walls.push([...pts[i - 1], ...pts[i], DECK, y1, h, kind]); };
  const post = (x, z, r, kind) => line([[x, z], [x, z]], r, kind);
  const inner = PLAN.parapetX - 0.15, basc = PLAN.bascX - 0.15, [abut0, abut1] = PLAN.abutment, [northEnd, southEnd] = PLAN.barriers;

  floor(-9.7, 9.7, END_N, END_S, DECK);
  PLAN.piers.forEach((pier, i) => {
    const e = i ? 1 : -1;
    floor(-22.8, 22.8, e * 30, e * 52.5, DECK);
    pier.paths.forEach((path, side) => {
      line(path, 0.06, 'parapet'); // 0.06: the coping oversails the wall face
      // side span and bascule parapets meet the two ends of the pier's curve
      const k = side ? 1 : -1, ends = [path[0][1], path.at(-1)[1]].sort((p, q) => Math.abs(p) - Math.abs(q));
      line([[k * inner, ends[1] - e * 0.2], [k * inner, e * abut0]], 0, 'parapet'); // 0.2: round the end posts
      line([[k * basc, ends[0] + e * 0.2], [k * basc, 0]], 0, 'parapet');
      post(k * PLAN.bascX, ends[0], 0.22, 'parapet'); // the end post
    });
  });
  const ax = PLAN.approachX - 0.14;
  // cheeks of the stairs-head gap, so nobody gets round to the outside of the parapet
  PLAN.stairGap.forEach((z, i) => line([[ax, z + (i ? -0.1 : 0.1)], [9.9, z + (i ? -0.1 : 0.1)]], 0, 'parapet')); // clear of the end piers
  for (const e of [-1, 1]) for (const k of [-1, 1]) {
    // the south-east parapet is broken at the head of the Engine Rooms stairs
    const end = e < 0 ? -northEnd : southEnd;
    for (const [a, b] of e > 0 && k > 0 ? [[abut1, PLAN.stairGap[0]], [PLAN.stairGap[1], end]] : [[abut1, end]])
      line([[k * ax, e * a], [k * ax, e * b]], 0, 'parapet');
    // kerb guard rail: side span and bascule, curving in to the arch at each tower face
    const [out, ins] = PLAN.kerbCurves.map(c => c.map(([x, z]) => [k * x, e * z]));
    line([[k * PLAN.kerbX, e * abut0], ...out], 0.05, 'rail');
    line([...ins, [k * PLAN.bascKerbX, 0]], 0.05, 'rail');
  }
  // pylons and lamp standards oversail the approach parapet line
  for (const d of PLAN.stations.slice(0, -1)) for (const e of [-1, 1]) for (const k of [-1, 1])
    line([[k * PLAN.approachX, e * (d - 0.2)], [k * PLAN.approachX, e * (d + 0.2)]], 0.3, 'lamp');
  for (const z of PLAN.barriers) line([[-9.6, z], [9.6, z]], 0.05, 'barrier');

  // ticket office: the drum wall with its doorway, queue rails, counter
  const o = PLAN.office, rim = (a, r = o.r) => [o.x - r * Math.cos(a * Math.PI / 180), o.z + r * Math.sin(a * Math.PI / 180)];
  const end = Math.acos((-10 - o.x) / -o.r) * 180 / Math.PI;
  for (const [a0, a1] of [[-end, o.door[0]], [o.door[1], end]]) {
    const n = Math.ceil((a1 - a0) / 6);
    line(Array.from({ length: n + 1 }, (_, i) => rim(a0 + (a1 - a0) * i / n)), 0.06, 'office', DECK + 4.1);
  }
  for (const a of [o.door[0] - 1, o.door[1] + 1]) line([rim(a), rim(a, o.queue)], 0.03, 'office');
  // the door leaves slid back just inside the glass
  for (const [a0, a1] of [[o.door[0] - 10, o.door[0] - 0.3], [o.door[1] + 0.3, o.door[1] + 10]]) line([0, 0.5, 1].map(t => rim(a0 + (a1 - a0) * t, o.r - 0.2)), 0.08, 'office', DECK + 2.8);
  const [cx0, cz0, cx1, cz1] = o.counter;
  box(cx0 - 0.08, cx1 + 0.08, DECK, DECK + 1.1, cz0 - 0.08, cz1 + 0.08, null);
  post(...PLAN.flagpole, 0.1, 'office');

  for (const pts of PLAN.cabins) line([...pts, pts[0]], 0.1, 'cabin', DECK + 3);
  for (const pts of [...PLAN.fences, ...PLAN.gates]) line(pts, 0.07, 'fence');
  for (const [x, z] of PLAN.masts) post(x, z, 0.3, 'mast');
  for (const [x, z] of PLAN.lamps) post(x, z, 0.1, 'lamp');
  for (const [x, z] of PLAN.signals) post(x, z, 0.1, 'signal');
  for (const [x, z] of PLAN.bins) line([[x, z - 0.2], [x, z + 0.2]], 0.27, 'bin');
  for (const k of [-1, 1]) for (const e of [-1, 1]) line([-1, 1].map(d => [k * PLAN.parapetX, e * (PLAN.arms + d)]), 0.27, 'arms');
  // land ties: the chain comes below head height on to its landing block (chains.py tie())
  for (const k of [-1, 1]) for (const e of [-1, 1]) line([[k * 8.85, e * 162.8], [k * 8.85, e * 167.0]], 0.4, 'tie');

  // ---- main towers ----
  for (const t of TOWERS) {
    const { s, a } = t, z = u => tz(t, u);
    const wall = (x0, x1, y0, y1, u0, u1, mat = null) => box(x0, x1, y0, y1, z(u0), z(u1), mat);
    const fl = (x0, x1, u0, u1, y, y2) => floor(x0, x1, z(u0), z(u1), y, y2);

    // outer side walls; the stair side has a door at end a. Collision only: the outside is models/tower.glb.
    // 0.15 proud of the wall face: the drawn plinth and door surrounds
    wall(-s * 9.65, -s * 10.15, DECK, 47, -HALF_D, HALF_D);
    wall(s * 9.65, s * 10.15, DECK, 47, -HALF_D, 2.7);
    wall(s * 9.65, s * 10.15, DECK, 47, 4.1, HALF_D);
    wall(s * 9.65, s * 10, DECK + 2.6, 47, 2.7, 4.1);
    doors.push(volume(s * 9.6, s * 10, DECK, DECK + 2.6, z(2.7), z(4.1)), volume(-s * 10, -s * 10.08, DECK, DECK + 2.6, z(2.7), z(4.1)));

    // end faces (drawn as arched shells in scene.js)
    for (const [u0, u1] of [[HALF_D - 0.4, HALF_D], [-HALF_D, -HALF_D + 0.4]]) {
      for (const k of [-1, 1]) wall(k * 5.35, k * HALF_W, DECK, WALK_Y, u0, u1);
      wall(-5.35, 5.35, 18, WALK_Y, u0, u1);
    }
    const toCentre = [-HALF_D, -HALF_D + 0.4], away = [HALF_D - 0.4, HALF_D];
    wall(-10, 10, WALK_Y, 47, ...away);
    wall(-WALK_X + WALK_HALF, WALK_X - WALK_HALF, WALK_Y, 47, ...toCentre);
    for (const k of [-1, 1]) wall(k * (WALK_X + WALK_HALF), k * 10, WALK_Y, 47, ...toCentre);
    for (const k of [-1, 1]) wall(k * (WALK_X - WALK_HALF), k * (WALK_X + WALK_HALF), 44.75, 47, ...toCentre);
    // inner arch walls; the stair side has the doorway into the halfway room
    // drawn stone stops short of the modelled facade below the arch crown
    wall(-s * 5.35, -s * 5.7, DECK, 18, -HALF_D, HALF_D);
    wall(s * 5.35, s * 5.7, DECK, 18, -HALF_D, HALF_D);
    for (const k of [-1, 1]) doors.push(volume(k * (WALK_X - WALK_HALF), k * (WALK_X + WALK_HALF), WALK_Y, 44.75, z(-4.9), z(-4.8)));
    // corner turrets: only the arc outside the tower walls. Inner-face turrets leave room for the walkway ends;
    // outer ones stop at |u| 4.1 so the side door stays clear.
    const tu = PLAN.turret, arc = Array.from({ length: 13 }, (_, i) => (-68 + i * 20.5) * Math.PI / 180);
    for (const k of [-1, 1]) for (const e of [-1, 1]) {
      const inner = e * a * t.z < 0;
      const pts = arc.map(q => [tu.x + tu.r * Math.cos(q), tu.z + tu.r * Math.sin(q)])
        .map(([x, u]) => [k * x, z(e * (inner || x < HALF_W || k !== s ? u : Math.max(u, 3.9)))]); // the side door stays clear
      for (let i = 1; i < pts.length; i++)
        for (const [y0, y1] of inner ? [[DECK, 41.5], [45.6, 58]] : [[DECK, 58]]) walls.push([...pts[i - 1], ...pts[i], y0, y1, 0, 'turret']);
      // porch of the little door in each road face (tower.py porch), proud of the turret
      walls.push([k * 7.78, z(e * 7.0), k * 9.12, z(e * 7.0), DECK, DECK + 3, 0.1, 'turret']);
      // gabled shield pilasters hard against the arch (model: |x| 6.0..7.5, 0.6 proud)
      wall(k * 6.0, k * 7.55, DECK, DECK + 8, e * HALF_D, e * 5.9);
    }

    // stair, rooms, lift and their windows (tools/blender/interior.py)
    addInteriorLevel({ t, floors, walls, interact, windows, doors, box, floor, volume });
  }

  // ---- high walkways ----
  const H = WALK_HALF;
  for (const k of [-1, 1]) floor(k * (WALK_X - H), k * (WALK_X + H), -36.7, 36.7, WALK_Y);
  const Z = TOWER_Z - HALF_D; // walkway ends at the tower faces
  // Drawn by walkway.js from walkway.glb. Collision only here: walls in front of the heaters, then the furniture.
  // r: the east walkway is the west one turned half round.
  both(k => {
    const c = k * WALK_X, r = -k, side = (sd, u, z0, z1) => box(c + r * sd * u, c + r * sd * (H + 0.25), WALK_Y, 45, r * z0, r * z1, null);
    for (const sd of [-1, 1]) {
      side(sd, 1.395, -Z, Z);
      side(sd, 1.245, -6.8, 6.8); // handrail beside the glass
    }
    for (const [z, sd] of [[-28, -1], [-20.5, 1], [-12.5, -1], [12.5, 1], [20.5, -1], [28, 1]]) side(sd, 1.075, z - 1.2, z + 1.2); // displays
    for (const [z, sd] of [[-31.5, 1], [-24.5, 1], [-16.5, -1], [16.5, 1], [24.5, -1], [31.5, -1]]) side(sd, 0.975, z - 0.75, z + 0.75); // benches
  });

  addChainsLevel({ box, line, post, both });
  addEngineLevel({ box, floor, walls });
  return { solids, floors, boxes, interact, windows, doors, walls };
}
