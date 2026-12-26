// Displays inside the towers: our own drawings and wording, made on canvas. No photographs, logos or recognisable people.
import * as THREE from 'three';
import { canvasTexture, rnd } from './textures.js';

function art(w, h, draw, extra) {
  const map = canvasTexture(w, draw, h);
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map, fog: false, side: THREE.DoubleSide, ...extra });
}

const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const words = (g, text, x, y, size, colour, { font = 'system-ui, sans-serif', weight = 600, align = 'center', max } = {}) => {
  g.fillStyle = colour; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y, max);
};
const grain = (g, w, h, n, a) => { for (let i = 0; i < n; i++) rect(g, `rgba(${rnd() > 0.5 ? '255,250,235' : '40,25,10'},${a * rnd()})`, rnd() * w, rnd() * h, 2, 2); };

// An elevation of one tower in line work, standing on y = base, h tall.
function elevation(g, cx, base, h, ink, lw = 2) {
  const w = h * 0.36, X = k => cx + k * w, Y = k => base - k * h;
  g.strokeStyle = ink; g.lineWidth = lw;
  const box = (a, b, c, d) => g.strokeRect(X(a), Y(d), (b - a) * w, (d - c) * h);
  const arch = (k, y0, y1, hw) => { g.beginPath(); g.moveTo(X(k - hw), Y(y0)); g.lineTo(X(k - hw), Y(y1)); g.quadraticCurveTo(X(k - hw), Y(y1 + hw * w / h), X(k), Y(y1 + 1.5 * hw * w / h)); g.quadraticCurveTo(X(k + hw), Y(y1 + hw * w / h), X(k + hw), Y(y1)); g.lineTo(X(k + hw), Y(y0)); g.stroke(); };
  box(-0.36, 0.36, 0, 0.7);
  arch(0, 0, 0.09, 0.22);
  for (const s of [-1, 1]) {
    box(s * 0.5 - 0.13, s * 0.5 + 0.13, 0, 0.74);
    line(g, ink, lw, [[X(s * 0.5 - 0.15), Y(0.74)], [X(s * 0.5), Y(0.9)], [X(s * 0.5 + 0.15), Y(0.74)]]);
    line(g, ink, lw, [[X(s * 0.5), Y(0.9)], [X(s * 0.5), Y(0.94)]]);
    for (let y = 0.1; y < 0.72; y += 0.09) line(g, ink, lw * 0.6, [[X(s * 0.5 - 0.13), Y(y)], [X(s * 0.5 + 0.13), Y(y)]]);
  }
  for (const y of [0.2, 0.3, 0.42, 0.56, 0.68]) line(g, ink, lw, [[X(-0.36), Y(y)], [X(0.36), Y(y)]]);
  for (const [y0, n] of [[0.22, 3], [0.33, 3], [0.46, 3], [0.59, 4]]) for (let i = 0; i < n; i++) arch((i - (n - 1) / 2) * 0.17, y0, y0 + 0.055, 0.045);
  line(g, ink, lw, [[X(-0.34), Y(0.7)], [X(-0.07), Y(0.92)], [X(0.07), Y(0.92)], [X(0.34), Y(0.7)]]);
  line(g, ink, lw, [[X(0), Y(0.92)], [X(0), Y(1)]]);
  for (const s of [-1, 1]) arch(s * 0.16, 0.71, 0.76, 0.06);
}

// Soft sepia "enlarged photographs" for the window blinds: our own drawn crowds and works, not copies of any photo.
const tone = (v, a = 1) => `rgba(${v + 14 | 0},${v | 0},${v * 0.8 | 0},${a})`;

function person(g, x, y, s, v) {
  // a soft-focus figure: head, hat and shoulders in tone only, no features
  const oval = (c, cx, cy, rx, ry, a0 = 0, a1 = 7) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx * s, ry * s, 0, a0, a1); g.fill(); };
  const coat = v * (0.5 + rnd() * 0.4), face = Math.min(195, v + 36 + rnd() * 26), hat = coat * 0.7, kind = rnd();
  g.fillStyle = tone(coat);
  g.beginPath(); g.moveTo(x - 24 * s, y + 90 * s); g.quadraticCurveTo(x - 25 * s, y + 16 * s, x, y + 13 * s);
  g.quadraticCurveTo(x + 25 * s, y + 16 * s, x + 24 * s, y + 90 * s); g.fill();
  if (kind < 0.2) oval(tone(hat + 20), x, y - 1 * s, 15, 16); // bonnet behind the face
  oval(tone(face), x, y + 2 * s, 9, 12);
  oval(tone(face - 34, 0.5), x + 3 * s, y + 4 * s, 6, 9);
  if (kind < 0.2) oval(tone(hat), x, y - 7 * s, 11, 6, Math.PI, 2 * Math.PI);
  else if (kind < 0.6) { oval(tone(hat), x, y - 7 * s, 11, 11, Math.PI, 2 * Math.PI); oval(tone(hat), x, y - 7 * s, 15, 2.6); }
  else if (kind < 0.76) { rect(g, tone(hat), x - 8.5 * s, y - 28 * s, 17 * s, 21 * s); oval(tone(hat), x, y - 7 * s, 14, 2.6); }
  else { oval(tone(hat + 30), x, y - 7 * s, 11, 7, Math.PI, 2 * Math.PI); oval(tone(hat + 10), x + 4 * s, y - 7 * s, 9, 2); }
}

// Men at work on the bridge, as in old glass-plate photographs: our own drawings.
function workman(g, x, y, s, v, pose, flip) {
  // joints of a man about 100 units tall, feet at the origin: hips, chest, knees, feet, elbows, hands
  const [hip, chest, k1, f1, k2, f2, e1, h1, e2, h2] = [
    [[0, 46], [2, 76], [-7, 24], [-10, 0], [8, 24], [11, 0], [-13, 62], [-14, 46], [15, 66], [28, 70]], // standing, one arm out
    [[-4, 40], [14, 62], [-12, 22], [-10, 0], [8, 20], [6, 0], [20, 44], [32, 36], [28, 52], [38, 40]], // bent over the rivet
    [[0, 8], [-2, 40], [20, 14], [22, -14], [14, 6], [12, -22], [-12, 24], [-4, 12], [14, 30], [24, 24]], // sitting on the edge
    [[0, 44], [4, 72], [-8, 30], [-6, 6], [14, 40], [10, 16], [10, 88], [6, 106], [18, 66], [22, 80]], // climbing
    [[0, 26], [8, 52], [18, 26], [14, 0], [-6, 4], [-24, 2], [18, 36], [30, 30], [20, 46], [34, 38]], // kneeling
  ][pose];
  const P = ([a, b]) => [x + a * s * flip, y - b * s];
  const limb = (w, c, ...pts) => { g.lineCap = g.lineJoin = 'round'; line(g, c, w * s, pts.map(P)); };
  const coat = tone(v), legs = tone(v * 0.7);
  limb(8, legs, hip, k1, f1); limb(8, legs, hip, k2, f2);
  limb(19, coat, hip, chest); limb(6.5, tone(v * 0.85), chest, e1, h1);
  limb(6.5, tone(v * 1.25), chest, e2, h2);
  const [hx, hy] = P([chest[0] + 2, chest[1] + 16]);
  disc(g, tone(v + 70), hx, hy, 6.5 * s);
  g.fillStyle = tone(v * 0.55); g.beginPath(); g.ellipse(hx + flip * s, hy - 4 * s, 9 * s, 4.5 * s, 0, 0, 7); g.fill();
}

