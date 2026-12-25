// Cuchillos en la mano: cómo se saca, se clava y se luce cada uno. El daño es el mismo para todos (WEAPONS[0], en shared/config.js).
//   hand: [t, x, y, z, rx, ry, rz], se suma a la postura del puño. x a la derecha, z hacia quien lo lleva; rx sube la punta, ry la lleva a la izquierda, rz la tumba a la izquierda.
//   knife: lo mismo, pero solo el cuchillo: gira dentro de la mano o vuela sobre ella. ring: gira sobre la anilla.  left: [t, x, y, z] la otra mano.
//   toss: [t, altura] lo que sube al lanzarlo.
//   open: [t, a, b] lo abierta que está la hoja (0, abierta). En la mariposa, a es la hoja respecto al mango que se agarra y b el otro mango respecto a la hoja.
//   hide: [desde, hasta] sin hoja a la vista.  snd: [t, sonido, volumen, tono].
import * as THREE from 'three'; import { KNIVES } from '/shared/loot.js';
const PI = Math.PI, T = 2 * PI, OFF = [[0, 0, 0, 0], [.25, -.03, -.2, .1]], AWAY = end => [...OFF, [end - .4, -.03, -.2, .1], [end, 0, 0, 0]];
const CUTS = {
  cutA: { hand: [[0], [.05, .07, .07, .05, .3, -.8, -.5], [.15, -.13, .02, -.16, -.4, .9, -1.4], [.23, -.2, 0, -.1, -.55, 1.2, -1.5], [.44]] },
  cutB: { hand: [[0], [.06, -.16, .03, .03, .1, 1, 1], [.16, .04, .01, -.16, -.45, -.5, 1.4], [.24, .1, -.04, -.1, -.6, -.9, 1.3], [.46]] },
  stab: { hand: [[0], [.2, .06, .1, .13, -.15, -.15, -1], [.27, .06, .11, .15, -.2, -.2, -1.1], [.34, -.05, .03, -.24, -.3, .15, -1], [.47, -.05, .02, -.24, -.3, .15, -.95], [.78, .03, -.05, .05, .1, 0, -.25], [1.05]], left: [[0], [.24, .06, .05, -.05], [.36, -.06, -.06, .12], [.8]] },
};
const FLIP = (t, d, n = 1) => [[t], [t + d / 2, 0, 0, 0, -PI * n], [t + d, 0, 0, 0, -T * n]], TOSS = (t, d, h) => [0, .25, .5, .75, 1].map(u => [t + d * u, 4 * h * u * (1 - u)]); // volteo en el aire, de n vueltas
export const MOVESET = [
  { // bayoneta: sale de la funda y vuelta de muñeca
    draw: { hand: [[0, .1, -.34, .16, -1.2, -.3, .3], [.2, .05, -.1, .06, -.35, -.5, .5], [.36, -.07, .05, -.04, .35, .4, -.4], [.52, -.02, .02, 0, .1, .1, -.1], [.72]], snd: [[.02, 'saca_cuchillo']] },
    look: { hand: [[0], [.4, -.1, .06, 0, .2, .75, -.1], [1, -.105, .065, 0, .25, .85, -.05], [1.4, -.07, .07, 0, .5, -.75, .4], [2, -.07, .075, 0, .55, -.9, .45], [2.35, -.05, .03, 0, .1, .1, 0], [2.8]], knife: [[2.2], [2.55, 0, 0, 0, -T]], left: AWAY(2.8), snd: [[.05, 'swing', .15, 1.5], [1.05, 'swing', .15, 1.6], [2.2, 'swing', .3, 1.5]] },
  },
  { // navaja: golpe de muñeca, y la hoja se abre
    draw: { hand: [[0, .04, -.3, .06, -.2, .2], [.26, -.05, .01, -.02, .1, .4, -.3], [.35, -.05, .03, .01, .35, .35, -.7], [.43, -.06, -.02, -.05, -.15, .4, -.2], [.62, -.03, 0, -.02, .05, .15, -.1], [.9]], open: [[0, -2.95], [.35, -2.95], [.43, .14], [.48, -.05], [.54]], snd: [[.05, 'saca_navaja']] },
    look: { hand: [[0], [.4, -.1, .07, 0, .15, .8, -.1], [.95, -.1, .07, 0, .2, .85, -.1], [1.1, -.1, .09, .02, .4, .8, -.5], [1.4, -.1, .06, 0, .1, .8, 0], [1.7, -.1, .08, .02, .4, .8, -.5], [1.8, -.1, .04, -.02, -.05, .8, 0], [2.1, -.08, .07, 0, .5, -.6, .4], [2.6, -.08, .07, 0, .5, -.7, .4], [3.1]], open: [[1], [1.3, -2.95], [1.7, -2.95], [1.78, .14], [1.83, -.05], [1.9]], left: AWAY(3.1), snd: [[.05, 'swing', .15, 1.5], [1.35, 'saca_navaja', .8]] },
  },
  { // bowie: cruzado desde la cadera izquierda, y una vuelta en el aire
    draw: { hand: [[0, -.22, -.32, .1, -.9, 1.5, -.6], [.24, -.14, -.05, -.02, -.2, 1.2, -.9], [.42, .03, .03, -.02, .15, -.15], [.52, 0, -.03], [.6, 0, .02], [.84, 0, -.03, 0, -.1], [1.05]], knife: FLIP(.54, .3), toss: TOSS(.54, .3, .13), snd: [[.02, 'saca_bowie']] },
    look: { hand: [[0], [.4, -.12, .06, 0, .15, .8, -.05], [1, -.12, .065, 0, .2, .9], [1.25, -.05, -.02, 0, 0, .3], [1.35, -.05, .04, 0, .1, .3], [2, -.05, -.04, 0, -.1, .3], [2.3, -.07, .07, 0, .5, -.7, .35], [2.8, -.07, .07, 0, .5, -.8, .35], [3.2]], knife: FLIP(1.3, .66, 2), toss: TOSS(1.3, .66, .26), left: AWAY(3.2), snd: [[.05, 'swing', .15, 1.3], [1.3, 'swing', .4, 1.2], [1.62, 'swing', .25, 1.4], [1.95, 'pegar', .3, 1.5]] },
  },
  { // stiletto: se aprieta el botón y salta la hoja
    draw: { hand: [[0, .03, -.3, .06, .3], [.24, -.06, .03, -.03, .4, .55, -.4], [.36, -.06, .03, -.03, .4, .55, -.4], [.4, -.06, .045, 0, .6, .55, -.4], [.5, -.06, .03, -.03, .4, .5, -.4], [.85]], open: [[0, -2.9], [.35, -2.9], [.41, .1], [.45, -.03], [.5]], hide: [0, .355], snd: [[.02, 'saca_stiletto']] },
    look: { hand: [[0], [.4, -.1, .06, 0, .15, .8, -.1], [.9, -.1, .06, 0, .2, .85, -.1], [1.2, -.08, .03, .02, .2, .6, -.3], [1.9, -.08, .05, 0, .35, .6, -.3], [2, -.08, .065, .02, .55, .6, -.3], [2.15, -.08, .05, 0, .35, .55, -.3], [2.5, -.06, .07, 0, .5, -.7, .4], [3, -.06, .07, 0, .5, -.8, .4], [3.4]], knife: [[1.3], [1.75, 0, 0, 0, 0, T]], open: [[.95], [1.2, -2.95], [1.92, -2.95], [1.98, .1], [2.03, -.03], [2.08]], hide: [1.19, 1.925], left: AWAY(3.4), snd: [[.05, 'swing', .15, 1.6], [1.15, 'dry', .35, 1.3], [1.3, 'swing', .25, 1.6], [1.55, 'saca_stiletto']] },
  },
  { // kukri: por encima del hombro, con todo el peso
    draw: { hand: [[0, .1, .3, .25, 1.9, -.3, .2], [.2, .08, .2, .1, 1.5, -.2], [.36, -.05, -.05, -.12, -.4, .3, -.2], [.5, -.07, -.08, -.1, -.55, .4, -.3], [.95]], snd: [[.02, 'saca_kukri']] },
    stab: { hand: [[0], [.2, .03, .17, .12, 1.1, -.25, .1], [.27, .03, .19, .13, 1.2, -.25, .1], [.37, -.06, .02, -.2, -.55, .2, -.1], [.5, -.07, -.02, -.17, -.7, .25, -.1], [.8, 0, -.04, 0, -.15], [1.1]], left: [[0], [.24, .05, .05, -.05], [.38, -.06, -.06, .1], [.8]] },
    look: { hand: [[0], [.45, -.13, .05, 0, .05, .85, -.05], [1.1, -.13, .055, 0, .1, .95], [1.6, -.09, .1, .02, .9, .2, -1.2], [2.1, -.09, .1, .02, .95, .1, -1.3], [2.5, -.05, .05, 0, .4, -.6, .5], [3, -.05, .05, 0, .4, -.7, .5], [3.4]], left: AWAY(3.4), snd: [[.05, 'swing', .2, 1.1], [1.15, 'swing', .2, 1], [2.1, 'swing', .2, 1.1]] },
  },
  { // karambit: gira con el dedo en la anilla
    ring: true,
    draw: { hand: [[0, .05, -.3, .08], [.22, -.05, .03, -.02, 0, .2, -.1], [.7, -.05, .03, -.02, 0, .2, -.1], [1.05]], knife: [[0, 0, .02, -.06, 2 * T], [.7, 0, .02, -.06, .5], [.86]], snd: [[.02, 'saca_karambit']] },
    stab: { hand: [[0], [.22, .05, -.1, .1, -.3, -.8, 1.1], [.27, .05, -.11, .1, -.3, -.85, 1.2], [.37, -.12, .07, -.2, .2, .8, 1.3], [.5, -.16, .1, -.17, .3, 1.1, 1.3], [1.05]], left: [[0], [.24, .05, .05, -.05], [.38, -.06, -.06, .1], [.8]] },
    look: { hand: [[0], [.35, -.1, .06, 0, 0, .5, -.1], [1.9, -.1, .07, 0, 0, .5, -.1], [2.3, -.1, .08, 0, .5, -.4, .7], [2.9, -.1, .08, 0, .55, -.5, .75], [3.3]], knife: [[.15], [.4, 0, .02, -.06, -.6], [1.7, 0, .02, -.06, -4 * T + .6], [1.95, 0, 0, 0, -4 * T]], left: AWAY(3.3), snd: [[.35, 'swing', .3, 1.7], [.7, 'swing', .3, 1.75], [1.05, 'swing', .3, 1.8], [1.4, 'swing', .3, 1.75], [1.85, 'pegar', .25, 1.7]] },
  },
  { // mariposa: se abre, se cierra y se vuelve a abrir
    draw: { hand: [[0, .04, -.3, .06], [.2, -.04, .01, -.02, -.1, .3, -.3], [.34, -.05, .03, -.02, .15, .3, -.7], [.48, -.05, 0, -.02, -.2, .3, -.2], [.62, -.05, .03, -.02, .2, .3, -.8], [.78, -.03, 0, 0, 0, .1, -.2], [1.05]], open: [[0, PI, -PI], [.2, PI, -PI], [.35, 0, -PI], [.49], [.63, 2.5, -2.2], [.78]], snd: [[.04, 'saca_mariposa']] },
    look: { hand: [[0], [.3, -.1, .05, 0, .1, .4, -.2], [.55, -.1, .07, 0, .3, .4, -.8], [.8, -.1, .04, 0, 0, .4, -.1], [1.05, -.1, .07, 0, .3, .4, .5], [1.3, -.1, .04, 0, 0, .4, -.1], [1.55, -.1, .06, 0, .1, .5], [2.2, -.08, .08, 0, .5, -.6, .4], [2.6, -.08, .08, 0, .5, -.7, .4], [3]], knife: FLIP(1.35, .55), toss: TOSS(1.35, .55, .12), open: [[.25], [.5, 0, -PI], [.75, PI, -PI], [1, 0, -PI], [1.25], [1.4], [1.6, 2.4, -2.1], [1.9]], left: AWAY(3), snd: [[.25, 'saca_mariposa'], [1.3, 'saca_mariposa', .8, 1.1]] },
  },
];
const end = c => Math.max(...['hand', 'knife', 'left', 'open'].map(k => c[k]?.at(-1)[0] || 0));
for (const m of MOVESET) for (const k of ['draw', 'look', 'stab', 'cutA', 'cutB']) { m[k] ??= CUTS[k]; m[k].T = end(m[k]); }

