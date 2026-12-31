// Los cepos que se ven en el suelo: se abren al ponerlos, se cierran de golpe al pisarlos y tiemblan mientras sujetan a alguien.
import * as THREE from 'three'; import { TRAP } from '/shared/config.js'; import { trapBox } from '/shared/physics.js'; import { Gun } from './models.js'; import { dynamic } from './psx.js'; import * as TX from './textures.js';
const sat = v => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a), SHUT = 1.36, SIZE = 1.25; let glow = null;
export class Traps { // l: número → { n, id: de quién es, p, y, at, shut, g, h: marca verde de los tuyos }
  constructor(scene, fx, audio, station, ours) { Object.assign(this, { scene, fx, audio, station, ours /* si es tuyo o de tu equipo */, l: new Map() }); }
  set(m) {
    this.drop(m.n); const g = new Gun('trampa'), x = { ...m, g, a: SHUT, t: 9, h: null }; g.o.position.set(...m.p); g.o.rotation.y = m.y; g.o.scale.setScalar(SIZE); this.scene.add(g.o); this.l.set(m.n, x);
    if (this.ours(m.id)) { x.h = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), dynamic(glow ??= TX.glow(), { add: true, flat: true })); x.h.material.uniforms.uAmb.value.set(.12, .6, .24); x.h.position.set(m.p[0], m.p[1] + .1, m.p[2]); this.scene.add(x.h); } return x;
  }
  bite(m) { const x = this.l.get(m.n); if (!x) return; x.shut = true; x.t = 0; const p = [x.p[0], x.p[1] + .22, x.p[2]]; this.audio.play('cepo', { p, vol: 1.3, ref: 6, wet: .3 }); this.fx.blood(p, [0, .6, 0], 26); for (let i = 0; i < 8; i++) this.fx.part('spark', p, [rnd(-3, 3), rnd(1, 4), rnd(-3, 3)], { life: rnd(.12, .35), size: .09, g: 9 }); }
  drop(n, broken) {
    const x = this.l.get(n); if (!x) return; this.l.delete(n); if (broken) { const p = [x.p[0], x.p[1] + .1, x.p[2]]; this.audio.play('clatter', { p, vol: .8, rate: 1.1, ref: 4 }); for (let i = 0; i < 14; i++) this.fx.part('spark', p, [rnd(-4, 4), rnd(1, 5), rnd(-4, 4)], { life: rnd(.15, .45), size: .1, g: 10 }); for (let i = 0; i < 4; i++) this.fx.part('smoke', p, [rnd(-.6, .6), rnd(.2, .7), rnd(-.6, .6)], { life: .6, size: .2, grow: .5, op: .5 }); }
    this.scene.remove(x.g.o); x.g.dispose(); if (x.h) { this.scene.remove(x.h); x.h.material.dispose(); x.h.geometry.dispose(); }
  }
  clear() { for (const n of [...this.l.keys()]) this.drop(n); }
  load(l = []) { this.clear(); for (const m of l) this.set(m); }
  boxes() { return [...this.l.values()].map(trapBox); }
  update(dt, t, cam) {
    for (const x of this.l.values()) {
      x.t += dt; if (x.shut) { const k = sat(x.t / .05); x.a = x.t > 8 ? SHUT : SHUT * k - .16 * Math.sin(Math.min(1, x.t / .22) * Math.PI) * (k === 1 ? 1 : 0); } else x.a = SHUT * (1 - sat(1 - (x.at - t - .1) / (TRAP.arm - .2)) ** 2); // se va abriendo hasta que está armado
      const s = x.shut && x.t < TRAP.hold ? .03 * Math.sin(x.t * 47) * (Math.sin(x.t * 5) > .2 ? 1 : .15) : 0, S = { parts: { quijadaA: [0, 0, 0, x.a + s, 0, 0], quijadaB: [0, 0, 0, -x.a + s, 0, 0], plato: [0, x.shut ? -.014 : 0, 0, 0, 0, 0] }, gone: new Set() }; x.g.o.rotation.z = s * .8; x.g.update(dt, 0, 1, S); this.station.light([x.p[0], x.p[1] + .15, x.p[2]], x.g.mat, 1.35);
      if (x.h) { x.h.visible = !x.shut; x.h.quaternion.copy(cam.quaternion); x.h.material.uniforms.uOpacity.value = t < x.at ? .15 : .32 + .1 * Math.sin(t * 3 + x.n); }
    }
  }
}
