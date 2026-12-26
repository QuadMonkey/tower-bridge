// The road level (tools/blender/deck.py): piers, ticket office, deck, parapets and street furniture.
// `loader` is a GLTFLoader and `mats` the loadMaterials() set; returns a Group in world coordinates.
import * as THREE from 'three';
import { canvasTexture } from './textures.js';
import { REAL } from './look.js';
import PLAN from './deck-plan.js';
import { realPaint, pierStone } from './real-materials.js';
import { piers, fascia } from './real-detail.js';
import { loadGz } from './low.js';
import { rivetField, updateRivets } from './rivets.js';

// Signs and artwork drawn here (original), mapped once onto their quads (glTF UVs, so no flipY).
const art = (w, h, draw) => {
  const t = canvasTexture(w, draw, h);
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
};

// Parapet tracery, drawn in metres (y up): one pass cuts the holes (alpha), the other shades a rounded bevel.
// Atlas rows match ATLAS in deck.py; left half is the lit face, right half the shaded sides of the relief.
function tracery(alpha) {
  const circle = (x, y, r, a0 = 0, a1 = 360) => { const p = new Path2D(); p.arc(x, y, r, a0 * Math.PI / 180, a1 * Math.PI / 180); return p; };
  const poly = (pts, close = true) => { const p = new Path2D(); pts.forEach(([x, y]) => p.lineTo(x, y)); if (close) p.closePath(); return p; };
  const d = s => new Path2D(s);
  return (g) => {
    g.fillStyle = alpha ? '#000' : '#e4e7e7'; // near the face colour, so soft edges do not sparkle
    g.fillRect(0, 0, 2048, 2048);
    if (!alpha) { g.fillStyle = '#b4bbc1'; g.fillRect(1024, 0, 1024, 2048); }
    for (const lit of [true, false]) {
      const [face, edge, high] = alpha ? ['#fff', '#fff', '#fff'] : lit ? ['#fafbfa', '#b9c2c9', '#ffffff'] : ['#b4bbc1', '#868f98', '#c6cbcf'];
      const cell = (top, rows, w, h, draw) => {
        g.save();
        g.translate(lit ? 0 : 1024, top + rows); g.scale(1024 / w, -rows / h);
        g.beginPath(); g.rect(0, 0, w, h); g.clip();
        g.lineCap = g.lineJoin = 'round';
        draw(w, h);
        g.restore();
      };
      // bars: every path's dark edge first, then faces, then ridges, so crossings merge like one casting
      const bars = (paths, width) => {
        for (const [c, k, up] of [[edge, 1, 0], [face, .7, .08], [high, .18, .16]]) {
          g.save(); g.translate(-up * width, up * width); g.strokeStyle = c; g.lineWidth = width * k;
          for (const p of paths) g.stroke(p);
          g.restore();
        }
      };
      const solid = (p, c = face) => { g.fillStyle = alpha ? '#fff' : c; g.fill(p); if (!alpha) { g.strokeStyle = edge; g.lineWidth = .008; g.stroke(p); } };

      cell(0, 505, 1.5, .74, (w, h) => { // side spans and bascules (photos 0004, A014): interlaced circles, cusped medallions
        const a = h / 2, paths = [poly([[0, 0], [w, 0], [w, h], [0, h]])], meds = [w / 2 - a, w / 2 + a];
        for (let k = -2; k <= 2; k++) paths.push(circle(w / 2 + k * a, a, a * .97));
        bars(paths, .052);
        for (const cx of meds) {
          // quatrefoil light: four round lobes leave a pointed cusp between each pair
          const q = new Path2D();
          for (let k = 0; k < 4; k++) {
            const x = cx + Math.cos(k * Math.PI / 2) * a * .34, y = a + Math.sin(k * Math.PI / 2) * a * .34;
            q.moveTo(x + a * .23, y); q.arc(x, y, a * .23, 0, Math.PI * 2);
          }
          q.moveTo(cx + a * .22, a); q.arc(cx, a, a * .22, 0, Math.PI * 2);
          solid(circle(cx, a, a * .66));
          g.fillStyle = alpha ? '#000' : edge;
          if (!alpha) { g.strokeStyle = edge; g.lineWidth = .034; g.stroke(q); g.strokeStyle = high; g.lineWidth = .012; g.stroke(q); }
          g.fill(q);
          bars([circle(cx, a, a * .66)], .03);
        }
      });

      cell(512, 352, 2.42, .84, (w, h) => { // approaches (0010, 0143): flowing leaf tracery
        const n = 6, lw = w / n, paths = [poly([[0, 0], [w, 0], [w, h], [0, h]])];
        for (let i = 0; i <= n; i++) for (const up of [true, false]) {
          const cx = i * lw + (up ? lw / 2 : 0), y0 = up ? 0 : h, s = up ? 1 : -1;
          for (const k of [-1, 1]) {
            const p = new Path2D();
            p.moveTo(cx, y0);
            p.bezierCurveTo(cx + k * lw * .72, y0 + s * h * .2, cx + k * lw * .42, y0 + s * h * .66, cx + lw * .08, y0 + s * h * .93);
            paths.push(p);
          }
          paths.push(circle(cx, y0 + s * h * .34, .045));
        }
        bars(paths, .048);
      });

      cell(872, 788, 1.56, 1.2, (w, h) => { // City arms (TB028)
        g.fillStyle = alpha ? '#fff' : '#17191c'; g.fillRect(0, 0, w, h);
        g.translate(w / 2, 0);
        const paths = [poly([[-.75, .03], [.75, .03], [.75, 1.17], [-.75, 1.17]])];
        for (const m of [1, -1]) {
          const x = v => m * v;
          paths.push(d(`M ${x(.75)} .62 C ${x(.5)} .72 ${x(.62)} .9 ${x(.53)} 1.02 C ${x(.44)} .9 ${x(.56)} .72 ${x(.32)} .62`),
            d(`M ${x(.75)} .75 C ${x(.68)} 1 ${x(.62)} 1.1 ${x(.53)} 1.13 C ${x(.44)} 1.1 ${x(.36)} 1 ${x(.3)} .93`),
            d(`M ${x(.3)} .93 C ${x(.36)} 1.17 ${x(.12)} 1.2 0 1.15`),
            d(`M ${x(.75)} .5 C ${x(.5)} .55 ${x(.34)} .44 ${x(.42)} .32 C ${x(.5)} .22 ${x(.64)} .3 ${x(.58)} .4`),
            d(`M ${x(.3)} .93 C ${x(.52)} .86 ${x(.46)} .66 ${x(.32)} .62`));
          // supporters suggested: foliage bosses that read as a winged beast's head and neck
          for (const [bx, by, r] of [[.53, .88, .055], [.6, .42, .05], [.4, 1.02, .04]]) {
            solid(circle(x(bx), by, r)); bars([circle(x(bx + .012), by - .008, r * .55, 20, 300)], .018);
          }
          solid(d(`M ${x(.27)} .46 C ${x(.42)} .5 ${x(.5)} .64 ${x(.47)} .76 L ${x(.42)} .68 L ${x(.4)} .74 L ${x(.37)} .64 L ${x(.34)} .68 L ${x(.3)} .58 Z`));
        }
        bars(paths, .044);
        // helm, crest wing and mantling
        for (const m of [1, -1]) bars([d(`M 0 .92 C ${m * .14} 1.02 ${m * .26} .96 ${m * .23} .87 C ${m * .2} .8 ${m * .13} .85 ${m * .17} .89`),
          d(`M ${m * .08} .86 C ${m * .2} .8 ${m * .3} .84 ${m * .3} .72`)], .04);
        solid(d('M -.02 1.05 C -.08 1.1 -.08 1.17 -.03 1.19 C -.01 1.13 .04 1.18 .1 1.18 C .08 1.15 .11 1.13 .14 1.12 C .08 1.11 .09 1.07 .04 1.05 Z'));
        solid(circle(0, .94, .1)); solid(d('M -.13 .83 Q 0 .78 .13 .83 L .1 .89 L -.1 .89 Z'));
        if (!alpha) {
          g.fillStyle = '#a8262b'; g.fillRect(-.075, 1.015, .15, .028);
          g.strokeStyle = edge; g.lineWidth = .012; for (let i = -3; i <= 3; i++) g.stroke(poly([[i * .018, .9], [i * .018, .955]], false));
        }
        // shield: red cross, small red sword in the first quarter
        const shield = d('M -.27 .81 Q 0 .85 .27 .81 C .25 .74 .32 .72 .3 .62 C .3 .36 .17 .2 0 .08 C -.17 .2 -.3 .36 -.3 .62 C -.32 .72 -.25 .74 -.27 .81 Z');
        solid(shield, lit ? '#f4f5f3' : face);
        if (!alpha) {
          g.save(); g.clip(shield); g.fillStyle = lit ? '#b0232a' : '#821c22';
          g.fillRect(-.052, 0, .104, 1); g.fillRect(-.4, .49, .8, .104);
          g.fill(d('M -.17 .78 L -.152 .76 L -.152 .68 L -.11 .69 L -.11 .66 L -.155 .66 L -.155 .62 L -.185 .62 L -.185 .66 L -.23 .66 L -.23 .69 L -.188 .68 L -.188 .76 Z'));
          g.restore();
        }
        // motto ribbons
        for (const [m, words] of [[-1, 'DOMINE DIR'], [1, 'IGE NOS']]) {
          solid(d(`M ${m * .14} .15 C ${m * .3} .24 ${m * .5} .1 ${m * .7} .2 L ${m * .66} .14 L ${m * .7} .08 C ${m * .5} .0 ${m * .3} .15 ${m * .14} .05 Z`));
          if (!alpha) {
            g.save(); g.translate(m * .4, .115); g.scale(.001, -.001); g.fillStyle = '#8c1f22';
            g.font = '700 52px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, 0, 0, 380); g.restore();
          }
        }
        solid(d('M -.14 .1 Q 0 .04 .14 .1 L .14 .045 Q 0 -.01 -.14 .045 Z'));
      });
    }
  };
}

