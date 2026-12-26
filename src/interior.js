// Inside the towers (tools/blender/interior.py) and the ticket office fittings.
// Everything is unlit: daylight from the windows and the lamps is baked into vertex colours here, so it costs nothing per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, rnd } from './textures.js';
import { interiorArt, officeArt } from './interior-art.js';
import { envMap } from './engine.js';
import PLAN from './deck-plan.js';
import { REAL } from './look.js';
import { indoor, whenBaked, balancer, copyOf, setIndoorQuality, uReal } from './indoor.js';
export { addInteriorLevel } from './interior-level.js';

const TOWER_Z = 41.5, DECK = 9;
const GROUPS = ['stair', 'halfN', 'halfS', 'topN', 'topS', 'roof', 'leaf'];
export const ROOF_TOP = 57.2; // just under the flat of tower.py's roof (57.4); the lattice is stretched from its foot at y 49
const ROOF_Y = 49, ROOF_H0 = 57.2;
// glossy paint, varnish and brass: one mesh per room reflecting the engine rooms' little lamp-lit environment
const SHINY = new Set(['steelBrown', 'rail', 'brass', 'green', 'dome', 'ochre', 'taupe']);

// what each material is made of, for the realistic look's surface detail (indoor.js)
const MADE_OF = {
  brick: 'brick', stone: 'portland darkstone concrete', wood: 'oak timber greyoak greyplank boards', satin: 'cream paint soffit white nosing frost figure canvas',
  gloss: 'steelBrown rail gloss green dome ochre taupe red braceGrey hazard studs', iron: 'plate black case plinth', metal: 'steel brass', matte: 'tread mat curtain rope',
  lamp: 'lamp amber lampCool led', pane: 'pane', glass: 'glass',
};
const kindOf = name => Object.keys(MADE_OF).find(k => MADE_OF[k].split(' ').includes(name)) ?? 'art';

// the bake leaves the stair looking a little darker than before; this puts it back
const STAIR_GAIN = 1.15;

