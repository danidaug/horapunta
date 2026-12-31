// La gasolina que se ve: el chorro que sale de la boquilla, los charcos del suelo y las llamas que corren por ellos.
import * as THREE from 'three'; import { dynamic, tex } from './psx.js'; import { GAS, squirt, flow } from '/shared/gas.js';
const rnd = (a, b) => a + Math.random() * (b - a), sat = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a + (b - a) * t, hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.data.set(f(x, y), (y * w + x) * 4); g.putImageData(d, 0, 0); return c; };
const lump = (a, k) => .5 * Math.sin(a * 2 + k) + .3 * Math.sin(a * 3 - k * 2.1) + .2 * Math.sin(a * 5 + k * 3.3); // el borde de un charco, sin que sea un círculo

// Cuatro charcos distintos en una lámina: oscuros, con el brillo aceitoso en el borde y a vetas
const puddles = () => tex(canvas(128, 128, (X, Y) => {
  const n = (X >> 6) + (Y >> 6) * 2, u = (X % 64 - 31.5) / 32, v = (Y % 64 - 31.5) / 32, a = Math.atan2(v, u), l = Math.hypot(u, v), edge = .84 + .11 * lump(a, n * 1.7 + 1); if (l > edge) return [0, 0, 0, 0];
  const k = l / edge, w = Math.sin(u * 9 + Math.sin(v * 7 + n) * 2 + n) * .5 + Math.sin(v * 13 - u * 5 + n * 2) * .5, rim = sat((k - .82) / .18), oil = sat((w - .35) * 2) * (1 - rim), h = (w * 2.2 + l * 5 + n) % 6.283; let c = [44 + 10 * w, 33 + 8 * w, 17 + 5 * w];
  c = c.map((q, i) => q + oil * (26 + 24 * Math.cos(h + i * 2.1)) + rim * [34, 25, 8][i]); if (Math.hypot(u + .28, v + .34) < .13 + .05 * Math.sin(a * 4) || Math.abs(Math.hypot(u, v) - .6) < .025 && a > -2.6 && a < -1.3) c = [150, 138, 104]; return [...c, 255];
}), { repeat: false });
// Seis llamas dibujadas a puntos: de casi blanca abajo a roja en las puntas
const flames = () => tex(canvas(96, 32, (X, Y) => {
  const n = Math.floor(X / 16), x = X % 16, y = 31 - Y, c = 7.5 + Math.sin(y * .33 + n * 1.05) * y * .085, tip = 25 + 5 * Math.sin(n * 2.4), w = 6.6 * Math.sqrt(sat(1 - y / tip)) * (.72 + .28 * Math.sin(y * .7 + n * 1.9)) * (y < 3 ? .8 : 1), d = Math.abs(x - c) / Math.max(.01, w), spark = hash(n * 97 + x * 7 + y * 13) > .985 && y > 14 && y < 31; if ((d > 1 || y > tip) && !spark) return [0, 0, 0, 0];
  const heat = 1.15 - d * .55 - y / tip * .75 + (hash(x + y * 17 + n) - .5) * .18; return heat > .82 ? [255, 246, 190, 255] : heat > .55 ? [255, 206, 74, 255] : heat > .27 ? [252, 134, 28, 255] : heat > .02 ? [214, 62, 14, 255] : [128, 26, 12, 255];
}), { repeat: false });
const liquid = () => tex(canvas(16, 16, (x, y) => { const k = 1 - Math.abs(x - 7.5) / 8, g = hash(x * 3 + y * 31) * .25; return x > 4 && x < 8 && (y + x) % 7 < 4 ? [250, 226, 158, 235] : [mix(120, 206, k) * (1 - g), mix(78, 150, k) * (1 - g), mix(20, 58, k) * (1 - g), 215]; }));

class Quads { // muchos cuadrados en una sola malla: se reescriben en cada fotograma
  constructor(scene, max, mat, order = 0) {
    this.max = max; this.n = 0; const g = this.geo = new THREE.BufferGeometry(), ix = new Uint16Array(max * 6); for (let i = 0; i < max; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6); this.p = new Float32Array(max * 12); this.uv = new Float32Array(max * 8); this.no = new Float32Array(max * 12); g.setIndex(new THREE.BufferAttribute(ix, 1));
    for (const [k, a, s] of [['position', this.p, 3], ['uv', this.uv, 2], ['normal', this.no, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage)); this.o = new THREE.Mesh(g, mat); this.o.frustumCulled = false; this.o.renderOrder = order; scene.add(this.o);
  }
  start() { this.n = 0; }
  add(a, b, c, d, u0, v0, u1, v1, n) { if (this.n >= this.max) return; const i = this.n++; this.p.set([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]], i * 12); this.uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8); for (let k = 0; k < 4; k++) this.no.set(n, (i * 4 + k) * 3); }
  end() { this.geo.setDrawRange(0, this.n * 6); this.o.visible = this.n > 0; if (this.n) for (const k of ['position', 'uv', 'normal']) { const a = this.geo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4 * a.itemSize); a.needsUpdate = true; } }
}

