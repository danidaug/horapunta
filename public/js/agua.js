// Agua en calma con reflejos de verdad: la escena se dibuja otra vez, del revés y en pequeño, y esa imagen se pega ondulada sobre la superficie.
import * as THREE from 'three'; import { U } from './psx.js'; import { isTouch } from './tactil.js';
const VERT = /* glsl */`
uniform vec2 uRes; uniform mat4 uMir; uniform vec3 uDim; uniform float uFlick; uniform vec2 uFogR; attribute vec3 aCol, aFli, aOn; varying vec3 vL, vP, vE; varying vec4 vM; varying float vF;
void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); if (p.w > .02) { vec2 g = uRes * .5; p.xy = floor(p.xy / p.w * g + .5) / g * p.w; } gl_Position = p; vP = position; vE = cameraPosition - position; vM = uMir * vec4(position, 1.); vL = (aCol + aFli * uFlick) * uDim + aOn; vF = clamp((p.w - uFogR.x) / (uFogR.y - uFogR.x), 0., 1.); vF = vF * (2. - vF) * .97; }`;
const FRAG = /* glsl */`
uniform sampler2D uImg; uniform float uTime, uOn; uniform vec3 uFog, uTone; varying vec3 vL, vP, vE; varying vec4 vM; varying float vF;
void main() {
  vec2 p = floor(vP.xz * 11.) / 11.; float t = uTime, far = length(vE), k = 1. / (1. + far * .09);
  vec2 w = vec2(sin(p.x * 2.3 + p.y * .7 + t * 1.1) + .6 * sin(p.y * 4.1 - t * 1.4 + p.x), sin(p.y * 2.7 - p.x * .5 - t) + .6 * sin(p.x * 3.7 + t * 1.2 + p.y * 1.3));
  float up = normalize(vE).y, fres = mix(.2, .82, pow(1. - clamp(up, 0., 1.), 2.6)); vec2 q = vM.xy / vM.w * .5 + .5 + w * vec2(.006, .016) * (.35 + k);
  vec3 img = texture2D(uImg, clamp(q, .003, .997)).rgb, body = uTone * (vL + .02); // lo que se refleja y el color del agua con la luz que le llega
  float r = 1. - abs(sin(p.x * 1.9 + w.y * .7 + t * .5) + sin(p.y * 2.2 + w.x * .7 - t * .4)) , glint = smoothstep(.86, 1., r) * k; // hilos de luz
  vec3 c = mix(body, img, fres * uOn) + vL * glint * vec3(.12, .2, .18); gl_FragColor = vec4(mix(c, uFog, vF), mix(.5, .95, fres));
}`;
const RT = {}; // la imagen reflejada: una para todos los mapas
export function agua(group, { at, y, tone = [.1, .5, .44], step = 1.6, on = () => true }, L) {
  const p = [], ix = [], light = [[], [], []], out = new Float32Array(12); for (const [x0, x1, z0, z1] of at) { const nu = Math.max(1, Math.round((x1 - x0) / step)), nv = Math.max(1, Math.round((z1 - z0) / step)), b = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = x0 + (x1 - x0) * i / nu, z = z1 + (z0 - z1) * j / nv; p.push(x, y, z); L.shade(x, y + .05, z, [0, 1, 0], out); light[0].push(...out.subarray(0, 3)); light[1].push(...out.subarray(3, 6)); light[2].push(...out.subarray(9, 12)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ['aCol', 'aFli', 'aOn'].forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(light[i], 3))); g.setIndex(ix);
  RT.t ||= new THREE.WebGLRenderTarget(240, 136, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); RT.cam ||= new THREE.PerspectiveCamera(); const mir = new THREE.Matrix4(), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uRes: U.uRes, uDim: U.uDim, uFlick: U.uFlick, uFogR: U.uFogR, uFog: U.uFog, uTime: U.uTime, uImg: { value: RT.t.texture }, uMir: { value: mir }, uOn: { value: 0 }, uTone: { value: new THREE.Vector3(...tone) } } })); m.renderOrder = 2; m.matrixAutoUpdate = false; group.add(m);
  const f = new THREE.Vector3(), u = new THREE.Vector3(), e = new THREE.Vector3(), cut = isTouch() ? 2 : 1; let n = 0, was = false;
  return (t, cam, screen, scene) => {
    const c = cam.position, use = !!screen && c.y > y && on(c); m.material.uniforms.uOn.value = use ? 1 : 0; if (!use) { was = false; return; } if (was && cut > 1 && n++ % cut) return; was = true;
    const v = RT.cam, W = Math.round(U.uRes.value.x / (cut > 1 ? 3 : 2)), H = Math.round(U.uRes.value.y / (cut > 1 ? 3 : 2)); if (RT.t.width !== W || RT.t.height !== H) RT.t.setSize(W, H); cam.updateMatrixWorld(); const M = cam.matrixWorld.elements; e.set(M[12], M[13], M[14]); u.set(M[4], -M[5], M[6]); f.set(-M[8], M[9], -M[10]); v.position.set(e.x, 2 * y - e.y, e.z); v.up.copy(u); v.lookAt(v.position.x + f.x, v.position.y + f.y, v.position.z + f.z); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; /* encuadre desplazado de los menús */ v.projectionMatrixInverse.copy(v.projectionMatrix).invert(); mir.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
    const r = screen.r, old = r.getRenderTarget(), hid = []; group.traverse(o => { if (o.material?.uniforms?.uImg && o.visible) { o.visible = false; hid.push(o); } }); r.setRenderTarget(RT.t); r.setClearColor(screen.back, 1); r.clear(); r.render(scene, v); r.setRenderTarget(old); for (const o of hid) o.visible = true;
  };
}
