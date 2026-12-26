import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { painted } from './textures.js';
import { createAtmosphere } from './atmosphere.js';
import { loadWalkways } from './walkway.js';
import { loadDeck } from './deck.js';
import { loadInterior } from './interior.js';
import { loadChains } from './chains.js';
import { loadEngineOutside, loadEngineInside, nearEngine } from './engine.js';
import { TOWER_Z, DECK } from './level.js';
import { addRiverside } from './riverside.js';
import { REAL } from './look.js';
import { withWear, wearMap } from './real-materials.js';
import { loadGz, copies, place, capCanvases } from './low.js';

// ---- modelled parts ----
// Each part is loader({ loader, mats }) -> THREE.Group, in world coordinates. A group may set userData.update(camera, quality).
// To add one: import it and list it in PARTS.
async function loadTowers({ loader, mats, detail }) {
  // the realistic look: the new shapes with less detail (tools/build-phone.mjs), for phones and for Low
  const plain = (REAL ? await loadGz(loader, './models/low/tower.glb.gz') : await loader.loadAsync('./models/tower.glb')).scene;
  // inside the road arch (TB050): near-black plate, and turquoise rivet strips on the ribs
  // clone() drops the grain shader hook, so carry it over
  const tinted = (base, color) => Object.assign(base.clone(), { color: new THREE.Color(color), userData: base.userData, onBeforeCompile: base.onBeforeCompile, customProgramCacheKey: base.customProgramCacheKey });
  // light warm Portland ashlar on turrets and dressings, warmer rough granite walls (additional photos 012, 015)
  const warm = (base, r, g, b) => tinted(base, new THREE.Color().setRGB(r, g, b));
  const own = { steelBrown: tinted(mats.steelWhite, 0x2c323b), rivets: tinted(mats.rivets, 0x6fb4bd), graniteSmooth: warm(mats.graniteSmooth, 1.45, 1.34, 1.16), granite: warm(mats.granite, 1.16, 1.09, .98) };
  own.lead = new THREE.MeshLambertMaterial({ color: 0x80878b }); // thin weathered lead on the hips (realistic towers only)
  own.lead.name = 'lead';
  const dress = (model, wear) => {
    const worn = new Map(); // the same materials, plus this model's baked wear map
    model.traverse(o => {
      if (!o.isMesh) return;
      let m = own[o.material.name] ?? mats[o.material.name];
      if (!m) throw new Error('tower material ' + o.material.name);
      o.material = withWear(m, wear, worn);
    });
    return model;
  };
  dress(plain, REAL ? wearMap(loader, 'wear_north_low') : undefined);
  // both ends are one model, the south one turned half round
  const both = model => copies(model, [place(0, DECK, -TOWER_Z), place(0, DECK, TOWER_Z, Math.PI)]);
  const light = both(plain), group = new THREE.Group().add(light);
  if (REAL && detail !== 'low') { // carved, bevelled and weathered towers (tools/blender/tower_real.py); phones never fetch them
    const towers = both(dress((await loader.loadAsync('./models/tower_real.glb')).scene, wearMap(loader, 'wear_north')));
    group.add(towers);
    group.userData.update = (camera, quality) => {
      towers.visible = quality !== 'low';
      light.visible = !towers.visible;
    };
  }
  return group;
}
// Phones get the same rooms from rounded, compressed copies (models/phone).
const lighter = ctx => ctx.detail !== 'low' ? ctx : {
  ...ctx,
  loader: { manager: ctx.loader.manager, loadAsync: url => loadGz(ctx.loader, url.replace(/models\/([\w-]+)\.glb$/, 'models/phone/$1.glb.gz')) },
};
// On phones the tower rooms are drawn only from in or near their tower or the walkways.
async function loadRooms(ctx) {
  const { group } = await loadInterior(lighter(ctx));
  if (ctx.detail !== 'low') return group;
  capCanvases(group);
  const outer = new THREE.Group().add(group);
  outer.userData.update = (camera, quality) => {
    const p = camera.position;
    group.visible = (Math.abs(Math.abs(p.z) - TOWER_Z) < 32 && Math.abs(p.x) < 24 && p.y < 70) || (p.y > 38 && p.y < 48 && Math.abs(p.x) < 12 && Math.abs(p.z) > 22 && Math.abs(p.z) < 40);
    group.userData.update?.(camera, quality);
  };
  return outer;
}
// The Engine Rooms' inside is fetched only when first near.
async function loadEngine(ctx) {
  const group = new THREE.Group();
  let part, loading;
  group.userData.update = camera => {
    if (part) part.update(performance.now() / 1000, camera.position);
    else if (!loading && nearEngine(camera.position))
      loading = loadEngineInside(lighter(ctx)).then(p => { part = p; if (ctx.detail === 'low') capCanvases(p.group); group.add(p.group); }).catch(console.error);
  };
  return group;
}
// The Engine Rooms' way in is small and behind the south abutment: on phones it is drawn only from near that end.
async function outside(ctx) {
  const g = await loadEngineOutside(lighter(ctx));
  if (ctx.detail !== 'low') return g;
  capCanvases(g);
  const outer = new THREE.Group().add(g);
  outer.userData.update = (camera, quality) => {
    g.visible = camera.position.distanceTo(new THREE.Vector3(0, DECK, 165)) < 120;
    g.userData.update?.(camera, quality);
  };
  return outer;
}
const PARTS = [loadTowers, loadWalkways, loadDeck, loadChains, outside, loadEngine, loadRooms];
export const loadParts = ctx => Promise.all(PARTS.map(load => load(ctx))).then(parts => (ctx.detail === 'low' && parts.forEach(capCanvases), parts));

export function buildScene(level, city, mats, parts) {
  const scene = new THREE.Scene();
  const air = createAtmosphere(scene, city.water);

  // ---- the few plain boxes level.js still asks for (door rope and posts, sign board): one mesh per material ----
  const paint = (color, extra) => new THREE.MeshLambertMaterial({ map: painted(color), ...extra });
  const M = { blue: mats.steelBlue, red: paint('#a8322d'), brass: paint('#b08d4a', { emissive: 0x221a08 }), wood: mats.oak };
  const lit = [];
  for (const [name, material] of Object.entries(M)) {
    const list = level.boxes.filter(b => b.mat === name).map(b => new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.matrixAutoUpdate = false;
    lit.push(mesh);
    scene.add(mesh);
  }
  const unknown = level.boxes.find(b => !M[b.mat]);
  if (unknown) throw new Error('no material for level box ' + unknown.mat);

  const london = addRiverside(scene, city);

  // ---- modelled parts; shadows and quality settings reach every mesh ----
  scene.add(...parts);
  const materials = new Set();
  scene.traverse(o => o.isMesh && materials.add(o.material));
  for (const p of parts) p.traverse(o => {
    const m = o.material;
    if (o.isMesh && (m.isMeshLambertMaterial || m.isMeshStandardMaterial) && !m.transparent) lit.push(o);
  });
  return {
    scene, sun: air.sun, mist: air.mist, lit, materials: [...materials],
    update(t, camera, quality) {
      air.update(t);
      london.update(t, quality);
      for (const p of parts) p.userData.update?.(camera, quality);
    },
  };
}