// ---- materials ----
function materials(mats) {
  const basic = extra => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...extra });
  const flat = color => basic({ color });
  const glow = color => new THREE.MeshBasicMaterial({ color, fog: false });
  const tex = (size, draw, height) => { const t = canvasTexture(size, draw, height); t.anisotropy = 4; return t; };
  const map = (m, tint = 0xffffff) => basic({ map: mats[m].map, color: tint });
  const speckle = (g, w, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * w, 2, 2); } };
  // London stock brick: 225 x 75 mm with joints, 18 courses to the 1.35 m tile, low contrast
  const brick = tex(512, (g, w) => {
    const h = w / 18, l = w / 6;
    g.fillStyle = '#9d9482'; g.fillRect(0, 0, w, w);
    const tones = ['#8d704a', '#7a5f42', '#9b7d52', '#6e503a', '#5e5040', '#85694a', '#7c5a3c', '#4f4034'];
    for (let r = 0; r < 18; r++) for (let k = -1; k < 6; k++) {
      const x = (k + (r % 2) / 2) * l, tone = tones[Math.floor(rnd() * tones.length)];
      // the brick that runs off the right edge comes back in on the left
      for (const at of x < 0 ? [x, x + w] : [x]) { g.fillStyle = tone; g.fillRect(at + 1.5, r * h + 1.5, l - 3.5, h - 3.5); }
    }
    for (let i = 0; i < 40; i++) {
      const x = rnd() * w, y = rnd() * w, d = g.createRadialGradient(x, y, 0, x, y, 30 + rnd() * 60);
      d.addColorStop(0, 'rgba(40,30,20,0.16)'); d.addColorStop(1, 'rgba(40,30,20,0)');
      g.fillStyle = d; g.fillRect(x - 90, y - 90, 180, 180);
    }
    speckle(g, w, 9000, 0.14);
  });
  // two rows of one domed rivet head each (brown above, cream below), repeated along a strip
  const studs = tex(64, (g, w) => {
    // small, low domes with no painted shadow, so they sit in the plate rather than float over it
    [['#59402c', '#765638', '#a98763'], ['#a89a78', '#cdc0a0', '#efe6cf']].forEach(([edge, mid, shine], row) => {
      const y = row * w + w / 2, d = g.createRadialGradient(w / 2 - 4, y - 5, 1, w / 2, y, 15);
      d.addColorStop(0, shine); d.addColorStop(0.45, mid); d.addColorStop(1, edge);
      g.fillStyle = d; g.beginPath(); g.arc(w / 2, y, 14, 0, 7); g.fill();
    });
  }, 128);
  studs.flipY = false;
  // decal sheet, three cells: a soft blob, an edge that fades away, a window's light with its mullions
  const sheet = canvasTexture(384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const c = w / 3;
    let d = g.createRadialGradient(c / 2, h / 2, 4, c / 2, h / 2, c / 2);
    d.addColorStop(0, 'rgba(255,255,255,0.75)'); d.addColorStop(0.55, 'rgba(255,255,255,0.45)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(0, 0, c, h);
    d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, 'rgba(255,255,255,0.6)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(c, 0, c, h);
    g.save(); g.filter = 'blur(5px)';
    d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, 'rgba(255,255,255,0.34)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d;
    for (let i = 0; i < 4; i++) g.fillRect(2 * c + 12 + i * 27, 4, 21, h - 14);
    g.restore();
  }, 128);
  sheet.flipY = false;
  sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
  const decal = new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  const M = {
    brick: basic({ map: brick }), cream: map('cream'), steelBrown: flat(0x5e3f26), portland: map('portland', 0xe8dfd0),
    oak: map('oak', 0xbcb0a0), timber: map('timber', 0xc4b4a0),
    // ribbed rubber mats: lines across the tread
    tread: basic({ map: tex(128, (g, w) => { g.fillStyle = '#8a857c'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 10) { g.fillStyle = '#6b675f'; g.fillRect(0, y, w, 4); g.fillStyle = '#a5a096'; g.fillRect(0, y + 4, w, 2); } speckle(g, w, 700, 0.2); }) }),
    plate: basic({ map: tex(128, (g, w) => { g.fillStyle = '#4a4742'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#2f2d29'; g.beginPath(); g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 9, 3.6, 0, 7); g.fill(); g.fillStyle = '#726d64'; g.beginPath(); g.arc(x * 16 + 7 + (y % 2) * 8, y * 16 + 7, 2.2, 0, 7); g.fill(); } speckle(g, w, 600, 0.2); }) }),
    rail: flat(0x4e1a14), studs: basic({ map: studs, alphaTest: 0.5, side: THREE.DoubleSide }), shadow: decal, pool: decal,
    // misty daylight behind diamond leaded lights: pale, slightly uneven quarries, never a flat white
    pane: new THREE.MeshBasicMaterial({ fog: false, map: tex(256, (g, w) => {
      const sky = g.createLinearGradient(0, 0, w, w);
      sky.addColorStop(0, '#cbd5da'); sky.addColorStop(0.5, '#e6e9e6'); sky.addColorStop(1, '#cbd5da');
      g.fillStyle = sky; g.fillRect(0, 0, w, w);
      const d = w / 4;
      for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
        if ((i + j) % 2) continue;
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,250' : '110,135,140'},${rnd() * 0.22})`;
        g.beginPath(); g.moveTo(i * d / 2, j * d / 2 - d / 2); g.lineTo(i * d / 2 + d / 2, j * d / 2); g.lineTo(i * d / 2, j * d / 2 + d / 2); g.lineTo(i * d / 2 - d / 2, j * d / 2); g.fill();
      }
      g.strokeStyle = '#1e2224'; g.lineWidth = 6;
      for (let k = -w; k <= 2 * w; k += d) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + w, w); g.moveTo(k, 0); g.lineTo(k - w, w); g.stroke(); }
    }) }),
    concrete: basic({ map: tex(256, (g, w) => { g.fillStyle = '#69655f'; g.fillRect(0, 0, w, w); speckle(g, w, 5000, 0.16); }) }),
    curtain: basic({ color: 0x3b4352 }), greyplank: map('oak', 0x8496ad),
    // cream painted boarding in the South Tower roof
    boards: basic({ map: tex(128, (g, w) => { g.fillStyle = '#d8cdac'; g.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 16) { g.fillStyle = '#9d9172'; g.fillRect(x, 0, 2, w); g.fillStyle = '#eee6c8'; g.fillRect(x + 2, 0, 2, w); } speckle(g, w, 500, 0.12); }) }),
    paint: flat(0xf2ead2), soffit: flat(0xd6c9a8), gloss: flat(0x4a2a19), nosing: flat(0xe9e6da), steel: flat(0xb4b8ba), black: flat(0x17181a), white: flat(0xe8e7e2),
    brass: flat(0xab8844), red: flat(0x7c201c), green: flat(0x22473a), plinth: flat(0x74777a), canvas: flat(0xb8781f), dome: flat(0x5a4026), mat: flat(0x191a1b),
    rope: flat(0x8f6e45), ochre: flat(0x8d6434), taupe: flat(0x7d5a34), frost: flat(0xb9c2b0), braceGrey: flat(0x857b6c), greyoak: map('oak', 0x9c968e), figure: flat(0xd6d3ca), hazard: flat(0xdcb51f),
    lamp: glow(0xffdfa8), amber: glow(0xffa94d), darkstone: flat(0x6e5e4a), case: flat(0x45474b), lampCool: glow(0xf4f8ff), led: glow(0x3b95ff),
    glass: new THREE.MeshBasicMaterial({ color: 0xbfd4d8, transparent: true, opacity: 0.16, depthWrite: false, fog: false }),
  };
  for (const k of Object.keys(M)) if (k !== 'pool') M[k].name = k;
  M.cream.side = THREE.DoubleSide;
  M.studs.color.setRGB(1.5, 1.42, 1.35); // the domes catch more light than the plate
  return M;
}

