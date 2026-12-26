// The camera (REAL only): a highlight shoulder, soft contact shading and a faint glow on the sun and lamps.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Colours pass through untouched up to 0.76; only brighter light rolls off instead of clipping (hue kept).
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float p = max( color.r, max( color.g, color.b ) );
    if ( p <= 0.76 ) return color;
    return color * ( 1.0 - 0.0576 / ( p - 0.52 ) ) / p;
  }`);

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false });

const AO = `
uniform sampler2D depth; uniform mat4 inv; uniform float scale; uniform vec2 texel;
vec3 at(vec2 uv) { vec4 p = inv * vec4(vec3(uv, textureLod(depth, uv, 0.0).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  vec3 p = at(vUv);
  float ao = 1.0, far = 1.0 - smoothstep(30.0, 75.0, -p.z); // the mist has the distance
  if (far > 0.0) {
    vec3 l = p - at(vUv - vec2(texel.x, 0.0)), r = at(vUv + vec2(texel.x, 0.0)) - p;
    vec3 d = p - at(vUv - vec2(0.0, texel.y)), u = at(vUv + vec2(0.0, texel.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    const float R = 0.45;
    float turn = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) * 6.2832;
    vec2 reach = min(R * scale / -p.z, 0.05) * vec2(texel.x / texel.y, 1.0);
    float sum = 0.0;
    for (int i = 0; i < 12; i++) {
      float f = (float(i) + 0.5) / 12.0, a = turn + float(i) * 2.39996;
      vec3 v = at(vUv + vec2(cos(a), sin(a)) * reach * sqrt(f)) - p;
      float d2 = dot(v, v);
      sum += max(0.0, dot(n, v) / sqrt(d2 + 1e-4) - 0.12) * max(0.0, 1.0 - d2 / (R * R));
    }
    ao = 1.0 - min(0.45, sum / 12.0 * 1.5) * far;
  }
  gl_FragColor = vec4(ao, -p.z, 0.0, 1.0);
}`;

// only warm, very bright pixels: the sun behind the mist and lamp glass, never white paint or the grey sky
const GLOW = `
uniform sampler2D map; uniform vec2 texel;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) {
    vec3 c = texture2D(map, vUv + vec2(x, y) * texel).rgb;
    sum += c * smoothstep(0.80, 0.97, c.r) * smoothstep(0.10, 0.28, c.r - c.b);
  }
  gl_FragColor = vec4(sum / 4.0, 1.0);
}`;

const FINAL = `
uniform sampler2D map, ao, glow, depth; uniform mat4 inv; uniform vec2 texel, aoTexel, glowTexel;
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// FXAA: blur along edges only, to clean the stair steps MSAA leaves on cut-outs and thin rails
vec3 smooth_(vec2 uv) {
  vec3 m = texture2D(map, uv).rgb;
  float nw = luma(texture2D(map, uv - texel).rgb), se = luma(texture2D(map, uv + texel).rgb);
  float ne = luma(texture2D(map, uv + vec2(texel.x, -texel.y)).rgb), sw = luma(texture2D(map, uv + vec2(-texel.x, texel.y)).rgb);
  float l = luma(m), lo = min(l, min(min(nw, ne), min(sw, se))), hi = max(l, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.04, hi * 0.11)) return m;
  vec2 d = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
  d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * 0.03, 0.008)), -8.0, 8.0) * texel;
  vec3 a = 0.5 * (texture2D(map, uv - d / 6.0).rgb + texture2D(map, uv + d / 6.0).rgb);
  vec3 b = 0.5 * a + 0.25 * (texture2D(map, uv - d * 0.5).rgb + texture2D(map, uv + d * 0.5).rgb);
  float lb = luma(b);
  return lb < lo || lb > hi ? a : b;
}
void main() {
  float z = texture2D(depth, vUv).r, a = 1.0;
  if (z < 1.0) {
    vec4 p = inv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0);
    z = -p.z / p.w;
    float sum = 0.0, weight = 1e-4;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec2 s = texture2D(ao, vUv + (vec2(x, y) - 1.5) * aoTexel).rg;
      float w = max(0.0, 1.0 - abs(s.g - z) / (0.04 * z)); // same surface only
      sum += s.r * w; weight += w;
    }
    if (weight > 0.5) a = sum / weight;
  }
  vec3 g = texture2D(glow, vUv).rgb;
  for (int i = 0; i < 8; i++) {
    float t = float(i) * 0.7854;
    vec2 d = vec2(cos(t), sin(t)) * glowTexel;
    g += texture2D(glow, vUv + d * 2.0).rgb * 0.7 + texture2D(glow, vUv + d * 4.5).rgb * 0.35;
  }
  vec3 col = smooth_(vUv) * a + g / 9.4 * 0.21;
  gl_FragColor = vec4(col + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, 1.0);
}`;

// scale above 1 renders larger and shrinks to the screen (finer rails and cut-outs)
export function createPost(renderer, scale = 1) {
  const main = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  main.isXRRenderTarget = true; // shaded exactly as for the screen (tone mapping, sRGB), so the mist blends as before
  main.texture.colorSpace = THREE.SRGBColorSpace;
  main.texture.internalFormat = 'RGBA8'; // already encoded by the shaders: the multisample buffer must not encode again
  const half = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const quarter = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const v2 = () => ({ value: new THREE.Vector2() });
  const ao = pass({ depth: { value: main.depthTexture }, inv: { value: new THREE.Matrix4() }, scale: { value: 1 }, texel: v2() }, AO);
  const glow = pass({ map: { value: main.texture }, texel: v2() }, GLOW);
  const final = pass({ map: { value: main.texture }, ao: { value: half.texture }, glow: { value: quarter.texture }, depth: { value: main.depthTexture }, inv: ao.uniforms.inv, texel: v2(), aoTexel: v2(), glowTexel: v2() }, FINAL);
  const quad = new FullScreenQuad(), size = new THREE.Vector2();
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); quad.render(renderer); };
  return {
    setSize() {
      renderer.getDrawingBufferSize(size);
      const w = Math.round(size.x * scale), h = Math.round(size.y * scale);
      main.setSize(w, h); half.setSize(w >> 1, h >> 1); quarter.setSize(w >> 2, h >> 2);
      ao.uniforms.texel.value.set(2 / w, 2 / h);
      glow.uniforms.texel.value.set(1 / w, 1 / h);
      final.uniforms.texel.value.set(1 / w, 1 / h);
      final.uniforms.aoTexel.value.set(2 / w, 2 / h);
      final.uniforms.glowTexel.value.set(4 / w, 4 / h);
    },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      ao.uniforms.inv.value.copy(camera.projectionMatrixInverse);
      ao.uniforms.scale.value = camera.projectionMatrix.elements[5] / 2;
      draw(ao, half); draw(glow, quarter); draw(final, null);
    },
    dispose() { for (const x of [main, half, quarter, ao, glow, final, quad]) x.dispose(); },
  };
}
