// Herramientas comunes a los mapas: constructor de geometría y luz calculada por vértice (sombras y oclusión incluidas) al cargar.
import * as THREE from 'three'; import { baked, dynamic, U } from './psx.js'; import * as TX from './textures.js';

// ---------- luz ----------
// lights: {x, y, z, axis, len, col, rad, fl: parpadea, on: sigue encendida sin corriente, dead: fundida}
const pack = l => { const F = new Float32Array(l.length * 6); l.forEach((b, i) => F.set(b, i * 6)); return F; }, CELL = 2;
function hit(F, ox, oy, oz, dx, dy, dz, max) { // ¿algo tapa el segmento?
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (let i = 0; i < F.length; i += 6) {
    let a = (F[i] - ox) * ix, b = (F[i + 3] - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (F[i + 1] - oy) * iy; b = (F[i + 4] - oy) * iy; if (a < b) { if (a > t0) t0 = a; if (b < t1) t1 = b; } else { if (b > t0) t0 = b; if (a < t1) t1 = a; }
    a = (F[i + 2] - oz) * iz; b = (F[i + 5] - oz) * iz; if (a < b) { if (a > t0) t0 = a; if (b < t1) t1 = b; } else { if (b > t0) t0 = b; if (a < t1) t1 = a; }
    if (t0 > .001 && t0 < t1 - .001 && t0 < max) return true;
  } return false;
}
const AO = [[.8, .6, 0], [-.8, .6, 0], [0, .6, .8], [0, .6, -.8], [0, 1, 0]];
// sky(x, y, z, n, out): lo que llega del cielo en los mapas al aire libre
export function lighting(boxes, lights, AMB, sky) {
  const live = lights.filter(l => !l.dead), near = new Map(), touch = (x, y, z, r) => boxes.filter(b => x + r > b[0] && x - r < b[3] && y + r > b[1] && y - r < b[4] && z + r > b[2] && z - r < b[5]);
  for (const l of live) l.F = pack(touch(l.x, l.y, l.z, l.rad + 1)); // solo las cajas que puede tocar cada luz
  const around = (x, y, z) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL), id = (i + 512) * 1048576 + (j + 32) * 4096 + k + 512; let F = near.get(id); if (!F) { const r = CELL / 2 + 1; near.set(id, F = pack(touch((i + .5) * CELL, (j + .5) * CELL, (k + .5) * CELL, r))); } return F; };
  function shade(px, py, pz, n, out) { // out: 0-2 luz fija, 3-5 luz que parpadea, 6-8 dirección media, 9-11 luz que no se va
    out.fill(0); let ao = 1;
    if (n) { let o = 0; const F = around(px, py, pz), t = Math.abs(n[1]) > .8 ? [1, 0, 0] : [0, 1, 0], b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], c = [b[1] * n[2] - b[2] * n[1], b[2] * n[0] - b[0] * n[2], b[0] * n[1] - b[1] * n[0]]; for (const a of AO) if (hit(F, px, py, pz, b[0] * a[0] + c[0] * a[2] + n[0] * a[1], b[1] * a[0] + c[1] * a[2] + n[1] * a[1], b[2] * a[0] + c[2] * a[2] + n[2] * a[1], .9)) o++; ao = 1 - o * .13; }
    for (const l of live) {
      const near = Math.hypot(l.x - px, l.y - py, l.z - pz); if (near > l.rad + 1.2) continue;
      for (const s of [-.4, .4]) {
        const dx = l.x + (l.axis === 'x' ? s * l.len : 0) - px, dy = l.y - py, dz = l.z + (l.axis === 'z' ? s * l.len : 0) - pz, d = Math.hypot(dx, dy, dz), k = 1 - d / l.rad; if (k <= 0) continue;
        const nl = n ? (n[0] * dx + n[1] * dy + n[2] * dz) / d : .55; if (nl < -.15) continue; if (hit(l.F, px, py, pz, dx, dy, dz, .985)) continue;
        const v = k * k * (.22 + .78 * Math.max(0, nl)) * .62, o = l.on ? 9 : l.fl ? 3 : 0; out[o] += l.col[0] * v; out[o + 1] += l.col[1] * v; out[o + 2] += l.col[2] * v; out[6] += dx / d * v; out[7] += dy / d * v; out[8] += dz / d * v;
      }
    }
    if (sky) sky(px, py, pz, n, out); const up = n ? .82 + .18 * n[1] : 1; for (let i = 0; i < 3; i++) { out[i] = (out[i] + AMB[i] * up) * ao; out[i + 3] *= ao; out[i + 9] *= ao; }
  }
  return { live, shade };
}

