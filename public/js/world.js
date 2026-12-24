// Los mapas ya construidos y el ambiente de cada uno: niebla, color, eco y apagones.
import { U } from './psx.js'; import { buildStation } from './station.js'; import { buildOffice } from './office.js';
const BUILD = { metro: buildStation, oficina: buildOffice };
const LOOK = {
  metro: { fog: [.035, .055, .038], far: [10, 78], tint: [.94, 1.04, .81], lift: [.008, .017, .01], back: [.02, .031, .024], amb: 'ambience', ambVol: .42, echo: .85, buzz: .16 },
  oficina: { fog: [.085, .08, .07], far: [9, 48], tint: [1, 1, .96], lift: [.008, .01, .011], back: [.27, .255, .23], amb: 'office', ambVol: .5, echo: .3, buzz: .07 },
};
const NIGHT = [.05, .055, .08]; // lo que queda de luz en un apagón
export class World {
  constructor(scene, screen) { this.scene = scene; this.screen = screen; this.w = {}; this.on = 1; this.buzz = 1; }
  build(id) { this.w[id] ??= BUILD[id](this.scene); this.w[id].group.visible = false; }
  use(id) { for (const [k, w] of Object.entries(this.w)) w.group.visible = k === id; this.cur = this.w[id]; const L = this.look = LOOK[id], u = this.screen.u; U.uFogR.value.set(...L.far); u.tint.value.set(...L.tint); u.lift.value.set(...L.lift); this.on = this.want = 1; this.dim(); }
  dim() { const k = this.on, [r, g, b] = NIGHT.map(v => v + (1 - v) * k), f = .22 + .78 * k; U.uDim.value.set(r, g, b); U.uFog.value.set(...this.look.fog).multiplyScalar(f); const c = this.look.back; this.screen.back.setRGB(c[0] * r, c[1] * g, c[2] * b); }
  // dark: 0 con luz, 1 a oscuras y 2 cuando está a punto de irse o acaba de volver (parpadea)
  power(dark, dt, cam) {
    if (dark === 2) { if ((this.next = (this.next || 0) - dt) <= 0) { this.next = .04 + Math.random() * .12; this.want = Math.random() < .5 ? 1 : .15; } } else this.want = dark ? 0 : 1; this.on += (this.want - this.on) * Math.min(1, dt * (dark === 1 ? 26 : 34)); if (Math.abs(this.want - this.on) < .004) this.on = this.want; this.dim();
    const k = 1 - this.on; if (k > .02 && cam) { const p = cam.position, e = cam.matrixWorld.elements; U.uPL.value[1].set(p.x - e[8] * 1.6, p.y - .15, p.z - e[10] * 1.6, 7.5); U.uPC.value[1].set(.5, .47, .38).multiplyScalar(k); } // linterna de cada cual
  }
  get tubes() { return this.cur.tubes; } light(...a) { this.cur.light(...a); } update(cam) { this.cur.update(cam); }
}
