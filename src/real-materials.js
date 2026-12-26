// The realistic look's surfaces (REAL only): photo-grounded stone and road maps with weathering, and layered paint.
// Maps come from tools/blender/real_textures.py. No envMap here: scene.environment (the sky) lights everything.
import * as THREE from 'three';
import PLAN from './deck-plan.js';

let grain, paintMap;

// hook: world position and normal, then `body` edits diffuseColor / `rough` in the fragment shader after the chunk `after`
function hook(m, key, body, uniforms = {}, after = 'roughnessmap_fragment') {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { grainMap: { value: grain }, paintMap: { value: paintMap } }, uniforms);
    s.vertexShader = 'varying vec3 vW, vWn;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vW = (modelMatrix * wp).xyz;
      vWn = inverseTransformDirection(normalize(transformedNormal), viewMatrix);`);
    s.fragmentShader = 'varying vec3 vW, vWn;\nuniform sampler2D grainMap, paintMap;\n' + s.fragmentShader
      .replace(`#include <${after}>`, `#include <${after}>\n${body}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// Soot, streaks, damp and green, driven by where the surface is and, with a baked wear map, by the shape:
// wear.r = open to the sky (ambient occlusion), wear.g = sheltered under a ledge, wear.b = in a rain run below one.
// Grey stone measured from overcast photos (TB056, TB060, TB070, TB069, TB098, photo 032): the map gives only the
// block-to-block variation, so tints set elsewhere cannot put the sand colour back. Linear albedo.
const STONE = { granite: [0.294, 0.284, 0.263], graniteSmooth: [0.39, 0.378, 0.358], portland: [0.64, 0.625, 0.58] };
const WEATHER = (albedo, mean) => `
  #ifdef USE_MAP
    diffuseColor.rgb = vec3(${albedo}) * (dot(sampledDiffuseColor.rgb, vec3(0.333)) / ${mean.toFixed(3)});
  #endif
  vec2 face = abs(vWn.x) > abs(vWn.z) ? vW.zy : vW.xy;
  float upright = 1.0 - smoothstep(0.3, 0.7, abs(vWn.y));
  float broad = texture2D(grainMap, face / 13.0).g + texture2D(grainMap, face.yx / 41.0 + 0.37).g - 1.0;
  float runs = smoothstep(0.52, 0.78, texture2D(grainMap, vec2(face.x / 2.3, face.y / 38.0)).g) * upright;
  float shelter = 0.0, below = 0.35;
  #ifdef USE_AOMAP
    vec3 wear = texture2D(aoMap, vAoMapUv).rgb;
    shelter = wear.g; below = wear.b;
    diffuseColor.rgb *= mix(0.93, 1.05, wear.r);
  #endif
  diffuseColor.rgb *= 1.0 + 0.16 * broad;
  diffuseColor.rgb *= 1.0 + 0.55 * clamp(-vWn.y * 1.6, 0.0, 1.0); // light bounced up off the road into mouldings
  float fine = smoothstep(0.5, 0.75, texture2D(grainMap, vec2(face.x / 0.8, face.y / 11.0)).g) * upright;
  float soot = clamp(shelter * (0.7 + broad) + (runs * 0.7 + fine * 0.8) * below * 1.2, 0.0, 1.0);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.58, 0.55), soot);
  #ifdef USE_MAP
    float joint = 1.0 - smoothstep(0.55, 0.85, dot(sampledDiffuseColor.rgb, vec3(0.333)) / ${mean.toFixed(3)});
    diffuseColor.rgb *= 1.0 - joint * upright * clamp(0.1 + runs * 0.35 + below * 0.3, 0.0, 0.5);
  #endif
  float wet = 1.0 - smoothstep(0.6, 3.2, vW.y + broad * 2.0);      // the tidal splash on the piers
  float splash = (1.0 - smoothstep(9.05, 9.9, vW.y + broad)) * step(8.9, vW.y) * upright;  // foot of walls on the pavement
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.66, 0.42), wet * 0.85) * (1.0 - 0.18 * splash);
  roughnessFactor = mix(roughnessFactor, 0.45, wet);
  diffuseColor.rgb *= 1.03;`;

