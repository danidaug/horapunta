// Lo que comparten los mapas hechos de cajas: cuánto cielo se ve desde cada punto y la piel de los muros a partir de sus cajas de choque.
import { rng } from '/shared/config.js';

// Cuánto cielo llega a cada punto: el mapa en cubos de v metros y rayos hacia arriba.
// boxes: cajas opacas · min y max: esquinas de la zona · sky y sun: color de cada uno · dir: hacia dónde está el sol o la luna (unitario) · sharp: lo que se nota la sombra del sol
export function openSky({ boxes, min, max, v = .4, sky = [.58, .65, .6], sun = [1.1, .72, .62], dir = [0, 1, 0], sharp = 0, reach = 17, only = false }) {
  const N = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / v)), vox = new Uint8Array(N[0] * N[1] * N[2]);
  for (const b of boxes) { const a = [0, 1, 2].map(i => { let p = Math.floor((b[i] + v / 4 - min[i]) / v), q = Math.floor((b[i + 3] - v / 4 - min[i]) / v); if (q < p) p = q = Math.floor(((b[i] + b[i + 3]) / 2 - min[i]) / v); return [Math.max(0, p), Math.min(N[i] - 1, q)]; }); for (let j = a[1][0]; j <= a[1][1]; j++) for (let k = a[2][0]; k <= a[2][1]; k++) for (let i = a[0][0]; i <= a[0][1]; i++) vox[(j * N[2] + k) * N[0] + i] = 1; }
  const rays = [[0, 1, 0, 1.1]]; for (const [el, n, w] of [[1.08, 5, 1], [.55, 8, .95], [.2, 8, .6]]) for (let i = 0; i < n; i++) { const a = (i + (el < 1 ? .5 : 0)) / n * 6.2832; rays.push([Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el), w]); }
  const norm = rays.reduce((s, d) => s + d[1] * d[3], 0); for (const d of rays) { const q = Math.max(0, d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]), k = d[3] / norm * (.86 + .3 * q), p = sharp ? 0 : Math.pow(q, 5) * .5 * d[3] / norm; d.push(sky[0] * k + p * sun[0], sky[1] * k + p * sun[1], sky[2] * k + p * sun[2]); } if (sharp) rays.push([...dir, 1, ...sun.map(c => c * sharp)]); // con sharp, el sol es un rayo propio y sus sombras tienen borde
  if (only) rays.splice(0, rays.length - 1); // solo el sol
  return (px, py, pz, n, out) => {
    const s = n ? .3 : 0, ox = px + (n ? n[0] * s : 0) - min[0], oy = py + (n ? n[1] * s : 0) - min[1], oz = pz + (n ? n[2] * s : 0) - min[2];
    for (const [dx, dy, dz, , cr, cg, cb] of rays) {
      const c = n ? n[0] * dx + n[1] * dy + n[2] * dz : .5; if (c < .03) continue; let open = true;
      for (let t = v * .9; t < reach; t += v * .95) { const j = Math.floor((oy + dy * t) / v); if (j >= N[1]) break; const i = Math.floor((ox + dx * t) / v), k = Math.floor((oz + dz * t) / v); if (i < 0 || k < 0 || i >= N[0] || k >= N[2]) break; if (j >= 0 && vox[(j * N[2] + k) * N[0] + i]) { open = false; break; } }
      if (!open) continue; out[0] += cr * c; out[1] += cg * c; out[2] += cb * c; const g = cg * c; out[6] += dx * g; out[7] += dy * g; out[8] += dz * g;
    }
  };
}