function worksite(k) {
  return (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#d9d3c1'); sky.addColorStop(1, '#8f897a');
    rect(g, sky, 0, 0, w, h);
    const soft = (px, draw) => { g.save(); g.filter = `blur(${px}px)`; draw(); g.restore(); };
    const girder = (x0, y0, x1, y1, t, v) => {
      line(g, tone(v), t, [[x0, y0], [x1, y1]]);
      const n = Math.hypot(x1 - x0, y1 - y0) / 14;
      for (let i = 1; i < n; i++) for (const d of [-0.3, 0.3]) disc(g, tone(v + 55, 0.7), x0 + (x1 - x0) * i / n - (y1 - y0) / n / 14 * d * t, y0 + (y1 - y0) * i / n + (x1 - x0) / n / 14 * d * t, 1.4);
    };
    const column = (x, width, v) => { // a latticed steel leg, top to bottom
      for (const d of [0, width]) line(g, tone(v), width * 0.16, [[x + d, 0], [x + d, h]]);
      for (let y = -20; y < h; y += width) line(g, tone(v + 8), width * 0.07, [[x, y], [x + width, y + width], [x, y + width], [x + width, y]]);
    };
    // far off: the other tower and pale staging
    soft(3, () => {
      elevation(g, w * [0.62, 0.3, 0.5, 0.4][k], h * 0.92, h * 0.6, tone(132, 0.5), 3);
      for (let y = h * 0.1; y < h; y += 74) line(g, tone(150, 0.45), 4, [[0, y], [w, y - 30]]);
      for (let x = 20; x < w; x += 62) { line(g, tone(138, 0.5), 7, [[x, 0], [x + 8, h]]); for (let y = 0; y < h; y += 62) line(g, tone(142, 0.4), 3, [[x, y], [x + 62, y + 62]]); }
    });
    const col = [[0.06, 0.74], [0.56], [0.1, 0.62], [0.36]][k], floors = [[0.3, 0.57, 0.84], [0.24, 0.52, 0.8], [0.2, 0.45, 0.7, 0.93], [0.34, 0.64, 0.9]][k];
    soft(1.7, () => {
      col.forEach((x, i) => column(w * x, i ? 58 : 66, 92 + i * 14));
      // cross-bracing between the floors, then the floor girders themselves
      for (let i = 0; i + 1 < floors.length; i++) { const a = h * floors[i], b = h * floors[i + 1]; girder(0, a, w, b, 8, 108); girder(0, b, w, a, 8, 116); }
      floors.forEach((y, i) => girder(0, h * y, w, h * (y + (i % 2 ? 0.012 : -0.012)), 30, 78));
      floors.forEach(y => { for (let x = 8; x < w; x += 34) line(g, tone(100), 4, [[x, h * y - 46], [x, h * y - 12]]); line(g, tone(96), 4, [[0, h * y - 44], [w, h * y - 44]]); });
      // a jib and its chain across the top
      girder(w * 0.95, h * 0.2, w * [0.25, 0.1, 0.3, 0.15][k], h * 0.03, 10, 80); line(g, tone(60), 2, [[w * 0.3, h * 0.04], [w * 0.3, h * floors[1] - 90]]);
    });
    soft(1.6, () => {
      // men on the floor girders: where along it, which pose, facing
      const men = [
        [[0.3, 0, 0, 1], [0.66, 0, 1, -1], [0.45, 1, 2, 1], [0.18, 2, 4, 1], [0.6, 2, 0, -1]],
        [[0.2, 0, 2, 1], [0.7, 0, 0, -1], [0.36, 1, 1, 1], [0.62, 1, 3, -1], [0.3, 2, 0, 1], [0.8, 2, 4, -1]],
        [[0.5, 0, 3, 1], [0.34, 1, 0, 1], [0.78, 1, 2, -1], [0.42, 2, 4, 1], [0.66, 2, 1, -1]],
        [[0.2, 0, 1, 1], [0.72, 0, 0, -1], [0.6, 1, 2, 1], [0.26, 1, 3, 1], [0.5, 2, 0, -1], [0.82, 2, 1, -1]],
      ][k];
      for (const [x, f, pose, flip] of men) workman(g, w * x, h * (floors[f] + (f % 2 ? 0.012 : -0.012) * (2 * x - 1)) - 8, 0.62 + 0.12 * f, 82 - f * 10 + rnd() * 26, pose, flip);
    });
    grain(g, w, h, 30000, 0.34);
    rect(g, 'rgba(190,178,150,0.14)', 0, 0, w, h);
    for (let i = 0; i < 24; i++) { const x = rnd() * w, y = rnd() * h; line(g, tone(240, 0.12 + rnd() * 0.15), 1, [[x, y], [x + (rnd() - 0.5) * 8, y + rnd() * 90]]); }
    const v = g.createRadialGradient(w / 2, h / 2, w * 0.4, w / 2, h / 2, h * 0.72);
    v.addColorStop(0, tone(60, 0)); v.addColorStop(1, tone(60, 0.4));
    rect(g, v, 0, 0, w, h);
  };
}

// a tower going up: steel legs and lattice above the finished stonework, a crane jib over it
function halfBuilt(g, w, h, k) {
  const ink = tone(72, 0.85), top = h * (k === 2 ? 0.16 : 0.26);
  for (const x of [w * 0.2, w * 0.68]) {
    rect(g, tone(112, 0.85), x - 34, h * 0.56, 68, h * 0.3);
    for (let y = h * 0.57; y < h * 0.86; y += 13) line(g, tone(80, 0.5), 1.5, [[x - 34, y], [x + 34, y]]);
    for (const d of [-22, 22]) line(g, ink, 5, [[x + d, h * 0.56], [x + d * 0.8, top]]);
    for (let y = top; y < h * 0.55; y += 40) { line(g, ink, 2.5, [[x - 20, y], [x + 20, y + 40], [x - 20, y + 40], [x + 20, y], [x - 20, y]]); }
  }
  for (const y of [h * 0.4, h * 0.55]) { line(g, ink, 5, [[0, y], [w, y]]); for (let x = 0; x < w; x += 26) line(g, ink, 1.5, [[x, y], [x + 13, y + 20], [x + 26, y]]); line(g, ink, 2, [[0, y + 20], [w, y + 20]]); }
  line(g, ink, 6, [[w * 0.9, h * 0.56], [w * 0.62, h * 0.08]]); line(g, ink, 2, [[w * 0.62, h * 0.08], [w * 0.9, h * 0.22], [w * 0.9, h * 0.56]]); line(g, ink, 1.5, [[w * 0.62, h * 0.08], [w * 0.62, h * 0.3]]);
}

