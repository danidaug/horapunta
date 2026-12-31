// Cuerpos con física: 16 puntos unidos por barras (Verlet) que chocan con la estación, el metro, los disparos y la gente.
// También las cosas sueltas que caen al suelo (armas y corona).
import * as THREE from 'three'; import { carry, turn, inside } from '/shared/portals.js'; import { BOXES } from '/shared/map.js'; import { MOVE, TRAIN } from '/shared/config.js'; import { rayBox } from '/shared/physics.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), R = (a, b) => a + Math.random() * (b - a), H = 1 / 120;
// puntos: 0 cadera, 1 pecho, 2 cuello, 3 cabeza y del 4 al 15 las mismas articulaciones que el esqueleto
const RAD = [.11, .13, .07, .1, .07, .05, .05, .07, .05, .05, .09, .06, .06, .09, .06, .06], INV = [.5, .5, .7, .8, .8, 1, 1.2, .8, 1, 1.2, .6, .9, 1, .6, .9, 1];
const BARS = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 7], [2, 4], [2, 7], [4, 5], [5, 6], [7, 8], [8, 9], [0, 10], [0, 13], [10, 13], [10, 11], [11, 12], [13, 14], [14, 15], [10, 1, .35], [13, 1, .35]];
const LIMITS = [[4, 10, .72, 1.12], [7, 13, .72, 1.12], [4, 13, .8, 1.08], [7, 10, .8, 1.08], [3, 4, .72, 1.3], [3, 7, .72, 1.3], [3, 1, .8, 1.05]]; // mínimo y máximo respecto a la medida de pie
const GAPS = [[11, 14, .14], [12, 15, .14], [5, 8, .22], [6, 0, .16], [9, 0, .16], [6, 1, .18], [9, 1, .18], [11, 1, .34], [14, 1, .34], [6, 9, .1]];
const _a = V(), _b = V(), _c = V(), _d = V(), _m = new THREE.Matrix4(), _q = Q();
const frame = (right, up, out) => { _a.copy(right).normalize(); _b.copy(up).addScaledVector(_a, -up.dot(_a)).normalize(); _c.crossVectors(_a, _b); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)); };
function pushOut(p, r, b) { // saca una esfera de una caja; devuelve el eje de contacto o -1
  const cx = Math.max(b[0], Math.min(b[3], p.x)), cy = Math.max(b[1], Math.min(b[4], p.y)), cz = Math.max(b[2], Math.min(b[5], p.z)), dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, l2 = dx * dx + dy * dy + dz * dz;
  if (l2 > r * r) return -1; if (l2 > 1e-10) { const l = Math.sqrt(l2), k = r / l; p.set(cx + dx * k, cy + dy * k, cz + dz * k); return Math.abs(dy) >= Math.max(Math.abs(dx), Math.abs(dz)) ? 1 : Math.abs(dx) > Math.abs(dz) ? 0 : 2; }
  const o = [p.x - b[0], b[3] - p.x, p.y - b[1], b[4] - p.y, p.z - b[2], b[5] - p.z]; let k = 3, m = o[3] * .6; for (let i = 0; i < 6; i++) if (i !== 3 && o[i] < m) { m = o[i]; k = i; } // en caso de duda, hacia arriba
  if (k === 0) p.x = b[0] - r; else if (k === 1) p.x = b[3] + r; else if (k === 2) p.y = b[1] - r; else if (k === 3) p.y = b[4] + r; else if (k === 4) p.z = b[2] - r; else p.z = b[5] + r; return k >> 1;
}
const around = (x, y, z, r) => BOXES.filter(b => x + r > b[0] && x - r < b[3] && y + r > b[1] && y - r < b[4] && z + r > b[2] && z - r < b[5]);

