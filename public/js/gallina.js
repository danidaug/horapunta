// En lo que te convierte el bastón mágico: una gallina hecha con cuatro formas, que anda, picotea y aletea.
import * as THREE from 'three'; import { dynamic } from './psx.js'; import * as TX from './textures.js';
let T = null; const maps = () => T ??= Object.fromEntries(Object.entries({ white: '#efe6d2', wing: '#cdbf9f', red: '#c4231b', beak: '#e09a24', eye: '#15110d' }).map(([k, c]) => [k, TX.plain(c)]));
const ball = (x, y, z, n = 8) => new THREE.SphereGeometry(1, n, Math.max(5, n - 2)).scale(x, y, z);
export class Hen {
  constructor() {
    this.o = new THREE.Group(); this.mats = []; this.phase = Math.random() * 6; this.t = Math.random() * 9; this.flap = 0; this.peck = 0; const M = {}; for (const [k, t] of Object.entries(maps())) this.mats.push(M[k] = dynamic(t, { side: THREE.DoubleSide })); this.mat = M.white;
    const add = (to, g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, M[m]); q.position.set(x, y, z); q.frustumCulled = false; to.add(q); return q; }, group = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    const b = this.body = group(this.o, 0, .34, 0); add(b, ball(.165, .155, .225), 'white'); add(b, ball(.12, .12, .11), 'white', 0, .04, -.14);
    for (let i = -1; i < 2; i++) { const q = add(b, new THREE.ConeGeometry(.055, .24, 4).scale(1, 1, .4), i ? 'wing' : 'white', i * .05, .15, .23); q.rotation.set(.75, 0, i * -.35); }
    this.wings = [-1, 1].map(s => { const g = group(b, s * .15, .06, -.03); add(g, ball(.03, .1, .15), 'wing', s * .015, -.05, .03); g.userData.s = s; return g; });
    const n = this.neck = group(b, 0, .1, -.17); const k = add(n, new THREE.CylinderGeometry(.05, .085, .2, 7), 'white', 0, .08, -.02); k.rotation.x = -.2; const h = this.head = group(n, 0, .2, -.045); add(h, ball(.066, .07, .075), 'white'); const pk = add(h, new THREE.ConeGeometry(.026, .085, 5), 'beak', 0, -.005, -.1); pk.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) add(h, ball(.013, .03 - Math.abs(i - 1) * .007, .022, 6), 'red', 0, .078 - Math.abs(i - 1) * .008, -.03 + i * .032); add(h, ball(.012, .028, .014, 6), 'red', 0, -.055, -.075); for (const s of [-1, 1]) add(h, ball(.012, .013, .013, 6), 'eye', s * .06, .015, -.03);
    this.legs = [-1, 1].map(s => { const g = group(this.o, s * .07, .23, .01); add(g, new THREE.BoxGeometry(.018, .22, .018), 'beak', 0, -.11, 0); add(g, new THREE.BoxGeometry(.075, .012, .1), 'beak', 0, -.222, -.025); return g; });
  }
  light(station, p) { station.light([p[0], p[1] - .6, p[2]], this.mat, 1.45); for (const m of this.mats) if (m !== this.mat) for (const k of ['uAmb', 'uDir', 'uDirC']) m.uniforms[k].value.copy(this.mat.uniforms[k].value); }
  update(dt, { speed = 0, air, yaw = 0, pitch = 0 }) {
    this.t += dt; this.phase += dt * (3 + speed * 4.2) * Math.min(1, speed); this.flap += ((air ? 1 : 0) - this.flap) * Math.min(1, dt * 14); const mv = Math.min(1, speed / 2), w = Math.sin(this.phase), idle = speed < .4 && !air && this.t % 3.4 < .9; this.peck += ((idle ? 1 : 0) - this.peck) * Math.min(1, dt * 10);
    this.o.rotation.y = yaw; this.body.position.y = .34 + Math.abs(w) * .025 * mv; this.body.rotation.set(-this.flap * .25 - this.peck * .45 - mv * .06, 0, w * .09 * mv); this.neck.position.z = -.17 - Math.max(0, Math.sin(this.phase * 2)) * .05 * mv; this.neck.rotation.x = this.peck * -(.9 + .5 * Math.sin(this.t * 17)) + pitch * .25; this.head.rotation.x = this.peck * -.3 + pitch * .3;
    const f = this.flap * (.9 + .95 * Math.sin(this.t * 42)); for (const g of this.wings) g.rotation.z = g.userData.s * (.08 + f); this.legs.forEach((g, i) => { g.rotation.x = Math.sin(this.phase + i * Math.PI) * .75 * mv * (1 - this.flap) + this.flap * .7; });
  }
  dispose() { this.o.removeFromParent(); this.o.traverse(q => q.geometry?.dispose()); for (const m of this.mats) m.dispose(); }
}