function blind(k) {
  return (g, w, h) => {
    const wash = g.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#f1e9d5'); wash.addColorStop(0.5, '#ddceae'); wash.addColorStop(1, '#a8957a');
    rect(g, wash, 0, 0, w, h);
    const soft = (px, draw) => { g.save(); g.filter = `blur(${px}px)`; draw(); g.restore(); };
    const works = k === 2 || k === 3; // the towers half built
    // hazy background: the bridge's towers in the distance
    soft(3.5, () => {
      elevation(g, w * [0.5, 0.78, 0.2, 0.3, 0.55, 0.45][k], h * 0.5, h * [0.42, 0.34, 0.3, 0.4, 0.46, 0.3][k], tone(118, 0.55), 4);
      for (let i = 0; i < 70; i++) rect(g, tone(100 + rnd() * 110, 0.14), rnd() * w, rnd() * h * 0.55, 20 + rnd() * 80, 6 + rnd() * 50);
    });
    if (!works) soft(1.6, () => {
      // strings of flags over the crowd
      for (const y of [h * (0.12 + k * 0.012), h * 0.27]) {
        line(g, tone(90, 0.6), 1.5, [[0, y], [w * 0.5, y + 34], [w, y]]);
        for (let x = 12; x < w; x += 26) { const t = y + 34 * (1 - Math.abs(2 * x / w - 1)); poly(g, tone(80 + rnd() * 100, 0.7), [[x - 8, t], [x + 8, t], [x, t + 18]]); }
      }
    });
    if (works) soft(1.3, () => halfBuilt(g, w, h, k));
    // the crowd: many small figures, back rows paler and softer
    const rows = works ? 3 : 6;
    for (let r = 0; r < rows; r++) {
      const depth = r / (rows - 1), s = 0.95 + 0.85 * depth, y = h * ((works ? 0.76 : 0.46) + (works ? 0.17 : 0.45) * depth);
      soft(2.2 - 1.3 * depth, () => {
        for (let x = rnd() * 20 - 15; x < w + 15; x += (26 + rnd() * 20) * s) person(g, x, y + (rnd() - 0.5) * 30 * s, s * (0.75 + rnd() * 0.5), 156 - depth * 66 + (rnd() - 0.5) * 44);
      });
      rect(g, `rgba(222,208,178,${0.14 * (1 - depth)})`, 0, y - 20, w, h - y + 20); // haze between the rows
    }
    // the leaded window behind glows through the cloth
    for (const x of [w * 0.29, w * 0.71]) { g.fillStyle = 'rgba(255,251,236,0.16)'; g.beginPath(); g.moveTo(x - 62, h); g.lineTo(x - 62, h * 0.24); g.quadraticCurveTo(x - 56, h * 0.09, x, h * 0.05); g.quadraticCurveTo(x + 56, h * 0.09, x + 62, h * 0.24); g.lineTo(x + 62, h); g.fill(); }
    for (let i = -h; i < w + h; i += 34) { line(g, 'rgba(70,58,40,0.09)', 1.5, [[i, 0], [i + h * 0.6, h]]); line(g, 'rgba(70,58,40,0.09)', 1.5, [[i, 0], [i - h * 0.6, h]]); }
    // grain, scratches and darkened edges of an old plate
    grain(g, w, h, 14000, 0.2);
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h; line(g, tone(240, 0.12 + rnd() * 0.15), 1, [[x, y], [x + (rnd() - 0.5) * 8, y + rnd() * 90]]); }
    const v = g.createRadialGradient(w / 2, h / 2, w * 0.4, w / 2, h / 2, h * 0.72);
    v.addColorStop(0, tone(60, 0)); v.addColorStop(1, tone(60, 0.34));
    rect(g, v, 0, 0, w, h);
  };
}

const sign = (lines, bg = '#8a3d1f', ink = '#fff') => art(512, 128, (g, w, h) => {
  rect(g, bg, 0, 0, w, h); rect(g, 'rgba(255,255,255,0.85)', 0, h - 8, w, 3);
  lines.forEach((t, i) => words(g, t, w / 2, h * (lines.length > 1 ? 0.3 + i * 0.4 : 0.48), i ? 34 : 46, ink, { max: w - 30 }));
});

const banner = (top, bottom, k) => art(256, 768, (g, w, h) => {
  rect(g, '#3c3a37', 0, 0, w, h);
  g.save(); g.beginPath(); g.rect(14, 14, w - 28, h * 0.56); g.clip(); g.globalAlpha = 0.85; blind(k)(g, w, h * 0.6); g.restore();
  g.save(); g.translate(w / 2, h * 0.63); words(g, top, 0, 24, top.length > 6 ? 52 : 92, '#f1ece0', { font: 'Georgia, serif', weight: 700, max: w - 20 }); g.restore();
  bottom.forEach((t, i) => words(g, t, w / 2, h * 0.73 + i * 34, 24, '#d9d2c2', { max: w - 24 }));
});

const plaque = (title, lines) => art(480, 288, (g, w, h) => {
  rect(g, '#17181a', 0, 0, w, h);
  words(g, title, w / 2, 40, 36, '#f0e2b8', { weight: 800, max: w - 30 });
  rect(g, '#f0e2b8', 30, 72, w - 60, 2);
  lines.forEach((t, i) => words(g, t, w / 2, 112 + i * 46, 30, '#f2efe6', { max: w - 24 }));
});

const spaced = (g, text, x, y, size, ink, angle = 0) => {
  g.save(); g.translate(x, y); g.rotate(angle); g.letterSpacing = `${size * 0.35}px`;
  words(g, text, 0, 0, size, ink, { font: 'Georgia, serif', weight: 700, align: 'left' }); g.restore();
};

