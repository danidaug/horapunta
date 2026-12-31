// Puntos y colección de cada persona. Se guarda en data/profiles.json. La clave es un código que se inventa cada navegador; aquí solo queda su huella.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { PACKS, OLD, GIFT, FREE, KEY, GOOD, DANCES, SKINS, KNIVES, LOOT, FOUNDER, draw, owns, streak, today, later } from '../shared/loot.js';
const MAX = 20000, hash = k => crypto.createHash('sha256').update(k).digest('hex').slice(0, 32), any = l => l[crypto.randomInt(l.length)], fair = () => crypto.randomInt(2 ** 32) / 2 ** 32;
export class Profiles {
  // file: null para no guardar nada
  constructor(file, { random = fair, lag = 0, max = MAX, secret = '', clock = Date.now } = {}) { // lag: milisegundos que espera para guardar varios cambios de una vez, sin parar la partida; 0, al momento
    this.clock = clock; this.lag = lag; this.max = max; this.secret = secret; this.file = file; this.random = random; this.rows = new Map(); this.fresh = new Map(); this.live = new Map(); /* las cuentas (server/cuentas.js), que se guardan aparte */ if (!file) return;
    try { for (const [k, r] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) this.rows.set(k, this.mend(r)); } catch (e) { if (e.code !== 'ENOENT') { console.error('Colecciones ilegibles, se guarda una copia:', e.message); try { fs.copyFileSync(file, file + '.bak'); } catch { } } }
  }
  mend(r) { const own = r.own || []; r.pts += OLD * own.filter(id => /^s\d+$/.test(id)).length; /* las skins de los personajes que se quitaron: se devuelve lo que costó su caja */ r.own = own.filter(id => GOOD.has(id) && id !== FOUNDER.id); if (r.num) r.own.push(FOUNDER.id); /* la de las primeras cuentas va con su número */ if (!SKINS[r.skin] || !owns(r.own, 'n' + r.skin)) r.skin = FREE[0]; return r; } // quita lo que ya no existe
  valid(key) { return typeof key === 'string' && KEY.test(key); }
  print(key) { return hash(key); }
  has(key) { const h = hash(key); if (key.length > 16) return this.live.has(h); return this.rows.has(h) || this.fresh.has(h); }
  get(key) { // quien aún no ha ganado ni abierto nada no se guarda en el disco
    if (!this.valid(key)) return null; const h = hash(key); if (key.length > 16) return this.live.get(h) || null; const old = this.rows.get(h) || this.fresh.get(h); if (old) return old;
    const r = { pts: GIFT, own: [], skin: any(FREE), dance: 0, knife: 0, boxes: 0, seen: 0 }; Object.defineProperty(r, 'h', { value: h }); Object.defineProperty(r, 'born', { value: true, writable: true }); if (this.fresh.size >= 500) this.fresh.delete(this.fresh.keys().next().value); this.fresh.set(h, r); return r;
  }
  // Copia firmada, para servidores que pierden el disco al apagarse: la guarda cada navegador y la enseña al volver. Sin la clave secreta no se puede falsificar.
  sign(s) { return crypto.createHmac('sha256', this.secret).update(s).digest('base64url'); }
  seal(r) { if (!this.secret || !r?.h || !r.seen || r.who) return undefined; const s = Buffer.from(JSON.stringify({ ...this.view(r), h: r.h })).toString('base64url'); return s + '.' + this.sign(s); }
  unseal(key, seal) { // solo vale si el servidor no se acordaba de esa colección; lo que se haya ganado mientras tanto se junta
    if (!this.secret || !this.valid(key) || key.length > 16 || typeof seal !== 'string') return false; const h = hash(key), old = this.rows.get(h) || this.fresh.get(h); if (old && !old.born) return false;
    const [s, mac = ''] = seal.split('.'), a = Buffer.from(mac), b = Buffer.from(this.sign(s)); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false; let d; try { d = JSON.parse(Buffer.from(s, 'base64url')); } catch { return false; } if (d.h !== h) return false;
    const r = old || Object.defineProperty({}, 'h', { value: h }); if (old) old.born = false; Object.assign(r, { pts: old?.seen ? Math.max(old.pts, d.pts) : d.pts, own: [...new Set([...d.own, ...(old?.own || [])])], skin: d.skin, dance: d.dance, knife: d.knife, boxes: Math.max(d.boxes, old?.boxes || 0), ...later(d, old) }); this.mend(r); this.keep(r); return true;
  }
  pay(r, n) { if (!(n > 0)) return; r.pts += Math.round(n); this.keep(r); }
  daily(r) { const day = today(this.clock()), s = streak(r, day); if (s.done) return 0; r.day = day; r.run = s.n + 1; return s.next; } // apunta que hoy ha jugado y dice cuánto le toca, una sola vez al día; pagarlo es cosa de pay
  open(r, pack) { // { id } de lo que ha salido, con dup si ya se tenía, o { no } con el motivo
    const p = typeof pack === 'string' && Object.hasOwn(PACKS, pack) ? PACKS[pack] : null; if (!p) return { no: 'pack' }; if (r.pts < p.price) return { no: 'points' }; if (LOOT.every(g => owns(r.own, g.id))) return { no: 'all' }; // con todo completo no se cobra
    const g = draw(r.own, pack, this.random), dup = owns(r.own, g.id); r.pts -= p.price; if (!dup) r.own.push(g.id); r.boxes++; this.keep(r); return dup ? { id: g.id, dup } : { id: g.id };
  }
  wear(r, { skin, dance, knife } = {}) { let ok = false; if (Number.isInteger(skin) && GOOD.has('n' + skin) && owns(r.own, 'n' + skin)) { r.skin = skin; ok = true; } if (Number.isInteger(dance) && DANCES[dance] && owns(r.own, 'd' + dance)) { r.dance = dance; ok = true; } if (Number.isInteger(knife) && KNIVES[knife] && owns(r.own, 'k' + knife)) { r.knife = knife; ok = true; } if (ok) this.keep(r); return ok; }
  view(r) { return { pts: r.pts, own: r.own, skin: r.skin, dance: r.dance, knife: r.knife || 0, boxes: r.boxes, ...(r.num && { num: r.num }), ...(r.run && { day: r.day, run: r.run }) }; } // las colecciones de antes no tienen cuchillo: el de serie
  keep(r) {
    if (r.who) { this.changed?.(r); return; }
    r.seen = Date.now(); if (r.h) { this.fresh.delete(r.h); if (!this.rows.has(r.h)) this.rows.set(r.h, r); } const used = q => q.boxes > 1 || q.pts > 0; if (this.rows.size > this.max) { const l = [...this.rows].sort((a, b) => used(a[1]) - used(b[1]) || a[1].seen - b[1].seen); for (const [k] of l.slice(0, Math.max(this.rows.size - this.max, Math.floor(this.max / 50)))) this.rows.delete(k); } // primero sobran las que solo abrieron el sobre de regalo
    if (this.lag) this.timer ??= setTimeout(() => this.save(), this.lag); else this.flush();
  }
  text() { return JSON.stringify(Object.fromEntries(this.rows)); }
  async save() { // sin parar la partida; si mientras tanto hay cambios, keep ya ha pedido otra vez
    if (this.saving) { this.timer = setTimeout(() => this.save(), this.lag); return; } this.timer = null; if (!this.file) return; this.saving = true;
    try { await fs.promises.mkdir(path.dirname(this.file), { recursive: true }); await fs.promises.writeFile(this.file + '.tmp', this.text()); await fs.promises.rename(this.file + '.tmp', this.file); } catch (e) { console.error('No se pudieron guardar las colecciones:', e.message); this.timer ??= setTimeout(() => this.save(), 5000); } finally { this.saving = false; }
  }
  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; } if (this.file) try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.ya', this.text()); fs.renameSync(this.file + '.ya', this.file); } catch (e) { console.error('No se pudieron guardar las colecciones:', e.message); }
  }
}
