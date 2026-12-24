// Personajes (esqueleto y poses calculadas por código) y armas.
import * as THREE from 'three'; import { dynamic, tex } from './psx.js'; import { WEAPONS } from '/shared/config.js'; import { arsenal } from './arsenal.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), sat = v => Math.max(0, Math.min(1, v)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const B = { hips: 0, spine: 1, chest: 2, head: 3, uarmL: 4, farmL: 5, handL: 6, uarmR: 7, farmR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15, fingL: 16, fingR: 17 };
let meta = null; const geoCache = new Map(), texCache = new Map(), armCache = new Map();
async function bin(file) {
  if (geoCache.has(file)) return geoCache.get(file);
  const job = (async () => {
    const res = await fetch('/assets/models/' + file); if (!res.ok) throw new Error(`No se pudo cargar ${file}`); const b = await res.arrayBuffer(), h = new Uint32Array(b, 0, 2), n = h[0], m = h[1]; let o = 8; const take = (T, c) => { const s = b.slice(o, o + c * T.BYTES_PER_ELEMENT); o += c * T.BYTES_PER_ELEMENT; return new T(s); }, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, n * 2), 2)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, n * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, m), 1)); return g;
  })(); geoCache.set(file, job); job.catch(() => geoCache.delete(file)); return job;
}
function image(file) { if (!texCache.has(file)) { const j = new THREE.TextureLoader().loadAsync('/assets/models/' + file).then(t => { t.flipY = false; return tex(t); }); texCache.set(file, j); j.catch(() => texCache.delete(file)); } return texCache.get(file); }
export async function loadMeta() { meta ??= await (await fetch('/assets/models/models.json')).json(); return meta; }
const pad = id => 'c' + String(id).padStart(2, '0');
export const loadCharacter = async id => { const [g, t] = await Promise.all([bin(pad(id) + '.bin'), image(pad(id) + '.png'), loadMeta()]); return { geo: g, tex: t, def: meta.characters[id] }; };

// ---------- armas ----------
let guns = null;
function split(g) { // separa los cañones de la escopeta para poder abrirla
  const p = g.attributes.position, id = g.index.array, a = [], b = []; for (let i = 0; i < id.length; i += 3) (Math.min(p.getZ(id[i]), p.getZ(id[i + 1]), p.getZ(id[i + 2])) > -.0055 ? b : a).push(id[i], id[i + 1], id[i + 2]); return [a, b].map(l => { const c = g.clone(); c.setIndex(l); return c; });
}
export async function loadWeapons() {
  if (guns) return guns; await loadMeta(); const R = meta.weapons.revolver.parts, [rt, st, sg, ...rg] = await Promise.all([image('revolver.png'), image('shotgun.png'), bin('shotgun_body.bin'), ...R.map(p => bin(p.file))]);
  const S = .07, gx = 1.42, gy = -.34, m = new THREE.Matrix4().set(0, 0, -S, 0, 0, S, 0, -gy * S, S, 0, 0, -gx * S, 0, 0, 0, 1), piv = { cylinder: [.623, .43, 0], hammer: [1.2, .46, 0], trigger: [.94, .03, 0] };
  const parts = R.map((p, i) => { const g = rg[i].clone().applyMatrix4(m), c = V(...(piv[p.id] || [gx, gy, 0])).applyMatrix4(m); g.translate(-c.x, -c.y, -c.z); return { id: p.id, g, at: c }; });
  const s = .94, sm = new THREE.Matrix4().set(-s, 0, 0, 0, 0, s, 0, -.115 * s, 0, 0, -s, -.2 * s, 0, 0, 0, 1), [body, barrel] = split(sg).map(g => g.applyMatrix4(sm)), h = V(0, .168, -.005).applyMatrix4(sm); barrel.translate(-h.x, -h.y, -h.z);
  guns = { revolver: { tex: rt, parts, muzzle: V(-2.135, .61, 0).applyMatrix4(m), fore: V(0, -.02, .03) }, shotgun: { tex: st, parts: [{ id: 'body', g: body, at: V() }, { id: 'barrel', g: barrel, at: h }], muzzle: V(0, .218, .702).applyMatrix4(sm), fore: V(0, .163, .12).applyMatrix4(sm) }, ...arsenal() }; return guns;
}
const PI_ = Math.PI; let SHELL = null; // color de los cartuchos, compartido por todas las escopetas
export class Gun {
  constructor(type) {
    const g = guns[type]; this.type = type; this.found = !!g.found; this.mid = g.mid; this.extra = []; this.glows = []; this.on = 0; this.speed = 0; this.loaded = true; this.o = new THREE.Group(); this.mat = dynamic(g.tex, { side: THREE.DoubleSide }); this.p = {}; this.muzzle = g.muzzle; this.fore = g.fore; this.spin = 0; this.spinTo = 0; this.at = {};
    for (const p of g.parts) { let mat = this.mat; if (p.glow) { mat = dynamic(g.tex, { flat: true }); mat.base = p.glow; this.glows.push(mat); } const m = new THREE.Mesh(p.g, mat); m.position.copy(p.at); m.frustumCulled = false; this.p[p.id] = m; this.at[p.id] = p.at; this.o.add(m); }
    if (type === 'shotgun') { SHELL ??= ['#b8882e', '#9c2118'].map(c => tex(solid(c))); const [brass, red] = SHELL.map(t => dynamic(t)); this.shells = [-1, 1].map(s => { const c = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.0135, .0135, .014, 6), brass), b = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .05, 6), red); a.rotation.x = b.rotation.x = Math.PI / 2; b.position.z = -.03; c.add(a, b); c.position.set(s * .0165, .046, .012); c.visible = false; this.p.barrel.add(c); return c; }); this.extra = [brass, red]; }
  }
  fire() { this.spinTo += Math.PI / 3; this.kick = 1; }
  // open: 0 cerrada, 1 abierta
  update(dt, open = 0, loaded = 1) { this.kick = Math.max(0, (this.kick || 0) - dt * 7); if (this.found) return this.move(dt); if (this.type === 'revolver') { this.spin += (this.spinTo - this.spin) * Math.min(1, dt * 22); const c = this.p.cylinder, a = this.at.cylinder; c.rotation.z = this.spin + open * 5; c.position.set(a.x - open * .032, a.y - open * .012, a.z); this.p.hammer.rotation.x = -.75 * Math.sin(Math.min(1, this.kick * 1.4) * Math.PI); this.p.trigger.rotation.x = .3 * this.kick; } else { this.p.barrel.rotation.x = -open * .62; this.shells.forEach(s => { s.visible = open > .12 && loaded > .5; }); } }
  move(dt) { // piezas que se mueven y luces de las armas del suelo. on: girando o cargando
    this.time = (this.time || 0) + dt; this.speed += ((this.on ? 34 : 0) - this.speed) * Math.min(1, dt * (this.on ? 3.4 : 1.8)); this.heat = Math.max(0, Math.min(1, (this.heat || 0) + (this.on ? dt * 1.2 : -dt * 3))); const P = this.p;
    if (P.barrels) P.barrels.rotation.z += this.speed * dt; if (P.bolt) P.bolt.position.z = this.kick * .05; if (P.hammer) P.hammer.rotation.x = -.7 * Math.sin(this.kick * PI_); if (P.warhead) P.warhead.visible = this.loaded && this.kick <= 0;
    const k = this.type === 'mina' ? (this.time % .9 < .12 ? 1.4 : .3) : .55 + this.heat * 1.6 + (this.heat > 0 ? Math.sin(this.time * 60) * .25 : 0) + this.kick; for (const m of this.glows) m.uniforms.uAmb.value.set(...m.base).multiplyScalar(k);
  }
  dispose() { for (const m of [this.mat, ...this.extra, ...this.glows]) m.dispose(); for (const s of this.shells || []) for (const c of s.children) c.geometry.dispose(); }
  lit(from) { for (const m of [this.mat, ...this.extra]) for (const k of ['uAmb', 'uDir', 'uDirC']) m.uniforms[k].value.copy(from.uniforms[k].value); }
}
function solid(c) { const k = document.createElement('canvas'); k.width = k.height = 2; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 2, 2); return k; }

