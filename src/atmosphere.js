// Weather and light for a foggy early morning: mist (replaces three's fog), sky, sun, sky light, river, drifting wisps.
// Every material created with fog on gets the mist, as long as scene.fog comes from here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REAL } from './look.js';
import { skyMap, CLOUDS_GLSL, loadSky } from './sky-real.js';
import { createRiver } from './water.js';

export const SUN = new THREE.Vector3(0.82, 0.24, -0.52).normalize(); // low, east-north-east
const v3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;

// skyColor is both the sky and the colour of the mist, so distance always dissolves into exactly what is behind it.
const SKY_GLSL = `
float hash21(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
vec3 skyColor(vec3 dir, float t) {
  float s = max(dot(dir, ${v3(SUN)}), 0.0);
  float side = dot(normalize(dir.xz + 1e-5), normalize(${v3(SUN)}.xz)) * 0.5 + 0.5; // 1 towards the sun
  vec3 col = mix(vec3(0.695, 0.725, 0.755), vec3(0.815, 0.795, 0.765), side * side);
  float up = max(dir.y, 0.0);
  col = mix(col, vec3(0.835, 0.843, 0.850), smoothstep(0.0, 0.25, up) * 0.6); // luminous above the bank
  col = mix(col, vec3(0.775, 0.790, 0.812), smoothstep(0.25, 0.9, up));       // pale grey overhead, barely cool
  // thin, slow unevenness in the overcast; it is part of the mist colour too, so the two always match
  vec2 c = dir.xz / (up + 0.35) * 3.0 + t * vec2(0.014, -0.006);
  col += (0.65 * vnoise(c) + 0.35 * vnoise(c.yx * 2.7 - t * 0.011) - 0.5) * 0.065 * (0.35 + 0.65 * smoothstep(0.0, 0.3, up));
${REAL ? '  col += vec3(0.037, 0.028, 0.015) * pow(side, 4.0) * (1.0 - smoothstep(0.0, 0.5, up)); // the mist glows sunward\n' : ''}  // the sun is only ever a soft glow
  col = mix(col, vec3(1.0, 0.865, 0.66), pow(s, 7.0) * ${REAL ? '0.4' : '0.6'});
  return col + (vec3(0.17, 0.13, 0.07) * pow(s, 60.0) + vec3(0.10, 0.09, 0.06) * pow(s, 600.0)) * ${REAL ? '0.67' : '1.0'};
}
vec3 dither(vec2 px) { return vec3((hash21(px) - 0.5) / 255.0); }`;

// Two analytic layers: river mist (thick, patchy, gone by walkway height) under a thin general haze.
// NEAR keeps the bridge crisp: short sight lines count for much less than their length.
const MIST_GLSL = `
float layer(float y0, float y1, float h) {
  float a = max(y0, 0.0) / h, b = max(y1, 0.0) / h;
  return abs(a - b) < 0.001 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a);
}
float mistAmount(vec3 from, vec3 to, float t) {
  const float NEAR = 110.0;
  float d = distance(from, to);
  vec2 q = (from.xz + (to.xz - from.xz) * min(1.0, 320.0 / max(d, 1.0))) / 85.0 + t * vec2(-0.022, 0.009);
  float patchy = 0.25 + 1.5 * (0.7 * vnoise(q) + 0.3 * vnoise(q * 2.7 - t * 0.02));
${REAL ? `  // A far building is misted as a whole, thinning only gently with height, or tower tops float free of their feet.
  float whole = mix(to.y, 25.0 + clamp(to.y, 0.0, 250.0) * 0.2, smoothstep(350.0, 800.0, distance(from.xz, to.xz)));
  patchy = mix(patchy, 1.0, 0.85 * smoothstep(20.0, 55.0, from.y)); // seen from above, patches read as stains
` : '  float whole = to.y;\n'}  float od = 0.014 * patchy * layer(from.y, whole, 13.0) + 0.0017 * layer(from.y, whole, 220.0);
  // Seen from the deck only: thin cloud round the tower tops and a little river mist at their feet, too close for
  // the layers above to show. The sideways test keeps it out of rooms and stairs.
  float veil = 0.40 * smoothstep(24.0, 60.0, to.y) + 0.24 * (1.0 - smoothstep(8.0, 19.0, to.y));
  veil *= (0.4 + 1.2 * vnoise(vec2(to.x + 0.7 * to.z + t * 1.3, to.y * 1.8 - t * 0.25) / 10.0))
        * smoothstep(16.0, 34.0, distance(from.xz, to.xz)) * (1.0 - smoothstep(24.0, 38.0, from.y));
  return 1.0 - exp(-od * d * d * d / (d * d + NEAR * NEAR)) * (1.0 - veil);
}`;

// The mist clock travels in fogNear, which three already refreshes on every fogged material.
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vMistW;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vMistW = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform float fogNear;
varying vec3 vMistW;
${SKY_GLSL}
${MIST_GLSL}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb = mix(gl_FragColor.rgb, skyColor(normalize(vMistW - cameraPosition), fogNear), mistAmount(cameraPosition, vMistW, fogNear)) + dither(gl_FragCoord.xy);
#endif`;