// all the displays on one sheet, so a room's pictures and signs are a single draw call
function atlas(art) {
  const W = 4096, at = {};
  let x = 0, y = 0, row = 0;
  for (const [name, m] of Object.entries(art).filter(([, m]) => !m.userData.own).sort((a, b) => b[1].map.image.height - a[1].map.image.height)) {
    const { width: w, height: h } = m.map.image;
    if (x + w > W) { x = 0; y += row + 8; row = 0; }
    at[name] = [x, y, w, h];
    x += w + 8;
    row = Math.max(row, h);
  }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + row);
  const sheet = canvasTexture(W, g => {
    g.clearRect(0, 0, W, H);
    for (const [name, m] of Object.entries(art)) if (at[name]) g.drawImage(m.map.image, at[name][0], at[name][1]);
  }, H);
  sheet.flipY = false;
  sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
  sheet.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, alphaTest: 0.5, fog: false, side: THREE.DoubleSide });
  return { at, w: W, h: H, material };
}

// ---- baked light ----
function baker(lights, windows) {
  const L = GROUPS.map(() => []), W = GROUPS.map(() => []);
  for (let i = 0; i < lights.length; i += 8) L[lights[i]].push(lights.slice(i + 1, i + 8));
  for (let i = 0; i < windows.length; i += 8) W[windows[i]].push(windows.slice(i + 1, i + 8));
  // wall planes, for a little darkness in the corners
  const PX = [9.65, -9.65, -5.7, -5.6, -5.35, 5.35, 5.6], PZ = [4.9, -4.9];
  return (g, x, y, z, nx, ny, nz, out) => {
    const up = 0.86 + 0.14 * ny;
    // a soft fill from one side, so faces that meet never come out the same tone
    const fill = 0.03 * nx - 0.022 * nz;
    // the upper part of a room falls into shadow; pale undersides on the stair catch light off the flights below
    const floorY = g === 1 || g === 2 ? 22.2 : g === 3 || g === 4 ? 42 : null;
    const dusk = floorY === null ? 1 : 1 - 0.6 * THREE.MathUtils.smoothstep((y - floorY) / 7, 0.35, 0.95);
    const amb = up * (floorY === null ? 0.72 : 0.6) * dusk + (ny < -0.5 && floorY === null ? 0.2 : 0);
    let r = 0.3 * amb + fill, gr = 0.27 * amb + fill, b = 0.245 * amb + fill;
    for (const [lx, ly, lz, power, cr, cg, cb] of L[g]) {
      const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 90) continue;
      const k = 0.85 * power * (0.25 + 0.75 * Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + 1e-6))) / (1 + 1.15 * d2);
      r += k * cr; gr += k * cg; b += k * cb;
    }
    for (const [wx, wy, wz, wnx, , wnz, area] of W[g]) {
      const dx = x - wx, dy = y - wy, dz = z - wz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 200) continue;
      const inv = 1 / Math.sqrt(d2 + 1e-6), front = (dx * wnx + dz * wnz) * inv;
      // strongest low down in front of the glass, with a halo on the stone round it
      const k = 0.34 * area * Math.max(0, front + 0.2) * (0.2 + 0.8 * Math.max(0, -(dx * nx + dy * ny + dz * nz) * inv)) * (dy < 0 ? 1.25 : 0.8) / (2.5 + 0.6 * d2)
        + 0.2 * Math.max(0, 1 - d2 / 5);
      r += k * 0.86; gr += k * 0.94; b += k;
    }
    let ao = 1;
    for (const p of PX) { const d = Math.abs(x - p); if (Math.abs(nx) < 0.5 && d < 1.3) ao -= 0.32 * (1 - d / 1.3); }
    for (const p of PZ) { const d = Math.abs(z - p); if (Math.abs(nz) < 0.5 && d < 1.3) ao -= 0.32 * (1 - d / 1.3); }
    ao = Math.max(0.5, ao);
    return out.setRGB(Math.min(1.45, r * ao), Math.min(1.4, gr * ao), Math.min(1.35, b * ao));
  };
}