function materials(mats) {
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const two = { side: THREE.DoubleSide };
  const relief = art(2048, 2048, tracery(false)), cut = art(2048, 2048, tracery(true));
  cut.colorSpace = THREE.NoColorSpace;
  // wire netting as coverage only: mipmaps average it, so far off it becomes a flat tint instead of noise
  const mesh = canvasTexture(256, (g, w) => { // 12 cm diamonds in 1 cm wire
    g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#fff'; g.lineWidth = 6;
    for (let k = -w; k <= w; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + w, w); g.moveTo(k + w, 0); g.lineTo(k, w); g.stroke(); }
  });
  mesh.colorSpace = THREE.NoColorSpace;
  mesh.anisotropy = 8;
  // grains a few millimetres across on a tile of a metre or two
  const speckle = (base, tones, joint) => {
    const t = canvasTexture(1024, (g, w) => {
      g.fillStyle = base; g.fillRect(0, 0, w, w);
      let r = 7;
      for (let i = 0; i < 120000; i++) {
        r = (r * 48271) % 2147483647;
        g.fillStyle = tones[r % 4];
        g.fillRect(r % 1021, (r >> 10) % 1021, 2 + (r >> 4) % 2, 2 + (r >> 6) % 2);
      }
      if (joint) { g.fillStyle = '#6c6862'; g.fillRect(0, 0, 5, w); }
    });
    t.anisotropy = 8;
    return t;
  };
  const tiles = () => { // 60 cm grey floor tiles
    const t = canvasTexture(512, (g, w) => {
      g.fillStyle = '#8d8f92'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#6a6c70'; for (const v of [0, w / 2]) { g.fillRect(v, 0, 4, w); g.fillRect(0, v, w, 4); }
    });
    t.anisotropy = 8;
    return t;
  };
  // honey-brown plywood soffit (photos bere_02/04/05): 1.2 m sheets, each its own tone, soft grain
  const plywood = () => {
    const t = canvasTexture(1024, (g, w) => { // one tile is 2.4 m
      let r = 11;
      const next = () => (r = (r * 48271) % 2147483647) / 2147483647;
      const half = w / 2;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = `hsl(31, ${36 + next() * 8}%, ${54 + next() * 9}%)`;
        g.fillRect(i * half, j * half, half, half);
        for (let k = 0; k < 110; k++) {
          g.fillStyle = next() < 0.6 ? 'rgba(92,56,24,0.09)' : 'rgba(232,196,140,0.1)';
          g.beginPath();
          g.ellipse(i * half + 80 + next() * (half - 160), j * half + next() * half, 1 + next() * 5, 25 + next() * 55, 0, 0, 7);
          g.fill();
        }
      }
      g.fillStyle = '#4e3824';
      for (const v of [0, half]) { g.fillRect(v, 0, 4, w); g.fillRect(0, v, w, 4); }
    });
    t.anisotropy = 8;
    return t;
  };
  const M = {
    deepBlue: new THREE.MeshPhongMaterial({ color: 0x2f67b4, specular: 0x26303a, shininess: 35 }), // road parapet and girders: mid blue with a little gloss (TB105, TB088)
    white: lambert(0xe6e5df, { ...two, emissive: 0x26282a }), // also the single-sided cut-out tracery, seen from both sides
    red: lambert(0x98291f),
    black: lambert(0x1c1d20),
    soffit: lambert(0x8f6a47),
    grey: lambert(0xaab1b6),
    turq: lambert(0x93ccd6),
    graniteSmooth: mats.graniteSmooth,
    footway: Object.assign(mats.asphaltWet.clone(), { onBeforeCompile: mats.asphaltWet.onBeforeCompile, customProgramCacheKey: mats.asphaltWet.customProgramCacheKey }),
    // ticket office (photos aa_*, bere_*): tiled floor, timber soffit, grey steel, blue columns; lifted a little, it is roofed
    tile: lambert(0xffffff, { map: tiles(), emissive: 0x232325 }),
    birch: lambert(0xffffff, { map: plywood(), emissive: 0x4a3c2c }),
    beam: lambert(0x70777d, { emissive: 0x16191b }),
    navy: new THREE.MeshPhongMaterial({ color: 0x17377f, emissive: 0x071030, specular: 0x333b4a, shininess: 40 }),
    purple: lambert(0x45309a, { emissive: 0x140c34 }),
    panel: lambert(0xffffff, { emissive: 0x9a9c9e }),
    // the invitation in white on the glass, and "Entrance" in blue for the door leaf (top fifth)
    lettering: lambert(0xffffff, {
      alphaTest: 0.4, alphaToCoverage: true, emissive: 0x555555,
      map: art(1024, 512, (g, w) => {
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
        g.font = '700 132px Georgia, serif';
        g.fillText('Explore Inside', w / 2, 112, w - 40); g.fillText('Tower Bridge', w / 2, 290, w - 40);
        g.fillStyle = '#2a3f9e'; g.font = '700 84px Georgia, serif'; g.save(); g.translate(w / 2, 464); g.scale(2.5, 1); g.fillText('Entrance', 0, 0, 390); g.restore(); // the leaf's strip is narrow
      }),
    }),
    // pier coping: single stones about 1.2 m long, fine grain
    coping: lambert(0xffffff, { map: speckle('#9d9890', ['#85817a', '#918d86', '#aaa59d', '#b8b3aa'], true) }),
    // the parapet cut-outs: white casting, smooth edges where the renderer has MSAA
    tracery: lambert(0xffffff, { map: relief, alphaMap: cut, alphaTest: 0.5, alphaToCoverage: true, emissive: 0x6a6d70, emissiveMap: relief }),
    lamp: lambert(0xf2e6c4, { emissive: 0x6a5a38 }),
    mesh: lambert(0x93ccd6, { alphaMap: mesh, transparent: true, depthWrite: false, forceSinglePass: true, ...two }),
    closed: lambert(0xffffff, {
      map: art(512, 218, (g, w, h) => {
        g.fillStyle = '#b3211b'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 68px system-ui, sans-serif';
        g.fillText('ROAD AHEAD', w / 2, h * 0.34); g.fillText('CLOSED', w / 2, h * 0.68);
      }),
    }),
    r20: lambert(0xd8d8d2, {
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      map: art(256, 512, (g, w, h) => {
        g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 16;
        g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 12, h / 2 - 12, 0, 0, 7); g.stroke();
        g.translate(w / 2, h / 2); g.scale(1, 2.6); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 128px system-ui, sans-serif'; g.fillText('20', 0, 6);
      }),
    }),
    flag: lambert(0xffffff, {
      ...two,
      map: art(256, 160, (g, w, h) => {
        g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1d3d7a'; g.beginPath(); g.arc(w / 2, h / 2, 58, 0, 7); g.fill();
        g.fillStyle = '#f4f2ec';
        for (const x of [96, 146]) g.fillRect(x, 52, 14, 60);
        g.fillRect(96, 66, 64, 8); g.fillRect(84, 112, 88, 8);
      }),
    }),
  };
  M.footway.color.setScalar(1.3); // a shade lighter than the carriageway
  for (const [name, m] of Object.entries(M)) m.name ||= name;
  if (REAL) M.coping.color.setRGB(0.92, 0.98, 1.07); // grey, to match the stone
  if (REAL) for (const name of ['deepBlue', 'white', 'red', 'black', 'turq', 'grey', 'navy', 'tracery']) M[name] = realPaint(M[name], name === 'tracery' || name === 'white' ? 0.42 : 0.32);
  return M;
}

