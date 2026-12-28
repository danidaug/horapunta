// Podio donde posa tu personaje en los menús y quien gana la ronda, y dónde cabe en cada pantalla.
// El hueco se calcula con lo que de verdad ocupan los paneles: ningún tamaño de pantalla va aparte.
export const TALL = .42; // lo que levanta del suelo
export const BOX = { w: 1.85, h: 2.9 }; // metros que tienen que verse alrededor, con los brazos en alto
// El mejor hueco de una pantalla de W × H que dejan libre unos rectángulos [izquierda, arriba, derecha, abajo]: donde el personaje sale más grande.
export function hueco(W, H, walls = []) {
  let l = [[0, 0, W, H]]; for (const [a, b, c, d] of walls) l = l.flatMap(r => c <= r[0] || a >= r[2] || d <= r[1] || b >= r[3] ? [r] : [[r[0], r[1], a, r[3]], [c, r[1], r[2], r[3]], [r[0], r[1], r[2], b], [r[0], d, r[2], r[3]]].filter(q => q[2] - q[0] > 40 && q[3] - q[1] > 40));
  let best = null; for (const r of l) { const w = r[2] - r[0], h = r[3] - r[1], k = Math.min(w / BOX.w, h / BOX.h), area = w * h; if (!best || k > best.k + .01 || k > best.k - .01 && area > best.area) best = { x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, k, area }; }
  return best && best.k > 24 ? best : null; // k: píxeles por metro
}