// From about arm's length the 6 m maps run out of texels: speckle and a fine bumpiness from the grain tile.
// tile: metres per unit of vNormalMapUv.
function closeUp(m, tile) {
  const compile = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    compile(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float closeness = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));
        vec2 mm = vNormalMapUv * ${tile.toFixed(2)};
        diffuseColor.rgb *= 1.0 + closeness * (0.36 * (texture2D(grainMap, mm / 0.45).r - 0.5) + 0.26 * (texture2D(grainMap, mm / 0.13 + 0.37).r - 0.5));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 q = vNormalMapUv * ${tile.toFixed(2)} / 0.3, e = vec2(1.5 / 512.0, 0.0);
          float h = texture2D(grainMap, q).r;
          vec2 slope = vec2(texture2D(grainMap, q + e).r - h, texture2D(grainMap, q + e.yx).r - h);
          normal = normalize(normal - tbn * vec3(slope * 2.2 * closeness, 0.0));
        }`);
  };
}

// Slate roofs keep their colour; lichen, rain streaks and a tone per slate break up the even sheet.
const SLATE = `
  vec2 face = abs(vWn.x) > abs(vWn.z) ? vW.zy : vW.xy;
  float row = floor(face.y / 0.2);
  float tone = fract(sin(dot(vec2(floor(face.x / 0.34 + row * 0.5), row), vec2(12.99, 78.23))) * 43758.5);
  diffuseColor.rgb *= 0.86 + 0.28 * tone;
  float broad = texture2D(grainMap, face / 7.0).g - 0.45;
  diffuseColor.rgb *= 1.0 + 0.35 * broad;
  float lichen = smoothstep(0.5, 0.72, texture2D(grainMap, face / 4.3 + 0.31).g) * smoothstep(0.42, 0.7, texture2D(grainMap, face / 0.7).r);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.3, 0.85), lichen);
  float streak = smoothstep(0.55, 0.8, texture2D(grainMap, vec2(face.x / 1.7, face.y / 30.0)).g);
  float high = smoothstep(56.0, 64.0, vW.y); // below the lead collar: white wash, rust lower down
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.12, 0.93, 0.76), vec3(1.4), high), streak * (0.45 + 0.4 * high));
  #ifdef USE_AOMAP
    diffuseColor.rgb *= 1.0 - 0.35 * texture2D(aoMap, vAoMapUv).g;
  #endif`;

// Gold leaf: clean metal on the open faces, dull and dark down in the openwork (wear.r = open to the sky).
const GOLD = `
  diffuseColor.rgb *= 0.88 + 0.28 * texture2D(grainMap, vW.xy / 0.9).g;
  #ifdef USE_AOMAP
    float open = smoothstep(0.3, 0.9, texture2D(aoMap, vAoMapUv).r);
    diffuseColor.rgb *= mix(vec3(0.4, 0.32, 0.22), vec3(1.0), open);
    roughnessFactor = mix(0.62, roughnessFactor, open);
  #endif
  totalEmissiveRadiance += diffuseColor.rgb * 0.07; // a grey sky alone leaves gold leaf looking olive`;

// A material with this model's baked wear map; clone() drops the shader hook, so carry it over.
export function withWear(m, wear, cache) {
  if (!wear || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) return m;
  if (!cache.has(m)) cache.set(m, Object.assign(m.clone(), { userData: m.userData, onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey, aoMap: wear, aoMapIntensity: 0.3 }));
  return cache.get(m);
}

export function wearMap(loader, name) {
  const t = new THREE.TextureLoader(loader.manager).load(`./textures/real/${name}.webp`);
  t.flipY = false;
  t.channel = 1;
  return t;
}

// Damp road: no puddle shapes, just broad soft changes of sheen, wetter along the gutters, kerbs and flag joints.
const damp = joints => `
  float kerb = abs(vW.z) > 51.2 ? ${PLAN.kerbX.toFixed(2)} : ${PLAN.bascKerbX.toFixed(2)};
  float gutter = 1.0 - smoothstep(0.0, 1.5, abs(abs(vW.x) - kerb));
  // blurred mip levels: soft-edged, drawn out along the road like drying water
  float broad = texture2D(grainMap, vec2(vW.x / 19.0, vW.z / 53.0) + 0.19, 3.0).g * 0.6 + texture2D(grainMap, vec2(vW.x / 6.0, vW.z / 29.0) + 0.61, 3.0).g * 0.4;
  float joint = 0.0;
  #ifdef USE_MAP
    joint = ${joints.toFixed(1)} * (1.0 - smoothstep(0.45, 0.8, dot(sampledDiffuseColor.rgb, vec3(0.333)) / 0.26));
  #endif
  float wet = clamp(smoothstep(0.3, 0.66, broad) * 0.8 + gutter * gutter * 0.55 + joint * 0.35, 0.0, 1.0) * step(0.9, vWn.y);
  roughnessFactor = mix(roughnessFactor, 0.14, wet);
  diffuseColor.rgb *= 1.0 - 0.24 * wet;
  diffuseColor.rgb *= 1.0 + 0.1 * (texture2D(grainMap, vW.xz / 23.0).g - 0.5);
  diffuseColor.rgb *= 2.55; // matched to the original's average brightness`;

