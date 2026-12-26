// Bidones que explotan, dinamita encendida, objeto especial y corona.
import * as THREE from 'three'; import { BARREL, MOVE } from '/shared/config.js'; import { BARRELS, POWER_SPOTS, barrelBox } from '/shared/map.js'; import { stepToss, STEP } from '/shared/physics.js'; import { dynamic } from './psx.js'; import * as TX from './textures.js';
const cyl = (r, h, n, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open), at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
let T = null; const maps = () => T ??= { fuel: TX.fuel(), stick: TX.stick(), dark: TX.plain('#2a2620'), glow: TX.glow(), beam: TX.beam(), gold: TX.gem('#d9a520', '#f6d765'), furia: TX.gem('#8f160d', '#ff4a26'), turbo: TX.gem('#0f6d8a', '#35d8ff'), fantasma: TX.gem('#5b5a80', '#d9d6ff') };
export const TINT = { furia: [1.2, .3, .12], turbo: [.2, .85, 1.1], fantasma: [.75, .72, 1.1] };

export function crown() {
  const g = new THREE.CylinderGeometry(.125, .11, .1, 10, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && i % 2) p.setY(i, -.012); const mat = dynamic(maps().gold, { side: THREE.DoubleSide }), m = new THREE.Mesh(g, mat); g.translate(0, .04, 0); m.frustumCulled = false; m.userData.mat = mat; return m;
}
const red = g => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setY(i, .1 + t.getY(i) * .12); return g; }; // los aros, solo del rojo liso de la chapa: con la textura entera aplastada en 3 cm salían motas
// Ninguna tapa del bidón se repite: dos caras a la misma altura parpadean
export class Barrels {
  constructor(scene) {
    const t = maps(), body = cyl(BARREL.r - .02, BARREL.h, 10, BARREL.r - .02, true), ring = red(cyl(BARREL.r, .035, 10)), rim = red(cyl(BARREL.r, .035, 10, BARREL.r, true)), top = new THREE.CircleGeometry(BARREL.r, 10, Math.PI / 2).rotateX(-Math.PI / 2);
    this.scene = scene; this.l = []; this.make = () => BARRELS.map((p, i) => { const o = new THREE.Group(), a = dynamic(t.fuel), b = dynamic(t.dark); o.add(at(new THREE.Mesh(body, a), 0, BARREL.h / 2, 0), at(new THREE.Mesh(top, b), 0, BARREL.h + .0025, 0)); for (const y of [.02, .31, .62, BARREL.h - .015]) o.add(at(new THREE.Mesh(y > .8 ? rim : ring, a), 0, y, 0)); o.position.set(...p); o.rotation.y = i * 1.7; scene.add(o); return { o, p, mats: [a, b], on: true, box: barrelBox(p) }; }); this.load();
  }
  load() { for (const b of this.l) { this.scene.remove(b.o); for (const m of b.mats) m.dispose(); } this.l = this.make(); }
  set(i, on) { const b = this.l[i]; if (b) { b.on = on; b.o.visible = on; } }
  reset(off = []) { this.l.forEach((_, i) => this.set(i, !off.includes(i))); }
  boxes() { return this.l.map(b => b.on ? b.box : null); }
  // aparta a quien camina contra un bidón
  block(body, blocked) { for (const b of this.l) { if (!b.on || body.p[1] > b.p[1] + BARREL.h - .05 || body.p[1] + (body.h || MOVE.h) < b.p[1]) continue; const x = body.p[0] - b.p[0], z = body.p[2] - b.p[2], d = Math.hypot(x, z), m = BARREL.r + MOVE.hw - .06; if (d >= m || d < .01) continue; const q = [b.p[0] + x / d * m, body.p[1], b.p[2] + z / d * m]; if (!blocked(q[0], q[1] + .01, q[2])) { body.p[0] = q[0]; body.p[2] = q[2]; } } }
  update(station) { for (const b of this.l) if (b.on) for (const m of b.mats) station.light(b.p, m, 1.25); }
}
export class Dynamites {
  constructor(scene, fx, audio, station) { Object.assign(this, { scene, fx, audio, station, l: new Map() }); const t = maps(); this.geo = [cyl(.03, .25, 6), cyl(.062, .035, 8), new THREE.PlaneGeometry(1, 1)]; this.t = t; }
  set(m) {
    let d = this.l.get(m.n); if (!d) { const mat = dynamic(this.t.stick), dark = dynamic(this.t.dark), o = new THREE.Group(), g = new THREE.Group(); for (const [x, z] of [[-.031, .018], [.031, .018], [0, -.036]]) g.add(at(new THREE.Mesh(this.geo[0], mat), x, 0, z)); g.add(at(new THREE.Mesh(this.geo[1], dark), 0, 0, 0)); const halo = new THREE.Mesh(this.geo[2], dynamic(this.t.glow, { add: true, flat: true })); halo.material.uniforms.uAmb.value.set(1.2, .35, .1); o.add(g, halo); this.scene.add(o); d = { o, g, halo, mats: [mat, dark], spark: 0 }; this.l.set(m.n, d); }
    d.b = { p: [...m.p], v: [...m.v], n: m.s || 0 }; d.t0 = m.t0; d.boom = m.boom; d.id = m.id; return d;
  }
  drop(n) { const d = this.l.get(n); if (!d) return; this.l.delete(n); this.scene.remove(d.o); for (const m of [...d.mats, d.halo.material]) m.dispose(); this.audio.stop('fuse' + n); }
  clear() { for (const n of [...this.l.keys()]) this.drop(n); }
  update(dt, t, g, cam) {
    for (const [n, d] of this.l) { if (t > d.boom + 1.5) { this.drop(n); continue; } let k = 0; while (d.t0 + (d.b.n + 1) * STEP <= Math.min(t, d.boom) && k++ < 300) { d.b.gates = this.gates; stepToss(d.b, g); } if (d.b.tp) { d.b.tp = null; this.audio.play('cruce', { p: d.b.p, vol: .4, rate: 1.3 }); } if (d.b.hit) { this.audio.play('dry', { p: d.b.p, vol: Math.min(.8, d.b.hit * .09), rate: .6, vary: .2, ref: 3 }); d.b.hit = 0; }
      const p = d.b.p, left = d.boom - t, sp = Math.hypot(...d.b.v); d.o.position.set(...p); if (d.b.rest) { d.g.rotation.x += (Math.PI / 2 - d.g.rotation.x) * Math.min(1, dt * 14); } else { d.g.rotation.x = (d.g.rotation.x + dt * sp * 1.1) % (Math.PI * 2); d.g.rotation.y += dt * 2; }
      const tip = new THREE.Vector3(0, .17, 0).applyEuler(d.g.rotation).add(d.o.position); if ((d.spark -= dt) <= 0) { d.spark = .035; this.fx.part('spark', tip.toArray(), [Math.random() * 1.6 - .8, 1 + Math.random(), Math.random() * 1.6 - .8], { life: .16, size: .1, g: 6 }); if (Math.random() < .3) this.fx.part('smoke', tip.toArray(), [0, .5, 0], { life: .6, size: .07, grow: .25, op: .4 }); }
      const pulse = .5 + .5 * Math.sin(t * (left < .8 ? 40 : 16)); d.halo.quaternion.copy(cam.quaternion); d.halo.scale.setScalar(.5 + pulse * .5); for (const m of d.mats) this.station.light(p, m, 1.5); this.audio.loop('fuse' + n, 'fuse', { p, vol: .55, ref: 2.4, roll: 1.3, rate: 1 + Math.max(0, .8 - left) * .5 }); }
  }
}
export class Power {
  constructor(scene) { const t = maps(); this.o = new THREE.Group(); this.m = {}; for (const k of Object.keys(TINT)) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.24), dynamic(t[k])); this.m[k] = m; this.o.add(m); } this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), dynamic(t.glow, { add: true, flat: true })); this.beam = new THREE.Mesh(new THREE.PlaneGeometry(.9, 3.6), dynamic(t.beam, { add: true, flat: true })); this.beam.position.y = 1.8; this.o.add(this.halo, this.beam); this.o.visible = false; scene.add(this.o); }
  set(i, k) { this.at = i >= 0 ? POWER_SPOTS[i] : null; this.o.visible = !!this.at; if (!this.at) return; this.o.position.set(...this.at); for (const [n, m] of Object.entries(this.m)) m.visible = n === k; this.k = k; for (const h of [this.halo, this.beam]) h.material.uniforms.uAmb.value.set(...TINT[k]); }
  update(t, cam, station) { if (!this.at) return; const m = this.m[this.k]; m.rotation.y = t * 2.4; m.position.y = this.halo.position.y = .85 + Math.sin(t * 2.6) * .1; this.halo.quaternion.copy(cam.quaternion); this.halo.material.uniforms.uOpacity.value = .55 + .2 * Math.sin(t * 5); this.beam.rotation.y = Math.atan2(cam.position.x - this.at[0], cam.position.z - this.at[2]); this.beam.material.uniforms.uOpacity.value = .4; station.light(this.at, m.material, 1.6); }
}
