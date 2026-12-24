// Armas por el suelo, cohetes y armas en el aire, y minas puestas.
import * as THREE from 'three'; import { FLOOR, WEAPONS } from '/shared/config.js'; import { flyAt, rayWorld } from '/shared/physics.js'; import { Gun } from './models.js'; import { dynamic } from './psx.js'; import * as TX from './textures.js';
const V = (...a) => new THREE.Vector3(...a), UP = V(0, 1, 0), clearAll = s => { for (const n of [...s.l.keys()]) s.drop(n); };
let glow = null; const halo = (c, size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), dynamic(glow ??= TX.glow(), { add: true, flat: true })); m.material.uniforms.uAmb.value.set(...c); return m; }, mats = g => [g.mat, ...g.extra];

export class Floor { // l: número → { w, p, m (munición), two }
  constructor(scene) { this.scene = scene; this.l = new Map(); }
  set({ n, w, p, m, two }) {
    this.drop(n); const g = new Gun(WEAPONS[w].id), o = new THREE.Group(), turn = new THREE.Group(), h = halo([.3, .5, .62], 1.7); g.o.position.copy(g.mid).negate(); turn.add(g.o); let g2 = null; if (two) { g2 = new Gun(WEAPONS[w].id); g2.o.position.copy(g2.mid).negate(); g2.o.position.x += .12; g.o.position.x -= .12; turn.add(g2.o); }
    turn.scale.setScalar(w === 8 || w === 7 || w === 12 ? 1.05 : w === 3 || w === 9 ? 1.7 : 1.25); o.add(turn, h); o.position.set(...p); this.scene.add(o); this.l.set(n, { n, w, p, m, two, g, g2, o, turn, h });
  }
  drop(n) { const x = this.l.get(n); if (!x) return; this.l.delete(n); this.scene.remove(x.o); x.g.dispose(); x.g2?.dispose(); x.h.material.dispose(); x.h.geometry.dispose(); }
  clear() { clearAll(this); }
  reset(list = []) { this.clear(); for (const [n, w, p, m, two] of list) this.set({ n, w, p, m, two }); }
  // la más cercana al alcance de la mano que no se recoge sola
  near(p, own) { let b = null, d = FLOOR.reach; for (const x of this.l.values()) { const q = Math.hypot(x.p[0] - p[0], x.p[2] - p[2]); if (x.w !== own && q < d && Math.abs(x.p[1] - p[1]) < 1.4) { d = q; b = x; } } return b; }
  update(dt, t, cam, station) { for (const x of this.l.values()) { const y = .55 + Math.sin(t * 2.2 + x.n) * .06; x.turn.rotation.set(.18, t * 1.3 + x.n, x.w === 8 || x.w === 14 ? .9 : .1, 'YXZ'); x.turn.position.y = x.h.position.y = y; x.h.quaternion.copy(cam.quaternion); x.h.material.uniforms.uOpacity.value = .42 + .12 * Math.sin(t * 3.4 + x.n); for (const g of [x.g, x.g2]) if (g) { g.update(dt); for (const m of mats(g)) station.light(x.p, m, 1.5); } } }
}

