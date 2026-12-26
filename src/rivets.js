// Rivet heads in cells, so that only the ones near the camera cost anything: round close to, four-sided further
// off, none beyond that. A rivet is [x, y, z, nx, ny, nz, radius] in world metres.
import * as THREE from 'three';
import { PHONE } from './real-detail.js';

const CELL = 16, NEAR = PHONE ? 0 : 11, FAR = PHONE ? 20 : 30; // at 30 m a head is about two pixels
const dome = new THREE.SphereGeometry(0.9, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.65, 1);
const flat = new THREE.ConeGeometry(1, 0.6, 4, 1, true).translate(0, 0.3, 0);

export function rivetField(rivets, material, group = new THREE.Group()) {
  const cells = new Map();
  for (const r of rivets) {
    const key = [r[0], r[1], r[2]].map(v => Math.floor(v / CELL)).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(r);
  }
  const at = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(flat, material, list.length);
    list.forEach((r, i) => mesh.setMatrixAt(i, at.compose(p.fromArray(r, 0), q.setFromUnitVectors(up, n.fromArray(r, 3).normalize()), s.setScalar(r[6]))));
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

export function updateRivets(group, camera) {
  for (const m of group.children) {
    const d = camera.position.distanceTo(m.boundingSphere.center) - m.boundingSphere.radius;
    m.visible = d < FAR;
    m.geometry = d < NEAR ? dome : flat;
  }
}