export function realSurfaces(M, loader, base) {
  const tex = (name, srgb) => {
    const t = loader.load(`${base}${name}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  grain = tex('grain');
  paintMap = tex('real/paint');
  const surface = (name, file, tile, roughness, key, body, normal = 1) => {
    const map = tex('real/' + file, true), normalMap = tex(`real/${file}_n`);
    const scale = M[name].userData.scale;
    for (const t of [map, normalMap]) t.repeat.setScalar(scale / tile);
    const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness, normalScale: new THREE.Vector2(normal, normal) });
    m.userData.scale = scale;
    m.name = name;
    M[name] = hook(m, key, body);
    // puddles flatten the bumps
    if (key.startsWith('road')) {
      const compile = m.onBeforeCompile;
      m.onBeforeCompile = s => {
        compile(s);
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, wet * 0.65));');
      };
    }
  };
  surface('granite', 'granite', 6, 0.88, 'stone', WEATHER(STONE.granite, 0.31), 1.3);
  surface('graniteSmooth', 'graniteSmooth', 3.6, 0.8, 'stoneSmooth', WEATHER(STONE.graniteSmooth, 0.39));
  surface('portland', 'portland', 3.2, 0.82, 'stonePale', WEATHER(STONE.portland, 0.63));
  closeUp(M.granite, 6);
  closeUp(M.graniteSmooth, 3.6);
  closeUp(M.portland, 3.2);
  hook(M.slate, 'slate', SLATE, {}, 'map_fragment');
  const gold = new THREE.MeshStandardMaterial({ color: 0xffdc80, metalness: 0.9, roughness: 0.36, normalMap: M.gilding.normalMap });
  Object.assign(gold, { name: 'gilding', userData: M.gilding.userData });
  M.gilding = hook(gold, 'gold', GOLD);
  surface('asphaltWet', 'asphalt', 4, 0.78, 'road', damp(0.0));
  surface('paving', 'paving', 2.4, 0.8, 'roadFlags', damp(1.0));
}

// Gloss paint over iron: brushed tone, uneven sheen, chips and grime, and tops rubbed by hands and weather.
const PAINT = `
  vec2 q = abs(vWn.y) > 0.7 ? vW.xz : abs(vWn.x) > abs(vWn.z) ? vW.zy : vW.xy;
  vec3 coat = texture2D(paintMap, q / 1.5).rgb;
  float patchy = texture2D(grainMap, q / 6.7).g - 0.5;
  float foot = 1.0 - smoothstep(9.0, 9.35, vW.y);
  float top = smoothstep(0.75, 0.95, vWn.y);
  float grime = clamp(coat.b * 0.8 + foot * 0.5 * step(8.9, vW.y) * (1.0 - top), 0.0, 1.0);
  diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.15) * 1.2;
  diffuseColor.rgb *= 1.0 + (coat.r - 0.5) * 0.45 + patchy * 0.16 + 0.07 * top * coat.r;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.46, 0.4), grime);
  roughnessFactor = clamp(roughnessFactor + (coat.g - 0.5) * 0.45 + grime * 0.3 - top * 0.14, 0.12, 1.0);
  if (vW.y > 8.96 && vW.y < 9.03 && vWn.y > 0.9) { // paint lying on the road: matt, thinned by traffic and feet
    float wear = smoothstep(0.5, 0.74, texture2D(grainMap, vW.xz / 1.9).g * 0.55 + texture2D(grainMap, vW.xz / 0.23).g * 0.45);
    diffuseColor.rgb = mix(diffuse * (0.92 + patchy * 0.5), vec3(0.07, 0.072, 0.077), wear * 0.7);
    roughnessFactor = 0.78;
  }`;

const painted = new Map();
export function realPaint(source, roughness = 0.34) {
  if (!painted.has(source)) {
    const m = new THREE.MeshStandardMaterial({ roughness, metalness: 0, envMapIntensity: 0.55 });
    for (const k of ['color', 'emissive']) if (source[k]) m[k].copy(source[k]);
    for (const k of ['map', 'normalMap', 'alphaMap', 'emissiveMap', 'alphaTest', 'alphaToCoverage', 'side', 'transparent', 'depthWrite', 'vertexColors']) if (source[k] != null) m[k] = source[k];
    m.emissive.multiplyScalar(0.35); // the old floor under the shade; the sky now does that work
    m.name = source.name;
    m.userData = source.userData;
    const speckled = /^(steel|chain)/.test(source.name) && source.map;
    painted.set(source, hook(m, speckled ? 'paintEven' : 'paint', speckled ? `
      #ifdef USE_MAP
        diffuseColor.rgb = diffuse * texture2D(map, vMapUv, 8.0).rgb * 1.0;
      #endif` + PAINT : PAINT));
  }
  return painted.get(source);
}

