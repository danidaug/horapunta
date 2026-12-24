// El metro (faros, ventanas encendidas, viento) y los objetos que se recogen.
import * as THREE from 'three'; import { TRAIN, trainSpan } from '/shared/config.js'; import { G, ITEMS } from '/shared/map.js'; import { dynamic, tex, U } from './psx.js'; import { Builder } from './bake.js'; import * as TX from './textures.js';
export function geometry(g) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(g.t, 2)); o.setIndex(g.i); return o; }
export class Train {
  constructor(scene) {
    this.o = new THREE.Group(); this.o.visible = false; scene.add(this.o); const T = TX.surfaces(), B = new Builder(), w = 1.42, y0 = -.72, y1 = 2.2, one = { uv: [0, 0, 1, 1], step: 1.6 }, L = TRAIN.carLen;
    for (let c = 0; c < TRAIN.cars; c++) {
      const b = -c * (L + TRAIN.gap), a = b - L; for (const [s, x] of [[1, w], [-1, -w]]) { B.wx('side', x, a, b, y0, y1, s, one); B.wx('win', x + s * .012, a, b, y0, y1, s, one); }
      B.quad('roof', [w, y1, b], [0, 0, -L], [-.34, .34, 0], { size: [2, 2] }); B.quad('roof', [-w, y1, a], [0, 0, L], [.34, .34, 0], { size: [2, 2] }); B.floor('roof', -w + .34, w - .34, a, b, y1 + .34, { size: [2, 2] }); for (const z of [-3, -8, -12]) B.box('roof', -.6, y1 + .3, b + z - .8, .6, y1 + .46, b + z + .8, {}, 'd'); B.ceil('dark', -w, w, a, b, y0);
      for (const z of [b - 2.4, a + 2.4]) { B.box('dark', -1.1, G.pit + .22, z - 1.15, 1.1, y0, z + 1.15, {}, 'ud'); for (const k of [-.75, .75]) for (const x of [-.72, .72]) B.pipe('roof', [x - .06, G.pit + .58, z + k], [x + .06, G.pit + .58, z + k], .36, {}, 8); }
      const end = (z, s, key) => { B.wz(key, z, -w, w, y0 - .1, y1, s, one); B.quad(key === 'front' ? 'roof' : 'dark', s > 0 ? [-w, y1, z] : [w, y1, z], [s * 2 * w, 0, 0], [-s * 0, .34, 0], {}); }; end(b, 1, c === 0 ? 'front' : 'dark'); end(a, -1, c === TRAIN.cars - 1 ? 'front' : 'dark'); if (c) B.box('dark', -.7, y0 + .2, b, .7, y1 - .1, b + TRAIN.gap, {}, 'ns');
    }
    const mats = { side: dynamic(TX.trainSide()), win: dynamic(TX.trainWin(), { add: true, flat: true, offset: 1 }), roof: dynamic(T.metal), dark: dynamic(T.dark), front: dynamic(TX.trainFront()) };
    for (const [k, m] of Object.entries(mats)) { const u = m.uniforms; if (k === 'win') u.uAmb.value.set(.72, .7, .6); else { u.uAmb.value.set(.42, .44, .33); u.uDirC.value.set(.4, .42, .3); u.uDir.value.set(-.5, .85, .1).normalize(); } const mesh = new THREE.Mesh(geometry(B.g.get(k)), m); mesh.frustumCulled = false; this.o.add(mesh); }
    const gt = TX.glow(); this.halos = [-1.05, 1.05].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), dynamic(gt, { add: true, flat: true })); m.position.set(x, .05, .35); m.material.uniforms.uAmb.value.set(1.2, 1.1, .8); m.frustumCulled = false; this.o.add(m); return m; }); this.tail = [-1.05, 1.05].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), dynamic(gt, { add: true, flat: true })); m.position.set(x, .05, -TRAIN.length - .3); m.material.uniforms.uAmb.value.set(1.3, .15, .08); m.frustumCulled = false; this.o.add(m); return m; });
  }
  // Devuelve la intensidad (0..1) con la que se siente desde p
  update(train, t, p, cam) {
    const s = trainSpan(train, t), H = U.uPL.value[1], Hc = U.uPC.value[1], W = U.uPL.value[2], Wc = U.uPC.value[2]; Hc.set(0, 0, 0); Wc.set(0, 0, 0);
    this.span = s; this.o.visible = !!s; if (!s) { // el resplandor de los faros llega antes que el tren
      if (train) { const e = t - train.t0; if (e < 0 && e > -2.6) { const k = 1 + e / 2.6; H.set(7.3, .8, -train.dir * (46 + (1 - k) * 12), 34); Hc.set(1.2, 1.1, .75).multiplyScalar(k * .8); } } return 0; }
    const shake = Math.sin(t * 47) * .012; this.o.position.set((TRAIN.x0 + TRAIN.x1) / 2 + shake, Math.abs(Math.sin(t * 31)) * .012, s.front); this.o.rotation.y = s.dir > 0 ? 0 : Math.PI; for (const h of [...this.halos, ...this.tail]) h.quaternion.copy(cam.quaternion).premultiply(this.o.quaternion.clone().invert());
    H.set(7.3, .9, s.front + s.dir * 3, 30); Hc.set(1.2, 1.1, .75); const z = Math.max(s.z0, Math.min(s.z1, p[2])), beat = .62 + .38 * Math.sin((s.front - p[2]) * 2.1); W.set(5.6, 1.5, z, 8.5); Wc.set(.62, .56, .32).multiplyScalar(beat);
    const d = Math.hypot(z - p[2], (7.3 - p[0]) * .6); return Math.max(0, 1 - d / 34);
  }
}
export class Items {
  constructor(scene) {
    const med = tex(paint(g => { g.fillStyle = '#d9d4c0'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#b3211a'; g.fillRect(12, 5, 8, 22); g.fillRect(5, 12, 22, 8); g.strokeStyle = '#77725f'; g.strokeRect(.5, .5, 31, 31); })), ammo = tex(paint(g => { g.fillStyle = '#566042'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#c9a63a'; for (let i = 0; i < 4; i++) { g.fillRect(6 + i * 6, 9, 3, 10); g.fillStyle = '#d97b3a'; g.fillRect(6 + i * 6, 6, 3, 3); g.fillStyle = '#c9a63a'; } g.fillStyle = '#e8dfc2'; g.fillRect(4, 22, 24, 5); g.strokeStyle = '#2c3322'; g.strokeRect(.5, .5, 31, 31); }));
    this.scene = scene; this.l = []; const box = new THREE.BoxGeometry(.42, .3, .3), box2 = new THREE.BoxGeometry(.44, .26, .28), gt = TX.glow(); this.make = () => ITEMS.map(([type, x, y, z]) => { const o = new THREE.Group(), mat = dynamic(type === 'med' ? med : ammo), m = new THREE.Mesh(type === 'med' ? box : box2, mat), h = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), dynamic(gt, { add: true, flat: true })); h.material.uniforms.uAmb.value.set(...(type === 'med' ? [.75, .28, .22] : [.6, .52, .16])); h.material.uniforms.uOpacity.value = .4; o.add(m, h); o.position.set(x, y, z); scene.add(o); return { type, o, m, h, mat, p: [x, y, z], on: true }; }); this.load();
  }
  load() { for (const x of this.l) { this.scene.remove(x.o); x.mat.dispose(); x.h.material.dispose(); } this.l = this.make(); } // los del mapa actual
  set(i, on) { if (this.l[i]) this.l[i].on = on; }
  reset(off = []) { this.l.forEach((x, i) => x.on = !off.includes(i)); }
  update(t, cam, station) { this.l.forEach((x, i) => { x.o.visible = x.on; if (!x.on) return; x.m.rotation.y = t * 1.5 + i; x.m.position.y = .42 + Math.sin(t * 2.2 + i) * .06; x.h.position.y = .42; x.h.quaternion.copy(cam.quaternion); station.light(x.p, x.mat, 1.25); }); }
}
function paint(f) { const c = document.createElement('canvas'); c.width = c.height = 32; f(c.getContext('2d')); return c; }