export async function loadInterior({ loader, mats }) {
  const gltf = await loader.loadAsync('./models/interior.glb');
  const variants = new Map(), jobs = []; // jobs: the colours the ray-traced light will rewrite
  const M = materials(mats), art = interiorArt();
  const info = gltf.scene.getObjectByName('info').userData;
  const bake = baker(info.lights, info.windows), c = new THREE.Color();

  const group = new THREE.Group();
  group.name = 'interior';
  const parts = Object.fromEntries(GROUPS.map(g => [g, new THREE.Group()]));
  const units = {};
  const buckets = new Map(); // room -> material -> geometries, so each room is a handful of draw calls
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const packed = atlas(art), env = envMap();
  const shiny = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, envMap: env, combine: THREE.AddOperation, reflectivity: 0.11 });
  for (const o of [...gltf.scene.children]) {
    if (!o.isMesh) continue;
    const [g, name] = o.name.split('__');
    if (g === 'unit') { units[name] = o.geometry; continue; }
    const material = name.startsWith('art_') ? art[name.slice(4)] : M[name];
    if (!material) throw new Error('interior material ' + name);
    const geo = o.geometry;
    geo.computeVertexNormals();
    if (name === 'shadow' || name === 'pool') {
      const colour = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colour.length; i += 3) colour.set(name === 'pool' ? [0.8, 0.88, 0.95] : [0, 0, 0], i);
      geo.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    } else if (material.vertexColors) {
      const p = geo.attributes.position, n = geo.attributes.normal, colour = new Float32Array(p.count * 3);
      const gi = GROUPS.indexOf(g === 'leaf' ? 'stair' : g);
      for (let i = 0; i < p.count; i++) {
        // the leaf is modelled at the origin and placed later: light it as at the lift door
        const at = g === 'leaf' ? [-7.66, 10.4, -4.2] : [p.getX(i), p.getY(i), p.getZ(i)];
        bake(gi, ...at, n.getX(i), n.getY(i), n.getZ(i), c).toArray(colour, i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      if (REAL && g !== 'leaf') geo.userData = { room: g === 'stair' ? 'stair:N' : g, name: o.name, old: colour.slice() };
    }
    let into = material;
    const count = geo.attributes.position.count;
    if (material.userData.own) into = material; // too big for the shared sheet
    else if (name.startsWith('art_')) {
      const [x, y, w, h] = packed.at[name.slice(4)], uv = geo.attributes.uv;
      for (let i = 0; i < count; i++) uv.setXY(i, (x + uv.getX(i) * w) / packed.w, (y + uv.getY(i) * h) / packed.h);
      into = packed.material;
    } else if (SHINY.has(name)) into = shiny;
    else if (!material.map && !material.transparent) into = flat;
    if (into !== material || !material.vertexColors) {
      // fold the material's colour into the vertices, so differently coloured things can share one mesh
      const colour = geo.attributes.color?.array ?? new Float32Array(count * 3).fill(1);
      for (let i = 0; i < count * 3; i++) colour[i] *= material.color.toArray()[i % 3];
      geo.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    }
    if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    if (REAL && name !== 'shadow' && name !== 'pool') {
      // one mesh per kind of surface; its vertex colours get a second, ray-traced set
      const cls = kindOf(name), lit = material.vertexColors || name in art || kindOf(name) === 'lamp';
      const key = into.uuid + cls;
      if (!variants.has(key)) {
        const v = into.userData.own ? into : copyOf(into);
        v.name = `${into.name || (into === shiny ? 'shiny' : 'flat')}-${cls}`;
        variants.set(key, indoor(v, cls, { lit, envTexture: env }));
      }
      geo.userData.albedo = into === material ? null : material.color.toArray();
      into = variants.get(key);
    }
    const room = buckets.get(g) ?? buckets.set(g, new Map()).get(g);
    (room.get(into) ?? room.set(into, []).get(into)).push(geo);
  }
  for (const [g, room] of buckets) for (const [material, list] of room) {
    if (REAL) for (const geo of list) geo.setAttribute('colorReal', geo.attributes.color.clone());
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    if (REAL) {
      if (g === 'stair') mesh.southColour = mesh.geometry.attributes.colorReal.clone();
      let at = 0;
      for (const geo of list) {
        const { room: id, name, old, albedo } = geo.userData;
        if (old) {
          const job = { at, old, albedo };
          jobs.push({ ...job, out: mesh.geometry.attributes.colorReal, room: id, key: g === 'stair' ? 'N:' + name : name });
          if (g === 'stair') jobs.push({ ...job, out: mesh.southColour, room: 'stair:S', key: 'S:' + name });
        }
        at += geo.attributes.position.count * 3;
        geo.userData = {};
      }
    }
    mesh.name = `interior_${g}_${material.name || (material === shiny ? 'shiny' : 'flat')}`;
    mesh.matrixAutoUpdate = false;
    parts[g].add(mesh);
  }

  // balusters, one instanced mesh per room
  units.baluster.computeVertexNormals();
  {
    // a fixed side light in the vertex colours, or a turned post reads as a flat board
    const n = units.baluster.attributes.normal, colour = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) colour.fill(0.55 + 0.75 * Math.max(0, 0.65 * n.getX(i) + 0.4 * n.getY(i) + 0.65 * n.getZ(i)) + 0.25 * Math.max(0, -n.getX(i)), i * 3, i * 3 + 3);
    units.baluster.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  }
  const balusterMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, envMap: env, combine: THREE.AddOperation, reflectivity: 0.13 });
  indoor(balusterMat, 'wood', { lit: true, envTexture: env });
  const m4 = new THREE.Matrix4(), brown = new THREE.Color(0x855628);
  // the same geometry with its own second colours
  const recoloured = (geo, attribute) => {
    const copy = new THREE.BufferGeometry().setIndex(geo.index);
    for (const [name, a] of Object.entries(geo.attributes)) copy.setAttribute(name, a);
    return copy.setAttribute('colorReal', attribute);
  };
  const posted = []; // baluster colours, for the ray-traced light
  const postLight = (mesh, key, room, posts) => {
    const out = new THREE.InstancedBufferAttribute(mesh.instanceColor.array.slice(), 3);
    posted.push({ key, room, posts, out });
    return recoloured(units.baluster, out);
  };
  for (const g of ['stair', 'topN', 'topS']) {
    const posts = info[g === 'stair' ? 'balusters' : 'balusters_' + g] ?? [];
    if (!posts.length) continue;
    const mesh = new THREE.InstancedMesh(units.baluster, balusterMat, posts.length / 3), gi = GROUPS.indexOf(g);
    for (let i = 0; i < posts.length; i += 3) {
      const [x, y, z] = posts.slice(i, i + 3);
      mesh.setMatrixAt(i / 3, m4.makeTranslation(x, y, z));
      // turned and varnished: each catches the light a little differently
      bake(gi, x, y + 0.5, z, 0, 0.3, 0, c).multiply(brown).multiplyScalar(1 + 0.45 * ((i / 3) % 3 === 0));
      mesh.setColorAt(i / 3, c);
    }
    mesh.name = 'interior_balusters';
    if (REAL) {
      const stair = g === 'stair';
      mesh.geometry = postLight(mesh, stair ? 'N:stair' : g, stair ? 'stair:N' : g, posts);
      if (stair) mesh.southGeo = postLight(mesh, 'S:stair', 'stair:S', posts);
    }
    parts[g].add(mesh);
  }
  for (const g of GROUPS) for (const o of parts[g].children) if (o.isInstancedMesh) o.computeBoundingSphere();

  whenBaked('interior', baked => {
    const light = balancer();
    for (const j of jobs) {
      j.raw = baked[j.key];
      if (j.raw?.length !== j.old.length) throw new Error('the baked light does not fit ' + j.key);
      light.add(j.room, j.old, j.raw);
    }
    for (const { out, at, room, old, raw, albedo } of jobs) {
      const colour = light.mix(room, old, raw, undefined, room.startsWith('stair') ? STAIR_GAIN : 1);
      for (let i = 0; i < colour.length; i++) out.array[at + i] = colour[i] * (albedo ? albedo[i % 3] : 1);
      out.needsUpdate = true;
    }
    for (const { key, room, posts, out } of posted) {
      for (let i = 0; i < posts.length; i += 3) {
        const [x, y, z] = posts.slice(i, i + 3), sides = [0, 1, 2, 3].map(k => baked[`bal${k}:${key}`]);
        bake(GROUPS.indexOf(key.split(':').pop()), x, y + 0.5, z, 0, 0.3, 0, c);
        const raw = Float32Array.from([0, 1, 2], j => (sides[0][i + j] + sides[1][i + j] + sides[2][i + j] + sides[3][i + j]) / 4);
        light.mix(room, c.toArray(), raw, raw);
        for (let j = 0; j < 3; j++) out.array[i + j] = raw[j] * brown.toArray()[j] * (1 + 0.45 * ((i / 3) % 3 === 0));
      }
      out.needsUpdate = true;
    }
  });

  // ---- the two towers: one stair, the south one turned half round ----
  const stretch = (ROOF_TOP - ROOF_Y) / (ROOF_H0 - ROOF_Y);
  parts.roof.scale.y = stretch;
  parts.roof.position.y = ROOF_Y * (1 - stretch);
  const southStair = parts.stair.clone(); // cloned before the North's lift leaves go on
  if (REAL) southStair.children.forEach((mesh, i) => {
    const north = parts.stair.children[i];
    if (north.southColour) mesh.geometry = recoloured(north.geometry, north.southColour);
    if (north.southGeo) { mesh.geometry = north.southGeo; mesh.computeBoundingSphere(); }
  });
  const towers = [['N', -TOWER_Z, 0], ['S', TOWER_Z, Math.PI]].map(([k, z, turn]) => {
    const tower = new THREE.Group();
    tower.position.z = z;
    tower.rotation.y = turn;
    const stair = k === 'N' ? parts.stair : southStair;
    const leaves = [];
    for (const y of k === 'N' ? [9, 42] : [9, 22.2, 42]) for (const [at, mirror] of [[-3.62, 1], [-4.78, -1]]) {
      const leaf = parts.leaf.clone();
      if (k === 'N' && y === 9) for (const o of leaf.children) { // blue doors on the North's ground floor (060)
        o.geometry = o.geometry.clone();
        for (const c of [o.geometry.attributes.color, o.geometry.attributes.colorReal].filter(Boolean))
          for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.08, c.getY(i) * 0.34, c.getZ(i) * 0.8);
      }
      leaf.position.set({ 9: -7.665, 22.2: -5.335, 42: -5.585 }[y], y, at);
      leaf.scale.z = mirror;
      leaves.push({ leaf, mirror, y, open: 0 });
      stair.add(leaf);
    }
    const half = parts['half' + k], top = new THREE.Group().add(parts['top' + k]);
    if (k === 'S') top.add(parts.roof);
    tower.add(stair, half, top);
    group.add(tower);
    return { z, stair, half, top, leaves, door: new THREE.Vector3((k === 'N' ? -1 : 1) * 8.3, 0, z + (k === 'N' ? -4.2 : 4.2)) };
  });
  const office = ticketOffice();
  group.add(signs(), office);

  // bands of light passing the car's glass while it travels
  const streak = canvasTexture(64, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [y, a] of [[20, 0.9], [70, 0.35], [180, 0.6]]) {
      const d = g.createLinearGradient(0, y - 18, 0, y + 18);
      d.addColorStop(0, '#000'); d.addColorStop(0.5, `rgba(255,236,196,${a})`); d.addColorStop(1, '#000');
      g.fillStyle = d; g.fillRect(0, y - 18, w, 36);
    }
  }, 256);
  const glowMat = new THREE.MeshBasicMaterial({ map: streak, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  // the three glazed walls of the car, in the north tower's frame
  const walls = new THREE.Group().add(...[[1.14, 0, -5.87, -4.2, Math.PI / 2], [1.68, 0, -6.7, -3.64, 0], [1.68, 0, -6.7, -4.76, 0]].map(([w, , x, z, turn]) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.2), glowMat);
    plane.position.set(x, 1.2, z);
    plane.rotation.y = turn;
    return plane;
  }));
  let trip = null;
  /** place(x, feetY, z, yaw) moves the player; done() hands control back. Takes 3 s. */
  function ride(l, place, done) {
    const north = l.at.z < 0, tower = towers[north ? 0 : 1], s = north ? -1 : 1, up = l.up;
    trip = {
      l, place, done, tower, t0: performance.now(),
      // the car has a door each end: in from the leg at the foot, out into the rooms above
      car: [s * (l.at.y === 9 ? 7.0 : 6.3), tower.door.z],
      inward: (north ? -1 : 1) * (l.at.y === 9 ? 1 : -1) * Math.PI / 2,
    };
    tower.stair.add(walls);
  }
  group.userData.ride = ride;

  function travel() {
    const { l, place, done, car, inward } = trip, e = (performance.now() - trip.t0) / 1000;
    const ease = t => THREE.MathUtils.smoothstep(t, 0, 1), lerp = THREE.MathUtils.lerp;
    const moving = e > 0.8 && e < 2.3;
    walls.visible = moving;
    walls.position.y = e < 1.55 ? l.at.y : l.y;
    streak.offset.y = (l.up ? 1 : -1) * e * 1.6;
    const turn = inward;
    if (e < 2.7) {
      // step in and watch the light go by; the floor changes mid-way, then turn round as the doors open
      const walk = ease(e / 0.45);
      place(lerp(l.at.x, car[0], walk), e < 1.55 ? l.at.y : l.y, lerp(l.at.z, car[1], walk), turn);
    } else {
      const out = ease((e - 2.7) / 0.4);
      place(lerp(car[0], l.x, out), l.y, lerp(car[1], l.z, out), turn + Math.atan2(Math.sin(l.yaw - turn), Math.cos(l.yaw - turn)) * out);
    }
    if (e >= 3.1) { walls.visible = false; trip = null; done(); }
    return e > 0.3 && e < 2.35; // doors shut
  }

  function update(camera, quality) {
    setIndoorQuality(quality);
    office.userData.update();
    const p = camera.position, shut = trip && travel(), riding = !!trip;
    for (const t of towers) {
      const dz = Math.abs(p.z - t.z), near = dz < 30 && Math.abs(p.x) < 34;
      t.stair.visible = near && (p.y < 42.5 || dz < 9);
      t.half.visible = near && p.y > 16 && p.y < 44;
      t.top.visible = p.y > 30 && dz < 46 && Math.abs(p.x) < 34;
      if (!t.stair.visible) continue;
      for (const l of t.leaves) {
        // the lift doors slide open as someone comes up to them
        const want = !shut && (riding || Math.abs(p.y - 1.65 - l.y) < 1.2 && Math.hypot(p.x - t.door.x * { 9: 8.3, 22.2: 4.7, 42: 4.9 }[l.y] / 8.3, p.z - t.door.z) < 2.3) ? 1 : 0;
        l.open += (want - l.open) * 0.12;
        l.leaf.scale.z = l.mirror * (1 - 0.94 * l.open);
      }
    }
  }
  group.userData.update = update;
  return { group, update };
}

