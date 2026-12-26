// Small procedural canvas textures, so there is nothing to download or license.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export function canvasTexture(size, draw, height = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = height;
  draw(c.getContext('2d'), size, height);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = grey(rnd() > 0.5 ? 255 : 0, a * rnd()); g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };

// Ashlar blocks: courses of staggered stones with dark mortar lines.
export const stone = (base, rows) => canvasTexture(512, (g, w) => {
  const rh = w / rows;
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let r = 0; r < rows; r++) {
    for (let x = (r % 2) * -40; x < w;) {
      const bw = 70 + Math.floor(rnd() * 3) * 22;
      g.fillStyle = grey(rnd() > 0.5 ? 255 : 40, 0.04 + rnd() * 0.1); g.fillRect(x, r * rh, bw, rh);
      g.fillStyle = grey(30, 0.45); g.fillRect(x, r * rh, 2, rh);
      g.fillStyle = grey(255, 0.25); g.fillRect(x + 2, r * rh + 2, bw - 2, 2);
      x += bw;
    }
    g.fillStyle = grey(30, 0.45); g.fillRect(0, r * rh, w, 2);
  }
  speckle(g, w, w, 9000, 0.14);
});
export const noisy = (base, n = 6000, a = 0.18) => canvasTexture(256, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); speckle(g, w, w, n, a); });
export const painted = base => canvasTexture(256, (g, w) => {
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 1500, 0.08);
  g.fillStyle = grey(0, 0.18); g.fillRect(0, 0, w, 3);
  for (let x = 16; x < w; x += 32) for (const y of [14, w - 12]) { // rivets
    g.fillStyle = grey(0, 0.35); g.beginPath(); g.arc(x + 1, y + 1.5, 4, 0, 7); g.fill();
    g.fillStyle = grey(255, 0.35); g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
  }
});
export const planks = base => canvasTexture(256, (g, w) => {
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = grey(rnd() > 0.5 ? 255 : 0, 0.08 * rnd()); g.fillRect(x, 0, 32, w);
    g.fillStyle = grey(0, 0.45); g.fillRect(x, 0, 2, w);
    g.fillRect(x, rnd() * w, 32, 2);
  }
  speckle(g, w, w, 2500, 0.1);
});
