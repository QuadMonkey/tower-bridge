// The photographed sky (REAL only): cloud brightness from a CC0 sky over our own colours, and the same sky lighting
// every surface. The colours are those of the old sky and hemisphere light, so nothing changes hue.
import * as THREE from 'three';

export const skyMap = { value: null };
const blank = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255]), 1, 1);
blank.needsUpdate = true;
skyMap.value = blank;

// skyColor (atmosphere.js) with clouds, which thin to nothing at the horizon so the mist still matches it.
export const CLOUDS_GLSL = `
uniform sampler2D skyMap;
vec3 cloudSky(vec3 dir, float t) {
  vec3 col = skyColor(dir, t);
  float up = max(dir.y, 0.0);
  float r = textureLod(skyMap, vec2(atan(dir.z, dir.x) * 0.1591549 + 0.5 + t * 0.00008, asin(min(up, 1.0)) * 0.6366198), 0.0).r * 255.0 / 150.0;
  r = mix(1.0, r, 0.6 * smoothstep(0.04, 0.55, up)); // calm low down, the photographed structure overhead
  col = r < 1.0 ? col * mix(1.0, r, 0.45) : col + (1.0 - col) * min(1.0, (r - 1.0) * 0.75);
  float band = smoothstep(0.0, 0.07, up) * (1.0 - smoothstep(0.08, 0.45, up)); // bright, soft early-morning low sky
  return col + 0.028 * band + 0.008 * smoothstep(0.1, 0.4, up);
}`;

// An equirectangular radiance map for scene.environment. Above: the old hemisphere light's sky colour, brighter and
// darker with the clouds (cosine-weighted average 1, so the total is unchanged). Below: its ground colour.
// Towards the sun it is brighter and a little warmer, away dimmer and cooler: faces that look up are unchanged.
export function environment(ratio, width, height, sky, ground, intensity, sun) {
  const W = 128, H = 64, data = new Float32Array(W * H * 4), gain = new Float32Array(W * H / 2);
  let sum = 0, weight = 0;
  for (let j = 0; j < H / 2; j++) {
    const el = (j + 0.5) / H * Math.PI; // 0 horizon, PI/2 zenith
    for (let i = 0; i < W; i++) {
      const x = Math.floor((i + 0.5) / W * width), y = Math.floor((1 - el / (Math.PI / 2)) * height);
      const g = 1 + 0.8 * (ratio[(Math.min(y, height - 1) * width + x) * 4] / 150 - 1), w = Math.sin(el) * Math.cos(el);
      gain[j * W + i] = g; sum += g * w; weight += w;
    }
  }
  const k = intensity / Math.PI;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const up = j - H / 2, c = up >= 0 ? sky : ground, g = up >= 0 ? gain[up * W + i] * weight / sum : 1;
    const el = ((j + 0.5) / H - 0.5) * Math.PI, side = Math.cos(((i + 0.5) / W - 0.5) * 2 * Math.PI - Math.atan2(sun.z, sun.x)) * Math.cos(el);
    const s = g * k * (1 + 0.27 * side);
    data.set([c.r * s * (1 + 0.035 * side), c.g * s, c.b * s * (1 - 0.04 * side), 1], (j * W + i) * 4);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// main.js loads the picture with everything else, so the first shader compile already has the sky.
let image;
export const preloadSky = manager => new THREE.ImageLoader(manager).load('textures/sky_real.webp', i => (image = i));

export function loadSky(scene, light) {
  // Paint and stone would pale under a whole white sky mirrored in them: less sheen, puddles keep their full mirror.
  const at = 'getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )', chunk = THREE.ShaderChunk.lights_fragment_maps;
  if (!chunk.includes(at)) console.warn('sky-real: three changed, sheen left as it is');
  THREE.ShaderChunk.lights_fragment_maps = chunk.replace(at, at + ' * mix( 1.0, 0.45, smoothstep( 0.08, 0.3, material.roughness ) )');
  const c = document.createElement('canvas');
  c.width = image.width; c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const t = new THREE.Texture(image);
  t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  skyMap.value = t;
  scene.environment = environment(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, ...light);
}