// The piers' granite (real-detail.js builds the faces): tight joints in courses, one tone a block, pitted and
// rain-streaked, rusty under the spans, and a deep green to near-black tide band 1.5 m tall (TB098, TB095).
// uv = metres along and up / 1.3; vertex colour = course height, block length.
export function pierStone() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, bumpMap: grain, bumpScale: 2.5 });
  m.color.setRGB(...STONE.granite);
  m.name = 'pierStone';
  return hook(m, 'pier', `
  vec2 face = abs(vWn.x) > abs(vWn.z) ? vW.zy : vW.xy;
  float upright = 1.0 - smoothstep(0.4, 0.8, abs(vWn.y));
  diffuseColor.rgb = diffuse;
  #if defined( USE_COLOR ) && defined( USE_BUMPMAP )
    float course = vW.y / vColor.r, row = floor(course);
    float run = vBumpMapUv.x * 1.3 / vColor.g + 0.5 * mod(row, 2.0) + 0.3 * fract(sin(row * 12.9) * 43758.5);
    float tone = fract(sin(dot(vec2(floor(run), row), vec2(41.3, 289.1))) * 43758.5);
    vec2 edge = vec2((0.5 - abs(fract(run) - 0.5)) * vColor.g, (0.5 - abs(fract(course) - 0.5)) * vColor.r);
    vec2 px = fwidth(vec2(run * vColor.g, vW.y)) + 1e-4;
    vec2 joint2 = 1.0 - smoothstep(vec2(0.008), vec2(0.008) + px, edge);
    float joint = max(joint2.x, joint2.y) * min(1.0, 0.025 / px.y);
    diffuseColor.rgb *= (0.86 + 0.28 * tone) * (1.0 - 0.45 * joint);
  #endif
  float broad = texture2D(grainMap, face / 9.0).g + texture2D(grainMap, face.yx / 31.0 + 0.37).g - 1.0;
  float fine = texture2D(grainMap, face / 0.55).g;
  float runs = smoothstep(0.5, 0.74, texture2D(grainMap, vec2(face.x / 2.1, face.y / 34.0)).g) * upright;
  float under = (1.0 - smoothstep(6.0, 9.5, abs(vW.x))) * smoothstep(0.8, 0.98, abs(vWn.z)); // the faces below the decks
  diffuseColor.rgb *= 1.0 + 0.3 * broad + 0.55 * (fine - 0.5);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.52, 0.48, 0.43), clamp(runs * (0.55 + under) + under * 0.35, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.062, 0.028), under * runs * smoothstep(0.45, 0.7, fine) * step(vW.y, 6.4));
  float streak = texture2D(grainMap, vec2(face.x / 0.9, face.y / 14.0)).g;
  float line = 1.55 + 0.07 * (fine - 0.5) + 0.06 * broad;
  float tide = 1.0 - smoothstep(line - 0.04, line + 0.04, vW.y);
  // a little damp above the edge
  diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - smoothstep(line, line + 0.35, vW.y));
  vec3 slime = mix(vec3(0.001, 0.0022, 0.0018), vec3(0.002, 0.034, 0.012), smoothstep(line - 0.9, line - 0.15, vW.y));
  slime *= (0.45 + 1.1 * fine) * (0.4 + 1.2 * streak);
  diffuseColor.rgb = mix(diffuseColor.rgb, slime, tide);
  roughnessFactor = mix(roughnessFactor, 0.95, tide);`);
}
