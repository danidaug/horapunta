// Gasolina: por dónde va el chorro y cuánto duran los charcos. Lo usan el servidor, que decide, y el navegador, que lo dibuja: con la misma semilla sale el mismo chorro.
import { aimDir } from './config.js'; import { clear, rayWorld } from './physics.js';
// speed, up, g: el chorro · r, max: radio de un charco nuevo y del más grande · drip: el de las gotas que caen por el camino · join: más cerca que esto, se suma al que ya había · gap: hasta dónde salta el fuego de un charco a otro · run: lo que corre (m/s)
// time: lo que arde · dry: lo que tarda en secarse si nadie lo prende · own, all: charcos por persona y en total · dmg, every: daño de pisar las llamas · soak: lo que dura alguien empapado · flare: daño al prenderse · spark: hasta dónde llega el chispazo de la boquilla
export const GAS = { speed: 13, up: 1.3, g: 13, r: .58, max: .95, drip: .36, join: .42, gap: .5, run: 14, time: 7, dry: 45, own: 90, all: 200, dmg: 6, every: .3, soak: 9, flare: 14, spark: 3.2 };
export const SPARKS = new Set(['revolver', 'shotgun', 'smg', 'trabuco', 'minigun', 'canon', 'rocket', 'taser', 'fusil', 'franco', 'granada', 'llamas', 'deagle', 'caza', 'sierra', 'bengala', 'molotov', 'rayos', 'gasolina']); // las armas que sueltan chispa: prenden la gasolina y a quien esté empapado
const DT = 1 / 26, STEPS = 44, rnd = (s, k) => { let x = Math.imul((s ^ k * 0x9e3779b1) >>> 0, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
export const flow = (j, t) => [j.p[0] + j.v[0] * t, j.p[1] + j.v[1] * t - .5 * GAS.g * t * t, j.p[2] + j.v[2] * t]; // dónde va un golpe de chorro a los t segundos
// Un golpe de chorro desde el ojo: { p, v, T: lo que tarda en llegar, end, a, s: cara contra la que da, who: a quién moja, lost: se pierde en el aire, k: dos azares para las gotas }. body(o, d, largo) dice si hay alguien en medio: { t, who }.
export function squirt(o, yaw, pitch, seed, solid, body) {
  const d = aimDir(yaw + (rnd(seed, 1) - .5) * .05, pitch + (rnd(seed, 2) - .5) * .05), e = [o[0], o[1] - .16, o[2]], q = e.map((v, i) => v + d[i] * .5), f = GAS.speed * (.95 + rnd(seed, 3) * .1), j = { p: clear(e, q) ? q : e, v: [d[0] * f, d[1] * f + GAS.up, d[2] * f], k: [rnd(seed, 4), rnd(seed, 5)] }; let a = j.p;
  for (let n = 1; n <= STEPS; n++) {
    const b = flow(j, n * DT), c = b.map((v, i) => v - a[i]), l = Math.hypot(...c) || 1e-6, u = c.map(v => v / l), h = rayWorld(a, u, l, solid), w = body?.(a, u, h ? h.t : l), t = w ? w.t : h?.t; if (t !== undefined) return { ...j, T: (n - 1 + t / l) * DT, end: a.map((v, i) => v + u[i] * t), ...(w ? { who: w.who } : { a: h.a, s: h.s }) }; a = b;
  }
  return { ...j, T: STEPS * DT, end: a, lost: true };
}