const worldVertex = `#include <fog_pars_vertex>
varying vec3 w;
void main(){
  w = (modelMatrix * vec4(position,1.0)).xyz;
  vec4 mvPosition = viewMatrix * vec4(w,1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

// water: river outlines as [x, z] rings. Returns { sun, mist, update(seconds) }.
export function createAtmosphere(scene, water) {
  scene.fog = new THREE.Fog(0xffffff, 0, 1); // switches the fog chunks on; near is the clock
  const time = { value: 0 };

  // ---- light and sky ----
  const hemi = new THREE.HemisphereLight(0xdadfe5, 0x857b6f, 2.4);
  if (REAL) loadSky(scene, [hemi.color, hemi.groundColor, hemi.intensity * 0.93, SUN]); // the photographed sky lights instead
  else scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd2a0, 0.95); // weakened and warmed by the mist
  sun.position.copy(SUN).multiplyScalar(300);
  Object.assign(sun.shadow.camera, { left: -200, right: 200, top: 75, bottom: -75, near: 50, far: 560 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.08; sun.shadow.intensity = 0.7; sun.shadow.radius = 2;
  if (REAL) { sun.intensity = 1.2; sun.shadow.intensity = 0.85; sun.shadow.radius = 4; } // a clearer lit side, soft edges
  scene.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { time, skyMap },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = 0.0; }', // z: never clipped, also by the river's tilted mirror frustum
    fragmentShader: `${SKY_GLSL}
      uniform float time; varying vec3 d;${REAL ? CLOUDS_GLSL : ''}
      void main(){ gl_FragColor = vec4(${REAL ? 'cloudSky' : 'skyColor'}(normalize(d), time) + dither(gl_FragCoord.xy), 1.0); }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);

  // ---- river ----
  const river = new THREE.ShaderMaterial({
    fog: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time },
    vertexShader: worldVertex,
    fragmentShader: `uniform float time; varying vec3 w;
      #include <fog_pars_fragment>
      vec2 wave(vec2 p, vec2 dir, float len, float speed, float amp){
        float k = 6.2832 / len; return dir * cos(dot(p, dir) * k + time * speed) * amp;
      }
      void main(){
        vec2 p = w.xz;
        float far = 1.0 / (1.0 + distance(cameraPosition, w) * 0.012);
        float wind = vnoise(p / 38.0 + time * 0.03); // ruffled and glassy patches
        p += 2.5 * vec2(vnoise(p / 7.0), vnoise(p / 7.0 + 19.0)); // stops the waves lining up
        vec2 g = wave(p, vec2(0.96,0.28), 9.0, 1.1, 0.025) + wave(p, vec2(-0.45,0.89), 4.7, 1.6, 0.022)
               + (wave(p, vec2(0.2,-0.98), 2.1, 2.3, 0.035) + wave(p, vec2(-0.8,-0.6), 1.2, 3.1, 0.028)) * far
               + wave(p, vec2(0.7,0.71), 31.0, 0.5, 0.012);
        g *= (0.35 + 1.3 * wind) * (0.3 + 0.7 * far);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - w), r = reflect(-v, n);
        r.y = abs(r.y);
        float f = 0.06 + 0.62 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
        vec3 body = vec3(0.415, 0.365, 0.275) * (0.9 + 0.2 * wind + 1.1 * (g.x + g.y)); // silt patches and ripple shading
        vec3 col = mix(body, skyColor(r, time) * vec3(0.95, 0.93, 0.89), f);
        col += vec3(0.30, 0.22, 0.12) * pow(max(dot(r, ${v3(SUN)}), 0.0), 90.0);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
  const surface = mergeGeometries(water.map(r => new THREE.ShapeGeometry(new THREE.Shape(r.map(p => new THREE.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2)));
  const flat = REAL ? null : new THREE.Mesh(surface, river);
  if (flat) scene.add(flat);

  // ---- wisps drifting on the water (Medium and High) ----
  // They fade out up close, far off and edge-on, so no sheet or edge is ever seen.
  const mist = [[2.5, REAL ? 0.36 : 0.6], [6, REAL ? 0.2 : 0.35]].map(([y, density], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { time, density: { value: density }, seed: { value: i * 17.3 } },
      vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, density, seed; varying vec3 w;
        ${SKY_GLSL}
        void main(){
          vec3 ray = w - cameraPosition; float d = length(ray); vec3 dir = ray / d;
          vec2 p = (w.xz + time * vec2(1.6, -0.6)) / vec2(90.0, 55.0) + seed;
          float n = 0.65 * vnoise(p) + 0.35 * vnoise(p * 2.6 + time * 0.04);
          float a = density * ${REAL ? '(1.0 - 0.9 * smoothstep(14.0, 40.0, cameraPosition.y)) *' : ''} smoothstep(0.38, 0.95, n) * smoothstep(15.0, 110.0, d) * (1.0 - smoothstep(450.0, 880.0, d)) * smoothstep(0.004, 0.09, abs(dir.y)) * (1.0 - 0.7 * smoothstep(0.1, 0.4, abs(dir.y)));
          gl_FragColor = vec4(skyColor(dir, time) * 1.03 + dither(gl_FragCoord.xy), a);
        }`,
    }));
    scene.add(m);
    return m;
  });
  if (REAL) scene.add(createRiver(surface, { time, skyMap, water, vertexShader: worldVertex, sun: v3(SUN), glsl: CLOUDS_GLSL }));

  return { sun, mist, update(t) { time.value = t; scene.fog.near = t; } };
}