// ---------- resolución de brazos y piernas ----------
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _n = V(), _d = V(), _e = V(), _q = Q();
function basis(dir, front, out) { _a.copy(dir).normalize(); _b.copy(front).addScaledVector(_a, -front.dot(_a)); if (_b.lengthSq() < 1e-6) _b.set(1, 0, 0).addScaledVector(_a, -_a.x); _b.normalize(); _c.crossVectors(_a, _b); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)); }
class Rig {
  constructor(def) {
    this.J = def.joints.map(j => V(...j)); this.root = new THREE.Group(); this.bones = this.J.map(j => { const b = new THREE.Bone(); b.position.copy(j); this.root.add(b); return b; }); this.skel = new THREE.Skeleton(this.bones, this.J.map(j => new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z)));
    const J = this.J, tip = def.tips.map(t => V(...t)), inv = (d, f) => basis(d, f, Q()).invert(); this.arm = {};
    for (const [s, k, u, f, h, g] of [['L', 0, 4, 5, 6, 16], ['R', 1, 7, 8, 9, 17]]) { const palm = V(s === 'L' ? 1 : -1, 0, 0); this.arm[s] = { u, f, h, g, l1: J[u].distanceTo(J[f]), l2: J[f].distanceTo(J[h]), qu: inv(_d.subVectors(J[f], J[u]), V(0, 0, -1)), qf: inv(_d.subVectors(J[h], J[f]), V(0, 0, -1)), qh: inv(_d.subVectors(tip[k], J[h]), palm), off: _d.subVectors(J[g], J[h]).clone(), len: tip[k].distanceTo(J[h]) }; }
  }
  set(i, p, q) { this.bones[i].position.copy(p); this.bones[i].quaternion.copy(q); }
  child(c, p) { const b = this.bones[p]; return _e.subVectors(this.J[c], this.J[p]).applyQuaternion(b.quaternion).add(b.position); }
  // Lleva la mano a target; dir: hacia dónde apuntan los dedos; palm: hacia dónde mira la palma.
  reach(side, S, target, dir, palm, pole, curl) {
    const a = this.arm[side], B = this.bones; _d.subVectors(target, S); const max = (a.l1 + a.l2) * .995, d = Math.max(.08, Math.min(max, _d.length())); _d.normalize(); const k = (a.l1 * a.l1 - a.l2 * a.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a.l1 * a.l1 - k * k)); _n.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    const E = V().copy(S).addScaledVector(_d, k).addScaledVector(_n, h), H = V().copy(S).addScaledVector(_d, d), front = _n.clone().negate();
    B[a.u].position.copy(S); basis(_d.subVectors(E, S), front, B[a.u].quaternion).multiply(a.qu); B[a.f].position.copy(E); basis(_d.subVectors(H, E), front, B[a.f].quaternion).multiply(a.qf);
    B[a.h].position.copy(H); basis(dir, palm, B[a.h].quaternion).multiply(a.qh); this.finger(a, dir, palm, curl); return H;
  }
  finger(a, dir, palm, curl) { const B = this.bones; B[a.g].position.copy(a.off).applyQuaternion(B[a.h].quaternion).add(B[a.h].position); _d.crossVectors(dir, palm).normalize(); B[a.g].quaternion.setFromAxisAngle(_d, curl).multiply(B[a.h].quaternion); }
}
// por número de arma: 3 subfusil, 4 trabuco, 5 ametralladora, 6 atraviesamuros, 7 lanzacohetes, 8 catana, 9 táser, 10 minas
const ONE = new Set([1, 3, 9]), BLADE = 8, MINE = 10; // a una mano (la otra acompaña)
const FEEL = [null, [4.6, .055, .42], [3.1, .1, .2], [13, .022, .045], [2.5, .15, .32], [16, .014, .02], [2.3, .17, .26], [2.6, .13, .14], [4, 0, 0], [5, .03, .18], [4, -.12, -.2]]; // retroceso: lo que tarda en irse, hacia atrás y hacia arriba
const HOLD = [ // posición del arma respecto a los hombros, en tercera persona
  null, { at: V(.09, -.045, -.47), twist: -.1 }, { at: V(.125, -.12, -.2), twist: -.55 }, { at: V(.12, -.1, -.4), twist: -.12 }, { at: V(.125, -.14, -.2), twist: -.55 }, { at: V(.13, -.36, -.2), twist: -.45 }, { at: V(.125, -.14, -.18), twist: -.55 }, { at: V(.17, .02, -.14), twist: -.35 }, { at: V(.07, -.24, -.3), twist: -.2 }, { at: V(.09, -.05, -.45), twist: -.1 }, { at: V(.02, -.24, -.36), twist: 0 }];