// ---------- constructor de geometría ----------
export class Builder {
  constructor() { this.g = new Map(); this.flat = []; }
  quad(key, o, u, v, { step = 1.15, size = [2, 2], uo = 0, vo = 0, uv, emit, fl, back, core } = {}) {
    let g = this.g.get(key); if (!g) this.g.set(key, g = { p: [], t: [], n: [], e: [], i: [] });
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.round(lu / step)), nv = Math.max(1, Math.round(lv / step)), base = g.p.length / 3, n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, N = core ? .5 : 1; // normal corta: el sombreador no le toca la profundidad (de canto, el corazón de un muro asomaría por delante)
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv; g.p.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b); g.n.push(n[0] / l * N, n[1] / l * N, n[2] / l * N); g.e.push(emit ? [emit, fl] : 0);
      if (uv) g.t.push(uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * b); else g.t.push((uo + lu * a) / size[0], (vo + lv * b) / size[1]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; g.i.push(a, b, d, a, d, c); }
    const ax = n.findIndex(q => Math.abs(q) > l * .9999), one = w => w.filter(q => Math.abs(q) > 1e-6).length === 1; if (ax >= 0 && !back && !core && one(u) && one(v)) { const s = Math.sign(n[ax]), q = [0, 1, 2].filter(i => i !== ax), lim = i => { const a = o[i], b = a + u[i] + v[i]; return a < b ? [a, b] : [b, a]; }; this.flat.push({ key, g, base, n: (nu + 1) * (nv + 1), ax, s, d: o[ax] * s, a: lim(q[0]), b: lim(q[1]) }); }
  }
  // Dos caras en la misma capa parpadean: la que se puso después (o el dibujo recortado) queda 3 mm por delante de la que tapa
  layers(cut) {
    const planes = new Map(), GAP = .003; this.flat.map((q, i) => ({ q, i, c: cut[q.key] ? 1 : 0 })).sort((p, r) => p.c - r.c || p.q.d - r.q.d || p.i - r.i).forEach(({ q }) => {
      const id = Math.floor(q.d / .02), near = [-1, 0, 1].flatMap(j => planes.get(q.ax * 2e7 + (q.s > 0 ? 1e7 : 0) + id + j) || []).filter(p => Math.min(p.a[1], q.a[1]) - Math.max(p.a[0], q.a[0]) > .008 && Math.min(p.b[1], q.b[1]) - Math.max(p.b[0], q.b[0]) > .008); let d = q.d;
      for (let k = 0; k < 8; k++) { const p = near.filter(p => Math.abs(p.at - d) < GAP * .95); if (!p.length) break; d = Math.max(...p.map(p => p.at)) + GAP; }
      q.at = d; const m = (d - q.d) * q.s; if (m) for (let i = 0; i < q.n; i++) q.g.p[(q.base + i) * 3 + q.ax] += m; const key = q.ax * 2e7 + (q.s > 0 ? 1e7 : 0) + Math.floor(d / .02), l = planes.get(key); l ? l.push(q) : planes.set(key, [q]);
    }); this.flat.length = 0;
  }
  floor(k, x0, x1, z0, z1, y, o = {}) { this.quad(k, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { uo: x0, vo: -z1, ...o }); }
  ceil(k, x0, x1, z0, z1, y, o = {}) { this.quad(k, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { uo: x0, vo: z0, ...o }); }
  wx(k, x, z0, z1, y0, y1, s, o = {}) { this.quad(k, [x, y0, s > 0 ? z1 : z0], [0, 0, s > 0 ? z0 - z1 : z1 - z0], [0, y1 - y0, 0], { uo: s > 0 ? -z1 : z0, vo: y0, ...o }); }
  wz(k, z, x0, x1, y0, y1, s, o = {}) { this.quad(k, [s > 0 ? x0 : x1, y0, z], [s > 0 ? x1 - x0 : x0 - x1, 0, 0], [0, y1 - y0, 0], { uo: s > 0 ? x0 : -x1, vo: y0, ...o }); }
  box(k, x0, y0, z0, x1, y1, z1, o = {}, skip = '') { const f = (n, d) => ({ ...o, ...(o.faces && o.faces[n]), ...d }); if (!skip.includes('e')) this.wx(k, x1, z0, z1, y0, y1, 1, f('e')); if (!skip.includes('w')) this.wx(k, x0, z0, z1, y0, y1, -1, f('w')); if (!skip.includes('s')) this.wz(k, z1, x0, x1, y0, y1, 1, f('s')); if (!skip.includes('n')) this.wz(k, z0, x0, x1, y0, y1, -1, f('n')); if (!skip.includes('u')) this.floor(k, x0, x1, z0, z1, y1, f('u')); if (!skip.includes('d')) this.ceil(k, x0, x1, z0, z1, y0, f('d')); }
  cap(k, x, y, z, rad, sides = 6, o = {}) { // tapa de un tubo vertical
    let g = this.g.get(k); if (!g) this.g.set(k, g = { p: [], t: [], n: [], e: [], i: [] }); const b = g.p.length / 3, put = (u, v) => { g.p.push(x + u * rad, y, z + v * rad); g.n.push(0, 1, 0); g.t.push(.5 + u / 2, .5 - v / 2); g.e.push(o.emit ? [o.emit, o.fl] : 0); }; put(0, 0); for (let i = 0; i < sides; i++) { const q = i / sides * Math.PI * 2; put(-Math.sin(q), -Math.cos(q)); } for (let i = 0; i < sides; i++) g.i.push(b, b + 1 + i, b + 1 + (i + 1) % sides);
  }
  pipe(k, a, b, rad, o = {}, sides = 6) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w = d.map(v => v / l), t = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], p = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]], pl = Math.hypot(...p), P = p.map(v => v / pl), Q = [w[1] * P[2] - w[2] * P[1], w[2] * P[0] - w[0] * P[2], w[0] * P[1] - w[1] * P[0]], at = i => { const g = i / sides * Math.PI * 2; return [0, 1, 2].map(j => (P[j] * Math.cos(g) + Q[j] * Math.sin(g)) * rad); }; for (let i = 0; i < sides; i++) { const m = at(i), n = at(i + 1); this.quad(k, a.map((v, j) => v + m[j]), n.map((v, j) => v - m[j]), d, { step: 2.2, size: [1, 1], ...o }); } }
}

