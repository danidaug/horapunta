// Armas por el suelo, proyectiles y armas en el aire, minas y bombas puestas, y fuegos.
import * as THREE from 'three'; import { FLOOR, WEAPONS, GOBLIN, INTERP_MS } from '/shared/config.js'; import { Goblin } from './goblin.js'; import { flyAt, rayWorld } from '/shared/physics.js'; import { Gun } from './models.js'; import { dynamic } from './psx.js'; import * as TX from './textures.js';
const V = (...a) => new THREE.Vector3(...a), UP = V(0, 1, 0), clearAll = s => { for (const n of [...s.l.keys()]) s.drop(n); };
let glow = null; const halo = (c, size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), dynamic(glow ??= TX.glow(), { add: true, flat: true })); m.material.uniforms.uAmb.value.set(...c); return m; }, mats = g => [g.mat, ...g.extra];

const WHOLE = { 32: 'deposito' }; // en el suelo y por el aire, el tanque va entero, con su boquilla
export class Floor { // l: número → { w, p, m (munición), two }
  constructor(scene) { this.scene = scene; this.l = new Map(); }
  set({ n, w, p, m, two }) {
    this.drop(n); const g = new Gun(WHOLE[w] || WEAPONS[w].id); if (g.den) { g.den.count = m; g.den.fill(true); } const o = new THREE.Group(), turn = new THREE.Group(), h = halo([.3, .5, .62], 1.7); g.o.position.copy(g.mid).negate(); turn.add(g.o); let g2 = null; if (two || WEAPONS[w].pair) { g2 = new Gun(WEAPONS[w].id); g2.o.position.copy(g2.mid).negate(); g2.o.position.x += .12; g.o.position.x -= .12; turn.add(g2.o); }
    turn.scale.setScalar(w === 8 || w === 7 || w === 12 ? 1.05 : [3, 9, 17, 21, 24, 33].includes(w) ? 1.7 : w === 22 || w === 23 ? 1.5 : w > 30 ? 1.05 : 1.25); o.add(turn, h); o.position.set(...p); this.scene.add(o); this.l.set(n, { n, w, p, m, two, g, g2, o, turn, h });
  }
  drop(n) { const x = this.l.get(n); if (!x) return; this.l.delete(n); this.scene.remove(x.o); x.g.dispose(); x.g2?.dispose(); x.h.material.dispose(); x.h.geometry.dispose(); }
  clear() { clearAll(this); }
  reset(list = []) { this.clear(); for (const [n, w, p, m, two] of list) this.set({ n, w, p, m, two }); }
  // la más cercana al alcance de la mano que no se recoge sola
  near(p, own) { let b = null, d = FLOOR.reach; for (const x of this.l.values()) { const q = Math.hypot(x.p[0] - p[0], x.p[2] - p[2]); if (x.w !== own && q < d && Math.abs(x.p[1] - p[1]) < 1.4) { d = q; b = x; } } return b; }
  update(dt, t, cam, station) { for (const x of this.l.values()) { const y = .55 + Math.sin(t * 2.2 + x.n) * .06; x.turn.rotation.set(.18, t * 1.3 + x.n, x.w === 8 || x.w === 14 ? .9 : .1, 'YXZ'); x.turn.position.y = x.h.position.y = y; x.h.quaternion.copy(cam.quaternion); x.h.material.uniforms.uOpacity.value = .42 + .12 * Math.sin(t * 3.4 + x.n); for (const g of [x.g, x.g2]) if (g) { g.update(dt); for (const m of mats(g)) station.light(x.p, m, 1.5); } } }
}

const NOFOG = { value: new THREE.Vector2(900, 1000) }, flare = (h, p, cam, k) => { h.material.uniforms.uFogR = NOFOG; h.position.set(...p); h.quaternion.copy(cam.quaternion); h.scale.setScalar(k * (1 + Math.min(1.6, cam.position.distanceTo(h.position) * .05)) * (.85 + Math.random() * .3)); }; // la bengala se ve a través de la niebla

