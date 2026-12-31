// Los mapas, que se construyen la primera vez que se usan, y el ambiente de cada uno: niebla, color, eco y apagones.
import { U } from './psx.js'; import { buildStation } from './station.js'; import { buildOffice } from './office.js'; import { buildBarrio, FOG } from './barrio.js'; import { buildCastillo, LOOK as CASTILLO } from './castillo.js'; import { buildDunas, LOOK as DUNAS } from './dunas.js'; import { buildHormigon, LOOK as HORMIGON } from './hormigon.js'; import { buildCentro, LOOK as CENTRO } from './centro.js'; import { buildPueblo, LOOK as PUEBLO } from './pueblo.js'; import { buildRio, LOOK as RIO } from './rio.js'; import { buildCallejones, LOOK as CALLEJONES } from './callejones.js'; import { buildTemplo, LOOK as TEMPLO } from './templo.js'; import { buildCentral, LOOK as CENTRAL } from './central.js'; import { buildSantuario, LOOK as SANTUARIO } from './santuario.js'; import { buildBackrooms, LOOK as BACKROOMS } from './backrooms.js'; import { buildPiscinas, LOOK as PISCINAS } from './piscinas.js'; import { buildBosque, LOOK as BOSQUE } from './bosque.js'; import { buildCobaya, LOOK as COBAYA } from './cobaya.js';
const BUILD = { metro: buildStation, oficina: buildOffice, barrio: buildBarrio, castillo: buildCastillo, dunas: buildDunas, hormigon: buildHormigon, centro: buildCentro, pueblo: buildPueblo, rio: buildRio, callejones: buildCallejones, templo: buildTemplo, central: buildCentral, santuario: buildSantuario, backrooms: buildBackrooms, piscinas: buildPiscinas, bosque: buildBosque, cobaya: buildCobaya };
const LOOK = {
  metro: { fog: [.035, .055, .038], far: [10, 78], tint: [.94, 1.04, .81], lift: [.008, .017, .01], back: [.02, .031, .024], amb: 'ambience', ambVol: .42, echo: .85, buzz: .16 },
  oficina: { fog: [.085, .08, .07], far: [9, 48], tint: [1, 1, .96], lift: [.008, .01, .011], back: [.27, .255, .23], amb: 'office', ambVol: .5, echo: .3, buzz: .07 },
  barrio: { fog: FOG, far: [10, 92], thick: [1, 15], tint: [.95, 1, .95], lift: [.012, .018, .016], back: FOG, amb: 'wind', ambVol: .5, echo: .16, buzz: .05 },
  castillo: CASTILLO, dunas: DUNAS, hormigon: HORMIGON, centro: CENTRO, pueblo: PUEBLO, rio: RIO, callejones: CALLEJONES, templo: TEMPLO, central: CENTRAL, santuario: SANTUARIO, backrooms: BACKROOMS, piscinas: PISCINAS, bosque: BOSQUE, cobaya: COBAYA,
};
const NIGHT = [.05, .055, .08]; // lo que queda de luz en un apagón
export class World {
  constructor(scene, screen) { this.scene = scene; this.screen = screen; this.w = {}; this.on = 1; this.buzz = 1; }
  build(id) { const t = performance.now(); if (this.w[id]) return; this.w[id] = BUILD[id](this.scene); this.w[id].group.visible = false; this.w[id].ms = Math.round(performance.now() - t); }
  use(id) { this.build(id); for (const [k, w] of Object.entries(this.w)) w.group.visible = k === id; this.cur = this.w[id]; const L = this.look = LOOK[id], u = this.screen.u; U.uFogR.value.set(...L.far); u.tint.value.set(...L.tint); u.lift.value.set(...L.lift); this.on = this.want = 1; this.fog = 0; U.uHaze.value = 0; this.dim(); }
  dim() { const k = this.on, [r, g, b] = NIGHT.map(v => v + (1 - v) * k), f = .22 + .78 * k; U.uDim.value.set(r, g, b); U.uFog.value.set(...this.look.fog).multiplyScalar(f); const c = this.look.back; this.screen.back.setRGB(c[0] * r, c[1] * g, c[2] * b); }
  haze(on, dt) { // la niebla del barrio, que se cierra y se abre poco a poco
    if (!on && !this.fog) return; const to = on ? 1 : 0; this.fog += (to - this.fog) * Math.min(1, dt * (on ? 1.1 : .7)); if (Math.abs(to - this.fog) < .003) this.fog = to; const a = this.look.far, b = this.look.thick, k = this.fog; U.uFogR.value.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); U.uHaze.value = k;
  }
  // dark: 0 con luz, 1 a oscuras y 2 cuando está a punto de irse o acaba de volver (parpadea)
  power(dark, dt, cam) {
    if (dark === 2) { if ((this.next = (this.next || 0) - dt) <= 0) { this.next = .04 + Math.random() * .12; this.want = Math.random() < .5 ? 1 : .15; } } else this.want = dark ? 0 : 1; this.on += (this.want - this.on) * Math.min(1, dt * (dark === 1 ? 26 : 34)); if (Math.abs(this.want - this.on) < .004) this.on = this.want; this.dim();
    const k = 1 - this.on; if (k > .02 && cam) { const p = cam.position, e = cam.matrixWorld.elements; U.uPL.value[1].set(p.x - e[8] * 1.6, p.y - .15, p.z - e[10] * 1.6, 7.5); U.uPC.value[1].set(.5, .47, .38).multiplyScalar(k); } // linterna de cada cual
  }
  get tubes() { return this.cur.tubes; } // las luces que zumban; puede no haber ninguna
  light(...a) { this.cur.light(...a); } update(cam) { this.cur.update(cam, this.screen); }
}