// The floor: bold girders, a bascule, a pier plan and a tower section, lettered like a contract drawing.
function floorPlan(g, w, h) {
  rect(g, '#e6e0d0', 0, 0, w, h); grain(g, w, h, 9000, 0.07);
  const ink = 'rgba(28,24,20,0.88)', faint = 'rgba(28,24,20,0.28)';
  for (let x = 0; x < w; x += 137) line(g, faint, 1, [[x, 0], [x, h]]);
  for (let y = 0; y < h; y += 137) line(g, faint, 1, [[0, y], [w, y]]);
  // a long lattice girder along a gentle curve
  const girder = (p, depth, bay) => {
    const at = t => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * p[2] + t * t * p[4], u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]]; };
    const n = Math.round(Math.hypot(p[4] - p[0], p[5] - p[1]) / bay), top = [], low = [];
    for (let i = 0; i <= n; i++) {
      const a = at(i / n), b = at(Math.min(1, i / n + 0.01)), c = at(Math.max(0, i / n - 0.01)), d = Math.hypot(b[0] - c[0], b[1] - c[1]);
      const nx = -(b[1] - c[1]) / d * depth / 2, ny = (b[0] - c[0]) / d * depth / 2;
      top.push([a[0] + nx, a[1] + ny]); low.push([a[0] - nx, a[1] - ny]);
    }
    line(g, ink, 6, top); line(g, ink, 6, low); line(g, ink, 1.5, top.map(([x, y]) => [x, y - 9])); line(g, ink, 1.5, low.map(([x, y]) => [x, y + 9]));
    for (let i = 0; i < n; i++) { line(g, ink, 3, [top[i], low[i]]); line(g, ink, 3, [low[i], top[i + 1]]); disc(g, ink, ...top[i], 5); disc(g, ink, ...low[i], 5); }
  };
  girder([-20, 420, 900, 250, 2070, 520], 92, 84);
  girder([120, 1360, 700, 800, 2070, 1010], 74, 72);
  girder([-20, 1100, 400, 1180, 900, 1360], 40, 46);
  // bascule quadrant with its ribs and rack
  g.strokeStyle = ink;
  for (const [r, lw] of [[130, 3], [285, 6], [310, 2], [380, 4]]) { g.lineWidth = lw; g.beginPath(); g.arc(1500, 620, r, Math.PI * 0.86, Math.PI * 1.93); g.stroke(); }
  for (let a = 0.88; a < 1.93; a += 0.075) line(g, ink, 2, [[1500, 620], [1500 + 380 * Math.cos(a * Math.PI), 620 + 380 * Math.sin(a * Math.PI)]]);
  for (let a = 0.86; a < 1.93; a += 0.014) { const c = Math.cos(a * Math.PI), s = Math.sin(a * Math.PI); line(g, ink, 4, [[1500 + 380 * c, 620 + 380 * s], [1500 + 398 * c, 620 + 398 * s]]); }
  disc(g, ink, 1500, 620, 26); disc(g, '#e6e0d0', 1500, 620, 11);
  // pier plan with cutwaters and caisson cells
  const pier = [[90, 800], [240, 620], [640, 620], [790, 800], [640, 980], [240, 980], [90, 800]];
  poly(g, 'rgba(28,24,20,0.07)', pier); line(g, ink, 7, pier); line(g, ink, 2, pier.map(([x, y]) => [440 + (x - 440) * 0.9, 800 + (y - 800) * 0.86]));
  for (let x = 250; x < 640; x += 100) for (const y of [690, 810]) { g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(x, y, 70, 90); line(g, ink, 1, [[x, y], [x + 70, y + 90]]); }
  // brickwork hatching
  for (const [x0, y0, x1, y1] of [[860, 1150, 1240, 1300], [40, 60, 330, 250]]) {
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    for (let x = x0 - 300; x < x1; x += 15) line(g, ink, 1.5, [[x, y1], [x + (y1 - y0), y0]]);
    g.restore(); g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  g.save(); g.translate(1130, 1090); g.rotate(-Math.PI / 2); elevation(g, 0, 0, 520, ink, 3); g.restore();
  spaced(g, 'BASCULE CHAMBER', 180, 580, 34, ink);
  spaced(g, 'SECTIONAL ELEVATION AT H.H.', 700, 540, 30, ink, -0.04);
  spaced(g, 'FIXED GIRDER', 1350, 1130, 32, ink, 0.12);
  spaced(g, 'BRINDLE BRICKWORK IN CEMENT', 80, 300, 24, ink);
  words(g, 'Soffit of Bascule when raised', 1760, 700, 30, ink, { font: 'Georgia, serif', weight: 400 });
  words(g, 'Fig. 8.', 560, 1150, 34, ink, { font: 'Georgia, serif' }); words(g, 'Fig. 11.', 1840, 1220, 34, ink, { font: 'Georgia, serif' });
  // dimension chains
  g.setLineDash([14, 8]);
  for (const [x0, y0, x1, y1, t] of [[90, 1030, 790, 1030, "70' 0\""], [850, 130, 1900, 130, "200' 0\""], [1980, 250, 1980, 950, "26' 6\""]]) {
    line(g, ink, 1.5, [[x0, y0], [x1, y1]]);
    for (const [x, y] of [[x0, y0], [x1, y1]]) line(g, ink, 3, [[x - 10, y - 10], [x + 10, y + 10]]);
    words(g, t, (x0 + x1) / 2 - (y1 > y0 ? 40 : 0), (y0 + y1) / 2 - 18, 26, ink, { font: 'Georgia, serif', weight: 400 });
  }
  g.setLineDash([]);
}