function flung() { // un goblin por los aires, con el mismo trato que cualquier otro proyectil: gira sobre la barriga y crece hasta su tamaño
  const b = new Goblin(GOBLIN.h), o = new THREE.Group(); b.o.position.y = -.2; b.set('fly'); b.since = 9; o.add(b.o); return { o, b, mat: b.mat, extra: [], t: 0, update(dt) { this.t += dt; b.scale(Math.min(1, .55 + this.t * 2.2)); b.update(dt); }, dispose() { b.dispose(); } };
}

export class Flights { // la posición sale de la misma fórmula que en el servidor
  constructor(scene, fx, audio, station, bodies, hand) { Object.assign(this, { scene, fx, audio, station, bodies, hand /* dónde tiene alguien el arma y el pecho */, l: new Map(), stuck: [], pulls: [] }); }
  set(m, from) { // from: de dónde parece salir (la boca del arma)
    const g = m.k === 'goblin' ? flung() : new Gun({ rocket: 'shell', gra: 'gra', virote: 'virote', disco: 'disco', harpon: 'harpon', luz: 'luz', bomba: 'bomba', botella: 'botella', estrella: 'estrella', destello: 'destello', orbe: 'orbe' }[m.k] || WHOLE[m.w] || WEAPONS[m.w].id), h = m.k === 'rocket' ? halo([1.3, .7, .25], .9) : m.k === 'luz' ? halo([1.5, .4, .3], 1.5) : m.k === 'orbe' ? halo([.9, .45, 1.5], .75) : null; this.scene.add(g.o); if (h) this.scene.add(h); this.l.set(m.n, { ...m, gun: g, h, at: [...m.p], off: from ? from.map((v, i) => v - m.p[i]) : [0, 0, 0], puff: 0 });
  }
  bounce(m) { // cambia de rumbo: rebota o cruza un portal (pt)
    const x = this.l.get(m.n); if (!x) return; Object.assign(x, { p: m.p, v: m.v, t0: m.t0, at: [...m.p], off: [0, 0, 0], stop: false, spun: (x.spun || 0) + Math.max(0, m.t0 - x.t0) }); if (m.g !== undefined) x.g = m.g; if (m.pt) { this.audio.play('cruce', { p: m.p, vol: .5, rate: 1.3, ref: 4 }); return; }
    if (x.k === 'destello') { const s = Math.hypot(...m.v); if (s > .6) this.audio.play('bote', { p: m.p, vol: Math.min(1, .25 + s * .08), ref: 4 }); return; } for (let i = 0; i < 9; i++) this.fx.part('spark', m.p, m.v.map(v => v * .12 + Math.random() * 6 - 3), { life: .15 + Math.random() * .25, size: .1, g: 9 }); this.audio.play('rebote', { p: m.p, vol: .9, ref: 5 });
  }
  drop(n, land) {
    const x = this.l.get(n); if (!x) return; this.l.delete(n); if (x.k === 'harpon' && land) this.pulls.push({ n, a: x.id, b: land.on || 0, p: land.p, t: .55 }); if (x.h) { this.scene.remove(x.h); x.h.material.dispose(); x.h.geometry.dispose(); } this.audio.stop('fly' + n);
    if (land && ['virote', 'harpon', 'estrella', 'disco'].includes(x.k) && !land.hit && land.v) { const o = x.gun.o, v = land.v; o.position.set(...land.p.map((q, i) => q - v[i] * ({ disco: .06, estrella: .045 }[x.k] ?? .12))); o.lookAt(...land.p.map((q, i) => q - v[i])); this.stuck.push({ gun: x.gun, t: 9 }); if (this.stuck.length > 14) this.stuck[0].t = 0; return; } // se queda clavado un rato
    if (land?.e && this.bodies) { const v = land.v || [0, 0, 0], g = x.gun; this.bodies.toss(g.o, mats(g), land.p, [-v[0] * 2.4 + Math.random() - .5, 2.4, -v[2] * 2.4 + Math.random() - .5], new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, Math.PI / 2, 'YXZ')), () => g.dispose()); } else { this.scene.remove(x.gun.o); x.gun.dispose(); }
  }
  clear() { clearAll(this); for (const s of this.stuck) s.t = 0; this.pulls = []; this.fade(0); }
  fade(dt) { this.stuck = this.stuck.filter(s => { if ((s.t -= dt) > 0) return true; this.scene.remove(s.gun.o); s.gun.dispose(); return false; }); }
  update(dt, t, cam) {
    this.fade(dt); this.pulls = this.pulls.filter(q => (q.t -= dt) > 0); for (const q of this.pulls) { const a = this.hand(q.a), b = q.b ? this.hand(q.b)?.chest : q.p; if (a && b) this.fx.rope('p' + q.n, a.gun, b); }
    for (const [n, x] of this.l) {
      const e = t - x.t0, p = flyAt(x, t); if (e > 7) { this.drop(n); continue; } const d = p.map((v, i) => v - x.at[i]), l = Math.hypot(...d); if (l > 1e-4 && !x.stop && rayWorld(x.at, d.map(v => v / l), l, null, x.k === 'gun')) x.stop = true; if (!x.stop) x.at = p; // choca: espera a que lo confirme el servidor
      const k = Math.max(0, 1 - Math.max(0, e) / .18), q = x.at.map((v, i) => v + x.off[i] * k), o = x.gun.o; o.position.set(...q); x.gun.update(dt); for (const m of mats(x.gun)) this.station.light(x.at, m, 1.4);
      if (x.k === 'rocket') { o.lookAt(q[0] - x.v[0], q[1] - x.v[1], q[2] - x.v[2]); o.rotateZ(e * 9); x.h.position.set(q[0], q[1], q[2]); x.h.quaternion.copy(cam.quaternion); x.h.scale.setScalar(.8 + Math.random() * .5); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .022; const s = x.v.map(v => v / Math.hypot(...x.v)), b = q.map((v, i) => v - s[i] * .3); this.fx.part('smoke', b, [Math.random() * .4 - .2, .25, Math.random() * .4 - .2], { life: .9, size: .16, grow: .6, op: .55 }); this.fx.part('spark', b, s.map(v => -v * 3), { life: .12, size: .3, grow: -.4 }); } this.audio.loop('fly' + n, 'rocket_fly', { p: q, vol: 1, ref: 4, roll: 1.3 }); }
      else if (x.k === 'virote' || x.k === 'harpon') { if (x.k === 'harpon') { const a = this.hand(x.id); if (a) this.fx.rope('p' + n, a.gun, q); } const vy = x.v[1] - x.g * Math.max(0, e); if (!x.stop) o.lookAt(q[0] - x.v[0], q[1] - vy, q[2] - x.v[2]); }
      else if (x.k === 'disco') { o.quaternion.setFromAxisAngle(UP, Math.atan2(-x.v[0], -x.v[2])); o.rotateX(-e * 34); this.audio.loop('fly' + n, 'disco', { p: q, vol: .7, ref: 3 }); if (Math.random() < dt * 30) this.fx.part('spark', q, x.v.map(v => v * -.1), { life: .16, size: .1 }); }
      else if (x.k === 'estrella') { o.rotation.set(0, e * -30, .25, 'ZYX'); }
      else if (x.k === 'luz') { o.lookAt(q[0] - x.v[0], q[1] - x.v[1] + x.g * Math.max(0, e), q[2] - x.v[2]); flare(x.h, q, cam, 1); this.fx.glow(q, 13, [1.8, .45, .32]); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .02; this.fx.part('smoke', q, [Math.random() * .4 - .2, .3, Math.random() * .4 - .2], { life: .8, size: .1, grow: .5, op: .5 }); } }
      else if (x.k === 'destello') { if (Math.hypot(x.v[0], x.v[2]) + Math.abs(x.v[1]) > .3) x.roll = ((x.spun || 0) + e) * -9; o.rotation.set(x.g ? x.roll : Math.PI / 2, x.g ? 0 : Math.atan2(x.v[0], x.v[2]) + (x.roll || 0) * .2, 0); if ((x.puff -= dt) <= 0) { x.puff = .05; this.fx.part('smoke', q, [0, .3, 0], { life: .4, size: .05, grow: .2, op: .4 }); } }
      else if (x.k === 'orbe') { o.rotation.set(e * 3, e * 5, 0); x.h.position.set(...q); x.h.quaternion.copy(cam.quaternion); x.h.scale.setScalar(.9 + .25 * Math.sin(e * 30)); this.fx.glow(q, 7, [.7, .35, 1.2]); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .018; const a = e * 22, s = this.fx.part('spark', [q[0] + Math.cos(a) * .14, q[1] + Math.sin(a) * .14, q[2]], [0, .2, 0], { life: .45, size: .13, grow: -.1 }); s.m.material.uniforms.uAmb.value.set(...(Math.random() < .3 ? [1.4, 1.1, .5] : [.9, .4, 1.6])); } this.audio.loop('fly' + n, 'portal', { p: q, vol: .5, ref: 3, rate: 1.7 }); }
      else if (x.k === 'goblin') { o.rotation.set(e * -8.5, Math.atan2(-x.v[0], -x.v[2]), Math.sin(e * 5) * .35, 'YXZ'); this.audio.loop('fly' + n, 'gob_grito', { p: q, vol: 1, ref: 4, rate: .92 + n % 5 * .05 }); if ((x.puff -= dt) <= 0) { x.puff = .07; const a = this.fx.part('spark', q, [Math.random() - .5, .6, Math.random() - .5], { life: .3, size: .05, g: 6 }); a?.m?.material.uniforms.uAmb.value.set(.6, 1, .5); } } // va dejando babas
      else if (x.k === 'bomba') o.rotation.set(e * -7, e * 3, 0);
      else if (x.k === 'botella') { o.rotation.set(e * -11, e * 2, 0); if ((x.puff -= dt) <= 0) { x.puff = .03; this.fx.fire(q, [0, .5, 0], { life: .25, size: .1, grow: .2 }); } this.fx.glow(q, 5, [.7, .4, .12]); }
      else if (x.k === 'gra') { o.rotation.set(e * -9, e * 4, 0); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .035; this.fx.part('smoke', q, [0, .2, 0], { life: .5, size: .08, grow: .3, op: .45 }); } }
      else { o.quaternion.setFromAxisAngle(UP, Math.atan2(-x.v[0], -x.v[2])); o.rotateX(-e * 17); }
    }
  }
}