// Convierte lo construido en mallas con su luz, y pone un halo a cada lámpara. emit: brilla solo; con fl 1 parpadea y con fl 2 no depende de la corriente.
export function bake(B, T, cut, L) {
  B.layers(cut); const group = new THREE.Group(), out = new Float32Array(12), OFF = .045; let verts = 0;
  for (const [key, g] of B.g) {
    const n = g.p.length / 3, near = g.coarse && new Map(), col = new Float32Array(n * 3), fli = new Float32Array(n * 3), on = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); verts += n;
    L.key = key; for (let i = 0; i < n; i++) { // key: por si el cielo del mapa quiere saber qué se está iluminando
      const e = g.e[i], j = i * 3; if (e) { (e[1] === 2 ? on : e[1] ? fli : col).set(e[0], j); continue; }
      const nn = [g.n[j], g.n[j + 1], g.n[j + 2]]; let l = out, id; if (near) { id = [0, 1, 2].map(q => Math.round(g.p[j + q] / g.coarse) + ',' + Math.round(nn[q] * 1.6)).join(); l = near.get(id); } if (!l || !near) { L.shade(g.p[j] + nn[0] * OFF, g.p[j + 1] + nn[1] * OFF, g.p[j + 2] + nn[2] * OFF, nn, out); l = out; if (near) near.set(id, l = out.slice()); } /* coarse: las piezas esculpidas ya traen su sombra en la textura; basta con una medida por palmo */ col.set(l.subarray(0, 3), j); fli.set(l.subarray(3, 6), j); on.set(l.subarray(9, 12), j);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.t, 2)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aFli', new THREE.BufferAttribute(fli, 3)); geo.setAttribute('aOn', new THREE.BufferAttribute(on, 3)); geo.setIndex(g.i);
    const m = new THREE.Mesh(geo, baked(cut[key] || T[key], cut[key] ? { cutout: true, offset: 1, side: cut[key].both ? THREE.DoubleSide : THREE.FrontSide, sky: cut[key].sky } : { flat: key === 'white' || T[key].sky, sky: T[key].sky, wave: T[key].wave })); m.matrixAutoUpdate = false; m.userData.key = key; group.add(m);
  }
  const glowT = TX.glow(), halos = []; for (const l of L.live) { if (l.y < 1.3 || l.halo === 0) continue; const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dynamic(glowT, { add: true, flat: true })), m = Math.max(...l.col), w = l.halo || (l.len < .5 ? 1.2 : 2.4); s.position.set(l.x, l.y - .02, l.z); s.scale.set(w, l.len < .5 || l.halo ? w : 1.5, 1); s.material.uniforms.uAmb.value.set(...l.col.map(c => c / m)); s.userData = l; halos.push(s); group.add(s); }
  group.userData.update = cam => { for (const h of halos) { h.quaternion.copy(cam.quaternion); h.material.uniforms.uOpacity.value = .28 * (h.userData.on ? 1 : U.uDim.value.y * (h.userData.fl ? U.uFlick.value : 1)); } }; return { group, verts };
}
// Luz en un punto cualquiera, para personajes y objetos móviles. at(x, y, z) → [clave, x, y, z] del punto donde se mide.
export function probe(L, at) {
  const cache = new Map(), out = new Float32Array(12), get = p => { const [k, x, y, z] = at(p[0], p[1], p[2]); let v = cache.get(k); if (!v) { L.shade(x, y, z, null, out); cache.set(k, v = out.slice()); } return v; };
  return (p, mat, k = 1) => {
    const l = get(p), u = mat.uniforms, f = U.uFlick.value, D = U.uDim.value, d = Math.hypot(l[6], l[7], l[8]) || 1, s = mat._lit ? .12 : 1; mat._lit = 1; const a = u.uAmb.value, c = u.uDirC.value, e = u.uDir.value, R = ((l[0] + l[3] * f) * D.x + l[9]) * k, G = ((l[1] + l[4] * f) * D.y + l[10]) * k, B = ((l[2] + l[5] * f) * D.z + l[11]) * k, q = .4 + .6 * D.y;
    a.x += (R * .72 + .11 * q - a.x) * s; a.y += (G * .72 + .12 * q - a.y) * s; a.z += (B * .72 + .09 * q - a.z) * s; c.x += (R * .8 - c.x) * s; c.y += (G * .8 - c.y) * s; c.z += (B * .8 - c.z) * s; e.x += (l[6] / d - e.x) * s; e.y += (l[7] / d - e.y) * s; e.z += (l[8] / d - e.z) * s;
  };
}