export class Ragdoll {
  // av: personaje ya colocado en su última postura. A partir de aquí el cuerpo es suyo.
  constructor(av, vel = [0, 0, 0]) {
    this.av = av; const r = av.rig, J = r.J, hs = av.hs || 1; av.o.updateMatrixWorld(true); this.P = []; this.hs = hs; this.headY = (av.def.height - J[3].y) * .55; this.t = 0; this.still = 0; this.sleep = false; this.acc = 0; this.thud = 0; this.hitT = 9;
    const W = i => r.bones[i].getWorldPosition(V()), bind = i => i === 0 ? J[0] : i === 1 ? J[2] : i === 2 ? J[3] : i === 3 ? V(0, this.headY * hs, 0).add(J[3]) : J[i]; this.B = Array.from({ length: 16 }, (_, i) => bind(i));
    for (let i = 0; i < 16; i++) this.P.push(i === 0 ? W(0) : i === 1 ? W(2) : i === 2 ? W(3) : i === 3 ? r.bones[3].localToWorld(V(0, this.headY, 0)) : W(i));
    this.L = this.P.map(p => p.clone().addScaledVector(V(...vel), -H)); this.r = RAD.map((v, i) => i === 3 ? v * hs : v); const D = (a, b) => this.B[a].distanceTo(this.B[b]);
    this.bars = BARS.map(([a, b, s = 1]) => [a, b, D(a, b), s]); this.lim = LIMITS.map(([a, b, lo, hi]) => [a, b, D(a, b) * lo, D(a, b) * hi]); this.lim.push(...GAPS.map(([a, b, lo]) => [a, b, lo, 9]), [4, 6, (D(4, 5) + D(5, 6)) * .3, 9], [7, 9, (D(7, 8) + D(8, 9)) * .3, 9], [10, 12, (D(10, 11) + D(11, 12)) * .4, 9], [13, 15, (D(13, 14) + D(14, 15)) * .4, 9], [11, 14, 0, .62], [12, 15, 0, .95]);
    this.ip = frame(_d.subVectors(this.B[13], this.B[10]).clone(), V().subVectors(this.B[1], this.B[0]), Q()).invert(); this.ic = frame(_d.subVectors(this.B[7], this.B[4]).clone(), V().subVectors(this.B[2], this.B[1]), Q()).invert();
    this.sp = J[1].distanceTo(J[0]) / J[2].distanceTo(J[0]); av.o.position.set(0, 0, 0); av.o.rotation.set(0, 0, 0); av.fall.position.set(0, 0, 0); av.fall.quaternion.identity(); for (const g of Object.values(av.guns)) { g.o.visible = false; if (g.hose) g.hose.o.visible = false; } this.pose();
  }
  get hips() { return this.P[0]; }
  speed(i = 0) { return this.P[i].distanceTo(this.L[i]) / H; }
  wake() { this.sleep = false; this.still = 0; }
  push(v, at, near = 0, spin = 0) { // v: velocidad para todo el cuerpo; near: extra junto al punto at; spin: voltereta
    this.wake(); const c = this.P[0].clone().lerp(this.P[1], .5), ax = V(v[2], R(-2, 2), -v[0]).normalize(), dir = V(...v); if (dir.lengthSq() > 0) dir.normalize();
    this.P.forEach((p, i) => { _d.set(...v).multiplyScalar(R(.82, 1.12)); if (at && near) _d.addScaledVector(dir, near * Math.exp(-(((p.x - at[0]) ** 2 + (p.y - at[1]) ** 2 + (p.z - at[2]) ** 2) / .09))); if (spin) _d.add(V().crossVectors(ax, V().subVectors(p, c)).multiplyScalar(spin)); this.L[i].addScaledVector(_d, -H); });
  }
  hit(o, d, max) { // rayo contra el cuerpo: devuelve {t, i}
    let best = null; this.P.forEach((p, i) => { const x = o[0] - p.x, y = o[1] - p.y, z = o[2] - p.z, r = this.r[i] + .06, b = x * d[0] + y * d[1] + z * d[2], c = x * x + y * y + z * z - r * r, q = b * b - c; if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < (best ? best.t : max)) best = { t, i }; } }); return best;
  }
  step(g, boxes, train) {
    const { P, L, bars, lim, r } = this, gy = g * H * H; let touch = 0;
    for (let i = 0; i < 16; i++) { const p = P[i], l = L[i]; let x = (p.x - l.x) * .9992, y = (p.y - l.y) * .9992, z = (p.z - l.z) * .9992; const s = Math.hypot(x, y, z), m = 24 * H; if (s > m) { x *= m / s; y *= m / s; z *= m / s; } l.copy(p); p.x += x; p.y += y - gy; p.z += z; }
    for (let it = 0; it < 5; it++) {
      for (const [a, b, d, s] of bars) { _a.subVectors(P[b], P[a]); const n = _a.length() || 1e-6, w = INV[a] + INV[b], k = (n - d) / n * s / w; P[a].addScaledVector(_a, k * INV[a]); P[b].addScaledVector(_a, -k * INV[b]); }
      for (const [a, b, lo, hi] of lim) { _a.subVectors(P[b], P[a]); const n = _a.length() || 1e-6; if (n >= lo && n <= hi) continue; const k = (n - (n < lo ? lo : hi)) / n * .5 / (INV[a] + INV[b]); P[a].addScaledVector(_a, k * INV[a]); P[b].addScaledVector(_a, -k * INV[b]); }
      // las rodillas solo se doblan hacia delante
      _b.subVectors(P[13], P[10]).normalize(); for (const h of [10, 13]) { _c.subVectors(P[h + 2], P[h]).normalize(); _c.crossVectors(_b, _c).normalize(); _d.addVectors(P[h], P[h + 2]).multiplyScalar(.5); const o = _d.subVectors(P[h + 1], _d).dot(_c); if (o < 0) { P[h + 1].addScaledVector(_c, -o * .4); P[h].addScaledVector(_c, o * .15); P[h + 2].addScaledVector(_c, o * .2); } }
      for (let i = 0; i < 16; i++) for (const b of boxes) {
        const y = P[i].y - L[i].y, k = pushOut(P[i], r[i], b); if (k < 0 || it < 4) continue; const p = P[i], l = L[i]; touch++; if (k === 1 && -y / H > this.thud) this.thud = -y / H; // roce: frena lo que resbala
        const x = p.x - l.x, z = p.z - l.z, v = k === 1 ? p.y - l.y : 0, s = Math.hypot(x, z) || 1e-9, f = Math.min(1, .035 + .055 * H / s); l.x += x * f; l.z += z * f; if (k === 1 && v > 0) l.y += v * .8;
      }
    }
    if (train) for (let i = 0; i < 16; i++) { const p = P[i]; if (p.x + r[i] < TRAIN.x0 || p.x - r[i] > TRAIN.x1 || p.y - r[i] > TRAIN.y1 || p.y + r[i] < TRAIN.y0 || p.z < train.z0 || p.z > train.z1) continue; const deep = (train.front - p.z) * train.dir; if (deep < 2.2) { L[i].set(p.x + R(1, 5) * H, p.y - R(3, 7) * H, p.z - train.dir * R(15, 21) * H); p.z += train.dir * .25; this.run = true; } else { p.x = TRAIN.x0 - r[i]; L[i].x = p.x + 1.5 * H; } }
    this.touch = touch;
  }
  update(dt, g, train, folk) {
    this.t += dt; this.hitT += dt; const h = this.P[0]; if (train && h.x > TRAIN.x0 - .8 && h.z > train.z0 - 2 && h.z < train.z1 + 2) this.wake();
    for (const f of folk) { const dx = h.x - f.p[0], dz = h.z - f.p[2]; if (dx * dx + dz * dz > 1.7 || Math.abs(h.y - f.p[1]) > 1.6) continue; this.P.forEach(p => { const x = p.x - f.p[0], z = p.z - f.p[2], d = Math.hypot(x, z); if (d > .36 || p.y > f.p[1] + 1.2 || p.y < f.p[1] - .1) return; const k = Math.min(.03, (.36 - d) * .35) / (d || 1); p.x += x * k; p.z += z * k; if (f.s > .5) this.wake(); }); }
    if (this.sleep) return; this.acc = Math.min(.05, this.acc + dt); let v = 0; const boxes = around(h.x, h.y, h.z, 1.7); while (this.acc >= H) { this.acc -= H; this.step(g, boxes, train); } for (let i = 0; i < 16; i++) v = Math.max(v, this.speed(i));
    if (this.gates?.length) this.cross(); this.still = v < .35 || (this.t > 5 && this.speed(0) < .5) ? this.still + dt : 0; if (this.still > .7) { this.sleep = true; this.P.forEach((p, i) => this.L[i].copy(p)); } this.pose();
  }
  cross() { // si la cadera llega a un portal abierto, sale el cuerpo entero por el otro
    if (this.gateT > this.t) return; const h = this.P[0].toArray(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; for (const A of this.gates) {
      const z = dot(h.map((q, i) => q - A.p[i]), A.n), go = dot(this.P[0].clone().sub(this.L[0]).toArray(), A.n) / H; if (z < -.1 || z > (A.a === 1 ? .4 : .32) || (A.a !== 1 && go > -.4) || !inside(A, h)) continue;
      const B = A.to, n = V(...B.n), v = this.P.map((p, i) => V(...turn(A, p.clone().sub(this.L[i]).toArray()))); this.P.forEach(p => p.set(...carry(A, p.toArray()))); const low = Math.min(...this.P.map(p => dot(p.clone().sub(V(...B.p)).toArray(), B.n))), out = dot(v[0].toArray(), B.n) / H, more = Math.max(0, (B.a === 1 && B.s > 0 ? 5 : 2.4) - out) * H; this.P.forEach((p, i) => { p.addScaledVector(n, Math.max(0, .14 - low)); this.L[i].copy(p).sub(v[i].addScaledVector(n, more)); }); this.gateT = this.t + .35; this.still = 0; return;
    }
  }
  pose() {
    const { P, B: b0 } = this, r = this.av.rig, J = r.J, qp = frame(V().subVectors(P[13], P[10]), V().subVectors(P[1], P[0]), Q()).multiply(this.ip), qc = frame(V().subVectors(P[7], P[4]), V().subVectors(P[2], P[1]), Q()).multiply(this.ic);
    r.set(0, P[0], qp); r.set(1, _d.lerpVectors(P[0], P[1], this.sp), _q.slerpQuaternions(qp, qc, .5)); r.set(2, P[1], qc);
    const aim = (a, b, base) => { const want = V().subVectors(P[b], P[a]).normalize(), have = V().subVectors(b0[b], b0[a]).normalize().applyQuaternion(base); return Q().setFromUnitVectors(have, want).multiply(base); };
    r.set(3, P[2], aim(2, 3, qc)); r.bones[3].scale.setScalar(this.hs);
    for (const [u, base, f] of [[4, qc, 16], [7, qc, 17], [10, qp, 0], [13, qp, 0]]) { const q1 = aim(u, u + 1, base), q2 = aim(u + 1, u + 2, q1); r.set(u, P[u], q1); r.set(u + 1, P[u + 1], q2); r.set(u + 2, P[u + 2], q2); if (f) r.set(f, _d.subVectors(J[f], J[u + 2]).applyQuaternion(q2).add(P[u + 2]), q2); }
  }
}

