// Final-quality surface materials. Texture sources: CREDITS.md.
import * as THREE from 'three';
import { REAL } from './look.js';
import { realSurfaces } from './real-materials.js';

// userData.scale is the tile size in metres (world-space UVs: uv = position / scale).
import { PHONE, phoneTextures } from './low.js';

export function loadMaterials(manager, base = 'textures/') {
  if (REAL && PHONE) phoneTextures(manager);
  const loader = new THREE.TextureLoader(manager);
  const tex = (name, srgb) => {
    const t = loader.load(`${base}${name}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const make = (Type, scale, map, normal, extra) => {
    const m = new Type({ map: map && tex(map, true), normalMap: normal ? tex(normal) : null, ...extra });
    m.userData.scale = scale;
    return m;
  };
  const Lambert = THREE.MeshLambertMaterial, Standard = THREE.MeshStandardMaterial;

  // Tiny sky-over-ground gradient, so wet, gilt and glass surfaces have something to reflect without a scene env map.
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 32);
  for (const [at, col] of [[0, '#8d9bab'], [0.42, '#d9d6d0'], [0.5, '#efe0cc'], [0.56, '#6d6a64'], [1, '#2e2c29']]) sky.addColorStop(at, col);
  g.fillStyle = sky; g.fillRect(0, 0, 64, 32);
  const env = new THREE.CanvasTexture(c);
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.colorSpace = THREE.SRGBColorSpace;

  // Close-up grain (0.5 m tile) plus broad variation that hides the repeat from far off.
  // wet: also lay damp patches a few metres across, darker and smoother (MeshStandardMaterial only).
  const grain = tex('grain');
  const detail = (m, amount, wet = false, patchy = 0.16) => {
    m.onBeforeCompile = s => {
      s.uniforms.grainMap = { value: grain };
      s.uniforms.grainRepeat = { value: m.userData.scale / 0.5 };
      s.uniforms.grainAmount = { value: amount };
      s.fragmentShader = 'uniform sampler2D grainMap;\nuniform float grainRepeat, grainAmount;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 metres = vMapUv * grainRepeat * 0.5;
        float broad = texture2D(grainMap, metres / 11.3).g + texture2D(grainMap, metres.yx / 37.0 + 0.37).g - 1.0;
        diffuseColor.rgb *= 1.0 + grainAmount * (texture2D(grainMap, vMapUv * grainRepeat).r - 0.5) + ${patchy.toFixed(3)} * broad;`);
      if (wet) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float damp = smoothstep(0.40, 0.66, 0.5 * (texture2D(grainMap, metres / 9.1 + 0.19).g + texture2D(grainMap, metres.yx / 23.7 + 0.61).g));
        roughnessFactor = mix(roughnessFactor, 0.36, damp);
        diffuseColor.rgb *= 1.0 - 0.2 * damp;`);
    };
    m.customProgramCacheKey = () => `grain${wet}${patchy}`;
    return m;
  };

  const steelNormal = tex('steel_n');
  const steel = map => Object.assign(make(Lambert, 1.5, map), { normalMap: steelNormal });
  const M = {
    granite: detail(make(Lambert, 4, 'granite', 'granite_n'), 0.35, false, 0.06),
    portland: detail(make(Lambert, 3.2, 'portland', 'portland_n'), 0.25),
    slate: make(Lambert, 2, 'slate', 'slate_n'),
    // lifted towards the real sky turquoise, with a floor so undersides never go black (photos A019-A021)
    steelBlue: Object.assign(steel('steelBlue'), { color: new THREE.Color(1.7, 1.75, 1.55), emissive: new THREE.Color(0x0f2c3a) }),
    steelWhite: steel('steelWhite'),
    steelPale: steel('steelPale'),
    steelBrown: steel('steelBrown'),
    graniteSmooth: detail(make(Lambert, 3.6, 'graniteSmooth', 'graniteSmooth_n'), 0.25, false, 0.05),
    brick: detail(make(Lambert, 1.35, 'brick', 'brick_n'), 0.2),
    cream: make(Lambert, 1.5, 'cream', 'cream_n'),
    oak: make(Lambert, 2.1, 'oak', 'timber_n'),
    tide: detail(make(Standard, 4, 'tide', 'granite_n', { roughness: 0.4, envMap: env, envMapIntensity: 0.5 }), 0.4),
    glassClear: make(Lambert, 1, null, null, { color: 0xc4d6d8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, envMap: env, combine: THREE.MixOperation, reflectivity: 0.5 }),
    // strip 0.8 m long x 0.1 m: u = metres / 0.8, v = 0..1 across the strip (own UVs, not world UVs)
    rivets: make(Lambert, 0.8, null, 'rivets_n', { color: 0xeef0ee, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), // a decal on steel
    timber: make(Lambert, 2.1, 'timber', 'timber_n'),
    asphaltWet: detail(make(Standard, 2, 'asphalt', 'asphalt_n', { roughness: 0.75, envMap: env, envMapIntensity: 0.6 }), 0.3, true),
    paving: detail(make(Standard, 2.4, 'paving', 'paving_n', { roughness: 0.82, envMap: env, envMapIntensity: 0.45 }), 0.4, true),
    gilding: make(Standard, 0.5, 'gilding', 'gilding_n', { metalness: 0.8, roughness: 0.42, envMap: env, envMapIntensity: 1.0 }),
    glazing: make(Lambert, 1.5, 'glazing', null, { transparent: true, depthWrite: false, side: THREE.DoubleSide, envMap: env, combine: THREE.MixOperation, reflectivity: 0.6 }),
    leaded: make(Standard, 1.2, 'leaded', 'leaded_n', { roughness: 0.3, envMap: env, envMapIntensity: 0.8 }),
  };
  for (const [name, m] of Object.entries(M)) m.name = name;
  if (REAL) {
    M.inside = { granite: M.granite, portland: M.portland, paving: M.paving }; // the rooms keep their own stone
    realSurfaces(M, loader, base);
  }
  return M;
}
