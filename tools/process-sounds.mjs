// Convierte las tomas de ElevenLabs (source-sounds/) en los sonidos del juego (public/assets/sfx/):
// recorta silencios, sube el cuerpo del sonido, normaliza y baja a 22 kHz mono, como en una PSX.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'source-sounds'), OUT = path.join(root, 'public/assets/sfx'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SR = 22050;
// nombre: [tomas, {drive: saturación suave, keep: no recortar el inicio, loop: [desde, hasta], cut: bucle con compás, sin fundido}]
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
  pa_first: [[1], { pa: true }], pa_double: [[1], { pa: true }], pa_triple: [[1], { pa: true }], pa_streak: [[1], { pa: true }], pa_power: [[1], { pa: true }], pa_luna: [[1], { pa: true }], pa_cabezones: [[1], { pa: true }], pa_punos: [[1], { pa: true }], pa_dinamita: [[1], { pa: true }], pa_punta: [[1], { pa: true }], pa_tiro: [[1], { pa: true }],
  pa_oficina: [[1], { pa: true }], pa_vote: [[1], { pa: true }], pa_dark: [[1], { pa: true }], pa_end_of: [[1], { pa: true }], pa_minute_of: [[1], { pa: true }], pa_cortes: [[1], { pa: true }], pa_power_of: [[1], { pa: true }], dark_off: [[1], { drive: 1.6 }], dark_on: [[1], {}], office: [[2], { loop: [1, 25], fade: .8 }],
  ambience: [[2], { loop: [0, 24], fade: .5 }], buzz: [[3], { loop: [0, 5], fade: .3 }],
  smg: [[1, 3], { drive: 2.6 }], trabuco: [[1, 3, 4], { drive: 3 }], minigun: [[3], { loop: [2, 6], fade: .4, drive: 2 }], spin: [[1], { loop: [2, 6], fade: .5 }], charge: [[2], { drive: 1.5 }], canon: [[1, 2, 4], { drive: 2.8 }], rocket: [[1, 3], { drive: 2.2 }], rocket_fly: [[2], { loop: [2, 6], fade: .5 }],
  katana: [[1, 2, 4], { gain: .8 }], slice: [[1, 2, 3], { drive: 1.5 }], taser: [[1, 2], { drive: 1.5 }], mina: [[4], {}], pickup: [[1, 4], {}], clatter: [[1, 3], {}], pa_suelo: [[1], { pa: true }],
  wind: [[4], { loop: [1, 26], fade: 1 }], siren: [[2], {}], pa_barrio: [[1], { pa: true }], pa_niebla: [[1], { pa: true }], pa_minute_ba: [[1], { pa: true }], pa_end_ba: [[1], { pa: true }], pa_power_ba: [[1], { pa: true }], pa_cerrada: [[1], { pa: true }],
};
const manifest = {};
for (const [name, [takes, o]] of Object.entries(PLAN)) {
  manifest[name] = [];
  takes.forEach((t, i) => {
    const af = ['highpass=f=45'];
    if (o.level) af.push('acompressor=threshold=0.03:ratio=8:attack=2:release=90:makeup=6');
    if (o.pa) af.push('highpass=f=420', 'lowpass=f=3300', 'acompressor=threshold=0.1:ratio=4:makeup=2', 'apad=pad_dur=1.2', 'aecho=0.8:0.6:90|210|340:0.35|0.22|0.12');
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(SRC, `${name}_${t}.mp3`), '-af', af.join(','), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e8 });
    let a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    const peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    let pk = peak(a);
    if (o.loop) { // bucle sin corte: el final se funde con lo que venía antes del inicio
      const s = Math.floor(o.loop[0] * SR), e = Math.min(a.length, Math.floor(o.loop[1] * SR)), f = o.cut ? 0 : Math.floor((o.fade || .4) * SR), b = a.slice(s, e - f); if (o.cut) for (let k = 0; k < 60; k++) { b[k] *= k / 60; b[b.length - 1 - k] *= k / 60; }
      for (let k = 0; k < f; k++) { const w = k / f; b[k] = a[s + k] * Math.sqrt(w) + a[e - f + k] * Math.sqrt(1 - w); } a = b;
    } else {
      if (!o.keep) { let s = a.findIndex(v => Math.abs(v) > pk * .06); s = Math.max(0, s - 60); a = a.slice(s); }
      let e = a.length; while (e > 200 && Math.abs(a[e - 1]) < pk * .006) e--; a = a.slice(0, e);
      const f = Math.min(400, a.length); for (let k = 0; k < f; k++) a[a.length - 1 - k] *= k / f;
    }
    pk = peak(a); const d = o.drive || 1, g = (o.gain || 1) * .94;
    const pcm = Buffer.alloc(a.length * 2);
    for (let k = 0; k < a.length; k++) { let v = a[k] / pk; if (d > 1) v = Math.tanh(v * d) / Math.tanh(d); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * g)) * 32767), k * 2); }
    const file = `${name}${takes.length > 1 ? i + 1 : ''}.${o.loop ? 'wav' : 'mp3'}`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', '-', ...(o.loop ? [] : ['-b:a', '80k']), path.join(OUT, file)], { input: pcm });
    manifest[name].push(file);
  });
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest));
console.log(Object.keys(manifest).length, 'sonidos');
