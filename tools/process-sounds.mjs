// Convierte las tomas de ElevenLabs (source-sounds/) en los sonidos del juego (public/assets/sfx/):
// recorta silencios, sube el cuerpo del sonido, normaliza y baja a 22 kHz mono, como en una PSX.
// Uso: node tools/process-sounds.mjs            (todos)
//      node tools/process-sounds.mjs deagle caza  (solo esos; los demás no se tocan)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'source-sounds'), OUT = path.join(root, 'public/assets/sfx'); const ONLY = process.argv.slice(2); if (!ONLY.length) fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SR = 22050;
// nombre: [tomas, {drive: saturación suave, keep: no recortar el inicio, loop: [desde, hasta], cut: bucle con compás, sin fundido, hp: quita los graves por debajo de esos Hz, max: segundos como mucho, parts: montaje de la recarga, from: desde qué segundo de cada toma, rev: al revés}]
const PLAN = {
  revolver: [[1, 3, 4], { drive: 3.2 }], shotgun: [[1, 3, 2], { drive: 3 }], dry: [[2], {}],
  revolver_reload: [[3], { level: true, keep: true }], shotgun_reload: [[1], { level: true, keep: true }],
  swing: [[1, 3, 4], { gain: .5 }], punch: [[1, 3, 4], { drive: 2 }], step: [[1, 2, 3, 4], { gain: .7 }],
  impact: [[1, 2, 3], {}], flesh: [[2, 4, 1], { drive: 1.6 }],
  hurt_m: [[1, 2, 3], {}], hurt_f: [[1, 2, 4], {}], death_m: [[1, 3], {}], death_f: [[1, 2], {}], death_x: [[1, 4], {}],
  train_horn: [[1], { drive: 1.6 }], train_hit: [[1, 3], { drive: 2 }], ammo: [[1], {}], health: [[1], {}], chime: [[1], {}],
  bodyfall: [[1, 4], {}], bell: [[2], {}],
  pa_train: [[1], { pa: true }], pa_minute: [[1], { pa: true }], pa_end: [[1], { pa: true }], pa_start: [[1], { pa: true }],
  train_loop: [[3], { loop: [4.0, 7.5], level: true }], explosion: [[2, 3, 1], { drive: 2.6 }], kick: [[1, 3, 4], { drive: 2 }], power: [[4], {}], fuse: [[3], { loop: [.8, 2.4], fade: .5, level: true }], dance: [[4], { loop: [0, 16 * 60 / 130], cut: true, drive: 1.4 }], // 16 golpes a 130 por minuto
  pa_first: [[1], { pa: true }], pa_double: [[1], { pa: true }], pa_triple: [[1], { pa: true }], pa_streak: [[1], { pa: true }], pa_power: [[1], { pa: true }], pa_luna: [[1], { pa: true }], pa_cabezones: [[1], { pa: true }], pa_punos: [[1], { pa: true, max: 1.3 }] /* solo «Ronda especial» */, pa_dinamita: [[1], { pa: true }], pa_punta: [[1], { pa: true }], pa_tiro: [[1], { pa: true }],
  pa_oficina: [[1], { pa: true }], pa_vote: [[1], { pa: true }], pa_dark: [[1], { pa: true }], pa_end_of: [[1], { pa: true }], pa_minute_of: [[1], { pa: true }], pa_cortes: [[1], { pa: true }], pa_power_of: [[1], { pa: true }], dark_off: [[1], { drive: 1.6 }], dark_on: [[1], {}], office: [[2], { loop: [1, 25], fade: .8 }],
  ambience: [[2], { loop: [0, 24], fade: .5 }], buzz: [[3], { loop: [0, 5], fade: .3 }],
  smg: [[1, 3], { drive: 2.6 }], trabuco: [[1, 3, 4], { drive: 3 }], minigun: [[3], { loop: [2, 6], fade: .4, drive: 2 }], spin: [[1], { loop: [2, 6], fade: .5 }], charge: [[2], { drive: 1.5 }], canon: [[1, 2, 4], { drive: 2.8 }], rocket: [[1, 3], { drive: 2.2 }], rocket_fly: [[2], { loop: [2, 6], fade: .5 }],
  katana: [[1, 2, 4], { gain: .8 }], slice: [[1, 2, 3], { drive: 1.5 }], taser: [[1, 2], { drive: 1.5 }], mina: [[4], {}], pickup: [[1, 4], {}], clatter: [[1, 3], {}], pa_suelo: [[1], { pa: true }],
  wind: [[4], { loop: [1, 26], fade: 1 }], siren: [[2], {}], pa_barrio: [[1], { pa: true }], pa_niebla: [[1], { pa: true }], pa_minute_ba: [[1], { pa: true }], pa_end_ba: [[1], { pa: true }], pa_power_ba: [[1], { pa: true }], pa_cerrada: [[1], { pa: true }],
  // un disparo propio para cada arma
  deagle: [[2, 3, 4], { drive: 3.4 }], beretta: [[1, 3, 4], { drive: 2.4, max: .7, gain: .8 }], cepo: [[1, 3, 2], { drive: 1.8 }], cepo_pon: [[1, 3], { gain: .8 }], fusil: [[2, 3, 4], { drive: 2.2, max: .6, gain: .65 }], franco: [[2, 3, 4], { drive: 3.8 }], caza: [[1, 2, 3], { drive: 3.2, max: 1.6 }], granada: [[1, 2, 4], { drive: 2 }], ballesta: [[1, 2, 4], { drive: 1.4 }],
  sierra: [[1, 3, 4], { gain: .75, max: 1.3 }], arpon: [[1, 2, 4], { drive: 1.8 }], bengala: [[1, 2, 4], { drive: 1.6, max: 1.4 }], gancho: [[2, 3, 4], { gain: .65 }], shuriken: [[2, 3, 4], { gain: .8 }], molotov: [[1, 3, 4], { gain: .7, max: 1.2 }], lapa: [[1, 2, 4], { hp: 150, gain: .8 }],
  bate: [[1, 2, 4], { hp: 220, drive: 1.6, gain: .8 }], batazo: [[5, 6, 7, 8], { drive: 2 }], llamas: [[1], { loop: [0, 5], fade: .5, drive: 1.6, gain: .75 }],
  // y lo que hace cada proyectil al llegar
  rebote: [[1, 3, 4], { max: 1 }], disco: [[1], { loop: [0, 3], fade: .4 }], clavar: [[1, 2, 4], { drive: 1.4 }], enganche: [[2, 3], { gain: .8 }], romper: [[2, 3, 4], { drive: 1.8, max: 1.6 }], pegar: [[1, 2], { drive: 1.6 }], fuego: [[3], { loop: [0, 5], fade: .5, level: true }],
  // los sobres: la carga, el rasgón y lo que sale
  sobre_carga: [[1], {}], sobre_oro: [[2], {}], sobre_rasga: [[2], { drive: 1.4 }], premio: [[1], { gain: .85 }], premio_epico: [[1], { drive: 1.3 }], premio_legendario: [[1], { drive: 1.3 }],
  // portales, cegadora, rayos y bastón mágico
  portales: [[1, 2, 4], { drive: 1.6, max: 1.5, gain: .85 }], cruce: [[2, 3, 4], { rev: true, drive: 1.3 }], portal: [[1], { loop: [1, 8], fade: 1, level: true }], cegadora: [[1, 2, 3, 4], { max: .4 }], destello: [[1, 2, 3, 4], { drive: 3 }], bote: [[1, 2, 3, 4], { gain: .8 }],
  jetpack: [[2], { loop: [.5, 5.2], fade: .6, drive: 1.5, gain: .8 }], gasolina: [[1], { loop: [.8, 4.8], fade: .6, drive: 1.3, gain: .7 }], prende: [[1, 2, 3], { drive: 1.5, max: 1 }],
  rayos: [[1], { loop: [1, 8], fade: .6, drive: 1.4, gain: .8 }], baston: [[1, 3, 4], { drive: 1.6 }],
  cubo: [[2, 4, 3], { from: [.45, .6, .28], max: .62, drive: 1.3 }], gob_grito: [[1, 2, 3, 4], { drive: 1.5 }], gob_risa: [[1, 3, 4, 2], { drive: 1.5, max: .95 }], gob_pelea: [[1, 2, 3, 4], { drive: 1.7, max: 1.6 }], gob_muerde: [[2, 4, 1, 3], { from: [.2, .2, .7, .6], max: .4, drive: 1.6 }], gob_ay: [[2, 4, 1, 3], { max: 1.1, drive: 1.4 }], poof: [[1, 2, 3, 4], { drive: 1.4 }], gallina: [[1, 3, 2, 4], { max: 1.3 }], graznido: [[2, 3, 4], { from: [1.85, 1.6, 1.85], drive: 1.4 }],
};
// La recarga de cada arma dura 2 s y cada golpe suena cuando se ve en su animación (public/js/anims.js):
// [toma (o archivo de otro sonido), desde, hasta, en qué segundo se pone, volumen]
const RELOADS = {
  smg: [[4, .01, .2, .4, .5], [4, .8, 1.05, 1.07, .6], [4, 1.13, 1.53, 1.56]],
  trabuco: [[1, .34, .57, .22, .5], [4, .89, 1.07, .7, .55], [1, 1.16, 1.34, .89, .55], [4, .89, 1.07, 1.12, .55], [1, 1.48, 1.74, 1.7]],
  minigun: [[2, .35, .85, .24, .5], [2, 1.09, 1.52, 1.1], ['spin_1', 1, 1.6, 1.38, .45]],
  canon: [[3, .12, 1.8, .3]],
  rocket: [[8, 3.3, 4.25, .42, .7], [8, .44, .75, 1.41]],
  taser: [[1, .23, .41, .24, .5], [1, 1.15, 1.33, 1.06, .6], [1, 1.44, 1.77, 1.28]],
  mina: [[7, .05, .6, .4, .6], [7, 1.84, 2.39, 1.3]],
  fusil: [[1, .27, .38, .37, .6], [1, 1.02, 1.2, 1.1, .9], [1, 1.24, 1.44, 1.5, .8], [1, 1.51, 1.63, 1.69]],
  franco: [[1, .25, .36, .33, .5], [1, .61, .75, 1.02, .8], [1, .85, .99, 1.3, .8], [1, 1.2, 1.46, 1.54]],
  granada: [[7, 1.45, 1.66, .22, .5], [6, .61, .96, .55, .7], [6, 1.2, 1.55, .79, .7], [7, .76, 1.11, 1.03, .7], [7, 1.94, 2.23, 1.46], [7, 1.45, 1.66, 1.7, .6]],
  gasolina: [['llamas_reload_3', 1.53, 1.83, .3, .6], ['llamas_reload_4', 1.46, 1.8, .92], ['gasolina_2', .3, .55, 1.38, .8], ['gasolina_2', .3, .6, 1.62]],
  llamas: [[3, 1.53, 1.83, .33, .6], [3, 1.53, 1.83, 1.19], [3, 1.2, 1.45, 1.42, .5], [4, 1.46, 1.8, 1.64, .6]],
  ballesta: [[1, .53, 1.26, .21, .8], [1, 1.3, 1.54, 1.46]],
  beretta: [[3, .12, .32, .24, .6], [1, .11, .24, 1.0, .7], [2, .66, .8, 1.12, .7], [4, 1.26, 1.7, 1.5]], // caen los cargadores, entran los dos y se cierran las correderas
  cepo: [['swing_1', 0, .3, .5, .3], ['cepo_pon_3', .28, 1, 1.15]],
  deagle: [[3, .61, .87, .2, .6], [4, .7, .84, 1.11, .7], [3, 1.31, 1.68, 1.49]],
  caza: [[2, .44, .71, .25, .7], [3, .35, .51, .6, .45], [1, 1.06, 1.22, .82, .45], [3, .35, .51, 1.02, .45], [2, .89, 1.27, 1.6]],
  sierra: [[2, .63, 1.55, .75, .8], [2, .06, .37, 1.3]],
  arpon: [[1, .33, .47, .42, .5], [1, 1.28, 1.69, 1.06], [2, .07, .18, 1.28, .45], [2, .07, .18, 1.4, .45], [2, .07, .18, 1.52, .45], [2, .07, .18, 1.64, .45]],
  bengala: [[5, 1.45, 1.6, .27, .6], [5, 2.65, 2.82, 1.23, .7], [5, 3.28, 3.49, 1.52]],
  lapa: [[3, 0, .38, .42, .4], [3, .47, .53, 1.16, .8], [3, .47, .53, 1.28, .8], [3, .47, .53, 1.34, .8], [3, .47, .53, 1.4, .8], [3, .47, .53, 1.48, .8]],
  molotov: [[3, .25, .49, .46, .8], [4, 1.08, 1.24, 1.06, .6], [4, 1.08, 1.24, 1.3, .7], ['llamas_reload_4', 1.46, 1.9, 1.54, .6]],
  shuriken: [[7, .22, 1.07, .4, .9], [5, 1.7, 2.5, 1.1, .5]],
  cegadora: [['swing_1', 0, .3, .4, .4], ['cegadora_3', .45, .7, 1.14, .5], ['cegadora_1', 1.62, 1.95, 1.4]],
  rayos: [[1, .15, .6, .3, .5], [1, .15, .6, .7, .5], [4, 3, 4.3, .7, .9]],
  baston: [[3, 1.2, 2.55, .35]],
  cubo: [[2, .43, .56, .25, .7], [2, .69, 1.08, .55, .9], [3, .49, 1.6, .75, .6], [2, 1.3, 1.6, 1.4, 1]],
};
const SOFT = { lapa: .4, canon: .5, sierra: .75, granada: .8 }; // las que suenan sin parar, más bajas
const DRAWS = { // sacar cada cuchillo: [toma, desde, hasta, cuándo, volumen]; el golpe cae cuando se abre o se agarra (public/js/knives.js)
  cuchillo: [[1, 0.66, 1.27, 0.01, 1]],
  navaja: [['swing_1', 0, 0.3, 0.1, 0.25], [2, 0.03, 0.69, -0.0, 1]],
  bowie: [[2, 1.47, 2.52, 0.0, 1]],
  stiletto: [[1, 0.38, 1.04, -0.01, 1]],
  kukri: [[3, 0.42, 1.0, 0, 0.8], ['swing_1', 0, 0.35, 0.28, 0.7]],
  karambit: [[3, 0.5, 1.25, 0, 0.7], [1, 1.57, 1.82, 0.75, 1]],
  mariposa: [[1, 1.74, 1.93, 0.29, 0.8], [2, 1.43, 1.63, 0.43, 0.6], [3, 1.9, 2.1, 0.57, 0.8], [4, 2.35, 2.55, 0.72, 1]],
};
for (const [id, parts] of Object.entries(DRAWS)) PLAN['saca_' + id] = [[0], { parts }];
for (const [id, parts] of Object.entries(RELOADS)) PLAN[id + '_reload'] = [[0], { parts, gain: SOFT[id] }];
const decode = (f, af) => { const r = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(SRC, f), '-af', af.join(','), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e8 }); return new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + r.length)); };
const mount = (name, parts) => {
  const out = new Float32Array(2 * SR), at = s => Math.round(s * SR), F = at(.012);
  for (const [take, from, to, when, vol = 1] of parts) {
    const a = decode(`${typeof take === 'string' ? take : name + '_' + take}.mp3`, ['highpass=f=70']).slice(at(from), at(to)), pk = a.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6), end = Math.min(a.length, out.length - at(when)), tail = Math.min(at(.06), end >> 1);
    for (let k = 0; k < end; k++) out[at(when) + k] += a[k] / pk * vol * Math.min(1, k / F, (end - 1 - k) / tail);
  }
  return out;
};
const LIST = path.join(OUT, 'manifest.json'), manifest = ONLY.length && fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};
for (const n of ONLY) if (!PLAN[n]) throw new Error('No está en la lista: ' + n);
for (const [name, [takes, o]] of Object.entries(PLAN)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  manifest[name] = [];
  takes.forEach((t, i) => {
    const af = ['highpass=f=45']; if (o.hp) af.push(`highpass=f=${o.hp}`, `highpass=f=${o.hp}`);
    if (o.level) af.push('acompressor=threshold=0.03:ratio=8:attack=2:release=90:makeup=6');
    if (o.pa) af.push('highpass=f=420', 'lowpass=f=3300', 'acompressor=threshold=0.1:ratio=4:makeup=2', 'apad=pad_dur=1.2', 'aecho=0.8:0.6:90|210|340:0.35|0.22|0.12');
    let a = o.parts ? mount(name, o.parts) : decode(`${name}_${t}.mp3`, af); if (o.from) a = a.slice(Math.round(o.from[i] * SR)); if (o.rev) a = a.slice().reverse();
    const peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    let pk = peak(a);
    if (o.loop) { // bucle sin corte: el final se funde con lo que venía antes del inicio
      const s = Math.floor(o.loop[0] * SR), e = Math.min(a.length, Math.floor(o.loop[1] * SR)), f = o.cut ? 0 : Math.floor((o.fade || .4) * SR), b = a.slice(s, e - f); if (o.cut) for (let k = 0; k < 60; k++) { b[k] *= k / 60; b[b.length - 1 - k] *= k / 60; }
      for (let k = 0; k < f; k++) { const w = k / f; b[k] = a[s + k] * Math.sqrt(w) + a[e - f + k] * Math.sqrt(1 - w); } a = b;
    } else {
      if (!o.keep && !o.parts) { let s = a.findIndex(v => Math.abs(v) > pk * .06); s = Math.max(0, s - 60); a = a.slice(s); }
      let e = a.length; while (e > 200 && Math.abs(a[e - 1]) < pk * .006) e--; a = a.slice(0, Math.min(e, Math.round((o.max || 99) * SR)));
      const f = Math.min(o.max ? Math.round(.12 * SR) : 400, a.length); for (let k = 0; k < f; k++) a[a.length - 1 - k] *= k / f;
    }
    pk = peak(a); const d = o.drive || 1, g = (o.gain || 1) * .94;
    const pcm = Buffer.alloc(a.length * 2);
    for (let k = 0; k < a.length; k++) { let v = a[k] / pk; if (d > 1) v = Math.tanh(v * d) / Math.tanh(d); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * g)) * 32767), k * 2); }
    const file = `${name}${takes.length > 1 ? i + 1 : ''}.${o.loop ? 'wav' : 'mp3'}`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', '-', ...(o.loop ? [] : ['-b:a', '80k']), path.join(OUT, file)], { input: pcm });
    manifest[name].push(file);
  });
}
fs.writeFileSync(LIST, JSON.stringify(manifest));
console.log(Object.keys(manifest).length, 'sonidos');