// Objeto suelto: cae, rebota, gira y se queda tumbado.
class Loose {
  constructor(o, mats, p, v, flat, free) { Object.assign(this, { o, mats, flat, free, p: V(...p), v: V(...v), w: V(R(-9, 9), R(-9, 9), R(-9, 9)), t: 0, rest: false }); o.position.copy(this.p); }
  update(dt, g, train) {
    this.t += dt; if (train && this.p.x > TRAIN.x0 && this.p.y > TRAIN.y0 && this.p.z > train.z0 && this.p.z < train.z1) { this.rest = false; this.v.set(R(-5, -1), R(3, 7), train.dir * R(10, 18)); this.p.x = TRAIN.x0 - .1; } if (this.rest) { if (this.flat) this.o.quaternion.slerp(this.flat, Math.min(1, dt * 12)); return; }
    this.v.y -= g * dt; const n = Math.ceil(this.v.length() * dt / .08) || 1; for (let i = 0; i < n; i++) { this.p.addScaledVector(this.v, dt / n); for (const A of this.gates || []) { const q = this.p.toArray(), z = (q[A.a] - A.p[A.a]) * A.s, k = 'xyz'[A.a]; if (z > .1 || z < -.12 || this.v[k] * A.s >= 0 || !inside(A, q)) continue; this.p.set(...carry(A, q)).addScaledVector(_d.set(...A.to.n), .16); this.v.set(...turn(A, this.v.toArray())); break; } for (const b of around(this.p.x, this.p.y, this.p.z, .06)) { const k = pushOut(this.p, .05, b); if (k < 0) continue; const key = 'xyz'[k]; if (k === 1 && Math.abs(this.v.y) < 1.3) { this.v.set(0, 0, 0); this.rest = true; } this.v[key] *= -.35; this.v.multiplyScalar(.72); this.w.multiplyScalar(.6); } }
    const a = this.w.length(); if (a > .01) this.o.quaternion.premultiply(_q.setFromAxisAngle(_d.copy(this.w).divideScalar(a), a * dt)); this.o.position.copy(this.p);
  }
}

