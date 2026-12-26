// Con qué se levantan los mapas nuevos: muros con huecos, losas con agujeros, escaleras, barandillas y los caminos de los bots. Cada mapa pide su juego y lo llena.
export function obra() {
  const BOXES = [], KIND = [], STAIRS = [], NODES = []; // cajas [x0,y0,z0,x1,y1,z1,(1: solo frena cuerpos, las balas pasan)], qué es cada una, escaleras y puntos de paso
  const add = (k, ...b) => { BOXES.push(b); KIND.push(k); return b; }, stop = (...b) => add('', ...b, 1);
  // Muro con huecos. ax: eje del grosor · c0..c1: grosor · a..b: largo · huecos: [desde, hasta, abajo, arriba]
  const wall = (k, ax, c0, c1, a, b, y0, y1, holes = []) => {
    const cut = [...new Set([a, b, ...holes.flatMap(h => [h[0], h[1]])])].filter(p => p >= a && p <= b).sort((p, q) => p - q), put = (u, v, p, q) => q - p > .001 && (ax === 'x' ? add(k, c0, p, u, c1, q, v) : add(k, u, p, c0, v, q, c1)), cols = []; let last = null;
    for (let i = 0; i + 1 < cut.length; i++) { const u = cut[i], v = cut[i + 1], l = holes.filter(h => h[0] < v - .001 && h[1] > u + .001).sort((p, q) => p[2] - q[2]), id = l.map(h => h.join()).join('|'); if (last && last.id === id) last.v = v; else cols.push(last = { u, v, l, id }); }
    for (const { u, v, l } of cols) { let p = y0; for (const h of l) { put(u, v, p, h[2]); p = h[3]; } put(u, v, p, y1); }
  };
  // Losa con agujeros [x0, x1, z0, z1]
  const slab = (k, x0, x1, z0, z1, y0, y1, holes = []) => {
    const cut = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].filter(p => p >= x0 && p <= x1).sort((p, q) => p - q), cols = []; let last = null;
    for (let i = 0; i + 1 < cut.length; i++) { const u = cut[i], v = cut[i + 1], l = holes.filter(h => h[0] < v - .001 && h[1] > u + .001).sort((p, q) => p[2] - q[2]), id = l.map(h => h.join()).join('|'); if (last && last.id === id) last.v = v; else cols.push(last = { u, v, l, id }); }
    for (const { u, v, l } of cols) { let p = z0; for (const h of l) { if (h[2] - p > .001) add(k, u, y0, p, v, y1, h[2]); p = Math.max(p, h[3]); } if (z1 - p > .001) add(k, u, y0, p, v, y1, z1); }
  };
  // Escalera: eje, x0, x1, z0, z1, altura de partida, de llegada, peldaños y hacia dónde sube (1: hacia más x o z). thin: grosor de cada peldaño si por debajo va al aire
  const stair = (k, ax, x0, x1, z0, z1, a, b, n, dir, thin, low = a) => { STAIRS.push([ax, x0, x1, z0, z1, a, b, dir, n]); for (let i = 0; i < n; i++) { const y = a + (b - a) * (i + 1) / n, p = dir > 0 ? i / n : 1 - (i + 1) / n, q = p + 1 / n, u = thin ? y - thin : low; ax === 'x' ? add(k, x0 + (x1 - x0) * p, u, z0, x0 + (x1 - x0) * q, y, z1) : add(k, x0, u, z0 + (z1 - z0) * p, x1, y, z0 + (z1 - z0) * q); } };
  const RAILS = [], rail = (ax, c, a, b, y, h = 1.05, s = 'reja') => { RAILS.push([ax, c, a, b, y, h, s]); ax === 'x' ? stop(c - .05, y, a, c + .05, y + h, b) : stop(a, y, c - .05, b, y + h, c + .05); }; // barandillas: frenan a la gente, pero no a las balas

  // ---------- caminos de los bots ----------
  const free = (x, y, z, r = .4) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && y + 1.74 > b[1] && y + .16 < b[4]), floor = (x, y, z) => BOXES.some(b => !b[6] && Math.abs(b[4] - y) < .01 && x > b[0] && x < b[3] && z > b[2] && z < b[5]);
  const node = (x, y, z, gap = 1.6) => { if (free(x, y, z) && floor(x, y, z) && !NODES.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < gap)) NODES.push([x, y, z]); };
  const steps = () => { for (const [ax, x0, x1, z0, z1, a, b, dir, n] of STAIRS) { const l = ax === 'x' ? x1 - x0 : z1 - z0; for (const t of l > 3 ? [-.6 / l, .2, .5, .8, 1 + .6 / l] : [-.6 / l, .5, 1 + .5 / l]) { const k = Math.max(0, Math.min(n, Math.ceil((t + .3 / l) * n))) / n, y = a + (b - a) * (t < 0 ? 0 : t > 1 ? 1 : k), q = dir > 0 ? t : 1 - t, x = ax === 'x' ? x0 + (x1 - x0) * q : (x0 + x1) / 2, z = ax === 'z' ? z0 + (z1 - z0) * q : (z0 + z1) / 2; if (!NODES.some(m => Math.hypot(m[0] - x, m[1] - y, m[2] - z) < .5)) NODES.push([x, y, z]); } } };
  const grid = (x0, x1, z0, z1, y, s = 3, gap = 1.6) => { const nx = Math.max(0, Math.round((x1 - x0) / s)), nz = Math.max(0, Math.round((z1 - z0) / s)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) node(nx ? x0 + (x1 - x0) * i / nx : (x0 + x1) / 2, y, nz ? z0 + (z1 - z0) * j / nz : (z0 + z1) / 2, gap); };
  return { BOXES, KIND, STAIRS, RAILS, NODES, add, stop, wall, slab, stair, rail, node, steps, grid };
}