// The piers' small square openings under the string course (TB080, TB098) get a thin stone surround,
// flush like the ashlar round them, so they read as openings and not as black stickers.
function holeFrames(mesh, stone) {
  const p = mesh.geometry.attributes.position, index = mesh.geometry.index, holes = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, index.getX(i + k)));
    if (!tri.every(v => v.y > 7.4 && v.y < 7.95)) continue;
    let hole = holes.find(h => h.points[0].distanceTo(tri[0]) < 0.7);
    if (!hole) holes.push(hole = { points: [], normal: new THREE.Triangle(...tri).getNormal(new THREE.Vector3()) });
    hole.points.push(...tri);
  }
  const block = new THREE.BoxGeometry(1, 1, 1);
  const uv = block.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.15, uv.getY(i) * 0.08);
  const frames = new THREE.InstancedMesh(block, stone, holes.length * 4);
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  holes.forEach(({ points, normal }, i) => {
    const centre = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    const along = new THREE.Vector3().crossVectors(up, normal).normalize();
    const spread = points.map(v => v.dot(along)), w = Math.max(...spread) - Math.min(...spread);
    [[0, 0.265, w + 0.14, 0.07], [0, -0.265, w + 0.14, 0.07], [w / 2 + 0.035, 0, 0.07, 0.47], [-w / 2 - 0.035, 0, 0.07, 0.47]].forEach(([u, v, a, b], k) => {
      m.makeBasis(along, up, normal).scale(size.set(a, b, 0.05));
      m.setPosition(centre.clone().addScaledVector(along, u).addScaledVector(up, v).addScaledVector(normal, 0));
      frames.setMatrixAt(i * 4 + k, m);
    });
  });
  return frames;
}

