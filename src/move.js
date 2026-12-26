// Player movement and collision. No three.js or DOM, so scripts/walk-test.mjs runs the same code.
// Feet may only go where there is floor within a small step, so there is no way to fall.
export const RADIUS = 0.3, EYE = 1.65, WALK = 2.4, BRISK = 5;
const STEP = 0.45;

export function floorAt(world, x, z, y) {
  let best = null;
  for (const f of world.floors) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    const h = f.at ? f.at(x, z) : f.y2 === undefined ? f.y : f.y + (f.y2 - f.y) * (z - f.z0) / (f.z1 - f.z0); // at(): curved stair winders
    if (h === null) continue;
    if (h <= y + STEP && h >= y - STEP && (best === null || h > best)) best = h;
  }
  return best;
}

// Walls are thick line segments [x0, z0, x1, z1, y0, y1, half], so curved edges are exact and slide smoothly.
function pushOut(world, x, z, y) {
  for (let pass = 0, moved = true; moved && pass < 3; pass++) {
    moved = false;
    for (const [x0, z0, x1, z1, y0, y1, h] of world.walls) {
      const r = RADIUS + h;
      // bounding box first: there are a few hundred walls
      if ((x < x0 - r && x < x1 - r) || (x > x0 + r && x > x1 + r) || (z < z0 - r && z < z1 - r) || (z > z0 + r && z > z1 + r)) continue;
      if (y1 <= y + 0.35 || y0 >= y + 1.8) continue;
      const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
      const ex = x - x0 - t * dx, ez = z - z0 - t * dz, d = Math.hypot(ex, ez);
      if (d < r - 1e-9 && d > 1e-6) { x += ex / d * (r - d); z += ez / d * (r - d); moved = true; }
    }
  }
  return [x, z];
}

export function blocked(world, x, z, y) {
  const [px, pz] = pushOut(world, x, z, y);
  if (Math.hypot(px - x, pz - z) > 2e-3) return true;
  for (const s of world.solids)
    if (x > s[0] - RADIUS && x < s[3] + RADIUS && z > s[2] - RADIUS && z < s[5] + RADIUS && s[4] > y + 0.35 && s[1] < y + 1.8)
      return true;
  return false;
}

function tryStep(world, p, x, z) {
  [x, z] = pushOut(world, x, z, p.y);
  const h = floorAt(world, x, z, p.y);
  // blocked() is tested at the new height, so climbing never ends up inside something overhead
  if (h !== null && !blocked(world, x, z, h)) { p.x = x; p.z = z; p.y = h; }
}

// Move p = {x,y,z} (y = feet) by (dx,dz). Axes are tried separately so walls slide instead of snag.
export function move(world, p, dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
  for (let i = 0; i < n; i++) {
    tryStep(world, p, p.x + dx / n, p.z);
    tryStep(world, p, p.x, p.z + dz / n);
  }
}