// The end wall: one tower drawn finely in black line with its dimensions, a section beside it and an inset arch.
function towerDrawing(g, W, H) {
  rect(g, '#f3f1ea', 0, 0, W, H); grain(g, W, H, 3000, 0.04);
  const ink = '#24211d', cx = 600, base = H - 40;
  const L = (lw, pts) => line(g, ink, lw, pts);
  const R = (x0, y0, x1, y1, lw = 2, fill) => { if (fill) rect(g, fill, x0, y0, x1 - x0, y1 - y0); g.strokeStyle = ink; g.lineWidth = lw; g.strokeRect(x0, y0, x1 - x0, y1 - y0); };
  // pointed window with mullions, transom and a hood mould
  const win = (x, y, w, h, n) => {
    const s = y - h + w * 0.35;
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, s); g.quadraticCurveTo(x - w / 2, y - h, x, y - h); g.quadraticCurveTo(x + w / 2, y - h, x + w / 2, s); g.lineTo(x + w / 2, y); g.closePath();
    g.fillStyle = '#77726a'; g.fill(); g.strokeStyle = ink; g.lineWidth = 2; g.stroke();
    for (let i = 1; i < n; i++) line(g, '#f3f1ea', 2, [[x - w / 2 + i * w / n, y], [x - w / 2 + i * w / n, s - 2]]);
    line(g, '#f3f1ea', 2, [[x - w / 2, y - h * 0.45], [x + w / 2, y - h * 0.45]]);
    L(1, [[x - w / 2 - 6, s], [x - w / 2 - 6, s - 6], [x, y - h - 10], [x + w / 2 + 6, s - 6], [x + w / 2 + 6, s]]);
  };
  const courses = (x0, y0, x1, y1) => {
    for (let y = y0, k = 0; y < y1; y += 9, k++) {
      line(g, 'rgba(36,33,29,0.35)', 1, [[x0, y], [x1, y]]);
      for (let x = x0 + (k % 2) * 11; x < x1; x += 22) line(g, 'rgba(36,33,29,0.3)', 1, [[x, y], [x, Math.min(y1, y + 9)]]);
    }
  };
  const band = y => { R(cx - 215, y - 16, cx + 215, y, 2, '#f3f1ea'); for (let x = cx - 205; x < cx + 210; x += 15) L(1, [[x, y - 13], [x, y - 3]]); };
  // main wall
  R(cx - 205, 330, cx + 205, base - 70, 3); courses(cx - 205, 330, cx + 205, base - 70);
  // road arch
  for (const [r, lw] of [[150, 3], [132, 1.5], [116, 3]]) { g.strokeStyle = ink; g.lineWidth = lw; g.beginPath(); g.moveTo(cx - r, base - 70); g.lineTo(cx - r, base - 170); g.quadraticCurveTo(cx - r, base - 170 - r * 0.9, cx, base - 170 - r * 0.95); g.quadraticCurveTo(cx + r, base - 170 - r * 0.9, cx + r, base - 170); g.lineTo(cx + r, base - 70); g.stroke(); }
  // inset panel in the arch: the engine wheels
  g.save(); g.beginPath(); g.moveTo(cx - 108, base - 90); g.lineTo(cx - 108, base - 170); g.quadraticCurveTo(cx - 105, base - 270, cx, base - 274); g.quadraticCurveTo(cx + 105, base - 270, cx + 108, base - 170); g.lineTo(cx + 108, base - 90); g.closePath(); g.clip();
  rect(g, '#3b3936', cx - 110, base - 280, 220, 200);
  g.strokeStyle = '#b9b4a8'; g.lineWidth = 5;
  for (const [x, y, r] of [[cx + 35, base - 180, 52], [cx - 48, base - 150, 34]]) { for (const k of [1, 0.72, 0.2]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); } for (let a = 0; a < 6.2; a += 0.78) line(g, '#b9b4a8', 3, [[x, y], [x + r * Math.cos(a), y + r * Math.sin(a)]]); }
  g.restore();
  words(g, 'DISCOVER THE ENGINE ROOMS', cx, base - 80, 15, ink, { weight: 800 });
  // storeys
  for (const y of [base - 345, base - 500, base - 650, 420]) band(y);
  for (const dx of [-135, 135]) win(cx + dx, base - 375, 62, 74, 3);
  win(cx, base - 372, 150, 96, 5);
  for (const dx of [-135, 135]) win(cx + dx, base - 530, 54, 80, 2);
  win(cx, base - 522, 138, 122, 4);
  for (let i = 0; i < 4; i++) win(cx - 105 + i * 70, base - 668, 36, 62, 2);
  for (let i = 0; i < 4; i++) win(cx - 105 + i * 70, 405, 36, 56, 2);
  // parapet, roof, gable and lantern
  for (let x = cx - 205; x < cx + 205; x += 28) R(x, 312, x + 17, 330, 1.5);
  poly(g, '#8d877d', [[cx - 185, 318], [cx - 78, 120], [cx + 78, 120], [cx + 185, 318]]);
  L(3, [[cx - 185, 318], [cx - 78, 120], [cx + 78, 120], [cx + 185, 318]]);
  for (let y = 134; y < 318; y += 9) { const k = (y - 120) / 198; line(g, 'rgba(36,33,29,0.55)', 1, [[cx - 78 - 107 * k, y], [cx + 78 + 107 * k, y]]); }
  poly(g, '#f3f1ea', [[cx - 75, 318], [cx - 75, 262], [cx, 190], [cx + 75, 262], [cx + 75, 318]]);
  L(2.5, [[cx - 75, 318], [cx - 75, 262], [cx, 190], [cx + 75, 262], [cx + 75, 318]]); L(2, [[cx, 190], [cx, 160]]);
  for (const s of [-1, 1]) { win(cx + s * 28, 318, 34, 58, 2); win(cx + s * 100, 215, 20, 30, 1); }
  R(cx - 55, 82, cx + 55, 120, 2);
  for (let x = cx - 55; x <= cx + 55; x += 11) { L(1.5, [[x, 120], [x, 72]]); disc(g, ink, x, 72, 2.5); }
  L(3, [[cx, 82], [cx, 30]]); L(2, [[cx - 14, 46], [cx + 14, 46]]);
  // corner turrets
  for (const s of [-1, 1]) {
    const x = cx + s * 250;
    R(x - 48, 300, x + 48, base - 70, 3, '#f3f1ea'); courses(x - 48, 300, x + 48, base - 70);
    for (const d of [-18, 18]) L(1.5, [[x + d, 300], [x + d, base - 70]]);
    for (const y of [base - 345, base - 500, base - 650, 420]) R(x - 56, y - 16, x + 56, y, 2, '#f3f1ea');
    for (const y of [base - 400, base - 550, base - 690]) win(x, y, 16, 48, 1);
    R(x - 58, 232, x + 58, 300, 2.5, '#f3f1ea');
    for (const d of [-32, 0, 32]) win(x + d, 290, 20, 44, 1);
    poly(g, '#8d877d', [[x - 56, 232], [x, 108], [x + 56, 232]]); L(2.5, [[x - 56, 232], [x, 108], [x + 56, 232], [x - 56, 232]]);
    for (const d of [-28, 0, 28]) L(1, [[x, 108], [x + d, 232]]);
    L(2.5, [[x, 108], [x, 68]]); L(2, [[x - 9, 82], [x + 9, 82]]);
    for (const d of [-58, 58]) L(2, [[x + d, 232], [x + d, 185]]);
  }
  // plinth
  R(cx - 320, base - 70, cx + 320, base, 3);
  courses(cx - 320, base - 70, cx - 116, base); courses(cx + 116, base - 70, cx + 320, base);
  // section through the wall, to the right
  const sx = 1130;
  R(sx, 300, sx + 46, base, 2.5); for (let y = 310; y < base - 10; y += 13) L(1, [[sx, y + 13], [sx + 46, y]]);
  R(sx + 150, 330, sx + 165, base, 2);
  for (const y of [base - 70, base - 345, base - 500, base - 650, 420, 330]) { R(sx - 16, y - 14, sx + 62, y, 2, '#f3f1ea'); L(1.5, [[sx + 46, y - 7], [sx + 240, y - 7]]); for (let x = sx + 62; x < sx + 140; x += 20) L(1, [[x, y - 7], [x + 20, y + 16], [x + 20, y - 7]]); }
  L(2.5, [[sx - 10, 300], [sx + 23, 120], [sx + 130, 190], [sx + 165, 330]]); L(2, [[sx + 23, 120], [sx + 23, 100]]);
  // dimension lines
  for (const x of [200, 1020]) {
    L(1, [[x, 112], [x, base]]);
    for (const y of [112, 232, 330, 420, base - 650, base - 500, base - 345, base - 70, base]) {
      L(1, [[x - 14, y], [x + 14, y]]); L(2.5, [[x - 6, y + 6], [x + 6, y - 6]]);
      words(g, ((base - y) * 0.21).toFixed(2), x + (x < cx ? -46 : 46), y, 15, ink, { font: 'Georgia, serif', weight: 400 });
    }
  }
  words(g, 'TOWER BRIDGE', 40, 40, 30, ink, { font: 'Georgia, serif', align: 'left' });
  words(g, 'CONTRACT N\u00ba 7', 40, 74, 20, ink, { font: 'Georgia, serif', weight: 400, align: 'left' });
  words(g, 'Elevation of Main Tower facing Land Span', 1140, 44, 28, ink, { font: 'italic Georgia, serif', weight: 400 });
  words(g, '& Longitudinal Section \u00b7 Scale 8 feet to an inch', 1150, 80, 22, ink, { font: 'Georgia, serif', weight: 400 });
}