// The realistic look's deck: shaped pier masonry, straight shafts between the parapet panels, riveted outer
// girders and the ridged plate along the bascule footways. Low shows deck.glb as it is.
async function fineDeck(loader, extra, base, phone) {
  const stone = pierStone(), moulding = stone.clone();
  Object.assign(moulding, { vertexColors: false, onBeforeCompile: stone.onBeforeCompile, customProgramCacheKey: () => 'pierPlain' });
  const fine = new THREE.Group();
  fine.add(piers({ stone, moulding, iron: extra.black, rust: realPaint(new THREE.MeshLambertMaterial({ color: 0x6b3a22 }), 0.75) }));
  const girder = fascia({ blue: extra.deepBlue, gilt: base.find(o => o.name === 'static_gilding').material });
  const rivets = rivetField(girder.rivets, extra.deepBlue);
  fine.add(girder.group);
  if (!phone) fine.add(rivets);
  // ridged plate (0526, 0601), over deck.glb's plain white strip
  const x = PLAN.bascX - 0.425, box = new THREE.BoxGeometry(1, 1, 1), at = new THREE.Matrix4();
  const plate = new THREE.InstancedMesh(box, extra.grey, 2), ribs = new THREE.InstancedMesh(box, extra.grey, phone ? 0 : 2 * 340);
  [-1, 1].forEach((k, s) => {
    plate.setMatrixAt(s, at.makeScale(0.46, 0.004, 61.5).setPosition(k * x, 9.001, 0));
    for (let i = 0; !phone && i < 340; i++) ribs.setMatrixAt(s * 340 + i, at.makeScale(0.4, 0.008, 0.06).setPosition(k * x, 9.003, -30.6 + i * 0.18));
  });
  fine.add(plate, ribs);
  const bay = base.find(o => o.name === 'bay_deepBlue');
  // the phone deck.glb has the straight shafts already
  const straight = phone ? bay.geometry : (await loader.loadAsync('./models/deck_real.glb')).scene.children[0].geometry;
  return { fine, rivets, bay, plain: bay.geometry, straight };
}