export class Fires { // charcos de molotov y bengalas clavadas
  constructor(scene, fx, audio, station) { Object.assign(this, { scene, fx, audio, station, l: new Map() }); }
  set(m, quiet) {
    this.drop(m.n); const pool = !!WEAPONS[m.w].pool.floor, x = { ...m, pool, due: 0, r: WEAPONS[m.w].pool.r }; if (!pool) { x.g = new Gun('luz'); x.g.o.position.set(...m.p); x.g.o.rotation.set(1.1, m.n, 0, 'YXZ'); x.h = halo([1.5, .4, .3], 1.7); this.scene.add(x.g.o, x.h); } else this.fx.decal(m.p, 1, 1, x.r * 1.6, this.fx.T.scorch, 26);
    this.l.set(m.n, x); if (quiet) return; if (pool) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 3; this.fx.fire([m.p[0], m.p[1] + .2, m.p[2]], [Math.cos(a) * v, 1 + Math.random() * 2, Math.sin(a) * v], { life: .5, size: .3, grow: .9 }); } this.audio.play('romper', { p: m.p, vol: 1, ref: 5 }); } else this.audio.play('fuse', { p: m.p, vol: .6, ref: 4 });
  }
  drop(n) { const x = this.l.get(n); if (!x) return; this.l.delete(n); this.audio.stop('fire' + n); if (x.g) { this.scene.remove(x.g.o, x.h); x.g.dispose(); x.h.material.dispose(); x.h.geometry.dispose(); } }
  clear() { clearAll(this); }
  update(dt, t, cam) {
    const c = cam.position, busy = Math.max(1, this.l.size / 5); for (const [n, x] of this.l) {
      const left = x.until - t; if (left <= 0) { this.drop(n); continue; } const k = Math.min(1, left / 1.2), p = x.p, d = Math.hypot(p[0] - c.x, p[2] - c.z), w = .85 + Math.random() * .3; x.due += dt * (x.pool ? 95 : 16) * k / busy / (d > 25 ? 2 : 1); for (; x.due >= 1; x.due--) {
        if (x.pool) { const a = Math.random() * 6.3, s = Math.sqrt(Math.random()) * x.r * .95, o = [p[0] + Math.cos(a) * s, p[1] + .08, p[2] + Math.sin(a) * s]; if (!rayWorld([p[0], p[1] + .15, p[2]], [Math.cos(a), 0, Math.sin(a)], s)) this.fx.fire(o, [0, 1.3 + Math.random() * 1.5 * (1 - s / x.r), 0], { life: .4 + Math.random() * .35, size: .62 + Math.random() * .4, grow: -.42 }); }
        else if (Math.random() < .5) this.fx.part('smoke', p, [Math.random() * .3 - .15, .9, Math.random() * .3 - .15], { life: 1.3, size: .14, grow: .7, op: .45 }); else this.fx.part('spark', p, [Math.random() * 2 - 1, Math.random() * 2.4, Math.random() * 2 - 1], { life: .3, size: .09, g: 6 }); }
      if (x.g) { x.g.update(dt); flare(x.h, p, cam, k * w); this.fx.glow([p[0], p[1] + .5, p[2]], 15, [2 * k * w, .5 * k * w, .36 * k * w]); } else this.fx.glow([p[0], p[1] + .7, p[2]], 9, [1.5 * k * w, .75 * k * w, .22 * k * w]);
      this.audio.loop('fire' + n, x.pool ? 'fuego' : 'rocket_fly', { p, vol: (x.pool ? .7 : .28) * k, ref: 2.4, roll: 1.6, rate: x.pool ? 1 : 1.25 });
    }
  }
}