export class Flights { // la posición sale de la misma fórmula que en el servidor
  constructor(scene, fx, audio, station, bodies) { Object.assign(this, { scene, fx, audio, station, bodies, l: new Map(), stuck: [] }); }
  set(m, from) { // from: de dónde parece salir (la boca del arma)
    const g = new Gun({ rocket: 'shell', gra: 'gra', virote: 'virote' }[m.k] || WEAPONS[m.w].id), h = m.k === 'rocket' ? halo([1.3, .7, .25], .9) : null; this.scene.add(g.o); if (h) this.scene.add(h); this.l.set(m.n, { ...m, gun: g, h, at: [...m.p], off: from ? from.map((v, i) => v - m.p[i]) : [0, 0, 0], puff: 0 });
  }
  drop(n, land) {
    const x = this.l.get(n); if (!x) return; this.l.delete(n); if (x.h) { this.scene.remove(x.h); x.h.material.dispose(); x.h.geometry.dispose(); } this.audio.stop('fly' + n);
    if (land && x.k === 'virote' && !land.hit && land.v) { const o = x.gun.o, v = land.v; o.position.set(...land.p.map((q, i) => q - v[i] * .12)); o.lookAt(...land.p.map((q, i) => q - v[i])); this.stuck.push({ gun: x.gun, t: 9 }); if (this.stuck.length > 14) this.stuck[0].t = 0; return; } // se queda clavado un rato
    if (land?.e && this.bodies) { const v = land.v || [0, 0, 0], g = x.gun; this.bodies.toss(g.o, mats(g), land.p, [-v[0] * 2.4 + Math.random() - .5, 2.4, -v[2] * 2.4 + Math.random() - .5], new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, Math.PI / 2, 'YXZ')), () => g.dispose()); } else { this.scene.remove(x.gun.o); x.gun.dispose(); }
  }
  clear() { clearAll(this); for (const s of this.stuck) s.t = 0; this.fade(0); }
  fade(dt) { this.stuck = this.stuck.filter(s => { if ((s.t -= dt) > 0) return true; this.scene.remove(s.gun.o); s.gun.dispose(); return false; }); }
  update(dt, t, cam) {
    this.fade(dt); for (const [n, x] of this.l) {
      const e = t - x.t0, p = flyAt(x, t); if (e > 7) { this.drop(n); continue; } const d = p.map((v, i) => v - x.at[i]), l = Math.hypot(...d); if (l > 1e-4 && !x.stop && rayWorld(x.at, d.map(v => v / l), l, null, x.k === 'gun')) x.stop = true; if (!x.stop) x.at = p; // choca: espera a que lo confirme el servidor
      const k = Math.max(0, 1 - Math.max(0, e) / .18), q = x.at.map((v, i) => v + x.off[i] * k), o = x.gun.o; o.position.set(...q); x.gun.update(dt); for (const m of mats(x.gun)) this.station.light(x.at, m, 1.4);
      if (x.k === 'rocket') { o.lookAt(q[0] - x.v[0], q[1] - x.v[1], q[2] - x.v[2]); o.rotateZ(e * 9); x.h.position.set(q[0], q[1], q[2]); x.h.quaternion.copy(cam.quaternion); x.h.scale.setScalar(.8 + Math.random() * .5); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .022; const s = x.v.map(v => v / Math.hypot(...x.v)), b = q.map((v, i) => v - s[i] * .3); this.fx.part('smoke', b, [Math.random() * .4 - .2, .25, Math.random() * .4 - .2], { life: .9, size: .16, grow: .6, op: .55 }); this.fx.part('spark', b, s.map(v => -v * 3), { life: .12, size: .3, grow: -.4 }); } this.audio.loop('fly' + n, 'rocket_fly', { p: q, vol: 1, ref: 4, roll: 1.3 }); }
      else if (x.k === 'virote') { const vy = x.v[1] - x.g * Math.max(0, e); if (!x.stop) o.lookAt(q[0] - x.v[0], q[1] - vy, q[2] - x.v[2]); }
      else if (x.k === 'gra') { o.rotation.set(e * -9, e * 4, 0); if ((x.puff -= dt) <= 0 && !x.stop) { x.puff = .035; this.fx.part('smoke', q, [0, .2, 0], { life: .5, size: .08, grow: .3, op: .45 }); } }
      else { o.quaternion.setFromAxisAngle(UP, Math.atan2(-x.v[0], -x.v[2])); o.rotateX(-e * 17); }
    }
  }
}

export class Mines {
  constructor(scene, fx, station) { Object.assign(this, { scene, fx, station, l: new Map() }); }
  set(m, mine) { const g = new Gun('mina'), n = [0, 0, 0]; n[m.a] = m.s; g.o.position.set(...m.p.map((v, i) => v + n[i] * .02)); g.o.quaternion.setFromUnitVectors(UP, V(...n)); const h = halo(mine ? [.15, .8, .3] : [1.1, .16, .08], .5); h.position.set(...m.p.map((v, i) => v + n[i] * .09)); if (mine) for (const k of g.glows) k.base = [.25, 1.2, .4]; this.scene.add(g.o, h); this.l.set(m.n, { ...m, g, h }); }
  drop(n) { const x = this.l.get(n); if (!x) return; this.l.delete(n); this.scene.remove(x.g.o, x.h); x.g.dispose(); x.h.material.dispose(); x.h.geometry.dispose(); }
  clear() { clearAll(this); }
  update(dt, t, cam) { for (const x of this.l.values()) { x.g.update(dt); const on = t >= x.at; x.h.quaternion.copy(cam.quaternion); x.h.visible = on ? x.g.time % .9 < .16 : (t * 9) % 1 < .5; for (const m of mats(x.g)) this.station.light(x.g.o.position.toArray(), m, 1.35); } }
}