export async function loadDeck({ loader, mats, detail }) {
  const phone = REAL && detail === 'low';
  const gltf = phone ? await loadGz(loader, './models/phone/deck.glb.gz') : await loader.loadAsync('./models/deck.glb');
  const extra = materials(mats), group = new THREE.Group();
  group.name = 'deck';
  const at = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const o of [...gltf.scene.children]) {
    const material = extra[o.userData.mat] ?? mats[o.userData.mat];
    if (!material) throw new Error('deck material ' + o.userData.mat);
    const list = o.userData.inst;
    let mesh = o;
    if (list) {
      mesh = new THREE.InstancedMesh(o.geometry, material, list.length / 5);
      for (let i = 0; i < list.length; i += 5) {
        at.compose(p.fromArray(list, i), q.setFromAxisAngle(up, list[i + 3]), s.set(list[i + 4], 1, 1));
        mesh.setMatrixAt(i / 5, at);
      }
      mesh.name = o.name;
    } else mesh.material = material;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    if (REAL && !list && o.userData.mat === 'black') group.add(holeFrames(o, mats.graniteSmooth));
  }
  if (REAL) {
    const real = await fineDeck(loader, extra, group.children, phone);
    const replaced = group.children.filter(o => o.name === 'static_graniteSmooth' || o.name === 'static_tide');
    group.add(real.fine);
    for (const o of replaced) o.visible = false; // the new piers and girders show at every quality
    group.userData.update = (camera, quality) => {
      const on = quality !== 'low' && !phone;
      real.rivets.visible = on;
      real.bay.geometry = on ? real.straight : real.plain;
      if (on) updateRivets(real.rivets, camera);
    };
  }
  return group;
}