// Pinta las caras visibles de las cajas y se salta las que tapan otras.
// hard: [[caja, tipo]] · cover: cajas que tapan sin pintarse (el suelo) · rooms: [[x0, y0, z0, x1, y1, z1]] que cortan las caras donde cambia el material
// skinOf(tipo, x, y, z, eje, sentido) → [material, altura base] o null para no pintarla · size: tamaño de cada textura · opts(material, tipo) → opciones para el constructor
export function skin(B, { hard, cover = [], rooms = [], skinOf, size = {}, opts = () => ({}) }) {
  const E = .013, LAP = .035, kinds = new Map(hard), all = [...cover, ...hard.map(h => h[0])]; for (const [b, k] of hard) { const by = all.filter(q => [0, 1, 2].every(i => q[i] < b[i + 3] + .05 && q[i + 3] > b[i] - .05)); for (const a of [0, 1, 2]) for (const s of [-1, 1]) {
    const c = s > 0 ? b[a + 3] : b[a], [u, v] = a === 0 ? [2, 1] : a === 1 ? [0, 2] : [0, 1], o = c + s * E, hit = q => q[a] < o && q[a + 3] > o && q[u] < b[u + 3] - E && q[u + 3] > b[u] + E && q[v] < b[v + 3] - E && q[v + 3] > b[v] + E;
    const over = all.filter(q => q !== b && hit(q)), near = rooms.filter(hit), cut = i => [...new Set([b[i], b[i + 3], ...[...over, ...near].flatMap(q => [q[i], q[i + 3]])])].filter(p => p >= b[i] && p <= b[i + 3]).sort((p, q) => p - q).filter((p, j, l) => !j || p - l[j - 1] > .004), U0 = cut(u), V0 = cut(v), rows = [];
    for (let j = 0; j + 1 < V0.length; j++) { const row = []; for (let i = 0; i + 1 < U0.length; i++) { const p = []; p[a] = o; p[u] = (U0[i] + U0[i + 1]) / 2; p[v] = (V0[j] + V0[j + 1]) / 2; if (over.some(q => p[u] > q[u] && p[u] < q[u + 3] && p[v] > q[v] && p[v] < q[v + 3])) continue; const f = skinOf(k, p[0], p[1], p[2], a, s); if (!f) continue; const [m, base = 0] = f, id = m + base, l = row.at(-1); if (l && l.id === id && l.u1 === U0[i]) l.u1 = U0[i + 1]; else row.push({ id, m, base, u0: U0[i], u1: U0[i + 1], v0: V0[j], v1: V0[j + 1] }); }
      const prev = rows.at(-1) || []; for (const q of row) { const m = prev.find(w => w.id === q.id && w.u0 === q.u0 && w.u1 === q.u1 && w.v1 === q.v0); if (m) { m.v1 = q.v1; row[row.indexOf(q)] = m; } } rows.push(row); }
    // donde dos trozos se juntan va una tira por detrás: los vértices se ajustan a la rejilla y, a tope, se verían rendijas. En la misma capa parpadearían
    const lap = (q, i, e, to, lo, hi) => { for (const t of [.02, .25, .5, .75, .98]) { const p = []; p[a] = c - s * .006; p[i] = to; p[e] = lo + (hi - lo) * t; const w = by.find(h => p[0] > h[0] && p[0] < h[3] && p[1] > h[1] && p[1] < h[4] && p[2] > h[2] && p[2] < h[5]); if (!w) return false; p[a] = o; if (by.some(h => p[0] > h[0] && p[0] < h[3] && p[1] > h[1] && p[1] < h[4] && p[2] > h[2] && p[2] < h[5])) continue; const f = kinds.has(w) && skinOf(kinds.get(w), p[0], p[1], p[2], a, s); if (!f || f[0] !== q.m || (f[1] || 0) !== q.base) return false; } return true; };
    for (const q of new Set(rows.flat())) { const { u0, u1, v0, v1 } = q; const P = { step: 1.35, size: size[q.m] || [1.5, 1.5], ...opts(q.m, k) }; const put = (c, u0, u1, v0, v1, back) => { const O = { ...P, back }; if (a === 0) B.wx(q.m, c, u0, u1, v0, v1, s, { ...O, vo: v0 - q.base }); else if (a === 2) B.wz(q.m, c, u0, u1, v0, v1, s, { ...O, vo: v0 - q.base }); else if (s > 0) B.floor(q.m, u0, u1, v0, v1, c, O); else B.ceil(q.m, u0, u1, v0, v1, c, O); }; put(c, u0, u1, v0, v1);
      const under = c - s * .005; for (const [i, e, at, d, lo, hi] of [[u, v, u0, -1, v0, v1], [u, v, u1, 1, v0, v1], [v, u, v0, -1, u0, u1], [v, u, v1, 1, u0, u1]]) if (lap(q, i, e, at + d * LAP, lo, hi)) i === u ? put(under, at - LAP, at + LAP, lo, hi, true) : put(under, lo, hi, at - LAP, at + LAP, true); }
  } }
}
export const seeded = s => { const r = rng(s); return Object.assign((a = 0, b = 1) => a + r() * (b - a), { raw: r }); }; // números al azar que siempre salen iguales
