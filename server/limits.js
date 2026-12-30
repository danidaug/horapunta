// Límites por persona, para que nadie acapare la sala ni llene el disco. En la red local no hay ninguno.
import net from 'node:net';
export const LIMITS = { conns: 8, join: { max: 30, per: 2 }, api: { max: 40, per: 1 }, fresh: { max: 12, per: 300 }, room: { max: 6, per: 20 }, pass: { max: 10, per: 5 }, login: { max: 10, per: 20 } }; // max: de golpe; per: segundos para recuperar uno
const LOCAL = /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i;
// Una dirección IPv6 cambia dentro de la misma casa: se cuenta la red entera (/64).
export function person(ip) {
  ip = String(ip || '').trim().replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, ''); const v = net.isIP(ip); if (v !== 6) return v ? ip : null;
  const [a, b] = ip.toLowerCase().split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : []; return (b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r]).slice(0, 4).map(h => h.replace(/^0+(?=.)/, '')).join(':');
}
// Quién es. Detrás de un proxy lo dice una cabecera; si no viene, no se limita: peor sería tomar a todo el mundo por la misma persona.
export function who(req, proxy) {
  if (proxy) return person(req.headers['cf-connecting-ip']) || person(String(req.headers['x-forwarded-for'] || '').split(',')[0]);
  const ip = String(req.socket.remoteAddress || '').replace(/^::ffff:(?=\d+\.)/i, ''); return LOCAL.test(ip) ? null : person(ip);
}
export class Limits {
  constructor({ now = () => Date.now() / 1000, limits = LIMITS } = {}) { this.now = now; this.limits = limits; this.used = new Map(); this.open = new Map(); }
  // ¿Puede hacerlo otra vez? Si puede, lo apunta.
  take(kind, ip) {
    if (!ip) return true; const { max, per } = this.limits[kind], t = this.now(), k = kind + ' ' + ip, r = this.used.get(k) || { n: 0, t, per }; r.n = Math.max(0, r.n - (t - r.t) / per); r.t = t; if (r.n > max - 1 + 1e-9) return false;
    r.n++; this.used.set(k, r); if (this.used.size > 20000) for (const [q, x] of this.used) if ((t - x.t) / x.per >= x.n) this.used.delete(q); return true;
  }
  enter(ip) { if (!ip) return true; const n = this.open.get(ip) || 0; if (n >= this.limits.conns) return false; this.open.set(ip, n + 1); return true; }
  leave(ip) { if (!ip) return; const n = this.open.get(ip) - 1; if (n > 0) this.open.set(ip, n); else this.open.delete(ip); }
}