function at(l, t, n) { // valor de una pista en t: pasa por todos los fotogramas sin frenar en cada uno ni pasarse
  const o = Array(n).fill(0); if (!l) return o; let i = l.findIndex(f => f[0] > t); if (i === 0 || (i < 0 && !(i = l.length))) return o.map((_, j) => l[0][j + 1] || 0); if (i === l.length) return o.map((_, j) => l.at(-1)[j + 1] || 0);
  const a = l[i - 1], b = l[i], d = b[0] - a[0], u = (t - a[0]) / d, v = (f, j) => f[j + 1] || 0, slope = (p, q, j) => (v(q, j) - v(p, j)) / (q[0] - p[0]), tan = (k, j) => { if (k < 1 || k > l.length - 2) return 0; const x = slope(l[k - 1], l[k], j), y = slope(l[k], l[k + 1], j); return x * y <= 0 ? 0 : 2 * x * y / (x + y); };
  for (let j = 0; j < n; j++) o[j] = v(a, j) * (2 * u ** 3 - 3 * u * u + 1) + v(b, j) * (3 * u * u - 2 * u ** 3) + d * (tan(i - 1, j) * (u ** 3 - 2 * u * u + u) + tan(i, j) * (u ** 3 - u * u)); return o;
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), SIZE = { hand: 6, knife: 6, left: 3, open: 2, toss: 1 }, X = new THREE.Vector3(1, 0, 0), zero = () => Object.fromEntries(Object.entries(SIZE).map(([k, n]) => [k, Array(n).fill(0)]));
/** Lo que hace el cuchillo de alguien. hear(sonido, volumen, tono) */
export class Knife {
  constructor(hear) { this.hear = hear; this.n = 0; this.name = ''; this.t = 0; this.mix = 1; this.from = this.now = zero(); }
  get model() { return KNIVES[this.n].model; }
  get busy() { return !!this.name; }
  play(name) { this.from = Object.fromEntries(Object.entries(this.now).map(([k, l]) => [k, l.map((x, i) => k === 'open' || (k !== 'left' && k !== 'toss' && i > 2) ? wrap(x) : x)])); this.name = name; this.t = 0; this.mix = name === 'draw' ? 1 : 0; this.heard = -1; }
  stop() { this.name = ''; this.mix = 1; this.from = this.now = zero(); }
  update(dt, ring) {
    const C = this.name && MOVESET[this.n][this.name], P = zero(); this.mix = Math.min(1, this.mix + dt / (this.name === 'look' ? .16 : .06)); this.gone = !!C?.hide && this.t >= C.hide[0] && this.t < C.hide[1];
    if (C) {
      for (const s of C.snd || []) if (s[0] > this.heard && s[0] <= this.t) this.hear?.(s[1], s[2] ?? 1, s[3] ?? 1); this.heard = this.t; for (const k in P) P[k] = at(C[k], this.t, SIZE[k]);
      if (ring && MOVESET[this.n].ring && C.knife) { q.setFromEuler(e.set(...P.knife.slice(3))); w.copy(ring).sub(v.copy(ring).applyQuaternion(q)); P.knife[0] += w.x; P.knife[1] += w.y; P.knife[2] += w.z; } // gira sobre la anilla
      if (this.mix < 1) for (const k in P) P[k] = P[k].map((x, i) => this.from[k][i] + (x - this.from[k][i]) * this.mix); this.t += dt; if (this.t >= C.T) { this.name = ''; this.mix = 1; }
    }
    return this.now = P;
  }
  /** Piezas que se abren, para Gun.update */
  parts(gun) {
    const [a, b] = this.now.open, S = { parts: {}, gone: new Set(this.gone ? ['blade'] : []), loaded: true }; if (!gun.p.blade) return S; S.parts.blade = [0, 0, 0, a, 0, 0];
    if (gun.p.mango) { v.copy(gun.at.mango).sub(gun.at.blade); w.copy(v).applyAxisAngle(X, a).sub(v); S.parts.mango = [w.x, w.y, w.z, a + b, 0, 0]; } return S;
  }
  /** Coloca el cuchillo: p y q son los del puño, y acaban siendo los del cuchillo */
  place(gun, p, r) { const k = this.now.knife; q.setFromEuler(e.set(k[3], k[4], k[5])); gun.o.position.copy(v.set(k[0], k[1], k[2])).applyQuaternion(r).add(p); gun.o.position.y += this.now.toss[0]; gun.o.quaternion.copy(r).multiply(q); }
}
