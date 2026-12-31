// Disparo automático en móvil y tableta: desde qué distancia y hasta cuál dispara sola cada arma cuando la mira está sobre un rival.
const HAND = new Set(['mina', 'cepo', 'lapa', 'cegadora', 'gancho', 'portales', 'jetpack']), NEAR = { rocket: 5.5, gra: 5.5, botella: 4.5, disco: 3 }, FAR = { gra: 16, botella: 12, orbe: 35, luz: 25, disco: 30, goblin: 18 }; // HAND: estas se tiran siempre a mano. NEAR: más cerca, te darías tú
export const REACT = .08; // s con la mira encima antes de disparar: si no, se gastarían balas solo con pasar por delante
export function reach(W) { return HAND.has(W.id) ? null : [NEAR[W.shell] || 0, FAR[W.shell] || (W.pellets > 1 && W.far ? Math.min(W.range, (W.near + W.far) / 2) : Math.min(W.range, W.scope ? 110 : 60))]; }
// Qué hacer con un arma sin balas: 'carga', 'cambia' (no le queda munición) o 'lanza' (las del suelo no se recargan). Vacío si aún dispara. Las minas y los cepos los retira el servidor.
export function spent(W, mag, res, ladder) { return !W.mag || W.jet || mag > 0 || (W.id === 'mina' || W.id === 'cepo') && !ladder ? '' : W.found && !ladder ? 'lanza' : res > 0 ? 'carga' : 'cambia'; }
// A qué arma pasar cuando la de la mano se queda sin nada: la primera con balas, y si no hay, el cuchillo
export function spare(list, own, mag, res, gun) { return [gun, 1, 2].find(w => w && own(w) && (!list[w].mag || mag[w] + (res[w] || 0) > 0)) || 0; }
export class Auto {
  constructor() { this.t = this.keep = 0; this.id = null; this.on = false; }
  // seen: { id, t: distancia } o null; zoom: 0 a 1. Devuelve si hay que apretar el gatillo
  step(dt, W, seen, zoom = 0) {
    const r = seen && reach(W), ok = !!r && seen.t >= r[0] && seen.t <= r[1] && (!W.scope || zoom > .8); // el francotirador, solo mirando por la mira: sin ella no acierta
    if (!ok || seen.id !== this.id) this.t = 0; this.id = seen?.id ?? null; if (ok) this.t += dt; const hit = ok && this.t >= REACT; this.keep = hit ? W.spin ? .8 : W.charge ? .35 : W.auto ? .1 : 0 : Math.max(0, this.keep - dt); return this.on = hit || this.keep > 0; // los cañones y la carga no se sueltan por perder al rival un momento
  }
  stop() { this.t = this.keep = 0; this.id = null; this.on = false; }
}
