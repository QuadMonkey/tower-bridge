// The realistic look's insides (REAL, Medium and High): ray-traced light (tools/blender/bake_light.py)
// and surface detail on the rooms' materials. With uReal at 0 they draw exactly as before.
import * as THREE from 'three';
import { REAL } from './look.js';
import { canvasTexture } from './textures.js';

export const uReal = { value: 0 };
let wanted;
const needed = new Promise(done => (wanted = done));
export function setIndoorQuality(quality) {
  uReal.value = REAL && quality !== 'low' ? 1 : 0;
  if (uReal.value) wanted();
}

const RANGE = 8;
/**
 * apply({ key: Float32Array rgb, linear }) once the light is wanted: the files are never fetched on Low, on phones
 * or with the look off. Until it arrives the rooms keep their old vertex light.
 */
export function whenBaked(name, apply) {
  if (!REAL) return;
  needed.then(async () => {
    const r = await fetch(`./models/light-${name}.bin`);
    if (!r.ok) throw new Error('could not load the ' + name + ' light');
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true);
    const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), bytes = new Uint8Array(buf, 4 + n);
    apply(Object.fromEntries(Object.entries(index).map(([key, [first, count]]) =>
      [key, Float32Array.from(bytes.subarray(first * 3, (first + count) * 3), b => (b / 255) ** 2 * RANGE)])));
  }).catch(console.error);
}

/** Each room keeps its old average brightness and tint; the bake only says where the light falls. */
export function balancer() {
  const rooms = new Map();
  const get = k => rooms.get(k) ?? rooms.set(k, { old: [0, 0, 0], raw: [0, 0, 0], n: 0 }).get(k);
  return {
    add(room, old, raw) {
      const r = get(room);
      for (let i = 0; i < raw.length; i++) { r.old[i % 3] += old[i]; r.raw[i % 3] += raw[i]; }
      r.n += raw.length / 3;
    },
    /** out = the new light for vertex colours `old`, baked values `raw` */
    mix(room, old, raw, out = new Float32Array(raw.length), gain = 1) {
      const r = get(room);
      for (let i = 0; i < raw.length; i++) {
        const c = i % 3, mean = r.old[c] / r.n;
        let v = gain * raw[i] * r.old[c] / Math.max(r.raw[c], 1e-6);
        v = 0.14 * mean + 0.86 * v;               // never gloomy in the corners
        if (v > 0.9) v = 0.9 + (v - 0.9) / (1 + 1.4 * (v - 0.9)); // nor burnt out by a lamp
        out[i] = 0.8 * v + 0.2 * gain * old[i];          // a little of the old glow round the windows
      }
      return out;
    },
  };
}

let grain, env;
// name -> [relief from the map's own light and dark (m), fine grain relief (m), tonal variation, gloss, reflection blur]
const KINDS = {
  brick: [0.022, 0.004, 0.22, 0, 0], stone: [0.012, 0.005, 0.26, 0, 0], wood: [0.006, 0.0008, 0.2, 0.07, 3.5],
  satin: [0, 0.0012, 0.1, 0.025, 5], gloss: [0, 0.0008, 0.12, 0.09, 2], iron: [0, 0.002, 0.3, 0.07, 3],
  metal: [0, 0.0006, 0.2, 0.2, 1.5], matte: [0.004, 0.002, 0.16, 0, 0], art: [0, 0.0005, 0.04, 0, 0], glass: [0, 0, 0, 0.16, 0],
  pane: [0, 0, 0, 0, 0], lamp: [0, 0, 0, 0, 0], walk: [0, 0, 0.1, 0, 0], plaster: [0, 0.0008, 0.03, 0, 0],
};

/**
 * Hook a room material. lit: its geometry carries `colorReal`, which replaces the vertex colour.
 * envTexture: what gloss reflects. emissive: the glow of a lit material follows the baked light too.
 */