// Tajos y estocada de la catana: gira y mueve la hoja según el tiempo desde el golpe.
const SWORD = [[1.05, .28, .2], [.75, -.95, -.7], [-.3, 1.15, -1.25], [.55, 1.15, .8], [-.2, -.95, 1.2], [.04, .1, .1]].map(e => new THREE.Quaternion().setFromEuler(new THREE.Euler(...e, 'YXZ')));
function sword(t, odd, heavy, p) {
  const [rest, a1, b1, a2, b2, th] = SWORD, a = odd ? a2 : a1, b = odd ? b2 : b1, u = t / (heavy ? .5 : .36), q = Q(); if (u >= 1) return q.copy(rest);
  if (heavy) { const k = ease(sat(u / .16)) * ease(sat((1 - u) / .35)); p.z -= .24 * k; p.y += .07 * k; p.x -= .06 * k; return q.slerpQuaternions(rest, th, k); }
  if (u < .2) return q.slerpQuaternions(rest, a, ease(u / .2)); if (u < .56) { const k = ease((u - .2) / .36); p.z -= .13 * Math.sin(k * Math.PI); p.x += (odd ? 1 : -1) * .1 * (k - .3); return q.slerpQuaternions(a, b, k); } p.x += (odd ? 1 : -1) * .07 * (1 - ease((u - .56) / .44)); return q.slerpQuaternions(b, rest, ease((u - .56) / .44));
}

