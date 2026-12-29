// Aspecto PSX: vértices que tiemblan al ajustarse a la rejilla, texturas afines, luz por vértice, niebla,
// baja resolución y color de 15 bits con tramado.
import * as THREE from 'three';
export const MAXL = 6;
export const U = {
  uRes: { value: new THREE.Vector2(480, 270) }, uAffine: { value: .55 }, uFlick: { value: 1 }, uDim: { value: new THREE.Vector3(1, 1, 1) }, // uDim: lo que queda de luz cuando se va la corriente
  uTime: { value: 0 }, uHaze: { value: 0 }, // uHaze: cuánto tapa la niebla lo que está más allá del mapa (cielo y torres)
  uFog: { value: new THREE.Vector3(.035, .055, .038) }, uFogR: { value: new THREE.Vector2(10, 78) },
  uPL: { value: Array.from({ length: MAXL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uPC: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
};
const VERT = /* glsl */`
uniform vec2 uRes; uniform float uFlick; uniform vec3 uDim; uniform vec4 uPL[${MAXL}]; uniform vec3 uPC[${MAXL}]; uniform vec2 uFogR;
varying vec2 vUv; varying vec3 vUvw; varying vec3 vL; varying float vF;
#ifdef BAKED
attribute vec3 aCol, aFli, aOn; // luz fija, luz que parpadea y luz que no depende de la corriente
#else
uniform vec3 uAmb, uDir, uDirC;
#endif
#include <common>
#include <skinning_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 wp = modelMatrix * vec4(transformed, 1.); vec3 n = normalize(mat3(modelMatrix) * objectNormal); vec4 mv = viewMatrix * wp; vec4 p = projectionMatrix * mv;
  if (p.w > .02) { vec2 g = uRes * .5; vec2 q = floor(p.xy / p.w * g + .5) / g; p.xy = q * p.w;
    // al mover el vértice en pantalla, su profundidad pasa a ser la del plano de la cara en ese punto: si no, dos capas a un centímetro se cruzan y parpadean
    vec3 N = mat3(viewMatrix) * n, r = vec3((q.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (q.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); /* [2]: con el encuadre desplazado de los menús */ float c = dot(N, r); if (p.w > .2 && abs(c) > 1e-4 && dot(objectNormal, objectNormal) > .5) { float d = clamp(dot(N, mv.xyz) / c, p.w * .93, p.w * 1.07); p.z = (projectionMatrix[3][2] / d - projectionMatrix[2][2] + projectionMatrix[0][2] * r.x + projectionMatrix[1][2] * r.y) * p.w; } }
  gl_Position = p; vUv = uv; float w = max(p.w, .12); vUvw = vec3(uv * w, w);
  #ifdef BAKED
  vL = (aCol + aFli * uFlick) * uDim + aOn;
  #else
  vL = uAmb + uDirC * max(0., dot(n, uDir));
  #endif
  #ifndef FLAT
  for (int i = 0; i < ${MAXL}; i++) { vec3 d = uPL[i].xyz - wp.xyz; float l = length(d), k = max(0., 1. - l / uPL[i].w); vL += uPC[i] * k * k * (.35 + .65 * max(0., dot(n, d / max(l, .001)))); }
  #endif
  vF = clamp((-mv.z - uFogR.x) / (uFogR.y - uFogR.x), 0., 1.); vF = vF * (2. - vF) * .97;
}`;
const FRAG = /* glsl */`
uniform sampler2D map; uniform float uAffine, uOpacity, uGhost, uHaze; uniform vec3 uFog, uTint;
#ifdef WAVE
uniform float uTime;
#endif
varying vec2 vUv; varying vec3 vUvw; varying vec3 vL; varying float vF;
void main() {
  vec2 q = mix(vUv, vUvw.xy / vUvw.z, uAffine);
  #ifdef WAVE
  q += vec2(sin(q.y * 9.4 + uTime * 1.3) + .6 * sin(q.x * 14. - uTime * .9 + q.y * 5.), sin(q.x * 8.2 - uTime * 1.1) + .6 * sin(q.y * 13. + uTime * .8 + q.x * 6.)) * .014; // el fondo visto a través del agua
  #endif
  vec4 t = texture2D(map, q);
  #ifdef CUTOUT
  if (t.a < .5) discard; if (uGhost > 0. && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))) < uGhost) discard; // uGhost: deshace la figura en puntos
  #endif
  vec3 c = t.rgb * vL * uTint;
  #ifdef SKY
  float fog = uHaze;
  #else
  float fog = vF;
  #endif
  #ifdef ADD
  gl_FragColor = vec4(c * t.a * uOpacity * (1. - fog), 1.);
  #else
  gl_FragColor = vec4(mix(c, uFog, fog), t.a * uOpacity);
  #endif
}`;
function material(map, { baked, flat, cutout, add, blend, sky, wave, side = THREE.FrontSide, offset } = {}) {
  const defines = {}; if (baked) defines.BAKED = 1; if (flat) defines.FLAT = 1; if (cutout) defines.CUTOUT = 1; if (add) defines.ADD = 1; if (sky) defines.SKY = 1; if (wave) defines.WAVE = 1;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines, side, uniforms: { ...U, map: { value: map }, uOpacity: { value: 1 }, uGhost: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uDirC: { value: new THREE.Vector3() } } });
  if (add) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.transparent = true; m.depthWrite = false; } else if (blend) { m.transparent = true; m.depthWrite = false; }
  if (offset) { m.polygonOffset = true; m.polygonOffsetFactor = -offset; m.polygonOffsetUnits = -offset * 2; } return m;
}
export const baked = (map, o) => material(map, { ...o, baked: true }), dynamic = (map, o) => material(map, o);