export function interiorArt() {
  const M = {
    bannerYears: banner('1886-94', ['EIGHT YEARS OF', 'IRON, STEEL AND STONE', 'ACROSS THE THAMES'], 2),
    bannerFound: banner('1886', ['FOUNDATIONS', 'WORK BEGINS ON THE', 'RIVER BED'], 3),
    bannerWorks: banner('1894', ['THE BRIDGE OPENS', 'TO THE ROAD AND', 'TO THE RIVER'], 0),
    // a tabby cat cut-out, drawn simply
    cat: art(256, 384, (g, w) => {
      g.clearRect(0, 0, w, 384);
      line(g, '#f4efe4', 40, [[190, 330], [232, 280], [215, 215]]); line(g, '#8d6f4d', 26, [[190, 330], [232, 280], [215, 215]]);
      for (const [c, k] of [['#f4efe4', 8], ['#a2825c', 0]]) {
        g.fillStyle = c; g.beginPath(); g.ellipse(128, 272, 68 + k, 96 + k, 0, 0, 7); g.fill();
        disc(g, c, 128, 128, 66 + k);
        for (const s of [-1, 1]) poly(g, c, [[128 + s * (62 + k), 108], [128 + s * (52 + k), 36 - k], [128 + s * 14, 70]]);
      }
      g.fillStyle = '#f4efe4'; g.beginPath(); g.ellipse(128, 292, 36, 62, 0, 0, 7); g.fill();
      for (const y of [220, 250, 282]) for (const s of [-1, 1]) line(g, '#6b5036', 9, [[128 + s * 66, y], [128 + s * 40, y + 8]]);
      for (const x of [105, 128, 151]) line(g, '#6b5036', 9, [[x, 68], [x, 92]]);
      disc(g, '#f4efe4', 128, 152, 26);
      for (const s of [-1, 1]) { disc(g, '#d7b13c', 128 + s * 27, 122, 14); disc(g, '#1b1a18', 128 + s * 27, 122, 7); for (const y of [146, 160]) line(g, '#efe9dc', 2, [[128 + s * 18, 152], [128 + s * 78, y]]); }
      poly(g, '#a4565a', [[119, 140], [137, 140], [128, 152]]);
      for (const x of [100, 156]) disc(g, '#f4efe4', x, 362, 20);
    }, { transparent: true, alphaTest: 0.5 }),
    signWalkways: sign(['Walkways  \u2192'], '#e8e6df', '#22303c'),
    signHalf: sign(['North Tower', 'Halfway room'], '#8a3d1f'),
    signHalfway: sign(['Halfway room'], '#8a3d1f'),
    signStairs: sign(['Stairs to the walkways', '206 steps to the top'], '#8a3d1f'),
    signEast: sign(['East Walkway'], '#a7272a'), signWest: sign(['West Walkway'], '#a7272a'),
    signEastS: sign(['3  South Tower', 'East Walkway'], '#c05a1e'), signWestS: sign(['3  South Tower', 'West Walkway'], '#c05a1e'),
    signLower: sign(['South Tower Lower Level', 'Engine Rooms and Shop'], '#1d6f6c'),
    signEngine: art(256, 448, (g, w, h) => {
      rect(g, '#1d6f6c', 0, 0, w, h * 0.5); rect(g, '#33383a', 0, h * 0.5, w, h * 0.5);
      line(g, '#fff', 20, [[178, 60], [80, 158]]); line(g, '#fff', 20, [[164, 164], [76, 164], [76, 76]]); // the stair is to the reader's left
      words(g, 'Engine Rooms', w / 2, h * 0.62, 36, '#fff', { max: w - 20 }); words(g, '& Shop', w / 2, h * 0.71, 36, '#fff');
      words(g, 'continue down the stairs', w / 2, h * 0.81, 20, '#d9dede', { max: w - 16 });
    }),
    signLevel4: art(512, 202, (g, w, h) => {
      rect(g, '#1d9bbd', 0, 0, w, h * 0.36); rect(g, '#33383a', 0, h * 0.36, w, h * 0.64);
      words(g, '4  South Tower Lower Level', w / 2, h * 0.18, 34, '#fff', { max: w - 20, weight: 800 });
      words(g, '\u2193 Engine Rooms & Shop', w / 2, h * 0.6, 30, '#fff', { max: w - 20 });
      rect(g, '#8a7350', w * 0.4, h * 0.76, w * 0.2, h * 0.15);
    }),
    liftLevel: art(128, 64, (g, w, h) => { rect(g, '#15161a', 0, 0, w, h); words(g, 'LIFT', w / 2, h / 2, 40, '#e8e6df'); }),
    stats: art(512, 704, (g, w, h) => {
      rect(g, '#0d0d0f', 0, 0, w, h);
      g.save(); g.beginPath(); g.rect(30, 30, w - 60, 300); g.clip(); rect(g, '#b9b7ae', 30, 30, w - 60, 300);
      elevation(g, 170, 300, 240, '#35332e', 3); elevation(g, 370, 300, 240, '#35332e', 3); rect(g, '#55524a', 30, 300, w - 60, 30); g.restore();
      const cream = '#e8d9b0';
      const cell = (n, what, col, y, size = 42) => {
        words(g, n, 34 + col * 236, y, size, cream, { weight: 800, align: 'left', max: 208 });
        if (what) words(g, what, 36 + col * 236, y + 34, 25, cream, { align: 'left', max: 208 });
      };
      cell('Length 430m', '', 0, 372, 32); cell('Height 63m', '', 1, 372, 32);
      cell('14 Million', 'rivets', 0, 440); cell('31 Million', 'bricks', 1, 440);
      cell('10,000t', 'steel', 0, 530); cell('1,000t', 'iron', 1, 530);
      cell('53,000m\u00b3', 'concrete', 0, 620); cell('6,600m\u00b3', 'granite & stone', 1, 620);
      for (const y of [404, 505, 595]) rect(g, cream, 34, y, w - 68, 3);
    }),
    plaqueWalk: plaque('The high walkways', ['Opened in 1894 so people could', 'cross while the bridge was up.', 'Few climbed the stairs. Closed', 'in 1910, reopened in 1982.']),
    plaqueBuild: plaque('Building the bridge', ['Built from 1886 to 1894.', 'Over 11,000 tons of steel,', 'clad in Cornish granite', 'and Portland stone.']),
    plaqueLift: plaque('The bascules', ['Bascule is French for seesaw.', 'Each leaf weighs over 1,000', 'tonnes. Electric hydraulics', 'replaced steam in 1976.']),
    excavations: art(384, 512, (g, w, h) => {
      rect(g, '#2b2c2c', 0, 0, w, h); grain(g, w, h, 9000, 0.35);
      g.save(); g.translate(w - 90, h / 2); g.rotate(Math.PI / 2);
      words(g, '1886-90', 0, -20, 96, '#e9e6de', { weight: 800, max: h - 40 }); words(g, 'Excavations', 0, 50, 40, '#e9e6de');
      g.restore();
      for (let y = 60; y < 420; y += 18) rect(g, 'rgba(225,222,214,0.55)', 34, y, 80 + rnd() * 80, 5);
      words(g, 'Down to the river bed', 120, 36, 18, '#e9e6de');
    }),
    exit: art(128, 64, (g, w, h) => {
      rect(g, '#138a4a', 0, 0, w, h);
      disc(g, '#fff', 34, 14, 6); line(g, '#fff', 6, [[34, 22], [30, 38], [20, 52]]); line(g, '#fff', 5, [[30, 38], [44, 52]]); line(g, '#fff', 4, [[20, 34], [32, 24], [46, 32]]);
      line(g, '#fff', 8, [[92, 12], [92, 48]]); poly(g, '#fff', [[78, 36], [106, 36], [92, 56]]);
    }),
    siteOffice: sign(['Site Office'], '#17181a'),
    signToilets: sign(['\u2190 Accessible Toilets'], '#17181a'),
    toilet: art(128, 192, (g, w, h) => { rect(g, '#3c3f45', 0, 0, w, h); disc(g, '#fff', 64, 44, 19); rect(g, '#fff', 38, 70, 52, 60); rect(g, '#fff', 44, 128, 16, 46); rect(g, '#fff', 68, 128, 16, 46); }),
    // the lower level floor and end wall: our own engineering drawings, on sheets of their own
    drawing: art(2048, 1344, floorPlan, { color: 0xe0dbd0, userData: { own: true } }),
    lettering: art(1024, 256, (g, w, h) => {
      rect(g, '#4a4c50', 0, 0, w, h);
      const t = (text, x, y, size, weight = 400) => words(g, text, x, y, size, '#f4f2ee', { align: 'left', weight });
      t('If', 36, 128, 120); t('Tower', 150, 90, 56); t('Bridge', 150, 160, 56);
      t('BROKE', 340, 84, 84, 900); t('DOWN,', 330, 176, 84, 900);
      t('traffic in London', 640, 90, 42); t('would', 640, 165, 42); t('STOP\u2026', 790, 165, 68, 700);
    }),
    mural: art(1536, 1152, towerDrawing, { color: 0xe6e3dc, userData: { own: true } }),
    liftBack: art(384, 640, (g, w, h) => printedGlass(g, w, h, 1), { color: 0xdfe6ea }),
    liftSide: art(448, 640, (g, w, h) => printedGlass(g, w, h, 2), { color: 0xdfe6ea }),
  };
  for (let k = 0; k < 6; k++) M['blind' + k] = art(384, 672, blind(k), { color: 0xded6c6 });
  for (let k = 0; k < 4; k++) M['work' + k] = art(384, 672, worksite(k), { color: 0xd8d8d4 });
  [['Height', 'of Bridge:', '63m from road', 'level to top of', 'the towers'], ['Height of', 'walkways:', '33.5m above', 'road level'], ['Length of Bridge:', '430m from', 'shore to shore']]
    .forEach((lines, k) => { M['fact' + k] = art(256, 340, (g, w) => lines.forEach((t, i) => words(g, t, w / 2, 60 + i * 44, 34, '#22282a', { max: w - 16 }))); });
  for (let k = 0; k < 3; k++) M['caisson' + k] = art(264, 360, (g, w, h) => {
    const ink = '#3a2e20';
    rect(g, '#d8cbab', 0, 0, w, h); grain(g, w, h, 1500, 0.14);
    words(g, 'TOWER BRIDGE', w / 2, 20, 16, ink, { font: 'Georgia, serif' });
    words(g, 'How to build a caisson', w / 2, 46, 23, ink, { font: 'Georgia, serif', weight: 700, max: w - 16 });
    words(g, (k + 1) + '.', 24, 78, 26, ink, { font: 'Georgia, serif' });
    words(g, ['Float the iron box into place', 'Dig out the river bed inside it', 'Fill it with concrete and build'][k], w / 2 + 12, 78, 17, ink, { font: 'Georgia, serif', weight: 400, max: w - 56 });
    rect(g, 'rgba(70,110,130,0.3)', 16, 150, w - 32, 120); rect(g, 'rgba(90,70,40,0.45)', 16, 270, w - 32, 70);
    const sink = [0, 40, 56][k];
    g.strokeStyle = ink; g.lineWidth = 5; g.strokeRect(70, 120 + sink, w - 140, 150);
    for (let y = 140 + sink; y < 270 + sink; y += 22) line(g, ink, 1.5, [[70, y], [w - 70, y]]);
    if (k === 1) for (const x of [104, 160]) { disc(g, ink, x, 270, 8); line(g, ink, 7, [[x, 276], [x, 304]]); line(g, ink, 3, [[x, 284], [x + 18, 300]]); }
    if (k === 2) { rect(g, '#8d887c', 73, 230, w - 146, 90); for (let y = 100; y < 230; y += 18) for (let x = 80; x < w - 90; x += 30) rect(g, '#a89878', x + (y % 36 ? 12 : 0), y, 27, 15); }
  });

  return M;
}

