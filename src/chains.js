// Suspension chains and abutment towers (tools/blender/chains.py). World coordinates.
import * as THREE from 'three';
import { DECK, ABUT_Z } from './level.js';
import { realPaint, withWear, wearMap } from './real-materials.js';
import { loadGz, copies, place as spot } from './low.js';
import { chain } from './real-detail.js';
import { rivetField, updateRivets } from './rivets.js';

const CHAIN_X = 9.2, TIE_X = 8.85;

export async function loadChains({ loader, mats, detail }) {
  // realistic look: the abutment is the new shape with less detail; phones also get chains without rivet heads and no added joints
  const real = mats.granite.isMeshStandardMaterial, phone = real && detail === 'low';
  const [chains, abutment] = (await Promise.all([
    phone ? loadGz(loader, './models/phone/chains.glb.gz') : loader.loadAsync('./models/chains.glb'),
    real ? loadGz(loader, './models/low/abutment.glb.gz') : loader.loadAsync('./models/abutment.glb'),
  ])).map(g => g.scene);
  const red = new THREE.MeshLambertMaterial({ color: 0xa8261f, emissive: 0x1a0403 });
  red.name = 'chainRed';
  const boss = new THREE.MeshLambertMaterial({ color: 0xc4372c, emissive: 0x220605 }); // the raised centre, a tone up so its bolts read
  // the chains' own sky turquoise (photos A019-A021), lifted in shade; the shared steelPale stays for rails and lamps
  const blue = mats.steelPale.clone();
  blue.map = null;
  blue.color.set(0x84ccec);
  blue.emissive.set(0x123646);
  blue.name = 'chainBlue';
  // carved and cast work on the abutments (photos A006-A009, A015)
  const carved = new THREE.MeshLambertMaterial({ vertexColors: true }), lead = new THREE.MeshLambertMaterial({ color: 0x9aa0a4, side: THREE.DoubleSide });
  const bronze = new THREE.MeshPhongMaterial({ color: 0x2b2e30, specular: 0x565a5e, shininess: 30 });
  const pewter = new THREE.MeshPhongMaterial({ color: 0x8b9092, specular: 0x666a6e, shininess: 40 });
  const parapetBlue = new THREE.MeshPhongMaterial({ color: 0x2f67b4, specular: 0x26303a, shininess: 35 }); // as deck.js deepBlue
  const shade = new THREE.MeshLambertMaterial({ color: 0x101c28 }); // inside of the chain openings (TB081)
  const own = { red, boss, parapetBlue, steelPale: blue, carved, lead, bronze, pewter, shade };
  if (mats.granite.isMeshStandardMaterial) { // the realistic look (level.js imports this file under Node, so no look.js here)
    for (const k of ['red', 'boss', 'parapetBlue', 'steelPale', 'bronze']) own[k] = realPaint(own[k]);
    for (const k of ['steelWhite', 'steelBlue', 'steelBrown']) own[k] = realPaint(mats[k]);
    // abutment arch: thin joints, and granite cooled where the ground's bounce light turns it sandy
    own.joint = new THREE.MeshLambertMaterial({ color: 0x3c4044 });
    const stone = mats.granite; // its shader sets the colour outright, so cool it in the shader
    own.archstone = Object.assign(stone.clone(), { userData: stone.userData, customProgramCacheKey: () => 'archstone' + stone.customProgramCacheKey(), onBeforeCompile: (sh, r) => {
      stone.onBeforeCompile(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', 'diffuseColor.rgb *= vec3(0.82, 0.91, 1.03);\n#include <metalnessmap_fragment>');
    } });
    carved.color.setRGB(0.95, 1.02, 1.14); // the carved stone to the photos' grey, as real-materials.js
  }
  // round rivet heads near the camera in the realistic look (rivets.js); Low keeps the four-sided ones
  const dome = mats.granite.isMeshStandardMaterial;
  const rivets = [];
  const material = o => {
    const m = own[o.material.name] ?? mats[o.material.name];
    if (!m) throw new Error('chains material ' + o.material.name);
    return m;
  };
  const group = new THREE.Group();
  group.name = 'chains';
  const fineRivets = [], fine = dome && !phone && chain({ blue: own.steelPale, white: own.steelWhite, red: own.red });
  // one side span, drawn four times: the chain is the same from both sides, so a half turn serves the north
  const at = new THREE.Matrix4(), place = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI);
  const stud = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), size = new THREE.Vector3();
  for (const o of chains.children) {
    const x = o.name.startsWith('tie') ? TIE_X : CHAIN_X, inst = o.userData.inst, each = inst ? inst.length / 7 : 1;
    const mesh = new THREE.InstancedMesh(o.geometry, material(o), 4 * each);
    for (let i = 0; i < 4; i++) {
      place.makeTranslation(i % 2 ? x : -x, DECK, 0);
      if (i > 1) place.premultiply(turn);
      for (let j = 0; j < each; j++) {
        if (inst) {
          const r = inst[j * 7 + 6];
          q.setFromUnitVectors(up, n.fromArray(inst, j * 7 + 3).normalize());
          stud.compose(p.fromArray(inst, j * 7), q, size.setScalar(r));
          mesh.setMatrixAt(i * each + j, at.multiplyMatrices(place, stud));
        } else mesh.setMatrixAt(i, place);
      }
    }
    group.add(mesh);
    if (inst && dome) rivets.push(mesh);
  }
  if (fine) { // the realistic look: plates, pins and hanger ends, and rivets that cost only when near
    const detail = new THREE.Group(), fields = new THREE.Group(), lists = new Map(), normal = new THREE.Matrix3();
    const list = m => lists.get(m) ?? lists.set(m, []).get(m);
    for (let i = 0; i < 4; i++) {
      place.makeTranslation(i % 2 ? CHAIN_X : -CHAIN_X, DECK, 0);
      if (i > 1) place.premultiply(turn);
      const span = fine.group.clone();
      span.applyMatrix4(place);
      detail.add(span);
    }
    // every rivet in world space: the file's own (chains.glb) and the added rows on the flanges and webs
    const push = (material, x, matrix, r) => {
      p.set(r[0], r[1], r[2]).setX(r[0] + x).applyMatrix4(matrix);
      n.set(r[3], r[4], r[5]).applyMatrix3(normal.setFromMatrix4(matrix));
      list(material).push([p.x, p.y, p.z, n.x, n.y, n.z, r[6]]);
    };
    for (let i = 0; i < 4; i++) {
      at.makeTranslation(0, DECK, 0);
      if (i > 1) at.premultiply(turn);
      const x = i % 2 ? CHAIN_X : -CHAIN_X;
      for (const o of chains.children) {
        const inst = o.userData.inst;
        if (!inst) continue;
        const dx = o.name.startsWith('tie') ? Math.sign(x) * TIE_X : x;
        for (let j = 0; j < inst.length; j += 7) push(material(o), dx, at, inst.slice(j, j + 7));
      }
      for (const r of fine.rivets) push(own.steelPale, x, at, r);
    }
    for (const [m, all] of lists) rivetField(all, m, fields);
    group.add(detail, fields);
    group.userData.update = (camera, quality) => {
      const on = quality !== 'low';
      detail.visible = fields.visible = on;
      for (const mesh of rivets) mesh.visible = !on;
      if (on) updateRivets(fields, camera);
    };
  }
  // both ends are one model, the north one turned half round; shares geometry and materials
  const pair = (model, wear, light) => {
    const worn = new Map();
    model.traverse(o => {
      if (!o.isMesh) return;
      if (o.material.name === 'carved') weather(o.geometry);
      o.material = withWear(material(o), wear, worn);
    });
    return copies(model, [spot(0, DECK, ABUT_Z), spot(0, DECK, -ABUT_Z, Math.PI)], light);
  };
  const plain = real ? pair(abutment, wearMap(loader, 'wear_abutment_low'), true) : pair(abutment);
  group.add(plain);
  if (phone) { // the carving is a pixel or two from far off
    const carved = plain.children.filter(o => o.material.name === 'carved');
    group.userData.update = camera => {
      const p = camera.position;
      for (const o of carved) o.visible = Math.hypot(p.x, p.y - DECK - 12, Math.abs(p.z) - ABUT_Z) < 90;
    };
  }
  if (real && !phone) { // tools/blender/abutment_real.py; phones never fetch it
    const fine = pair((await loader.loadAsync('./models/abutment_real.glb')).scene, wearMap(loader, 'wear_abutment'));
    group.add(fine);
    const update = group.userData.update;
    group.userData.update = (camera, quality) => {
      update(camera, quality);
      fine.visible = quality !== 'low';
      plain.visible = !fine.visible;
    };
  }
  return group;
}