export class Mines { // también las bombas lapa, que van pegadas a una pared o a alguien
  constructor(scene, fx, station, body) { Object.assign(this, { scene, fx, station, body /* dónde está alguien */, l: new Map() }); }
  set(m, mine) { this.drop(m.n); const g = new Gun(m.k ? 'bomba' : 'mina'), n = [0, 0, 0]; n[m.a] = m.s; g.o.position.set(...m.p.map((v, i) => v + n[i] * (m.k ? .055 : .02))); g.o.quaternion.setFromUnitVectors(UP, V(...n)); const h = halo(mine ? [.15, .8, .3] : [1.1, .16, .08], .5); h.position.set(...m.p.map((v, i) => v + n[i] * .09)); if (mine) for (const k of g.glows) k.base = [.25, 1.2, .4]; this.scene.add(g.o, h); this.l.set(m.n, { ...m, g, h }); }
  drop(n) { const x = this.l.get(n); if (!x) return; this.l.delete(n); this.scene.remove(x.g.o, x.h); x.g.dispose(); x.h.material.dispose(); x.h.geometry.dispose(); }
  clear() { clearAll(this); }
  update(dt, t, cam) { for (const x of this.l.values()) { if (x.on) { const b = this.body(x.on); x.g.o.visible = !!b && !b.me; if (b) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), o = x.off, q = [b.p[0] + o[0] * c + o[2] * s, b.p[1] + Math.min(o[1], b.h), b.p[2] - o[0] * s + o[2] * c], n = V(q[0] - b.p[0], 0, q[2] - b.p[2]).normalize(); if (!n.lengthSq()) n.set(0, 1, 0); x.g.o.position.set(...q); x.g.o.quaternion.setFromUnitVectors(UP, n); x.h.position.set(q[0] + n.x * .08, q[1], q[2] + n.z * .08); } } x.g.update(dt); const on = t >= x.at; x.h.quaternion.copy(cam.quaternion); x.h.visible = x.g.o.visible && on ? x.g.time % .9 < .16 : (t * 9) % 1 < .5; for (const m of mats(x.g)) this.station.light(x.g.o.position.toArray(), m, 1.35); } }
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), CLING = [[-.42, -.41, -.62, .5], [.43, -.43, -.6, -.5], [-.23, -.5, -.56, .3], [.2, -.51, -.55, -.3]]; // por dónde se te suben en primera persona: sitio y giro
export class Goblins { // los que ya corren por el suelo y los que van agarrados a alguien
  constructor(scene, fx, audio, station, body, vm) { Object.assign(this, { scene, fx, audio, station, body, vm, l: new Map(), dead: [] }); }
  set(m) { // nace, se agarra o se suelta
    let x = this.l.get(m.n); if (!x) { const g = new Goblin(GOBLIN.h); g.set('run'); this.scene.add(g.o); x = { n: m.n, id: m.id, g, buf: [], p: [...m.p], y: m.y, born: 0, noise: Math.random() * .4, sp: 0 }; this.l.set(m.n, x); } const was = x.on; x.id = m.id; x.on = m.on; x.off = m.off; x.t0 = m.t0; x.mix = 0; x.from = [...x.p]; x.fromY = x.y; if (!m.on) { x.buf = []; x.to = [...m.p]; if (was) x.free = 1; }
    if (m.on) { x.g.set('bite'); this.audio.play('gob_risa', { p: m.p, vol: .9, rate: 1.2, ref: 3 }); } else x.g.set('run'); this.home(x, this.scene); return x;
  }
  home(x, to) { if (x.g.o.parent !== to) { to.add(x.g.o); x.g.o.rotation.set(0, 0, 0); x.g.scale(1); } }
  snap(T, g = []) { for (const [n, a, b, c, y, land] of g) { const x = this.l.get(n); if (x && !x.on) x.buf.push({ T, p: [a, b, c], y, land }); } }
  drop(n, m) { // k: 1, lo han matado: sale despedido y se queda tieso un momento
    const x = this.l.get(n); if (!x) return; this.l.delete(n); this.audio.stop('gob' + n); const p = m?.p || x.p; if (!m) { x.g.dispose(); return; } this.home(x, this.scene); if (m.k) { this.audio.play('gob_ay', { p, vol: 1.1, ref: 5 }); this.fx.blood([p[0], p[1] + .25, p[2]], [0, .5, 0], 34); x.g.set('dead'); const a = Math.random() * 6.3; this.dead.push({ g: x.g, p: [...p], v: [Math.cos(a) * 1.6, 3.4, Math.sin(a) * 1.6], y: x.y, t: 0, spin: 0, floor: x.on ? null : p[1] }); } else { this.audio.play('poof', { p, vol: .4, rate: 1.5, ref: 3 }); for (let i = 0; i < 7; i++) this.fx.part('smoke', [p[0], p[1] + .2, p[2]], [Math.random() - .5, .5, Math.random() - .5], { life: .6, size: .16, grow: .4, op: .5 }); x.g.dispose(); }
  }
  clear() { for (const n of [...this.l.keys()]) this.drop(n); for (const d of this.dead) d.g.dispose(); this.dead = []; }
  on(id) { let n = 0; for (const x of this.l.values()) if (x.on === id) n++; return n; }
  boxes(foe) { const l = []; for (const x of this.l.values()) if (!x.on && foe(x.id)) l.push([x.p[0] - GOBLIN.w, x.p[1], x.p[2] - GOBLIN.w, x.p[0] + GOBLIN.w, x.p[1] + GOBLIN.h + .04, x.p[2] + GOBLIN.w]); return l; }
  update(dt, t, cam) {
    const rt = t - INTERP_MS / 1000; let mine = 0; for (const x of this.l.values()) {
      x.born += dt; x.mix = Math.min(1, x.mix + dt / .14); const g = x.g, k = x.mix * x.mix * (3 - 2 * x.mix); let bite = 0;
      if (x.on) { // el mordisco cierra justo cuando el servidor quita la vida
        const b = this.body(x.on); g.o.visible = !!b; if (!b) continue; bite = ((t - x.t0) / GOBLIN.every % 1 + 1) % 1; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), [ox, oy, oz] = x.off, wx = ox * c + oz * s, wz = -ox * s + oz * c, q = [b.p[0] + wx, b.p[1] + oy * Math.min(1, b.h / 1.6), b.p[2] + wz], y = Math.atan2(wx, wz);
        if (b.me) { const C = CLING[mine++ % CLING.length], hop = 1 - k, lunge = Math.max(0, Math.sin(bite * Math.PI)) * .03; this.home(x, this.vm.scene); g.scale(.72); g.o.position.set(C[0] * (1 + hop * .5) - Math.sign(C[0]) * lunge, C[1] - hop * .4 + Math.sin(g.t * 5) * .006, C[2] + lunge); g.o.rotation.set(-.25, Math.PI + C[3] * 1.5, Math.sign(C[0]) * -.2, 'YXZ'); g.o.visible = this.vm.visible; this.station.light(b.p, g.mat, .95); x.p = q; g.update(dt, { bite }); }
        else { this.home(x, this.scene); x.p = x.from.map((v, i) => v + (q[i] - v) * k); x.y = x.fromY + wrap(y - x.fromY) * k; }
        if ((x.noise -= dt) <= 0) { x.noise = 1.2 + Math.random() * 1.8; this.audio.play(Math.random() < .5 ? 'gob_risa' : 'gob_pelea', { p: x.p, vol: .55, rate: 1.1, ref: 2.5 }); } if (b.me) continue;
      } else {
        g.o.visible = true; const B = x.buf; while (B.length > 2 && B[1].T <= rt) B.shift(); let sp = 0; if (B.length) { const a = B[0], c = B[1] || a, u = c === a ? 0 : Math.max(0, Math.min(1.4, (rt - a.T) / (c.T - a.T))), far = Math.hypot(c.p[0] - a.p[0], c.p[2] - a.p[2]) > 2.5, q = far ? [...c.p] : a.p.map((v, i) => v + (c.p[i] - v) * u); if (c !== a && !far) sp = Math.hypot(c.p[0] - a.p[0], c.p[2] - a.p[2]) / (c.T - a.T); x.air = !c.land; if (x.free) x.free = 0; x.p = k < 1 ? x.from.map((v, i) => v + (q[i] - v) * k) : q; x.y += wrap(a.y + wrap(c.y - a.y) * u - x.y) * Math.min(1, dt * 14); }
        else if (x.to) x.p = x.from.map((v, i) => v + (x.to[i] - v) * k); x.sp += (sp - x.sp) * Math.min(1, dt * 12); g.set(x.air && sp > 5.5 ? 'fly' : x.sp > .5 || x.born < .3 ? 'run' : 'idle');
        if ((x.noise -= dt) <= 0) { x.noise = .7 + Math.random() * .9; this.audio.play('gob_risa', { p: x.p, vol: .9, rate: .95 + x.n % 4 * .07, vary: .1, ref: 4 }); } const st = Math.floor(g.ph / Math.PI); if (x.st !== st && !x.air && x.sp > 1) { x.st = st; this.audio.play('step', { p: x.p, vol: .28, rate: 1.9, vary: .15, ref: 2 }); if (st % 2) this.fx.part('smoke', x.p, [0, .3, 0], { life: .3, size: .07, grow: .2, op: .3 }); }
      }
      g.o.position.set(...x.p); g.o.rotation.set(0, x.y, 0); this.station.light([x.p[0], x.p[1] + .3, x.p[2]], g.mat, 1); g.update(dt, { speed: x.sp, bite });
    }
    this.dead = this.dead.filter(d => { d.t += dt; if (d.t > 3.2) { d.g.dispose(); return false; } if (!d.rest) { d.v[1] -= 12 * dt; const l = Math.hypot(...d.v) * dt, h = l > 1e-5 && rayWorld([d.p[0], d.p[1] + .12, d.p[2]], d.v.map(v => v * dt / l), l + .1); if (h) { if (h.a === 1 && d.v[1] < 0) { d.rest = true; } else { d.v[0] *= -.3; d.v[2] *= -.3; } } else d.p = d.p.map((v, i) => v + d.v[i] * dt); d.spin = Math.min(Math.PI / 2, d.spin + dt * 5); } else d.spin += (Math.PI / 2 - d.spin) * Math.min(1, dt * 14); const o = d.g.o; o.position.set(d.p[0], d.p[1] + .06 - Math.max(0, d.t - 2.6) * .3, d.p[2]); o.rotation.set(d.spin, d.y, 0, 'YXZ'); d.g.scale(1); this.station.light([d.p[0], d.p[1] + .3, d.p[2]], d.g.mat, 1); d.g.update(dt); return true; });
  }
}
