// Piezas esculpidas en Blender (tools/build-piezas.py) que los mapas colocan como si fueran suyas: entran en su geometría y reciben su misma luz.
import * as THREE from 'three'; import { tex } from './psx.js';
export const PIEZAS = ['guardian', 'vertebra', 'capullo', 'corazon', 'pilar', 'basa', 'trono', 'basa_capsula', 'tapa_capsula', 'lampara', 'bulbo', 'leon', 'muneco', 'monje', 'traje', 'sofa', 'sillon', 'silla', 'silla_pelu', 'pie_lampara', 'pantalla', 'bulto', 'sabana', 'fuente', 'ventilador', 'pilarote', 'roca_a', 'roca_b', 'roca_c', 'sacos', 'raigon', 'tocon', 'tronco', 'farol', 'craneo', 'efigie', 'lapida', 'cruz', 'estufa', 'maniqui_a', 'maniqui_b', 'maniqui_c', 'berlina_a', 'berlina_b', 'berlina_q', 'unidad', 'surtidor', 'nevera', 'televisor', 'camara'];
const DIBUJOS = ['cana', 'embrion']; // de estas solo se usa la textura
const M = {}, DIR = '/assets/models/piezas/';
async function load(n) {
  const [r, t] = await Promise.all([fetch(DIR + n + '.bin'), new THREE.TextureLoader().loadAsync(DIR + n + '.webp')]); if (!r.ok) throw new Error(`No se pudo cargar ${n}`); const b = await r.arrayBuffer(), [v, i] = new Uint32Array(b, 0, 2); let o = 8; const take = (T, k) => { const a = new T(b, o, k); o += a.byteLength; return a; };
  M[n] = { p: Float32Array.from(take(Int16Array, v * 3), q => q / 4000), t: Float32Array.from(take(Int16Array, v * 2), q => q / 32767), i: take(Uint16Array, i), n: Float32Array.from(take(Int8Array, v * 3), q => q / 127), tex: tex(t) };
}
const paint = async n => { M[n] = { tex: tex(await new THREE.TextureLoader().loadAsync(DIR + n + '.webp')) }; };
export const dibujo = n => M[n].tex; let all; export const loadPiezas = () => all ??= Promise.all([...PIEZAS.map(load), ...DIBUJOS.map(paint)]).catch(e => { all = null; throw e; });
// Coloca una pieza. a: giro (0 mira a +z) · s: escala, o una por eje · emit y fl: si brilla sola
export function pieza(B, T, name, x, y, z, a = 0, s = 1, { emit, fl = 2 } = {}) {
  const m = M[name], k = 'pz_' + name, [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s], c = Math.cos(a), q = Math.sin(a), e = emit ? [emit, fl] : 0; T[k] ??= m.tex; const g = B.g.get(k) || B.g.set(k, { p: [], t: [], n: [], e: [], i: [], coarse: .34 }).get(k), base = g.p.length / 3;
  for (let i = 0; i < m.p.length; i += 3) { const u = m.p[i] * sx, w = m.p[i + 2] * sz, nu = m.n[i] / sx, nv = m.n[i + 1] / sy, nw = m.n[i + 2] / sz, l = Math.hypot(nu, nv, nw) || 1; g.p.push(x + u * c + w * q, y + m.p[i + 1] * sy, z - u * q + w * c); g.n.push((nu * c + nw * q) / l, nv / l, (nw * c - nu * q) / l); g.e.push(e); }
  for (const v of m.t) g.t.push(v); for (const v of m.i) g.i.push(base + v);
}
// La misma pieza suelta, para lo que se mueve
export function suelta(name) { const m = M[name], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(m.t, 2)); g.setIndex(new THREE.BufferAttribute(m.i, 1)); return { geo: g, tex: m.tex }; }