export class Avatar {
  constructor() { this.o = new THREE.Group(); this.fall = new THREE.Group(); this.o.add(this.fall); this.ready = false; this.phase = Math.random() * 6; this.guns = {}; this.s = { move: 0, air: 0, lean: 0, dirx: 0, dirz: -1, step: 0 }; this.shot = 9; this.hurt = 9; this.reload = -1; this.punch = 0; this.leg = 9; this.hs = 1; this.token = 0; }
  async load(id) {
    const k = ++this.token; this.char = id; const c = await loadCharacter(id); if (k !== this.token) return; if (this.mesh) this.dispose(); this.def = c.def; this.rig = new Rig(c.def); this.mat = dynamic(c.tex, { side: THREE.DoubleSide, cutout: true }); this.mesh = new THREE.SkinnedMesh(c.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.bind(this.rig.skel, new THREE.Matrix4()); this.fall.add(this.rig.root, this.mesh); this.ready = true;
  }
  dispose() { this.fall.remove(this.mesh, this.rig.root); this.rig.skel.dispose(); this.mat.dispose(); for (const g of Object.values(this.guns)) { this.fall.remove(g.o); g.dispose(); } this.guns = {}; this.ready = false; }
  gun(w, left = '') { const id = WEAPONS[w].id; if (!guns || w === 0) return null; if (!this.guns[id + left]) { this.guns[id + left] = new Gun(id); this.fall.add(this.guns[id + left].o); } return this.guns[id + left]; }
  // st: {vx, vz (en el mundo), yaw, pitch, weapon, air}
  update(dt, st) {
    this.shot += dt; this.hurt += dt; this.leg += dt; if (this.reload >= 0) { this.reload += dt / (WEAPONS[st.weapon].reload || .1); if (this.reload >= 1) this.reload = -1; } if (!this.ready) return; if (st.stun) this.hurt = .1 + Math.random() * .1;
    const r = this.rig, J = r.J, s = this.s, bones = r.bones, cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), lx = st.vx * cy - st.vz * sy, lz = st.vx * sy + st.vz * cy, sp = Math.hypot(st.vx, st.vz), k = 1 - Math.exp(-dt * 12), dance = !!st.dance, boot = this.leg < .42 ? Math.sin(Math.min(1, this.leg / .42 * 1.15) * Math.PI) : 0;
    s.move += (Math.min(1.35, sp / 4.7) - s.move) * k; s.air += ((st.air ? 1 : 0) - s.air) * k; if (sp > .6) { s.dirx += (lx / sp - s.dirx) * k; s.dirz += (lz / sp - s.dirz) * k; } const dl = Math.hypot(s.dirx, s.dirz) || 1, dx = s.dirx / dl, dz = s.dirz / dl;
    const before = Math.floor(this.phase / Math.PI); this.phase += dt * (2.2 + sp * 1.72) * Math.min(1, sp / 1.2); this.stepped = !st.air && sp > 1.2 && Math.floor(this.phase / Math.PI) !== before; this.time = (this.time || 0) + dt;
    const A = .62 * s.move * (1 - s.air * .5), br = Math.sin(this.time * 1.7) * .006, flinch = this.hurt < .3 ? Math.sin(this.hurt / .3 * Math.PI) : 0, hipQ = Q().setFromAxisAngle(Y, -dx * .28 * Math.min(1, s.move) * (dz < .3 ? 1 : -1)), hipP = J[0].clone(); hipP.y += -.03 * s.move - Math.abs(Math.sin(this.phase)) * .035 * s.move - s.air * .04; const beat = (st.t ?? this.time) * 6.807, sway = Math.sin(beat); if (dance) { hipP.x += sway * .09; hipP.z += Math.cos(beat * 2) * .03; hipQ.setFromEuler(new THREE.Euler(0, Math.cos(beat) * .35, sway * .16)); } r.set(0, hipP, hipQ);
    // piernas
    const axis = V(-dz, 0, dx); let low = 9; for (const [t, sh, f, sg] of [[10, 11, 12, 1], [13, 14, 15, -1]]) {
      const p = this.phase + (sg > 0 ? 0 : Math.PI), up = sg < 0 ? boot : 0; let sw = Math.sin(p) * A + (sg > 0 ? .5 : -.12) * s.air, kn = (.1 * Math.min(1, s.move) + Math.max(0, Math.cos(p)) * 1.15 * Math.min(1.1, s.move) * (Math.abs(dx) > .8 ? .55 : 1)) * (1 - s.air) + s.air * (sg > 0 ? .9 : .5); if (dance) { const lift = Math.max(0, sg * sway); sw = .12 + lift * .5; kn = .4 + lift * .9; } if (up) { sw = lerp(sw, 1.5, up); kn = lerp(kn, this.leg < .16 ? 1.1 : .08, up); }
      const ax = up || dance ? X : axis, q = Q().setFromAxisAngle(ax, sw).multiply(_q.setFromAxisAngle(X, kn * .42)).multiply(hipQ); r.set(t, r.child(t, 0), q); const q2 = Q().setFromAxisAngle(X, -kn).premultiply(_q.setFromAxisAngle(ax, sw)).multiply(Q().setFromAxisAngle(X, kn * .42)).multiply(hipQ); r.set(sh, r.child(sh, t), q2); const fq = Q().slerpQuaternions(hipQ, q2, up ? .9 : .35 + .25 * Math.max(0, Math.cos(p)) * s.move); const fp = r.child(f, sh).clone(); r.set(f, fp, fq); low = Math.min(low, fp.y - J[f].y - Math.max(0, sw) * .02); }
    if (!st.air) for (const b of [0, 10, 11, 12, 13, 14, 15]) bones[b].position.y -= low;
    // tronco y cabeza
    const w = dance ? 0 : st.weapon, H = HOLD[w], pitch = dance ? 0 : st.pitch, run = Math.max(0, s.move - .95) * .5, lean = -.05 * s.move - run * .35 + boot * .32, tw = H && w !== BLADE ? H.twist : Math.sin(Math.min(1, this.shot / .3) * Math.PI) * (this.punch % 2 ? .5 : -.5), gait = Math.sin(this.phase) * .07 * s.move;
    const sq = Q().setFromEuler(new THREE.Euler(lean + pitch * .22 + flinch * .16, tw * .4 + gait, 0, 'YXZ')), cq = Q().setFromEuler(new THREE.Euler(lean * 1.2 + pitch * .5 + flinch * .3, tw, flinch * .12, 'YXZ')), hq = Q().setFromEuler(new THREE.Euler(pitch * .85 + flinch * .35 + (dance ? Math.sin(beat * 2) * .18 : 0), tw * .1, dance ? sway * .2 : 0, 'YXZ')); if (dance) { sq.setFromEuler(new THREE.Euler(-.05, Math.cos(beat) * .2, -sway * .1)); cq.setFromEuler(new THREE.Euler(-.04, -Math.cos(beat) * .3, -sway * .2)); }
    r.set(1, r.child(1, 0), sq); r.set(2, r.child(2, 1), cq); bones[2].position.y += br; r.set(3, r.child(3, 2), hq); bones[3].scale.setScalar(this.hs); if (this.crown) { const c = this.crown; c.visible = !!this.king; c.quaternion.copy(hq); c.position.set(0, (this.def.height - J[3].y) * this.hs + .015, 0).applyQuaternion(hq).add(bones[3].position); c.scale.setScalar(.85 + this.hs * .15); }
    // brazos y arma
    const SL = r.child(4, 2).clone(), SR = r.child(7, 2).clone(), C = SL.clone().add(SR).multiplyScalar(.5), aq = Q().setFromAxisAngle(X, pitch), gun = this.gun(w), gun2 = st.two && gun ? this.gun(w, '2') : null, one = ONE.has(w), FE = FEEL[w]; for (const g of Object.values(this.guns)) g.o.visible = g === gun || g === gun2; if (gun) gun.on = st.charge; if (st.stun) { SL.x += (Math.random() - .5) * .05; SR.y += (Math.random() - .5) * .05; } const kick = this.shot < .35 ? Math.pow(1 - this.shot / .35, 2) : 0;
    const F = V(0, 0, -1), at = (x, y, z) => V(x, y, z).applyQuaternion(aq).add(C), dn = V(0, -1, 0);
    if (dance) for (const [side, S, x] of [['L', SL, -1], ['R', SR, 1]]) { const h = Math.sin(beat * 2 + (x > 0 ? Math.PI : 0)); r.reach(side, S, S.clone().add(V(x * (.16 + h * .1), .3 + h * .2, -.14)), V(x * .2, 1, -.1), V(-x, 0, -.4), V(x, -.4, .3), 1.4); }
    else if (w === BLADE) {
      const off = V(), sq2 = sword(this.shot, this.punch % 2, this.heavy, off), gp = at(H.at.x + off.x, H.at.y + off.y + br - run * .2, H.at.z + off.z), gq = sq2.premultiply(aq); gun.o.position.copy(gp); gun.o.quaternion.copy(gq); gun.update(dt); gun.lit(this.mat); const dir = V(-.2, -.35, -1).applyQuaternion(gq);
      r.reach('R', SR, V(.018, -.006, .06).applyQuaternion(gq).add(gp), dir, V(-1, 0, 0).applyQuaternion(gq), V(.6, -1, .2), 1.4); r.reach('L', SL, V(-.018, -.006, .19).applyQuaternion(gq).add(gp), V(.2, -.35, -1).applyQuaternion(gq), V(1, 0, 0).applyQuaternion(gq), V(-.7, -1, .2), 1.4);
    } else if (gun) {
      const R = this.reload >= 0 ? Math.sin(Math.min(1, this.reload * 1.04) * Math.PI) ** .5 : 0, run2 = run * 1.4, gp = at(H.at.x - R * .03, H.at.y - R * .12 - run2 * .22 + br + kick * .03, H.at.z + R * .1 + kick * (w < 3 ? .07 : FE[1] * .9) + run2 * .08), gq = Q().setFromEuler(new THREE.Euler(kick * (w === 2 ? .3 : w === 1 ? .45 : FE[2]) + R * .35 - run2 * .5 + (w === MINE ? .5 : 0), R * .3 + run2 * .3, R * (one ? .5 : .15), 'YXZ')).premultiply(aq); gun.o.position.copy(gp); gun.o.quaternion.copy(gq); gun.update(dt, sat(R * 1.5 - .5), 1); gun.lit(this.mat);
      const dir = V(0, -.18, -1).applyQuaternion(gq), palm = V(-1, 0, 0).applyQuaternion(gq); r.reach('R', SR, (w === MINE ? V(.13, -.01, .03) : V(.018, one ? -.01 : -.005, .075)).applyQuaternion(gq).add(gp), dir, palm, V(.55, -1, .25), 1.25);
      if (gun2) { const p2 = at(-H.at.x, H.at.y - run2 * .22 + br, H.at.z + kick * .02), q2 = Q().setFromEuler(new THREE.Euler(kick * FE[2] - run2 * .5, -run2 * .3, 0, 'YXZ')).premultiply(aq); gun2.o.position.copy(p2); gun2.o.quaternion.copy(q2); gun2.update(dt); gun2.lit(this.mat); r.reach('L', SL, V(-.018, -.01, .075).applyQuaternion(q2).add(p2), V(0, -.18, -1).applyQuaternion(q2), V(1, 0, 0).applyQuaternion(q2), V(-.55, -1, .25), 1.25); } else {
      const L = gun.fore.clone().applyQuaternion(gq).add(gp), rl = R * (.5 + .5 * Math.sin(this.reload * 26)); if (one) { L.add(V(-.045, -.03, .055).applyQuaternion(gq)); L.y -= rl * .22; L.x -= rl * .06; r.reach('L', SL, L, V(.45, -.05, -1).applyQuaternion(gq), V(1, .15, .3).applyQuaternion(gq), V(-.6, -1, .2), 1.1); } else { L.add(V(-.02, -.05, .05).applyQuaternion(gq)); L.y -= rl * .25; r.reach('L', SL, L, V(.5, .1, -1).applyQuaternion(gq), V(.3, 1, 0).applyQuaternion(gq), V(-.7, -1, .1), 1.2); } }
    } else {
      const u = this.shot < .34 ? Math.sin(this.shot / .34 * Math.PI) : 0, right = this.punch % 2 === 0, sw = Math.sin(this.phase) * .06 * s.move; for (const [side, S, x, on] of [['L', SL, -1, !right], ['R', SR, 1, right]]) { const p = on ? u : 0; r.reach(side, S, at(x * lerp(.13, .02, p), lerp(-.06, .03, p) + br * 2, lerp(-.27 - (x < 0 ? .06 : 0), -.56, p) + x * sw), V(-x * lerp(.35, .1, p), lerp(.7, 0, p), -1).applyQuaternion(aq), V(-x, -p, .3).applyQuaternion(aq), V(x * .7, -1, .1), 1.6); }
    }
    this.o.rotation.y = st.yaw;
  }
  muzzle(w, out, left = '') { const g = this.guns[WEAPONS[w].id + left]; if (!g || !this.ready) return null; this.o.updateMatrixWorld(true); return out.copy(g.muzzle).applyMatrix4(g.o.matrixWorld); }
  revive() { this.reload = -1; this.shot = 9; this.hurt = 9; this.leg = 9; }
}

