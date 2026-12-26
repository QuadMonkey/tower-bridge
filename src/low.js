// The lighter files built by tools/build-phone.mjs: who is on a phone, and how they are loaded. Safe to import under Node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; // as main.js

export async function loadGz(loader, url) {
  loader.manager.itemStart(url);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    let data = await r.arrayBuffer();
    const head = new Uint8Array(data, 0, 2); // a host may already have unpacked it
    if (head[0] === 0x1f && head[1] === 0x8b) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return await loader.parseAsync(data, '');
  } finally { loader.manager.itemEnd(url); }
}

// Phone textures: the same names under textures/phone; the old road and dressed-stone maps the realistic look replaces are not fetched.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAICAgAAAACwAAAAAAQABAAACAkQBADs=';
export function phoneTextures(manager) {
  const file = url => /textures\/(asphalt|graniteSmooth)(_n)?\.webp$/.test(url) ? BLANK
    : url.replace(/textures\/(?!phone\/)(?!real\/wear_)((?:real\/)?\w+\.webp)$/, 'textures/phone/$1');
  for (const m of [manager, THREE.DefaultLoadingManager]) m.setURLModifier(file);
}

// Drawn canvases (room art, signs, lettering) at half size or less.
export function capCanvases(root) {
  root.traverse(o => {
    for (const m of [o.material].flat()) for (const t of [m?.map, m?.alphaMap, m?.emissiveMap]) {
      const image = t?.image;
      if (!(image instanceof HTMLCanvasElement)) continue;
      const size = Math.max(image.width, image.height), max = size >= 4096 ? 2048 : size === 768 ? 512 : 1024; // 768: the walkway's display boards
      if (size <= max) continue;
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * max / size), height: Math.round(image.height * max / size) });
      c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
      t.image = c;
      t.needsUpdate = true;
    }
  });
}

// One model placed at several spots, in one draw call for each of its meshes. `merge` first joins meshes that share a material.
export function copies(model, places, merge = false) {
  model.updateMatrixWorld(true);
  const lists = new Map();
  model.traverse(o => {
    if (!o.isMesh) return;
    const key = merge ? o.material : o;
    const list = lists.get(key) ?? lists.set(key, []).get(key);
    list.push(o);
  });
  const group = new THREE.Group(), at = new THREE.Matrix4();
  for (const list of lists.values()) {
    let geometry = list[0].geometry, base = list[0].matrixWorld;
    if (list.length > 1) {
      geometry = mergeGeometries(list.map(o => o.geometry.clone().applyMatrix4(o.matrixWorld)));
      if (!geometry) throw new Error('cannot join the meshes of ' + list[0].name);
      base = new THREE.Matrix4();
    }
    const mesh = new THREE.InstancedMesh(geometry, list[0].material, places.length);
    places.forEach((place, i) => mesh.setMatrixAt(i, at.multiplyMatrices(place, base)));
    mesh.computeBoundingSphere();
    mesh.name = list[0].name;
    group.add(mesh);
  }
  return group;
}
export const place = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