export class Gasolina {
  constructor(scene, fx, audio, station) {
    Object.assign(this, { scene, fx, audio, station, l: new Map(), runs: new Map(), drops: [], due: 0, burnt: [], since: 0, wet: 0 }); const m = dynamic(puddles(), { cutout: true, offset: 1 }); m.transparent = true; m.uniforms.uOpacity.value = .74; this.pool = new Quads(scene, GAS.all + 8, m, 1);
    this.fire = new Quads(scene, 900, dynamic(flames(), { cutout: true, flat: true, side: THREE.DoubleSide }), 2); const q = dynamic(liquid(), { blend: true, side: THREE.DoubleSide }); q.uniforms.uOpacity.value = .92; this.jet = new Quads(scene, 700, q, 3); this.fire.o.material.uniforms.uAmb.value.set(1.12, 1.05, 1); this.dirty = true;
  }
  load(l = []) { this.clear(); this.set(l, true); }
  clear() { this.l.clear(); this.runs.clear(); this.drops.length = 0; this.burnt.length = 0; this.dirty = true; for (const k of [0, 1]) this.audio.stop('gas' + k); }
  set(l, quiet) { // [número, x, y, z, radio, cuándo prende, cuándo se apaga]
    for (const [n, x, y, z, r, lit, out] of l) { const q = this.l.get(n); if (q) { if (r > q.r + .01) q.r = r; if (lit !== q.lit) q.told = false; q.lit = lit; q.out = out; } else { const p = [x, y, z]; let h = 0; const used = new Set(); for (const o of this.l.values()) if (Math.abs(o.p[1] - y) < .3 && Math.hypot(o.p[0] - x, o.p[2] - z) < GAS.max * 2) used.add(o.h); while (used.has(h) && h < 11) h++; this.l.set(n, { n, p, r, lit, out, s: quiet ? r : .1, h /* capa: así no se oscurecen al solaparse */, a: hash(n) * 6.28, k: n % 4, told: quiet }); } } this.dirty = true;
  }
  dry(l) { for (const n of l) this.l.delete(n); this.dirty = true; }
  shot(id, m, from, solid, body) { // un golpe de chorro: los seguidos se unen en un solo hilo
    const J = squirt(m.o, m.y, m.x, m.s, solid, body), t = this.time, r = this.runs.get(id) || this.runs.set(id, []).get(id); r.push({ J, t0: t, off: from.map((v, i) => v - J.p[i]), from, join: r.length > 0 && t - r.at(-1).t0 < .2, seed: m.s % 997 }); if (r.length > 30) r.shift();
  }
  aim(id, from) { const q = this.runs.get(id)?.at(-1); if (q && this.time - q.t0 < .11) q.nozzle = from; } // la boquilla se mueve: el hilo sigue saliendo de ella
  splash(p, n, k = 1) { for (let i = 0; i < n && this.drops.length < 160; i++) this.drops.push({ p: [...p], v: [rnd(-1.5, 1.5) * k, rnd(.5, 2.3) * k, rnd(-1.5, 1.5) * k], t: 0, s: rnd(.018, .04) }); }
  drip(p, h) { this.drops.push({ p: [p[0] + rnd(-.24, .24), p[1] + rnd(.35, h), p[2] + rnd(-.24, .24)], v: [0, -.2, 0], t: 0, s: rnd(.018, .032) }); } // alguien empapado
  spark(p, d) { for (let i = 0; i < 9; i++) { const q = this.fx.part('spark', p, d.map(v => v * rnd(1, 4) + rnd(-1.2, 1.2)), { life: rnd(.08, .24), size: rnd(.03, .09), g: 7 }); q.m.material.uniforms.uAmb.value.set(1.6, 1.3, .8); } }
  whoosh(p, big = 1) { for (let i = 0; i < 9 * big; i++) { const a = rnd(0, 6.28), v = rnd(.3, 1.6); this.fx.fire([p[0], p[1] + .15, p[2]], [Math.cos(a) * v, rnd(1.4, 3.4), Math.sin(a) * v], { life: rnd(.25, .5), size: rnd(.25, .5), grow: .5 }); } }
  strip(a, b, w, c, v0, v1) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e = [a[0] - c.x, a[1] - c.y, a[2] - c.z], s = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...s) || 1, k = w / l, S = s.map(v => v * k); this.jet.add(a.map((v, i) => v - S[i]), a.map((v, i) => v + S[i]), b.map((v, i) => v + S[i]), b.map((v, i) => v - S[i]), 0, v0, 1, v1, [0, 1, 0]); }
  bead(p, s, cam) { const { r, u } = cam; this.jet.add(p.map((v, i) => v - (r[i] + u[i]) * s), p.map((v, i) => v + (r[i] - u[i]) * s), p.map((v, i) => v + (r[i] + u[i]) * s), p.map((v, i) => v - (r[i] - u[i]) * s), .3, .3, .7, .7, [0, 1, 0]); }
  stream(dt, c, B) { // dibuja los chorros en el aire
    const { jet } = this, T = this.time; jet.start(); for (const [id, r] of this.runs) {
      while (r.length && T - r[0].t0 > r[0].J.T + .3) r.shift(); if (!r.length) { this.runs.delete(id); continue; }
      const point = (q, s, off = q.off) => { const p = flow(q.J, s), k = Math.max(0, 1 - s / .34); return p.map((v, i) => v + off[i] * k * k); }; let prev = null;
      r.forEach((q, n) => {
        const s = T - q.t0, J = q.J; if (!q.hit && s >= J.T && !J.lost) { q.hit = true; this.splash(J.end, 3); if (n % 2 === 0 && Math.random() < .35) this.audio.play('chapoteo', { p: J.end, vol: .16, rate: 1.5, ref: 3 }); } const next = r[n + 1], linked = next?.join, SUB = 4, off = q.nozzle ? q.nozzle.map((v, i) => v - J.p[i]) : q.off; if (!q.join) prev = null;
        for (let i = 0; i < (linked ? SUB : 1); i++) { const u = i / SUB, s2 = linked ? mix(s, T - next.t0, u) : s, end = linked ? mix(J.T, next.J.T, u) : J.T; if (s2 > end || s2 < 0) { prev = null; continue; } const a = point(q, s2, off), b = linked ? point(next, s2, next.nozzle ? next.nozzle.map((v, k) => v - next.J.p[k]) : next.off) : a, p = a.map((v, k) => mix(v, b[k], u)), w = .011 + Math.min(.03, s2 * .034) * (.75 + .5 * hash(q.seed + i)); if (prev && Math.hypot(...p.map((v, k) => v - prev[k])) < 1.6) this.strip(prev, p, w, c, s2 * 2, s2 * 2 + .5); prev = p; if (s2 > .22 && hash(q.seed * 3 + i) < .55) { const h = hash(q.seed + i * 5) - .5; this.bead([p[0] + h * s2 * .3, p[1] - .02 - s2 * s2 * .32 * hash(q.seed + i), p[2] + (hash(q.seed + i * 9) - .5) * s2 * .3], .009 + hash(i + q.seed) * .014, B); } }
        if (!next && q.nozzle && s < .1) { const a = q.nozzle; if (prev) this.strip(prev, a, .0105, c, 0, .5); }
      });
    }
    for (let i = this.drops.length - 1; i >= 0; i--) { const q = this.drops[i]; q.t += dt; q.v[1] -= 9 * dt; for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; if (q.t > .42) { this.drops.splice(i, 1); continue; } this.bead(q.p, q.s * (1 - q.t / .6), B); } jet.end();
  }
  ground(dt, t) { // los charcos: crecen al caer y se encogen al consumirse
    let move = this.dirty; for (const x of this.l.values()) { const left = x.lit && t > x.lit ? sat((x.out - t) / 1.8) : 1, to = x.r * (.35 + .65 * left); if (Math.abs(to - x.s) > .004) { x.s += (to - x.s) * (1 - Math.exp(-dt * 7)); move = true; } } if (!move) return; this.dirty = false; const { pool } = this; pool.start();
    for (const x of [...this.l.values()].sort((a, b) => b.h - a.h)) { const [X, Y, Z] = x.p, y = Y + .012 + x.h * .0022, c = Math.cos(x.a) * x.s * 1.62, s = Math.sin(x.a) * x.s * 1.62, u = (x.k & 1) / 2, v = (x.k >> 1) / 2, C = .7071; /* la mancha ocupa el 84 % de su cuadro */ pool.add([X + (c * -C - s * C) * 1, y, Z + (s * -C + c * C)], [X + (c * C - s * C), y, Z + (s * C + c * C)], [X + (c * C + s * C), y, Z + (s * C - c * C)], [X + (c * -C + s * C), y, Z + (s * -C - c * C)], u + .002, v + .002, u + .498, v + .498, [0, 1, 0]); } pool.end();
  }
  burn(dt, t, c, B) { // las llamas
    const { fire, fx } = this; fire.start(); const lit = []; this.since += dt; for (const x of this.l.values()) {
      if (!x.lit || t < x.lit || t > x.out) continue; const d = Math.hypot(x.p[0] - c.x, x.p[1] - c.y, x.p[2] - c.z); lit.push([d, x]); if (!x.told) { x.told = true; if (t - x.lit < .5) { if (d < 40) this.whoosh(x.p, .5); if (this.since > .16) { this.since = 0; this.audio.play('prende', { p: x.p, vol: .85, ref: 5, vary: .14 }); } } if (!this.burnt.some(q => q[3] > this.time && Math.hypot(q[0] - x.p[0], q[1] - x.p[1], q[2] - x.p[2]) < 1.35)) { this.burnt.push([...x.p, this.time + 14]); if (this.burnt.length > 40) this.burnt.shift(); fx.decal(x.p, 1, 1, x.r * 1.75, fx.T.scorch, 24); } }
      const up = sat((t - x.lit) / .22), k = up * sat((x.out - t) / 1.3) ** .6, pop = 1 + .55 * sat(1 - (t - x.lit) / .4), N = d > 30 ? 2 : Math.max(3, Math.round(x.r * 6.5)); for (let i = 0; i < N; i++) { const a = i * 2.4 + x.a, q = Math.sqrt((i + .5) / N) * x.r * .82, h1 = hash(x.n + i * 7.3), H = (.44 + .52 * h1) * (1.16 - .5 * q / Math.max(.2, x.r)) * k * pop * (.86 + .14 * Math.sin(this.time * 9 + i * 2 + x.n)), w = H * .3 + .05, f = Math.floor(this.time * 11 + h1 * 6) % 6, X = x.p[0] + Math.cos(a) * q, Z = x.p[2] + Math.sin(a) * q, y = x.p[1] + .01, [rx, , rz] = B.f, flip = h1 > .5; fire.add([X - rx * w, y, Z - rz * w], [X + rx * w, y, Z + rz * w], [X + rx * w, y + H, Z + rz * w], [X - rx * w, y + H, Z - rz * w], (f + (flip ? .98 : .02)) / 6, 0.005, (f + (flip ? .02 : .98)) / 6, .995, B.n); }
    } fire.end(); if (!lit.length) { for (const k of [0, 1]) this.audio.stop('gas' + k); return; }
    lit.sort((a, b) => a[0] - b[0]); this.due += dt * Math.min(26, lit.length * 5); for (; this.due >= 1; this.due--) { const x = lit[Math.floor(Math.random() ** 1.6 * lit.length)][1], a = rnd(0, 6.28), s = Math.sqrt(Math.random()) * x.r * .7, o = [x.p[0] + Math.cos(a) * s, x.p[1] + rnd(.3, .7), x.p[2] + Math.sin(a) * s]; if (Math.random() < .45) fx.part('smoke', o, [rnd(-.2, .2), rnd(1, 1.7), rnd(-.2, .2)], { life: rnd(.9, 1.7), size: .2, grow: .8, op: .34 }).m.material.uniforms.uAmb.value.set(.16, .14, .13); else fx.part('spark', o, [rnd(-.5, .5), rnd(1.2, 2.6), rnd(-.5, .5)], { life: rnd(.3, .8), size: rnd(.03, .07), g: -.4 }); }
    const near = lit[0], other = lit.find(([, x]) => Math.hypot(x.p[0] - near[1].p[0], x.p[2] - near[1].p[2]) > 4); [near, other].forEach((q, i) => { if (!q) return this.audio.stop('gas' + i); const x = q[1], w = rnd(.85, 1.15), k = sat((x.out - t) / 1.5); fx.glow([x.p[0], x.p[1] + .8, x.p[2]], 9 + Math.min(4, lit.length * .3), [.95 * w, .5 * w, .16 * w]); this.audio.loop('gas' + i, 'fuego', { p: x.p, vol: .8 * k, ref: 2.6, roll: 1.5, rate: 1 + i * .06 }); });
  }
  update(dt, time, t, cam) { // time: reloj del dibujo; t: hora del servidor
    this.time = time; const m = cam.matrixWorld.elements, l = Math.hypot(m[0], m[2]) || 1, B = { r: [m[0], m[1], m[2]], u: [m[4], m[5], m[6]], f: [m[0] / l, 0, m[2] / l], n: [-m[2] / l, 0, m[0] / l] }, c = cam.position; this.stream(dt, c, B); this.ground(dt, t); this.burn(dt, t, c, B); if (this.pool.n) this.pool.o.material.uniforms.uAmb.value.setScalar(.35 + .5 * this.shade(c));
  }
  shade(c) { if (this.time > (this.look || 0)) { this.look = this.time + .4; const u = this.jet.o.material; this.station.light([c.x, c.y, c.z], u); const a = u.uniforms.uAmb.value, d = u.uniforms.uDirC.value; this.lum = Math.min(1, (a.x + a.y + a.z) / 3 + (d.x + d.y + d.z) / 5); } return this.lum || .5; }
}