const LIFE = 24, MAX = 9;
export class Bodies {
  constructor(scene, station, fx, audio) { Object.assign(this, { scene, station, fx, audio, l: [], loose: [] }); }
  add(av, vel, v, at, near, spin) { const b = new Ragdoll(av, vel); b.push(v, at, near, spin); this.l.push(b); while (this.l.length > MAX) this.drop(0); return b; }
  drop(i) { const [b] = this.l.splice(i, 1); this.scene.remove(b.av.o); b.av.token++; b.av.dispose(); }
  toss(o, mats, p, v, flat, free) { this.scene.add(o); const l = new Loose(o, mats, p, v, flat, free); l.gates = this.gates; this.loose.push(l); if (this.loose.length > 14) this.lose(0); }
  lose(i) { const [x] = this.loose.splice(i, 1); this.scene.remove(x.o); x.free?.(); }
  shot(o, d, max, w) { let best = null, who = null; for (const b of this.l) { if (b.P[0].distanceTo(_d.set(...o)) > max + 2) continue; const h = b.hit(o, d, best ? best.t : max); if (h) { best = h; who = b; } } if (!who) return null; const p = o.map((v, i) => v + d[i] * best.t); who.push(d.map((v, i) => v * (w === 6 ? 1.6 : w > 1 && w < 6 || w === 11 ? .5 : 1) + (i === 1 ? .35 : 0)), p, w > 1 && w < 6 ? 2.6 : 5); return p; }
  blast(c, r, k) { for (const b of this.l) { const d = b.P[1].distanceTo(_d.set(...c)); if (d > r * 1.25) continue; const f = 1 - d / (r * 1.25), n = V().subVectors(b.P[1], _d).setY(0).normalize(); b.push([n.x * k * f, k * f * .8 + 2, n.z * k * f], null, 0, R(2, 6)); } for (const x of this.loose) { const d = x.p.distanceTo(_d.set(...c)); if (d < r * 1.2) { x.rest = false; x.v.add(V().subVectors(x.p, _d).normalize().multiplyScalar(k * (1 - d / (r * 1.2)))).add(V(0, 3, 0)); } } }
  kick(p, yaw) { const f = [-Math.sin(yaw), 0, -Math.cos(yaw)]; let n = 0; for (const b of this.l) { if (!b.P.some(q => { const x = q.x - p[0], z = q.z - p[2], d = Math.hypot(x, z); return d < 1.7 && Math.abs(q.y - p[1]) < 1.4 && (d < .7 || (x * f[0] + z * f[2]) / d > .5); })) continue; b.push([f[0] * 7.5, 3.6, f[2] * 7.5], null, 0, R(1, 4)); n++; } return n; }
  update(dt, g, train, folk) {
    g ??= MOVE.gravity; for (let i = this.l.length - 1; i >= 0; i--) {
      const b = this.l[i], was = b.run; b.thud = 0; b.gates = this.gates; b.update(dt, g, train, folk); const h = b.hips, p = h.toArray(), m = b.av.mat; this.station.light(p, m, 1.45); const left = LIFE - b.t; m.uniforms.uGhost.value = left < 1.6 ? 1 - left / 1.6 : 0; if (left <= 0 || p[1] < -6) { this.drop(i); continue; }
      if (b.run && !was) { this.audio.play('train_hit', { p, vol: .9, ref: 6, wet: .5 }); this.fx.blood([p[0], p[1] + .2, p[2]], [0, .4, train.dir], 70); }
      if (b.thud > 3.2 && b.hitT > .3) { b.hitT = 0; this.audio.play('bodyfall', { p, vol: Math.min(.9, b.thud * .1), vary: .15, ref: 3, wet: .35 }); } if (b.touch && !b.sleep && b.speed(0) > 2.4 && b.t > .15 && Math.random() < dt * 9) this.fx.smear(p); if (b.sleep && !b.pool && b.t > .8) { b.pool = true; this.fx.pool_(p); }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) { const x = this.loose[i]; x.update(dt, g, train); for (const m of x.mats) this.station.light([x.p.x, x.p.y + .1, x.p.z], m, 1.3); if (x.t > LIFE - 6 || x.p.y < -6) this.lose(i); }
  }
  clear() { while (this.l.length) this.drop(0); while (this.loose.length) this.lose(0); }
}
