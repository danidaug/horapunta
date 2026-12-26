// Salas: cada una es una partida aparte, con su mapa, su votación y sus bots. Las crea quien quiere jugar y desaparecen solas al quedarse vacías.
import crypto from 'node:crypto'; import { useMap } from '../shared/map.js'; import { MAX_PLAYERS } from '../shared/config.js'; import { clean, rude } from './names.js';
export const ROOMS = { max: 30, web: 10, name: 24, pass: 20, wait: 900, empty: 90, each: 3, hold: 180 }; // max: salas a la vez; web: lo mismo en internet, donde el servidor gratuito tiene poca CPU; hold: segundos que una sin estrenar no se quita aunque falte sitio; name y pass: letras; wait: segundos que espera a que entre alguien por primera vez; empty: los que aguanta al vaciarse; each: salas vacías por persona
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', hash = s => crypto.createHash('sha256').update(s).digest(), secret = s => String(s ?? '').normalize('NFC').trim().slice(0, ROOMS.pass);
export class Rooms {
  constructor({ make, now = () => performance.now() / 1000, max = ROOMS.max } = {}) { this.make = make; this.now = now; this.max = max; this.all = new Map(); }
  // La física y las reglas leen el mapa «en juego», que es uno para todo el proceso: antes de tocar una sala hay que poner el suyo.
  run(r, f) { useMap(r.game.map); return f(r.game); }
  people(r) { return r.game.humans().length; }
  idle(by) { return [...this.all.values()].filter(r => !this.people(r) && (by === undefined || r.by === by)); } // vacías, de la más antigua a la más nueva
  open({ name, pass, by = null }) { // devuelve { room }, o { no: 'name' | 'full' }
    const n = clean(name, ROOMS.name) || 'Sala'; if (rude(n)) return { no: 'name' }; const mine = by ? this.idle(by) : []; if (mine.length >= ROOMS.each) this.all.delete(mine[0].id);
    if (this.all.size >= this.max) { const old = this.idle().find(r => r.used || this.now() - r.seen > ROOMS.hold) || (by ? null : this.idle()[0]); if (!old) return { no: 'full' }; this.all.delete(old.id); }
    const used = new Set([...this.all.values()].map(r => r.name.toLowerCase())); let as = n; for (let i = 2; used.has(as.toLowerCase()); i++) as = `${n.slice(0, ROOMS.name - 3)} ${i}`;
    let id; do id = Array.from(crypto.randomBytes(5), b => ABC[b % 32]).join(''); while (this.all.has(id)); const key = secret(pass), t = this.now(), room = { id, name: as, key: key ? hash(key) : null, by, used: false, seen: t, fails: 0, game: this.make() }; this.all.set(id, room); return { room };
  }
  find(id) { return typeof id === 'string' ? this.all.get(id.trim().toUpperCase()) || null : null; }
  enter(id, pass) { // ¿se puede entrar? { room }, o { no: 'gone' | 'pass' | 'full' }
    const room = this.find(id); if (!room) return { no: 'gone' }; if (room.key && !crypto.timingSafeEqual(room.key, hash(secret(pass)))) return { no: 'pass' }; return this.people(room) >= MAX_PLAYERS ? { no: 'full' } : { room };
  }
  card(r) { return { id: r.id, n: r.name, lock: r.key ? 1 : 0 }; }
  list() { return [...this.all.values()].map(r => ({ ...this.card(r), c: this.people(r), max: MAX_PLAYERS, bots: r.game.rivals().bots, map: r.game.map, mode: r.game.mode, phase: r.game.active ? r.game.phase : 'new' })).sort((a, b) => b.c - a.c); }
  get online() { let n = 0; for (const r of this.all.values()) n += this.people(r); return n; }
  tick() {
    const t = this.now(); for (const r of [...this.all.values()]) {
      if (this.people(r)) { r.used = true; r.seen = t; } else if (t - r.seen > (r.used ? ROOMS.empty : ROOMS.wait)) { this.all.delete(r.id); continue; }
      try { this.run(r, g => g.tick()); r.fails = 0; } catch (e) { if (!r.fails++) console.error('Fallo en una sala:', e); if (r.fails > 60) { this.all.delete(r.id); for (const p of r.game.humans()) p.quit?.(); } } // si una se rompe, las demás siguen
    }
  }
  roster() { for (const r of this.all.values()) if (r.game.active) r.game.roster(); }
}