// The lift car's glass: a black and white construction drawing on a dim ground, like the printed panels.
function printedGlass(g, w, h, k) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#aeb6bb'); sky.addColorStop(1, '#4c5358');
  rect(g, sky, 0, 0, w, h);
  const ink = 'rgba(16,18,20,0.75)';
  for (const x of [w * 0.3, w * 0.7]) { rect(g, ink, x - 9, h * 0.1, 18, h); for (let y = h * 0.14; y < h; y += 90) { line(g, ink, 5, [[x - 70, y], [x + 70, y + 90]]); line(g, ink, 5, [[x + 70, y], [x - 70, y + 90]]); line(g, ink, 8, [[x - 70, y], [x + 70, y]]); } }
  rect(g, ink, 0, h * (0.2 + 0.07 * k), w, 26);
  elevation(g, w * 0.5, h * 0.93, h * 0.4, 'rgba(235,238,240,0.35)', 3);
  grain(g, w, h, 3000, 0.2);
}

export function officeArt() {
  const sans = 'system-ui, sans-serif';
  const bolt = (g, x, y, r) => { // a hex bolt head standing proud: shadow, body, lit face
    for (const [dx, dy, c, k] of [[4, 5, 'rgba(60,66,70,.45)', 1], [0, 0, '#9ba1a3', 1], [-1.5, -2, '#e8ebea', 0.62]]) {
      g.fillStyle = c; g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(x + dx + r * k * Math.cos(i * Math.PI / 3), y + dy + r * k * Math.sin(i * Math.PI / 3));
      g.fill();
    }
  };
  const gear = (g, x, y, r, c) => {
    g.strokeStyle = c; g.lineWidth = r * 0.07;
    g.beginPath();
    for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2, rr = i % 8 < 4 ? r : r * 0.87; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.stroke();
    for (const k of [0.68, 0.3]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); }
    for (let a = 0; a < 6.2; a += Math.PI / 3) line(g, c, r * 0.07, [[x + r * 0.3 * Math.cos(a), y + r * 0.3 * Math.sin(a)], [x + r * 0.68 * Math.cos(a), y + r * 0.68 * Math.sin(a)]]);
  };
  const notice = (top, bottom) => canvasTexture(256, (g, w, h) => {
    rect(g, '#3b2580', 0, 0, w, h);
    disc(g, '#fff', w / 2, 68, 34); words(g, 'TB', w / 2, 70, 30, '#3b2580', { weight: 800 });
    words(g, top, w / 2, 170, 44, '#fff', { max: w - 24, weight: 700 });
    words(g, bottom, w / 2, 224, 44, '#fff', { max: w - 24, weight: 700 });
    line(g, '#fff', 10, [[78, 296], [178, 296], [150, 270]]); line(g, '#fff', 10, [[178, 296], [150, 322]]);
  }, 358);
  return {
    notices: [notice('Please wait', 'here'), notice('Tickets', 'this way')],
    loop: canvasTexture(64, g => { rect(g, '#1457b8', 0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 24, 14, Math.PI, 7.2); g.lineTo(34, 52); g.arc(27, 50, 7, 0, 2.4); g.stroke(); line(g, '#fff', 5, [[10, 58], [56, 8]]); }),
    screen: canvasTexture(128, g => { rect(g, '#9fc4dc', 0, 0, 128, 77); rect(g, '#1f45a8', 0, 0, 128, 14); for (let y = 24; y < 70; y += 12) rect(g, '#31506a', 10, y, 70, 5); rect(g, '#f4f6f8', 90, 24, 28, 42); }, 77),
    leaflet: canvasTexture(256, (g, w, h) => {
      rect(g, '#3f78c2', 0, 0, w, h); rect(g, '#2a5d86', 0, h - 80, w, 80);
      elevation(g, w / 2, h - 66, 190, '#f1ead8', 5);
      words(g, 'TOWER BRIDGE', w / 2, 40, 30, '#fff', { max: w - 20, weight: 700 }); words(g, 'visitor guide', w / 2, 74, 22, '#dfe9f6');
    }, 373),
    wall: canvasTexture(1024, (g, w, h) => {
      const m = w / 5.2, Y = v => h - v * m; // metres above the floor
      rect(g, '#cdd0ce', 0, 0, w, h);
      // big gear and ring graphics in white and grey
      for (const [x, y, r] of [[470, Y(3.25), 190], [760, Y(1.75), 150], [610, Y(1.15), 90]]) gear(g, x, y, r, '#f6f7f4');
      for (let a = 0; a < 6.28; a += 0.3) bolt(g, 470 + 225 * Math.cos(a), Y(3.25) + 225 * Math.sin(a), 11);
      // braced girder pattern, riveted, down the left with black photo diamonds between
      g.save(); g.beginPath(); g.rect(0, 0, 300, h); g.clip();
      for (let k = -4; k <= 8; k++) for (const s of [1, -1]) line(g, '#eef0ee', 26, [[k * 90, Y(4.1)], [k * 90 + s * h, Y(4.1) + h]]);
      for (const [x, y, s] of [[60, Y(3.45), 88], [60, Y(2.1), 88], [150, Y(1.45), 70]]) {
        g.save(); g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.clip();
        rect(g, '#1b1d1f', x - s, y - s, 2 * s, 2 * s);
        // a plain bridge detail: a riveted lattice girder with a bascule wheel below
        for (const v of [-34, -8]) line(g, '#b9bcbd', 6, [[x - s, y + v], [x + s, y + v]]);
        for (let i = -s; i < s; i += 26) line(g, '#8d9193', 3, [[x + i, y - 34], [x + i + 13, y - 8], [x + i + 26, y - 34]]);
        for (let i = -s + 6; i < s; i += 13) for (const v of [-34, -8]) disc(g, '#e2e4e4', x + i, y + v, 2.2);
        gear(g, x, y + 28, 30, '#c4c7c8');
        g.restore();
      }
      g.restore();
      // panel joints and their bolts
      for (let x = 0; x <= w; x += 1.04 * m) { line(g, '#9da2a1', 3, [[x, 0], [x, Y(0.72)]]); for (let y = 60; y < Y(0.85); y += 110) { bolt(g, x - 22, y, 9); bolt(g, x + 22, y, 9); } }
      for (const v of [1.9, 3.1]) line(g, '#9da2a1', 3, [[0, Y(v)], [w, Y(v)]]);
      elevation(g, w - 105, Y(0.8), 3.0 * m, '#ffffff', 6);
      rect(g, '#17191c', 0, Y(0.72), w, 0.72 * m);
      // the long three-part screen
      rect(g, '#101316', 108, Y(2.82) - 6, 602, 0.56 * m + 12);
      const sh = 0.56 * m, sy = Y(2.82);
      rect(g, '#e6dcc8', 114, sy, 192, sh); elevation(g, 160, sy + sh - 8, sh - 24, '#4a5a66', 2);
      words(g, 'Welcome', 248, sy + 36, 26, '#1c2f5a', { weight: 700 }); words(g, 'Bags may be', 248, sy + 66, 18, '#1c2f5a'); words(g, 'searched', 248, sy + 88, 18, '#1c2f5a');
      rect(g, '#1c33a8', 312, sy, 192, sh); words(g, 'Open daily', 408, sy + 30, 26, '#fff', { weight: 700 });
      words(g, '09:30 to 18:00', 408, sy + 64, 24, '#e6ecff', { font: sans }); words(g, 'Last entry 17:00', 408, sy + 90, 18, '#c4d0ff');
      rect(g, '#f2f4f7', 510, sy, 194, sh); words(g, '09:10', 607, sy + sh / 2 + 3, 68, '#1c46b8', { weight: 300, max: 180 });
      words(g, 'Tickets', 1.9 * m, Y(1.95) + 4, 34, '#2b3a55', { weight: 700 });
    }, 798),
  };
}
