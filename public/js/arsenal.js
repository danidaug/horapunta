// Modelos hechos por código con cajas y cilindros: solo la granada del lanzagranadas. Las armas son .glb (glbs.js).
// Todos comparten una textura de retales y apuntan hacia −z.
import * as THREE from 'three'; import { tex } from './psx.js'; import { hash } from './textures.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CELL = 32, COLS = 4, PI = Math.PI;
// retales: [color, veta]
const SWATCH = { brass: ['#b98a35', .2], olive: ['#59633a', .16], yellow: ['#d8a820', .1] };
const NAMES = Object.keys(SWATCH), ROWS = Math.ceil(NAMES.length / COLS);
function atlas() {
  const c = document.createElement('canvas'); c.width = CELL * COLS; c.height = CELL * ROWS; const g = c.getContext('2d');
  NAMES.forEach((n, i) => {
    const [col, k] = SWATCH[n], x = i % COLS * CELL, y = Math.floor(i / COLS) * CELL; g.fillStyle = col; g.fillRect(x, y, CELL, CELL);
    if (k) { for (let a = 0; a < CELL; a += 2) for (let b = 0; b < CELL; b += 2) { const h = hash(a + i * 40, b, 77) - .5; g.fillStyle = h > 0 ? `rgba(255,255,255,${h * k})` : `rgba(0,0,0,${-h * k * 1.6})`; g.fillRect(x + a, y + b, 2, 2); } g.fillStyle = '#ffffff2e'; g.fillRect(x, y, CELL, 2); g.fillRect(x, y, 2, CELL); g.fillStyle = '#00000050'; g.fillRect(x, y + CELL - 2, CELL, 2); g.fillRect(x + CELL - 2, y, 2, CELL); }
  }); return tex(c);
}
// pieza: [forma, retal, posición, medidas, giro]. Formas: box (ancho, alto, fondo), cyl (radio atrás, radio delante, largo, caras) a lo largo de z.
function build(list) {
  const P = [], N = [], T = []; for (const [shape, sw, at, dim, rot] of list) {
    let g = shape === 'box' ? new THREE.BoxGeometry(...dim) : new THREE.CylinderGeometry(dim[1], dim[0], dim[2], dim[3] || 8, 1, !!dim[4]).rotateX(-PI / 2); if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); g.translate(...at); const f = g.toNonIndexed(), uv = f.attributes.uv, i = NAMES.indexOf(sw); if (i < 0) throw new Error(sw);
    for (let k = 0; k < uv.count; k++) { const u = (i % COLS + .04 + Math.min(1, Math.max(0, uv.getX(k))) * .92) / COLS, v = 1 - (Math.floor(i / COLS) + .04 + (1 - Math.min(1, Math.max(0, uv.getY(k)))) * .92) / ROWS; T.push(u, v); } P.push(...f.attributes.position.array); N.push(...f.attributes.normal.array); g.dispose(); f.dispose();
  }
  const o = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); o.computeBoundingSphere(); return o;
}
const MODELS = {
  gra: { muzzle: [0, 0, -.1], fore: [0, 0, 0], parts: { body: [['cyl', 'olive', [0, 0, 0], [.045, .045, .09, 8]], ['cyl', 'yellow', [0, 0, -.05], [.046, .046, .02, 8]], ['cyl', 'brass', [0, 0, -.085], [.045, .016, .05, 8]]] } },
};
export function arsenal() {
  const t = atlas(), out = {}; for (const [id, m] of Object.entries(MODELS)) {
    const parts = Object.entries(m.parts).map(([k, l]) => ({ id: k, g: build(l), at: V(...(m.at?.[k] || [0, 0, 0])), glow: m.glows?.[k] })), box = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); box.union(p.g.boundingBox.clone().translate(p.at)); } out[id] = { tex: t, parts, muzzle: V(...m.muzzle), fore: V(...m.fore), mid: box.getCenter(V()), found: true };
  } return out;
}