// pale stone on the sheltered faces, lichen-darkened where the rain falls, with blotches
function weather(g) {
  if (g.attributes.color) return;
  const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(), top = new THREE.Color(0x55584a), side = new THREE.Color(0xb6b0a2);
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const blotch = Math.sin(p.getX(i) * 17 + p.getZ(i) * 11) * Math.sin(p.getY(i) * 13 - p.getZ(i) * 19);
    c.copy(side).lerp(top, Math.min(1, Math.max(0, n.getY(i) * .9 + blotch * .7 + .12))).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Collision, using level.js's helpers. Replaces its "abutment towers" block.
export function addChainsLevel({ box, line, post, both }) {
  for (const e of [-1, 1]) {
    const z0 = e * (ABUT_Z - 3.75), z1 = e * (ABUT_Z + 3.75);
    both(k => {
      box(k * 7, k * 11.5, DECK, 23, e * (ABUT_Z - 4.25), e * (ABUT_Z + 4.25), null); // jamb and corner pier
      line([[k * CHAIN_X, e * 101], [k * CHAIN_X, e * 109]], 0.33, 'chain'); // the low point dips to the parapet, at body height
      // land-side chain below head height, down to its anchorage (z 161..167)
      line([[k * TIE_X, e * 160.5], [k * TIE_X, e * 167]], 0.32, 'chain');
    });
    post(e * 10.75, e * (ABUT_Z + 3.55), 1.45, 'turret');
    box(-11.5, 11.5, -0.5, DECK - 0.5, z0, z1, null);
  }
}