export function tex(source, { repeat = true, linear = false } = {}) {
  const t = source.isTexture ? source : new THREE.CanvasTexture(source); t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 1;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t;
}

export class Screen { // dibuja en pequeño y lo amplía con tramado y el tinte de cada mapa
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = false; this.r.setPixelRatio(1);
    this.rt = new THREE.WebGLRenderTarget(480, 270, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); this.lines = 288; this.back = new THREE.Color(0x050806); // lo que asoma por las rendijas
    this.u = { src: { value: this.rt.texture }, res: U.uRes, hurt: { value: 0 }, dead: { value: 0 }, fade: { value: 1 }, white: { value: 0 }, scan: { value: .05 }, depth: { value: 31 }, gain: { value: 1.6 }, tint: { value: new THREE.Vector3(.94, 1.04, .81) }, lift: { value: new THREE.Vector3(.008, .017, .01) } };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: /* glsl */`
      uniform sampler2D src; uniform vec2 res; uniform float hurt, dead, fade, white, scan, depth, gain; uniform vec3 tint, lift; varying vec2 v;
      float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i]) + .5) / 16.; }
      void main() {
        vec2 px = floor(v * res); vec3 c = texture2D(src, (px + .5) / res).rgb * gain; float l = dot(c, vec3(.3, .55, .15));
        c = mix(vec3(l), c, .88) * tint + lift; c = c / (1. + max(0., l - .75) * .35);
        vec2 d = v - .5; float vig = 1. - dot(d, d) * .85; c *= vig; c = mix(c, vec3(l * 1.1, l * .16, l * .12) * vig, dead * .8); c += vec3(.5, .0, .0) * hurt * smoothstep(.12, .55, dot(d, d) * 1.6);
        c = mix(c, vec3(1.02, 1., .95) - dot(d, d) * .25 * (1. - white), white); // deslumbrado
        c = floor(clamp(c * fade, 0., 1.) * depth + bayer(px)) / depth; c *= 1. - scan * step(.5, fract(v.y * res.y)); gl_FragColor = vec4(c, 1.);
      }` })); q.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(q); this.cam = new THREE.Camera(); this.resize();
  }
  resize() { const c = this.r.domElement, w = c.clientWidth || innerWidth || 1280, h = c.clientHeight || innerHeight || 720; /* lo que mide de verdad el lienzo, para que su centro sea el de la mira; una ventana minimizada mide 0 */ this.r.setSize(w, h, false); const H = Math.min(this.lines, h), W = Math.max(2, Math.round(H * w / h)); this.rt.setSize(W, H); U.uRes.value.set(W, H); this.aspect = w / h; }
  render(layers) { const r = this.r; r.setRenderTarget(this.rt); r.setClearColor(this.back, 1); r.clear(); layers.forEach(([s, c], i) => { if (i) r.clearDepth(); r.render(s, c); }); r.setRenderTarget(null); r.render(this.scene, this.cam); }
}