// ---------- brazos en primera persona ----------
const ARM = new Set([4, 5, 6, 7, 8, 9, 16, 17]), LEG = new Set([13, 14, 15]);
function limbGeometry(id, geo, set) { const key = id + (set === LEG ? 'leg' : 'arm'); if (armCache.has(key)) return armCache.get(key); const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, ok = i => { let t = 0; for (let k = 0; k < 4; k++) if (set.has(si.array[i * 4 + k])) t += sw.array[i * 4 + k]; return t > 128; }, a = geo.index.array, l = []; for (let i = 0; i < a.length; i += 3) if (ok(a[i]) && ok(a[i + 1]) && ok(a[i + 2])) l.push(a[i], a[i + 1], a[i + 2]); const g = geo.clone(); g.setIndex(l); armCache.set(key, g); return g; }
const VIEW = [null, { at: V(.155, -.175, -.43), aim: V(.02, -.137, -.4) }, { at: V(.15, -.185, -.3), aim: V(.045, -.165, -.29) }, { at: V(.14, -.165, -.4), aim: V(.012, -.135, -.36) }, { at: V(.14, -.17, -.32), aim: V(.045, -.15, -.3) }, { at: V(.17, -.245, -.36) }, { at: V(.155, -.19, -.34), aim: V(.07, -.19, -.3) }, { at: V(.215, -.185, -.36), aim: V(.165, -.15, -.33) }, { at: V(.12, -.24, -.42) }, { at: V(.15, -.165, -.42), aim: V(.02, -.13, -.38) }, { at: V(.03, -.285, -.56) }];
export class ViewModel {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(54, 1, .01, 8); this.guns = {}; this.w = 1; this.want = 1; this.swap = 1; this.t = 9; this.reload = -1; this.kick = 0; this.sway = V(); this.bob = 0; this.bobA = 0; this.punch = 0; this.zoom = 0; this.land = 0; this.leg = 9; this.visible = true; this.token = 0; this.shells = 1; }
  async load(id) { const k = ++this.token, c = await loadCharacter(id); await loadWeapons(); if (k !== this.token) return; if (this.mesh) { this.scene.remove(this.mesh, this.foot, this.rig.root); this.rig.skel.dispose(); } this.rig = new Rig(c.def); this.mat = dynamic(c.tex, { side: THREE.DoubleSide, cutout: true }); this.mesh = new THREE.SkinnedMesh(limbGeometry(id, c.geo, ARM), this.mat); this.mesh.frustumCulled = false; this.mesh.bind(this.rig.skel, new THREE.Matrix4()); this.foot = new THREE.SkinnedMesh(limbGeometry(id, c.geo, LEG), this.mat); this.foot.frustumCulled = false; this.foot.visible = false; this.foot.bind(this.rig.skel, new THREE.Matrix4()); this.scene.add(this.rig.root, this.mesh, this.foot); for (const g of [...WEAPONS.slice(1).map(x => x.id), 'smg2']) if (!this.guns[g]) { this.guns[g] = new Gun(g.replace('2', '')); this.guns[g].o.visible = false; this.scene.add(this.guns[g].o); } }
  gun() { return this.w ? this.guns[WEAPONS[this.w].id] : null; }
  select(w) { this.want = w; this.reload = -1; }
  fire(heavy) { this.t = 0; this.kick = 1; this.heavy = !!heavy; this.alt = !this.alt; if (this.w === 0 || this.w === BLADE) this.punch++; else (this.two && this.alt ? this.guns.smg2 : this.gun())?.fire(); }
  update(dt, st) { // st: {speed, air, dYaw, dPitch, zoom, dead}
    if (!this.mesh) return; const k = 1 - Math.exp(-dt * 13); this.t += dt; this.leg += dt; this.kick = Math.max(0, this.kick - dt * (FEEL[this.w]?.[0] || 4.6)); this.land = Math.max(0, this.land - dt * 4); this.zoom += ((st.zoom && this.reload < 0 ? 1 : 0) - this.zoom) * k; if (this.want !== this.w) { this.swap -= dt * 7; if (this.swap <= 0) { this.w = this.want; this.swap = 0; } } else this.swap = Math.min(1, this.swap + dt * 5);
    if (this.reload >= 0) { this.reload += dt / (WEAPONS[this.w].reload || .1); if (this.reload >= 1) this.reload = -1; }
    this.sway.x += (Math.max(-.05, Math.min(.05, st.dYaw * .35)) - this.sway.x) * k * .7; this.sway.y += (Math.max(-.05, Math.min(.05, st.dPitch * .35)) - this.sway.y) * k * .7; const mv = Math.min(1.3, st.speed / 4.7); this.bobA += ((st.air ? 0 : mv) - this.bobA) * k; this.bob += dt * (3 + st.speed * 1.72); this.time = (this.time || 0) + dt;
    const z = 1 - this.zoom * .8, by = -Math.abs(Math.sin(this.bob)) * .014 * this.bobA * z + Math.sin(this.time * 1.6) * .0025 - this.land * .035, bx = Math.sin(this.bob) * .012 * this.bobA * z, down = 1 - ease(sat(this.swap)), r = this.rig, w = this.w, gun = this.gun(), K = this.kick * this.kick, pose = VIEW[w], one = ONE.has(w), FE = FEEL[w], two = this.two = !!st.two && w === 3, gun2 = two ? this.guns.smg2 : null; if (gun) { gun.on = st.charge; gun.loaded = st.loaded !== false; }
    for (const g of Object.values(this.guns)) g.o.visible = (g === gun || g === gun2) && this.visible; this.mesh.visible = this.visible; const SL = V(-.17, -.24, .06), SR = V(.17, -.24, .06), run = Math.max(0, mv - 1.02) * 3 * z; for (const [i, S] of [[4, SL], [7, SR]]) r.bones[2].position.copy(S).sub(r.J[i]).add(r.J[2]);
    const lt = this.leg / .46; this.foot.visible = lt < 1 && this.visible; if (lt < 1) { // sube la rodilla, estira y recoge
      const J = r.J, l1 = J[13].distanceTo(J[14]), l2 = J[14].distanceTo(J[15]), up = ease(sat(lt / .3)) * ease(sat((1 - lt) / .34)), ext = ease(sat((lt - .16) / .2)) * ease(sat((.84 - lt) / .26)), H = V(.15, -.8 + up * .24, .06), F = V(.15, -1.25, -.2).lerp(V(.13, -.5, -.36), up).lerp(V(.04, -.13, -.66), ext), d = F.clone().sub(H), D = Math.min(d.length(), (l1 + l2) * .995); d.normalize(); F.copy(H).addScaledVector(d, D);
      const c = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), pole = V(.1, 1, -.25), K = pole.addScaledVector(d, -pole.dot(d)).normalize().multiplyScalar(l1 * Math.sqrt(1 - c * c)).addScaledVector(d, l1 * c).add(H), turn = (i, A, B) => Q().setFromUnitVectors(J[i + 1].clone().sub(J[i]).normalize(), B.clone().sub(A).normalize());
      r.set(0, J[0].clone().sub(J[13]).add(H), Q()); r.set(13, H, turn(13, H, K)); r.set(14, K, turn(14, K, F)); r.set(15, F, Q().setFromAxisAngle(X, lerp(.1, 1.25, Math.max(up * .6, ext)))); }
    if (w === BLADE) {
      const p = V(pose.at.x + bx - this.sway.x, pose.at.y + by - down * .4 + this.sway.y - run * .02, pose.at.z), q = sword(this.t, this.punch % 2, this.heavy, p); q.premultiply(Q().setFromEuler(new THREE.Euler(this.sway.y * 1.2 - down * .6, this.sway.x * 1.6 + run * .1, this.sway.x * 1.5))); gun.o.position.copy(p); gun.o.quaternion.copy(q); gun.update(dt); gun.lit(this.mat); const on = (x, y, zz) => V(x, y, zz).applyQuaternion(q).add(p);
      r.reach('R', SR, on(.016, -.006, .06), V(-.2, -.35, -1).applyQuaternion(q), V(-1, 0, .05).applyQuaternion(q), V(.8, -1, .2), 1.4); r.reach('L', SL, on(-.016, -.006, .18), V(.2, -.35, -1).applyQuaternion(q), V(1, 0, .05).applyQuaternion(q), V(-.8, -1, .2), 1.4);
    } else if (gun) {
      const p = V().lerpVectors(pose.at, pose.aim || pose.at, this.zoom), R = this.reload, op = R < 0 ? 0 : one ? ease(sat(R / .16)) * ease(sat((1 - R) / .16)) : ease(sat(R / .18)) * ease(sat((.93 - R) / .14)), inn = R < 0 ? 0 : ease(sat(R / .14)) * ease(sat((1 - R) / .12));
      const kk = gun2 ? (this.alt ? 0 : 1) : 1; p.x += bx - this.sway.x * z + inn * (one ? -.07 : -.05); p.y += by - down * .32 + this.sway.y * z + K * .018 * (w > 2 && WEAPONS[w].auto ? .2 : 1) - run * .03 + inn * (one ? .055 : .05); p.z += K * kk * FE[1] + inn * .03 + run * .03; if (st.charge && w > 4) { p.x += (Math.random() - .5) * .004; p.y += (Math.random() - .5) * .004; } if (w === 5 && st.charge) { p.y += .02; }
      const e = new THREE.Euler(K * kk * FE[2] + (w === MINE ? .4 : 0) - down * .9 - run * .22 + inn * (one ? .55 : .1) + this.sway.y * 1.2, .035 * z + this.sway.x * 1.6 + run * .22 + inn * (one ? .25 : .32), this.sway.x * 1.5 + inn * (one ? .55 : -.18) + (1 - this.zoom) * (w === 2 ? .03 : 0), 'YXZ'), q = Q().setFromEuler(e); gun.o.position.copy(p); gun.o.quaternion.copy(q); const putting = R > .38 && R < .84; gun.update(dt, op, R < .2 || R > .5 ? 1 : 0); gun.lit(this.mat);
      const on = (x, y, zz) => V(x, y, zz).applyQuaternion(q).add(p), dir = V(-.05, -.2, -1).applyQuaternion(q), palm = V(-1, 0, .05).applyQuaternion(q); r.reach('R', SR, w === MINE ? on(.135, -.01, .04) : one ? on(.016, -.004, .078) : on(.016, .0, .08), dir, palm, V(.7, -1, .2), 1.3);
      const go = R < 0 ? 0 : ease(sat(R / .12)) * ease(sat((1 - R) / .14)), fet = R < 0 ? 0 : putting ? .5 + .5 * Math.cos((R - .38) / .46 * Math.PI * (one ? 6 : 4)) : R > .2 ? 1 : 0;
      if (gun2) { const p2 = V(-pose.at.x + bx - this.sway.x, p.y, pose.at.z + run * .03 + K * (1 - kk) * FE[1]), q2 = Q().setFromEuler(new THREE.Euler(K * (1 - kk) * FE[2] - down * .9 - run * .22 + this.sway.y * 1.2, -.035 + this.sway.x * 1.6 - run * .22, this.sway.x * 1.5, 'YXZ')); gun2.o.position.copy(p2); gun2.o.quaternion.copy(q2); gun2.update(dt); gun2.lit(this.mat); r.reach('L', SL, V(-.016, -.004, .078).applyQuaternion(q2).add(p2), V(.05, -.2, -1).applyQuaternion(q2), V(1, 0, .05).applyQuaternion(q2), V(-.7, -1, .2), 1.3); }
      else if (one) { const rest = on(-.03, -.05, .085), load = on(-.075, .03, .05); load.y -= fet * .16; load.z += fet * .06; const h = rest.lerp(load, go); h.y -= run * .05; r.reach('L', SL, h, V(lerp(.5, .75, go), lerp(-.1, .25, go), -1).applyQuaternion(q), V(1, .2, .35).applyQuaternion(q), V(-.8, -1, .1), lerp(1.2, .7, go)); }
      else { const f = gun.fore, rest = on(f.x - .02, f.y - .045, f.z + .05), load = on(-.05, .06, -.12); load.y -= fet * .2; load.z += fet * .1; const h = rest.lerp(load, go); r.reach('L', SL, h, V(lerp(.45, .6, go), lerp(.12, .2, go), -1).applyQuaternion(q), V(lerp(.35, 1, go), lerp(1, .2, go), 0).applyQuaternion(q), V(-.8, -1, .1), lerp(1.15, .8, go)); }
    } else { const u = this.t < .32 ? Math.sin(this.t / .32 * Math.PI) : 0, right = this.punch % 2 === 1; for (const [side, S, x, on] of [['L', SL, -1, !right], ['R', SR, 1, right]]) { const p = on && this.punch ? u : 0; r.reach(side, S, V(x * lerp(.17, .03, p) + bx * x - this.sway.x, lerp(-.2, -.075, p) + by * (1 + x * .5) - down * .3 - run * .03, lerp(-.36, -.56, p) + bx * x), V(-x * lerp(.3, .15, p), lerp(.45, .08, p), -1), V(-x * lerp(1, .5, p), -p, .35), V(x, -.8, .1), 1.7); } }
  }
}
export { B as BONES };