// signs outside the two doors
function signs() {
  const group = new THREE.Group();
  for (const [s, z, text] of [[-1, -TOWER_Z - 3.4, 'TOWER ENTRANCE'], [1, TOWER_Z + 3.4, 'EXIT']]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.38), new THREE.MeshBasicMaterial({
      map: canvasTexture(512, (g, w, h) => {
        g.fillStyle = '#17365c'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff'; g.font = '600 76px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        text.split(' ').forEach((t, i, all) => g.fillText(t, w / 2, h * (i + 0.5) / all.length, w - 30));
      }, 216),
    }));
    sign.name = 'interior_door_sign';
    sign.position.set(s * 10.3, DECK + 2.86, z); // centred over the door, clear of the office feature wall
    sign.rotation.y = s * Math.PI / 2;
    group.add(sign);
  }
  return group;
}

// Ticket office fittings (photos aa_desk_*, visual_story_p3): two blue desks, the leaflet stand, queue tapes,
// purple notices and the pale feature wall, placed from the same plan as the drum in deck.py.
function ticketOffice() {
  const group = new THREE.Group(), o = PLAN.office, [x0, z0, x1, z1] = o.counter;
  const art = officeArt();
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.25), ...extra });
  const M = { blue: lambert(0x1f45a8), top: lambert(0xa9a3b2), chrome: lambert(0xaeb4ba), grey: lambert(0x9da1a5), tape: lambert(0x4a2f9e), black: lambert(0x15171a) };
  const lists = new Map();
  const add = (m, g) => (lists.get(m) ?? lists.set(m, []).get(m)).push(g.index ? g.toNonIndexed() : g);
  const box = (m, a, b, c, d, e, f) => add(m, new THREE.BoxGeometry(b - a, d - c, f - e).translate((a + b) / 2, (c + d) / 2, (e + f) / 2));
  const post = (m, x, z, y0, y1, r) => add(m, new THREE.CylinderGeometry(r, r, y1 - y0, 12).translate(x, (y0 + y1) / 2, z));
  // a slab with rounded corners in plan
  const slab = (m, a, b, c, d, e, f, r) => {
    const s = new THREE.Shape(), w = (b - a) / 2, h = (f - e) / 2;
    s.moveTo(-w + r, -h);
    for (const [cx, cy, from] of [[w - r, -h + r, -0.5], [w - r, h - r, 0], [-w + r, h - r, 0.5], [-w + r, -h + r, 1]]) s.absarc(cx, cy, r, from * Math.PI, (from + 0.5) * Math.PI);
    add(m, new THREE.ExtrudeGeometry(s, { depth: d - c, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2).translate((a + b) / 2, c, (e + f) / 2));
  };
  const card = (map, x, y, z, w, h, both) => {
    for (const s of both ? [-1, 1] : [-1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: 0xd8d8d8 }));
      m.position.set(x + s * 0.004, y, z);
      m.rotation.y = s * Math.PI / 2;
      m.name = 'interior_office_card';
      group.add(m);
    }
  };
  const y = v => DECK + v;
  for (const z of [z0, z1 - 1.05]) {
    const zm = z + 0.525;
    slab(M.blue, x0 + 0.1, x1 - 0.06, y(0), y(0.07), z + 0.08, z + 0.97, 0.06);   // kick plate
    slab(M.blue, x0 + 0.13, x1 - 0.09, y(0.07), y(0.76), z + 0.11, z + 0.94, 0.07); // cupboard
    slab(M.blue, x0 + 0.1, x1 - 0.06, y(0.76), y(0.8), z + 0.08, z + 0.97, 0.06);
    slab(M.blue, x0 + 0.17, x1 - 0.14, y(0.8), y(0.99), z + 0.19, z + 0.86, 0.05);
    slab(M.top, x0, x1, y(0.99), y(1.04), z, z + 1.05, 0.14);                        // grey rounded top
    for (const [dz, dy] of [[-0.19, 0.64], [-0.19, 0.6], [0.19, 0.64], [0.19, 0.6]]) box(M.black, x0 + 0.122, x0 + 0.13, y(dy), y(dy + 0.014), zm + dz - 0.13, zm + dz + 0.13);
    box(M.blue, x0 + 0.04, x0 + 0.13, y(1.04), y(1.17), zm - 0.3, zm + 0.36);          // raised lip with the hearing loop sign
    card(art.loop, x0 + 0.034, y(1.105), zm + 0.27, 0.085, 0.085);
    // till: drawer, post, staff screen and the small customer display
    box(M.black, x0 + 0.34, x0 + 0.68, y(1.04), y(1.16), zm - 0.24, zm + 0.24);
    post(M.black, x0 + 0.5, zm, y(1.16), y(1.34), 0.028);
    box(M.black, x0 + 0.47, x0 + 0.52, y(1.3), y(1.6), zm - 0.22, zm + 0.22);
    box(M.black, x0 + 0.3, x0 + 0.34, y(1.24), y(1.42), zm - 0.14, zm + 0.14);
    card(art.screen, x0 + 0.293, y(1.33), zm, 0.25, 0.15);
    box(M.black, x0 + 0.14, x0 + 0.25, y(1.04), y(1.075), zm - 0.265, zm - 0.195);    // card reader
    // guide books in a clear holder
    box(M.grey, x0 + 0.12, x0 + 0.24, y(1.04), y(1.08), z + 0.02, z + 0.24);
    card(art.leaflet, x0 + 0.17, y(1.22), z + 0.13, 0.19, 0.29, true);
  }
  // leaflet stand between the desks
  const zs = (z0 + z1) / 2;
  box(M.grey, x0 + 0.08, x0 + 0.48, y(0), y(0.05), zs - 0.26, zs + 0.26);
  for (const k of [-0.18, 0.18]) post(M.grey, x0 + 0.34, zs + k, y(0.05), y(1.66), 0.022);
  for (const h of [0.34, 0.66, 0.98, 1.3]) {
    box(M.grey, x0 + 0.22, x0 + 0.34, y(h - 0.14), y(h - 0.11), zs - 0.16, zs + 0.16);
    card(art.leaflet, x0 + 0.26, y(h), zs, 0.19, 0.27);
  }
  // queue lanes: chrome posts, purple tape, and a tall purple notice at the head of each
  [z0 - 0.15, z1 + 0.15].forEach((z, i) => {
    const xs = [x0 - 0.1, x0 - 1.15, x0 - 2.25];
    for (const x of xs) { post(M.chrome, x, z, y(0), y(1.0), 0.032); post(M.black, x, z, y(0), y(0.035), 0.17); }
    box(M.tape, xs[2], xs[0], y(0.91), y(0.965), z - 0.006, z + 0.006);
    box(M.black, xs[2] - 0.015, xs[2] + 0.015, y(1.0), y(1.74), z - 0.27, z + 0.27);
    card(art.notices[i], xs[2] - 0.015, y(1.37), z, 0.5, 0.7); // the same on both faces of the board
    card(art.notices[i], xs[2] + 0.023, y(1.37), z, 0.5, 0.7);
    group.children.at(-1).rotation.y = Math.PI / 2;
  });
  const fittings = [];
  for (const [m, list] of lists) fittings.push(Object.assign(new THREE.Mesh(mergeGeometries(list), m), { name: 'interior_office_fittings' }));
  group.add(...fittings);
  if (REAL) { // gloss blue, chrome and matt black instead of flat paint
    const swaps = fittings.map(mesh => {
      const plain = mesh.material, [roughness, metalness] = new Map([[M.blue, [0.28, 0]], [M.top, [0.38, 0]], [M.chrome, [0.22, 0.85]], [M.grey, [0.5, 0.2]], [M.tape, [0.7, 0]], [M.black, [0.42, 0]]]).get(plain);
      const fine = new THREE.MeshStandardMaterial({ color: plain.color, emissive: plain.emissive.clone().multiplyScalar(metalness ? 0.2 : 0.55), roughness, metalness });
      mesh.material = fine;
      return { mesh, plain, fine };
    });
    group.userData.update = () => swaps.forEach(({ mesh, plain, fine }) => (mesh.material = uReal.value ? fine : plain));
  } else group.userData.update = () => {};
  // the feature wall against the tower face, with its drawings and screens
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.05) /* tall enough to hide the tower's arch behind it */, new THREE.MeshBasicMaterial({ map: art.wall, color: 0xd6d6d4 }));
  wall.position.set(-10.24, DECK + 2.025, o.z + 0.5);
  wall.rotation.y = -Math.PI / 2;
  wall.name = 'interior_office_wall';
  group.add(wall);
  return group;
}
