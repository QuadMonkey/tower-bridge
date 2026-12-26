// The Thames (REAL only): moving ripples at four scales, silt-brown body, sky and (High) mirrored bridge
// reflections, sun glitter, current streaks, wakes off the two piers and a wet line at the stone.
import * as THREE from 'three';
import PLAN from './deck-plan.js';

// Tileable ripple slopes (rg) from waves that each fit the tile a whole number of times. Made here: nothing to download.
function ripples(size = 512) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const waves = Array.from({ length: 56 }, () => {
    const a = rand() * 2 * Math.PI, n = 3 + 25 * rand() ** 1.6;
    const kx = Math.round(Math.cos(a) * n), ky = Math.round(Math.sin(a) * n);
    return { kx, ky, amp: (Math.hypot(kx, ky) || 1) ** -0.75, phase: rand() * 2 * Math.PI };
  });
  const slope = new Float32Array(size * size * 2);
  let max = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let gx = 0, gy = 0;
    for (const w of waves) {
      const c = Math.cos(2 * Math.PI * (w.kx * x + w.ky * y) / size + w.phase) * w.amp;
      gx += c * w.kx; gy += c * w.ky;
    }
    const i = (y * size + x) * 2;
    slope[i] = gx; slope[i + 1] = gy;
    max = Math.max(max, Math.abs(gx), Math.abs(gy));
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set([127.5 + 127.5 * slope[2 * i] / max * 1.6, 127.5 + 127.5 * slope[2 * i + 1] / max * 1.6, 255, 255].map(v => Math.max(0, Math.min(255, v))), i * 4);
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// The tide mark on every wall the river touches: wet and dark at the water, weed above on the piers, a ragged top.
function wetLine(banks, piers) {
  const pos = [], col = [], index = [];
  const jag = (x, z, k) => Math.sin(x * 2.3 + z * 1.7 + k) * 0.6 + Math.sin(x * 0.71 - z * 0.93 + 2 * k) * 0.4;
  const speck = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
  const add = (ring, out, rows) => {
    const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const points = ring.flatMap(([x, z], i) => { // cut long edges so the top can wander
      const [x1, z1] = ring[(i + 1) % ring.length], n = out ? Math.ceil(Math.hypot(x1 - x, z1 - z) / 0.3) || 1 : 1;
      return Array.from({ length: n }, (_, k) => [x + (x1 - x) * k / n, z + (z1 - z) * k / n]);
    });
    const first = pos.length / 3, m = rows.length;
    for (let i = 0; i <= points.length; i++) {
      const [x, z] = points[i % points.length], d = Math.hypot(x - cx, z - cz) || 1;
      rows.forEach(([y, wander, r, g, b, a], k) => {
        const n = speck(x, k, z), patch = out ? 0.55 + 0.9 * n : 1, brown = out ? speck(z, k, x) : 0;
        pos.push(x + (x - cx) / d * out, y + wander * (jag(x, z, k) + (out ? n - 0.5 : 0)), z + (z - cz) / d * out);
        col.push(r * patch * (1 + 0.8 * brown), g * patch, b * patch, out && k > 2 ? a * (0.45 + 0.75 * n) : a);
      });
    }
    for (let i = 0; i < points.length; i++) for (let k = 0; k < m - 1; k++) {
      const a = first + i * m + k;
      index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
  };
  for (const ring of banks) add(ring, 0, [[0.01, 0, 0.018, 0.018, 0.011, 0.65], [0.3, 0.08, 0.022, 0.024, 0.012, 0.5], [0.9, 0.2, 0.025, 0.028, 0.015, 0]]);
  const weed = [0.016, 0.017, 0.007];
  for (const ring of piers) add(ring, 0.09, [[0.01, 0, 0.007, 0.007, 0.005, 0.92], [0.4, 0.12, 0.009, 0.01, 0.006, 0.9], [0.75, 0.2, ...weed, 0.9],
    [1.1, 0.25, ...weed, 0.85], [1.45, 0.3, ...weed, 0.85], [1.8, 0.4, ...weed, 0.75], [2.15, 0.45, 0.02, 0.019, 0.01, 0.55], [2.6, 0.4, 0.025, 0.025, 0.015, 0]]);
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}

const fragment = `
uniform float time, planar; uniform sampler2D ripple, mirror; uniform mat4 mirrorMatrix; varying vec3 w;
#include <fog_pars_fragment>
CLOUDS
// one layer of ripples: size in metres, turned by 'a' radians, drifting at 'flow' metres a second
vec2 layer(vec2 p, float size, float a, vec2 flow) {
  mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a));
  return (texture2D(ripple, m * (p - flow * time) / size).rg - 0.5) * m;
}
// 0 at the centre of a pier, 1 at its stone
float pierAt(vec2 p, float z) { vec2 q = abs(vec2(p.x, p.y - z)) / vec2(28.3, 10.7); return pow(pow(q.x, 3.0) + pow(q.y, 3.0), 1.0 / 3.0); }
// downstream (east) of a pier: x strength, y the shear lines along its two edges
vec2 wake(vec2 p, float z) {
  float s = p.x - 24.0;
  if (s <= 0.0) return vec2(0.0);
  float d = abs(p.y - z + 2.2 * sin(s / 11.0 - time * 0.35 + z) * smoothstep(4.0, 40.0, s)), half_ = 8.5 + s * 0.045;
  float fade = smoothstep(0.0, 5.0, s) * exp(-s / 95.0);
  return vec2(smoothstep(half_ + 3.0, half_ - 4.0, d), exp(-pow((d - half_) / 1.7, 2.0))) * fade;
}
// from above: x the churned trail, y its two edges, both tapering away downstream of the pier
vec2 airWake(vec2 p, float z) {
  float s = p.x - 24.0;
  if (s <= 0.0 || s > 170.0) return vec2(0.0);
  float d = abs(p.y - z + 2.0 * sin(s / 17.0 - time * 0.3 + z) * smoothstep(8.0, 60.0, s)), half_ = 10.0 * (1.0 - s / 190.0);
  float fade = smoothstep(0.0, 6.0, s) * (1.0 - smoothstep(30.0, 170.0, s));
  return vec2(smoothstep(half_ + 2.0, half_ * 0.4, d), exp(-pow((d - half_) / 1.3, 2.0))) * fade;
}
void main() {
  vec2 p = w.xz;
  vec3 eye = cameraPosition - w;
  float dist = length(eye);
  vec3 v = eye / dist;
  // patches 10 to 60 m across, drawn out along the current: broad smooth slicks between ruffled water
  vec2 warp = vec2(vnoise(p / 23.0), vnoise(p / 23.0 + 47.0)) - 0.5;
  float patch_ = vnoise((p + warp * 22.0 - time * vec2(0.5, 0.05)) / vec2(70.0, 24.0)) * 0.65 + vnoise((p + warp * 9.0 - time * vec2(0.6, 0.0)) / vec2(31.0, 9.0)) * 0.35;
  float wind = smoothstep(0.36, 0.66, patch_);
  // From well above (never from the pavement or railings) patches read as stains: an even river instead.
  float air = smoothstep(16.0, 48.0, cameraPosition.y);
  wind = mix(wind, 0.5, 0.85 * air);
  vec2 wk = (wake(p, -41.5) + wake(p, 41.5)) * (1.0 - air);
  float trail = 0.0, edge = 0.0;
  if (air > 0.0) { vec2 a = airWake(p, -41.5) + airWake(p, 41.5); trail = a.x * air; edge = a.y * air; }
  vec2 swirl = vec2(vnoise(p / 5.5 - time * vec2(0.09, 0.0)), vnoise(p / 5.5 + 31.0 - time * vec2(0.09, 0.0))) - 0.5;
  vec2 q = p + swirl * (2.0 + 0.8 * (wk.x + wk.y));
  vec2 g = layer(q, 43.0, 0.3, vec2(0.45, 0.10)) * 0.06 + layer(q, 17.0, 1.9, vec2(0.62, -0.18)) * 0.13
         + layer(q, 7.9, 4.1, vec2(0.35, 0.22)) * 0.25 + layer(p + swirl, 3.1, 2.6, vec2(0.3, -0.16)) * 0.14;
  g *= 0.3 + 1.0 * wind + 0.8 * wk.x + 0.9 * wk.y + 1.1 * trail + 0.8 * edge;
  // a fine even ripple that the mip levels melt into a sheen with distance
  if (air > 0.0) g += (layer(p + swirl, 13.0, 2.2, vec2(0.5, 0.08)) * 0.07 + layer(p, 6.1, 5.0, vec2(0.34, -0.12)) * 0.05) * air;
  // crisp small ripples close by
  float close_ = 1.0 - smoothstep(12.0, 32.0, dist);
  if (close_ > 0.0) g += (layer(p + swirl * 0.4, 1.9, 0.7, vec2(0.42, 0.06)) + layer(p, 0.83, 3.5, vec2(0.33, -0.09))) * 0.11 * close_ * (0.8 + 0.2 * wind);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.02;
  // smoother, brighter slicks drawn out along the current
  float streak = smoothstep(0.55, 0.85, vnoise(vec2((p.x - time * 0.5) / 120.0, (p.y + warp.x * 14.0 + swirl.x * 3.0) / 6.5)));
  float f = 0.06 + 0.76 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5); // the sheen grows towards the distance

  float near1 = min(pierAt(p, -41.5), pierAt(p, 41.5));
  vec3 refl = cloudSky(normalize(r), time) * vec3(0.95, 0.93, 0.89);
  if (planar > 0.5) {
    vec4 c = mirrorMatrix * vec4(w, 1.0);
    // ripples break a reflection mostly up and down the screen: long, torn, vertical smears
    vec2 away = normalize(v.xz + 1e-4);
    float near_ = 1.0 / (1.0 + dist * 0.008);
    vec2 uv = c.xy / c.w + vec2(dot(g, vec2(-away.y, away.x)) * 0.03, dot(g, away) * 0.22) * near_;
    float smear = (0.005 + 0.012 * wind + 0.008 * wk.x) * near_;
    vec3 m = vec3(0.0);
    for (int i = -4; i <= 4; i++) {
      float k = float(i);
      m += texture2D(mirror, uv + vec2(0.001 * k * mod(k, 2.0), smear * k * (0.8 + 0.2 * abs(k)) * 0.6)).rgb * (5.0 - abs(k));
    }
    m /= 25.0;
    refl = mix(m * vec3(0.95, 0.93, 0.89), refl, 0.6 * smoothstep(120.0, 550.0, dist)); // far reflections melt into the sky
  }

  // silt: murky and deep looking straight down, paler in shoals of mud; lit on the sunward face of each ripple
  float silt = vnoise(p / 29.0 + swirl * 1.5 - time * vec2(0.012, 0.0));
  vec3 body = vec3(0.415, 0.365, 0.275) * (0.86 + 0.16 * silt + 0.16 * streak + 0.2 * (0.5 - wind) + 0.06 * wk.x);
  if (air > 0.0) { // long soft bands of siltier water running with the current
    float bend = 14.0 * vnoise(p / vec2(170.0, 90.0));
    float band = vnoise(vec2((p.x - time * 0.5) / 310.0, (p.y + bend) / 17.0)) * 0.65 + vnoise(vec2((p.x - time * 0.5) / 130.0 + 9.0, (p.y + bend) / 6.0)) * 0.35;
    body = mix(body, vec3(0.415, 0.365, 0.275) * (0.84 + 0.36 * band), air);
  }
  body *= 0.86 + 0.2 * (1.0 - v.y) + dot(n.xz, normalize(SUN_DIR.xz)) * 1.1;
  vec3 col = mix(body, refl, min(0.9, f + 0.08 * (1.0 - wind)));
  float s = max(dot(r, SUN_DIR), 0.0);
  col += vec3(1.0, 0.86, 0.62) * (pow(s, 200.0) * 0.2 * wind + pow(s, 28.0) * 0.047);
  if (trail + edge > 0.001) { // the pier's wake from above: churned water with pale broken edges, narrowing downstream
    float churn = vnoise((p + swirl * 4.0 - time * vec2(0.6, 0.0)) / vec2(5.0, 2.2));
    col *= 1.0 + trail * (churn - 0.55) * 0.36;
    col = mix(col, vec3(0.6, 0.56, 0.47), edge * smoothstep(0.35, 0.8, churn) * 0.5);
  }
  // downstream of the piers: slow boils, and broken foam lines along the shear and behind the cutwater
  if (wk.x + wk.y > 0.001) {
    float boil = vnoise((p + swirl * 3.0 - time * vec2(0.5, 0.0)) / 4.5);
    col *= 1.0 + wk.x * (smoothstep(0.35, 0.75, boil) - 0.45) * 0.2;
    float across = min(abs(p.y + 41.5), abs(p.y - 41.5)) + swirl.x * 4.0;
    float foam = wk.y * 0.8 + wk.x * exp(-across * across / 1.6);
    foam *= smoothstep(0.5, 0.85, vnoise(vec2((p.x - time * 1.1) / 3.0, (p.y + swirl.y * 5.0) / 0.8))) * smoothstep(0.3, 0.6, vnoise((p - time * vec2(1.1, 0.0)) / 9.0));
    col = mix(col, vec3(0.58, 0.54, 0.45), min(0.45, foam));
  }
  // the pier's own dark image, broken by the ripples and strongest at the waterline: where does the mirrored ray meet it?
  if (near1 < 3.0) {
    vec3 calm = reflect(-v, normalize(vec3(-g.x * 0.5, 1.0, -g.y * 0.5))); // ripples sway its edge without tearing it
    vec2 reach = calm.xz / max(calm.y, 0.12);
    float image = 0.0;
    for (int i = 0; i < 10; i++) {
      float h = 0.1 + float(i * i) * 0.11; // metres up the stone
      vec2 at = p + reach * h;
      image = max(image, smoothstep(1.1, 0.93, min(pierAt(at, -41.5), pierAt(at, 41.5))) * (1.0 - h / 13.0));
    }
    col = mix(col, vec3(0.095, 0.09, 0.065), image * 0.82);
  }
  // wet stone: a dark lap at the foot
  col *= 1.0 - 0.35 * smoothstep(1.06, 1.0, near1);
  // foam: only thin broken lines (contours of the noise) trailing downstream
  float fine = 1.0 - smoothstep(45.0, 130.0, dist);
  float foam = 0.0;
  if (wk.x + wk.y > 0.001) {
    float boil = vnoise((p + swirl * 3.0 - time * vec2(0.5, 0.0)) / 4.5);
    col *= 1.0 + wk.x * (smoothstep(0.35, 0.75, boil) - 0.45) * 0.16;
    float across = min(abs(p.y + 41.5), abs(p.y - 41.5)) + swirl.x * 4.0;
    float thread = vnoise(vec2((p.x - time * 0.55) / 3.6, (p.y + swirl.y * 4.0) / 0.9));
    float broken = smoothstep(0.48, 0.72, vnoise((p - time * vec2(0.55, 0.0)) / 5.0));
    foam += (wk.y + wk.x * exp(-across * across / 2.0)) * (1.0 - smoothstep(0.0, 0.05, abs(thread - 0.5))) * broken * 1.2;
  }
  col = mix(col, vec3(0.6, 0.57, 0.49), min(0.5, foam) * fine);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

// geometry: the river surface at y = 0. glsl: cloudSky (sky-real.js). Returns a group to add to the scene.
export function createRiver(geometry, { time, skyMap, glsl, sun, vertexShader, water }) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  target.isXRRenderTarget = true; // shaded as for the screen, so the mist matches
  target.texture.colorSpace = THREE.SRGBColorSpace;
  target.texture.internalFormat = 'RGBA8';
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time, skyMap, planar: { value: 0 },
    ripple: { value: ripples() }, mirror: { value: target.texture }, mirrorMatrix: { value: new THREE.Matrix4() },
  };
  const material = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader: `const vec3 SUN_DIR = ${sun};\n${fragment.replace('CLOUDS', glsl)}` });
  const river = new THREE.Mesh(geometry, material);

  const virtual = new THREE.PerspectiveCamera(), forward = new THREE.Vector3(), up = new THREE.Vector3(), size = new THREE.Vector2();
  const plane = new THREE.Vector4(), q = new THREE.Vector4(), normal = new THREE.Vector3(), point = new THREE.Vector3();
  river.onBeforeRender = (renderer, scene, camera) => {
    camera.getWorldDirection(forward);
    camera.layers.enable(1); // the small bankside pieces: seen directly, not mirrored
    uniforms.planar.value = 0;
    // High only (main.js sets renderer.planar); skipped when the whole view is above the horizon
    if (!renderer.planar || camera.position.y <= 0 || forward.y > 0.6) return;
    virtual.position.set(camera.position.x, -camera.position.y, camera.position.z);
    virtual.up.copy(up.set(0, 1, 0).applyQuaternion(camera.quaternion)).y *= -1;
    virtual.lookAt(point.copy(virtual.position).add(forward.setY(-forward.y)));
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.mirrorMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    // tilt the near plane onto the water so nothing below it is mirrored (Lengyel's oblique frustum)
    normal.set(0, 1, 0).transformDirection(virtual.matrixWorldInverse);
    point.set(0, 0, 0).applyMatrix4(virtual.matrixWorldInverse);
    plane.set(normal.x, normal.y, normal.z, -point.dot(normal));
    const e = virtual.projectionMatrix.elements;
    q.set((Math.sign(plane.x) + e[8]) / e[0], (Math.sign(plane.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    plane.multiplyScalar(2 / plane.dot(q));
    e[2] = plane.x; e[6] = plane.y; e[10] = plane.z + 1 - 0.003; e[14] = plane.w;

    renderer.getDrawingBufferSize(size);
    target.setSize(size.x >> 1, size.y >> 1);
    const previous = renderer.getRenderTarget(), off = river.visible;
    river.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, virtual);
    renderer.setRenderTarget(previous);
    river.visible = off;
    uniforms.planar.value = 1;
    material.uniformsNeedUpdate = true;
  };
  return new THREE.Group().add(river, wetLine(water, [])); // the piers carry their own tide band (deck.glb, real-materials.js pierStone)
}
