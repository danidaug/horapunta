// Compresión de lo que se manda a cada jugador: gasta mucho menos de la mitad de datos a cambio de algo de procesador. La página lo deshace en public/js/inflar.js. Si la partida empieza a ir con retraso se apaga sola, y vuelve cuando lleva un rato tranquila.
import fs from 'node:fs'; import zlib from 'node:zlib';
// Cada mensaje se comprime por su cuenta, tomando como referencia el último estado de la partida que recibió esa persona. Como a toda la sala le llega el mismo, se comprime una vez para todos.
const HOW = { level: 6, windowBits: 12, memLevel: 5 };
export const MIN = 100; // lo más corto no compensa
export const LOAD = { every: 2, late: 25, hold: 30, most: 480 }; // every: segundos por medida; late: ms de retraso medio de la partida que la apagan; hold: segundos tranquilos para volver, que se doblan cada vez hasta most. No se mira el procesador: comprimir gasta tan poco que, si la partida va a su hora, apagarla no arregla nada
// Cuánto procesador hay, en núcleos: lo que diga el sistema (Linux lo apunta ahí) o, si no lo dice, el del plan gratis de Render cuando está en internet.
export function cores(env = process.env, read = f => fs.readFileSync(f, 'utf8')) {
  if (+env.CPU > 0) return +env.CPU; const get = f => { try { return read(f).trim(); } catch { return ''; } };
  const [a, b] = get('/sys/fs/cgroup/cpu.max').split(' ').map(Number); if (a > 0 && b > 0) return a / b; const q = +get('/sys/fs/cgroup/cpu/cpu.cfs_quota_us'), p = +get('/sys/fs/cgroup/cpu/cpu.cfs_period_us'); if (q > 0 && p > 0) return q / p; return env.PUBLIC === '1' ? .15 : 1;
}
export class Press {
  constructor({ on = true, cores = 1, used = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1e6; }, say = () => { }, load = LOAD } = {}) { Object.assign(this, { able: on, on, cores, used, say, load, late: 0, n: 0, calm: 0, wait: load.hold, up: 0, share: 0, at: null }); }
  tick(late) { this.late += Math.max(0, late); this.n++; } // en cada paso de la partida: ms de retraso
  check(t) { // t en segundos
    if (!this.able) return; const u = this.used(); if (this.at === null) { this.at = t; this.was = u; return; } const dt = t - this.at; if (dt < this.load.every) return;
    const { late, hold, most } = this.load, lag = this.n ? this.late / this.n : 0; this.share = (u - this.was) / dt / this.cores; this.at = t; this.was = u; this.late = this.n = 0;
    if (this.on) { this.up += dt; if (this.up > 600) this.wait = hold; if (lag > late) { this.hot = (this.hot || 0) + 1; if (this.hot >= 2) { this.on = false; this.calm = this.hot = 0; this.tell(lag); } } else this.hot = 0; return; } // dos medidas seguidas: un tirón suelto no cuenta
    if (lag < late / 2) { this.calm += dt; if (this.calm >= this.wait) { this.on = true; this.up = 0; this.wait = Math.min(most, this.wait * 2); this.tell(lag); } } else this.calm = 0;
  }
  tell(lag) { this.say(`Compresión ${this.on ? 'encendida' : 'apagada'}: procesador al ${Math.round(this.share * 100)} % y ${Math.round(lag)} ms de retraso`); }
  // Un «cable» por persona: recibe el texto y devuelve lo que hay que mandar, comprimido (bytes) o tal cual. can: si su página sabe descomprimir.
  wire(can) { let ref = ''; return s => { const out = can && this.on && s.length >= MIN ? this.pack(s, ref) : s; if (s.startsWith('{"t":"snap"')) ref = s; return out; }; }
  pack(s, ref) { const l = this.last; if (l && l.s === s && l.ref === ref) return l.b; const b = zlib.deflateRawSync(s, ref ? { ...HOW, dictionary: Buffer.from(ref) } : HOW); this.last = { s, ref, b }; return b; }
}
