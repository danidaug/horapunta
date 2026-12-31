// Lo que se lleva a la espalda: los mandos del jetpack, el fuego de sus toberas y la manguera del tanque de gasolina.
import * as THREE from 'three'; import { dynamic, tex } from './psx.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sat = v => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a), E = new THREE.Euler(), U = V(), W = V(), N = V(), M = V();
const TILT = [.46, .44], PULL = .34; // lo que se inclinan los mandos (adelante y de lado) y lo que entra el gatillo

/** Los dos mandos: se inclinan hacia donde se vuela y los gatillos se aprietan al empujar. */
export class Controls {
  constructor(gun) { this.gun = gun; this.f = this.s = this.j = this.r = 0; this.vf = this.vs = 0; this.t = 0; }
  update(dt, { f = 0, s = 0, on = false, turn = 0 }) {
    this.t += dt; const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let i = 0; i < n; i++) { this.vf += ((f - this.f) * 420 - this.vf * 26) * h; this.vs += ((s - this.s) * 420 - this.vs * 26) * h; this.f += this.vf * h; this.s += this.vs * h; } // un muelle: llegan de golpe y tiemblan un poco
    this.j += ((on ? 1 : 0) - this.j) * (1 - Math.exp(-dt * 22)); this.r += (Math.max(-1, Math.min(1, turn)) - this.r) * (1 - Math.exp(-dt * 9)); const parts = {}, z = this.j; this.shake = V(Math.sin(this.t * 83) * .0022, Math.sin(this.t * 97 + 1) * .003, Math.sin(this.t * 71 + 2) * .002).multiplyScalar(z);
    for (const [k, c] of [['L', -1], ['R', 1]]) { const b = Math.sin(this.t * 90 + c) * .012 * z; parts['mando' + k] = [0, 0, 0, -this.f * TILT[0] + c * this.r * .2 + b, 0, -this.s * TILT[1] + b * .6]; parts['gatillo' + k] = [0, 0, 0, PULL * z, 0, 0]; parts['brazo' + k] = [0, Math.sin(this.t * 60 + c) * .0015 * z, 0, 0, 0, 0]; }
    return this.S = { parts, gone: new Set() };
  }
  // Dónde va la muñeca (c: -1, izquierda; 1, derecha) y hacia dónde miran los dedos y la palma, en el espacio del jetpack
  hand(c, out, low = 0) { const a = this.S.parts[c < 0 ? 'mandoL' : 'mandoR'], p = this.gun.at[c < 0 ? 'mandoL' : 'mandoR']; E.set(a[3], a[4], a[5]); out.p.set(c * .02, .088 - low, .062).applyEuler(E).add(p); out.dir.set(-c * .22, -.06, -1).applyEuler(E); out.palm.set(-c, 0, -.12).applyEuler(E); return out; }
}
export const grip = () => ({ p: V(), dir: V(), palm: V() });

let CONE = null; function cone() { // llama de tobera: se estrecha hacia abajo y se apaga en la punta
  if (CONE) return CONE; const c = document.createElement('canvas'); c.width = 16; c.height = 32; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 32); for (const [k, v] of [[0, '#fff6cf'], [.18, '#ffd76a'], [.45, '#ff8a22'], [.75, '#b8330a'], [1, '#000']]) l.addColorStop(k, v); g.fillStyle = l; g.fillRect(0, 0, 16, 32); g.fillStyle = 'rgba(60,20,0,.35)'; for (let i = 0; i < 26; i++) g.fillRect(Math.floor(Math.random() * 16), 8 + Math.floor(Math.random() * 24), 1, 3);
  const geo = new THREE.CylinderGeometry(.056, .008, 1, 7, 3, true).translate(0, -.5, 0); return CONE = { geo, map: tex(c, { repeat: false }) };
}
/** El fuego de las dos toberas. Cuelga del jetpack. */
export class Jets {
  constructor(gun) { const { geo, map } = cone(); this.k = 0; this.t = 0; this.at = gun.jet; this.mats = [dynamic(map, { add: true, flat: true, side: THREE.DoubleSide }), dynamic(map, { add: true, flat: true, side: THREE.DoubleSide })]; this.mats[0].uniforms.uAmb.value.set(1.25, .8, .5); this.mats[1].uniforms.uAmb.value.set(.7, .9, 1.7); this.l = [-1, 1].flatMap(c => this.mats.map((m, i) => { const q = new THREE.Mesh(geo, m); q.position.set(c * gun.jet.x, gun.jet.y, gun.jet.z); q.frustumCulled = false; q.visible = false; gun.o.add(q); return { q, i }; })); }
  update(dt, on) { this.t += dt; this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (on ? 18 : 11))); for (const { q, i } of this.l) { q.visible = this.k > .06; const w = (i ? .55 : 1) * (.85 + Math.random() * .3); q.scale.set(w, (i ? .2 : .52) * this.k * rnd(.72, 1.25), w); q.rotation.y = this.t * 9; } }
  dispose() { for (const m of this.mats) m.dispose(); for (const { q } of this.l) q.removeFromParent(); }
}

/** Tubo flexible entre dos puntos: sale en la dirección de cada extremo y se comba con el peso. */
export class Hose {
  constructor(gun, n = 14, k = 5, r = .0125) {
    Object.assign(this, { n, k, r }); const g = this.geo = new THREE.BufferGeometry(), m = (n + 1) * (k + 1), ix = [], uv = new Float32Array(m * 2), [u, v0, vl] = gun.ring.toArray(); this.pos = new Float32Array(m * 3); this.nor = new Float32Array(m * 3);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; uv[a * 2] = u + (j / k - .5) * .012; uv[a * 2 + 1] = v0 + vl * (i * 3.7 % 1); if (i < n && j < k) ix.push(a, a + k + 1, a + 1, a + 1, a + k + 1, a + k + 2); }
    g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.o = new THREE.Mesh(g, gun.mat); this.o.frustumCulled = false; this.P = Array.from({ length: n + 1 }, () => V());
  }
  set(a, da, b, db, pull = .3, sag = .1) { // a, b: extremos; da, db: hacia dónde salen
    const { n, k, r, P, pos, nor } = this, A = a.clone().addScaledVector(da, pull), B = b.clone().addScaledVector(db, pull); A.y -= sag; B.y -= sag; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; P[i].set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(A, 3 * u * u * t).addScaledVector(B, 3 * u * t * t).addScaledVector(b, t * t * t); }
    N.set(.31, .2, .93); for (let i = 0; i <= n; i++) { U.subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize(); N.addScaledVector(U, -N.dot(U)); if (N.lengthSq() < 1e-6) N.set(U.y, -U.x, .01); N.normalize(); W.crossVectors(U, N); for (let j = 0; j <= k; j++) { const q = j / k * Math.PI * 2, e = (i * (k + 1) + j) * 3; M.copy(N).multiplyScalar(Math.cos(q)).addScaledVector(W, Math.sin(q)); nor[e] = M.x; nor[e + 1] = M.y; nor[e + 2] = M.z; pos[e] = P[i].x + M.x * r; pos[e + 1] = P[i].y + M.y * r; pos[e + 2] = P[i].z + M.z * r; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  dispose() { this.o.removeFromParent(); this.geo.dispose(); }
}