export function indoor(material, kind, { lit = false, envTexture, emissive = false, reflect = true } = {}) {
  if (!REAL || material.userData.indoor) return material;
  material.userData = { ...material.userData, indoor: true };
  grain ??= new THREE.TextureLoader().load('./textures/grain.webp', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  env ??= canvasTexture(4, g => { g.fillStyle = '#8a8070'; g.fillRect(0, 0, 4, 4); });
  const [mapRelief, fine, vary, sheen, rough] = KINDS[kind], gloss = reflect ? sheen : 0; // without, its own reflection stays
  const own = material.onBeforeCompile, ownKey = material.customProgramCacheKey?.bind(material);
  const envUsed = envTexture ?? env;
  if (lit) material.defines = { ...material.defines, BAKED: '' };
  material.onBeforeCompile = function (s, renderer) {
    own?.call(this, s, renderer);
    Object.assign(s.uniforms, {
      uReal, iGrain: { value: grain }, iEnv: { value: envUsed },
      iShape: { value: new THREE.Vector4(mapRelief, fine, vary, gloss) }, iRough: { value: rough },
    });
    s.vertexShader = 'uniform float uReal;\nvarying vec3 vIw, vIn;\n#ifdef BAKED\nattribute vec3 colorReal;\n#endif\n' + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef BAKED
          vec3 litColour = colorReal;
          #ifdef USE_INSTANCING
            litColour *= color;
          #endif
          vColor.rgb = mix(vColor.rgb, litColour, uReal);
        #endif`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 iw = vec4(transformed, 1.0);
        vec3 inr = normal;
        #ifdef USE_INSTANCING
          iw = instanceMatrix * iw;
          inr = mat3(instanceMatrix) * inr;
        #endif
        vIw = (modelMatrix * iw).xyz;
        vIn = mat3(modelMatrix) * inr;`);
    let f = 'uniform float uReal, iRough;\nuniform vec4 iShape;\nuniform sampler2D iGrain, iEnv;\nvarying vec3 vIw, vIn;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 iN = normalize(vIn) * (gl_FrontFacing ? 1.0 : -1.0), iBent = iN;
        if (uReal > 0.5) {
          vec2 q = abs(iN.y) > 0.7 ? vIw.xz : abs(iN.x) > abs(iN.z) ? vIw.zy : vIw.xy;
          float patches = texture2D(iGrain, q / 2.9).g - 0.5, speck = texture2D(iGrain, q / 0.53).r - 0.5, broad = texture2D(iGrain, q.yx / 11.0 + 0.37).g - 0.5;
          diffuseColor.rgb *= 1.0 + iShape.z * (1.3 * broad + 0.9 * patches + 0.5 * speck);
          float h = iShape.y * texture2D(iGrain, q / 0.45 + 0.21).r;
          #ifdef USE_MAP
            h += iShape.x * dot(sampledDiffuseColor.rgb, vec3(0.333));
          #endif
          vec3 sx = dFdx(vIw), sy = dFdy(vIw), r1 = cross(sy, iN), r2 = cross(iN, sx);
          float det = dot(sx, r1);
          iBent = normalize(abs(det) * iN - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) + 1e-9 * iN);
          vec3 from = normalize(vec3(0.42, 0.8, 0.43));
          diffuseColor.rgb *= clamp(1.0 + 0.9 * (dot(iBent, from) - dot(iN, from)), 0.65, 1.3);
          ${kind === 'pane' ? 'diffuseColor.rgb *= iN.x < -0.5 ? vec3(1.14, 1.04, 0.9) : iN.x > 0.5 ? vec3(0.94, 0.99, 1.05) : vec3(1.02);' : ''}
        }`)
      .replace('#include <opaque_fragment>', `if (uReal > 0.5 && iShape.w > 0.0) {
          vec3 v = normalize(vIw - cameraPosition), r = reflect(v, iBent);
          vec2 e = vec2(atan(r.z, r.x) / 6.2832 + 0.5, asin(clamp(r.y, -1.0, 1.0)) / 3.1416 + 0.5);
          float fresnel = 0.45 + 0.55 * pow(1.0 - abs(dot(v, iBent)), 4.0);
          vec3 seen = textureLod(iEnv, e, iRough).rgb * iShape.w * fresnel;
          outgoingLight += seen;
          ${kind === 'glass' ? 'diffuseColor.a += dot(seen, vec3(1.2));' : ''}
        }
        #include <opaque_fragment>`);
    if (gloss) f = f.replace('#include <envmap_fragment>', 'if (uReal < 0.5) {\n#include <envmap_fragment>\n}');
    if (emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef BAKED
          totalEmissiveRadiance *= mix(vec3(1.0), vColor.rgb, uReal);
        #endif`);
    s.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `${ownKey?.() ?? ''}|indoor|${kind}|${emissive}`;
  return material;
}

/** A clone that keeps the original's shader hook. */
export const copyOf = m => Object.assign(m.clone(), { userData: { ...m.userData }, onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey });
