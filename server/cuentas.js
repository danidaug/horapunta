// Cuentas: entrar con Google para tener la colección en cualquier aparato. Es opcional y solo existe si están las variables GOOGLE_CLIENT_ID, SUPABASE_URL y SUPABASE_KEY.
// De Google no se guarda ni el nombre ni el correo: solo la huella de su número de usuario. Cada cuenta tiene un código de 24 letras que funciona como el de 16 de los navegadores.
import crypto from 'node:crypto';
import { GIFT, FOUNDER, later } from '../shared/loot.js';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', WAIT = 7000, CERTS = 'https://www.googleapis.com/oauth2/v3/certs', print = s => crypto.createHash('sha256').update(s).digest('hex');
const part = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
// Comprueba que la credencial es de Google, para este juego y de ahora: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
export class Google {
  constructor(client, { certs = CERTS, now = Date.now, get = fetch } = {}) { Object.assign(this, { client, certs, now, get, keys: new Map(), until: 0, tried: 0 }); }
  async key(kid) { // las claves de Google cambian cada pocos días: se guardan lo que diga su cabecera
    const t = this.now(); if (t < this.until && this.keys.has(kid)) return this.keys.get(kid); if (t < this.until && t - this.tried < 60000) return null; // una clave inventada no hace preguntar a Google sin parar
    this.tried = t; const r = await this.get(this.certs, { signal: AbortSignal.timeout(WAIT) }); if (!r.ok) throw new Error('claves de Google: ' + r.status); const l = (await r.json()).keys; this.keys = new Map(l.map(k => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })]));
    this.until = t + 1000 * Math.max(300, +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600)); return this.keys.get(kid) || null;
  }
  async who(token) { // el número de usuario, o null si no vale
    if (typeof token !== 'string') return null; const l = token.split('.'); if (l.length !== 3) return null; let h, d; try { h = part(l[0]); d = part(l[1]); } catch { return null; } if (h?.alg !== 'RS256' || typeof h.kid !== 'string' || !d) return null;
    const k = await this.key(h.kid); if (!k || !crypto.verify('RSA-SHA256', Buffer.from(l[0] + '.' + l[1]), k, Buffer.from(l[2], 'base64url'))) return null;
    const t = this.now() / 1000; if (d.aud !== this.client || !['accounts.google.com', 'https://accounts.google.com'].includes(d.iss) || !(d.exp > t - 30) || (d.nbf ?? 0) > t + 300) return null; return typeof d.sub === 'string' && /^\w{1,255}$/.test(d.sub) ? d.sub : null;
  }
}
// La tabla «cuentas» de Supabase (tools/cuentas.sql), por su API.
export class Table {
  constructor(url, key, { get = fetch } = {}) { this.base = new URL('/rest/v1/', url).href; this.url = this.base + 'cuentas'; this.get = get; this.head = { apikey: key, 'content-type': 'application/json', ...(key.startsWith('eyJ') && { authorization: 'Bearer ' + key }) }; } // las claves antiguas van en las dos cabeceras
  async ask(method, query, body, prefer, url = this.url) { const r = await this.get(url + query, { method, headers: { ...this.head, ...(prefer && { prefer }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(WAIT) }); if (!r.ok) throw Object.assign(new Error(`base de datos: ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`), { status: r.status }); return method === 'GET' || url !== this.url ? r.json() : null; }
  async find(col, v) { return (await this.ask('GET', `?${col}=eq.${v}&select=quien,clave,datos&limit=1`))[0] || null; } // v es siempre una huella: solo cifras y letras de la a a la f
  put(row) { return this.ask('POST', '?on_conflict=quien', { ...row, visto: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal'); }
  number(quien) { return this.ask('POST', '', { q: quien }, null, this.base + 'rpc/dar_numero'); } // tools/fundadores.sql
  async given() { return (await this.ask('GET', '?select=numero&order=numero.desc&limit=1', undefined, null, this.base + 'fundadores'))[0]?.numero || 0; }
  drop(quien) { return this.ask('DELETE', `?quien=eq.${quien}`, undefined, 'return=minimal'); }
}
export class Accounts {
  constructor(profiles, google, table, { secret, lag = 2000, max = 3000 }) { Object.assign(this, { profiles, google, table, secret, lag, max, late: new Set(), busy: new Map(), timer: null, off: 0, at: 0, free: undefined, gone: new Set() }); this.live = profiles.live; profiles.changed = r => this.touch(r); }
  code(quien) { return [...crypto.createHmac('sha256', this.secret).update('cuenta:' + quien).digest().subarray(0, 24)].map(b => ABC[b % 32]).join(''); }
  one(k, f) { const last = this.busy.get(k) || Promise.resolve(), job = last.catch(() => { }).then(f); this.busy.set(k, job); job.catch(() => { }).then(() => { if (this.busy.get(k) === job) this.busy.delete(k); }); return job; } // lo de una misma cuenta, de uno en uno
  up(row, clave) { const r = this.profiles.mend({ pts: 0, own: [], dance: 0, knife: 0, boxes: 0, ...row.datos }); r.seen = Date.now(); Object.defineProperty(r, 'h', { value: clave }); Object.defineProperty(r, 'who', { value: row.quien }); this.live.set(clave, r); this.trim(); return r; }
  trim() { if (this.live.size <= this.max) return; for (const [k, r] of [...this.live].sort((a, b) => a[1].seen - b[1].seen).slice(0, Math.ceil(this.max / 10))) if (!this.late.has(r) && !this.saving?.has(r) && Date.now() - r.seen > 2 * 3600e3) this.live.delete(k); }
  // Trae una cuenta a la memoria. false si no existe; si la base de datos no contesta, falla
  load(key) { const h = this.profiles.print(key), known = this.live.get(h); if (known && !this.may(known)) return Promise.resolve(true); return this.one(h, async () => { let r = this.live.get(h); if (!r) { const row = await this.table.find('clave', h); if (!row) return false; r = this.live.get(h) || this.up(row, h); } await this.grant(r); return true; }); }
  // Las primeras cuentas se llevan un número y su skin. Si no está la tabla (tools/fundadores.sql), no hay nada que dar y se vuelve a mirar al cabo de un rato.
  may(r) { return !r.num && Date.now() >= this.off && !(r.ask > Date.now()) && !this.gone.has(r.who); }
  async grant(r) {
    if (!this.may(r)) return; let n; try { n = await this.table.number(r.who); } catch (e) { if (e.status !== 404) r.ask = Date.now() + 60000; this.fault(e); return; }
    if (!Number.isInteger(n)) { r.ask = Infinity; return; } r.num = n; this.profiles.mend(r); if (this.free !== undefined) this.free = Math.min(this.free, FOUNDER.max - n); this.touch(r);
  }
  fault(e) { if (e.status === 404) { this.off = Date.now() + 300000; this.free = undefined; } else console.error('Números de las primeras cuentas:', e.message); }
  async left() { // cuántos quedan; undefined si no se sabe
    const t = Date.now(); if (t < this.off || t - this.at < 20000) return this.free; this.at = t; try { this.free = Math.max(0, FOUNDER.max - await this.table.given()); } catch (e) { this.fault(e); } return this.free;
  }
  // Entra con la credencial de Google. mine: la colección que había en ese navegador, que se suma a la cuenta
  async enter(token, mine) {
    const sub = await this.google.who(token); if (!sub) return null; const quien = print('google:' + sub), key = this.code(quien), h = this.profiles.print(key);
    return this.one(h, async () => {
      let r = this.live.get(h), born = false, more = false; const row = r ? null : await this.table.find('quien', quien); if (!r && row) r = this.up(row, h);
      if (!r) { born = true; r = this.up({ quien, datos: mine ? { ...this.profiles.view(mine) } : { pts: GIFT } }, h); }
      else if (mine && mine.own.length + mine.pts / GIFT > 1) { const own = new Set([...r.own, ...mine.own]); more = own.size > r.own.length || mine.pts > r.pts; r.own = [...own]; r.pts = Math.max(r.pts, mine.pts); } // el sobre de regalo no cuenta: si no, bastaría con abrir otro navegador para tener más
      if (mine) Object.assign(r, later(r, mine)); r.seen = Date.now(); try { await this.table.put(this.row(r)); } catch (e) { if (born) this.live.delete(h); throw e; } this.late.delete(r); await this.grant(r);
      if (mine) { mine.pts = 0; mine.own = []; mine.skin = r.skin; mine.dance = mine.knife = 0; delete mine.day; delete mine.run; this.profiles.mend(mine); if (mine.seen) this.profiles.keep(mine); } // ya está en la cuenta: no puede sumarse a otra
      return { key, r, born, more };
    });
  }
  row(r) { return { quien: r.who, clave: r.h, datos: this.profiles.view(r) }; }
  async drop(key) { const h = this.profiles.print(key); if (!await this.load(key)) return false; return this.one(h, async () => { const r = this.live.get(h); if (!r) return false; await this.table.drop(r.who); if (r.num) this.gone.add(r.who); /* que nadie los gaste borrando y volviendo a entrar */ this.late.delete(r); this.live.delete(h); return true; }); }
  touch(r) { r.seen = Date.now(); if (this.live.get(r.h) !== r) return; this.late.add(r); this.timer ??= setTimeout(() => this.save(), this.lag); } // si se borró a mitad de una ronda, no vuelve a aparecer
  async save() { // varios cambios seguidos se guardan de una vez; lo que falle se queda para la siguiente
    clearTimeout(this.timer); this.timer = null; const l = this.saving = new Set([...(this.saving || []), ...this.late]); this.late.clear(); let bad = false;
    await Promise.all([...l].map(r => this.one(r.h, async () => { if (this.live.get(r.h) === r) await this.table.put(this.row(r)); }).catch(e => { bad = true; if (this.live.get(r.h) === r) this.late.add(r); console.error('No se pudo guardar una cuenta:', e.message); }).finally(() => l.delete(r))));
    if (bad) this.timer ??= setTimeout(() => this.save(), Math.max(this.lag, 5000)); return !bad;
  }
}
// Con lo que haya en las variables de entorno, o null
export function accounts(profiles, env) {
  const { GOOGLE_CLIENT_ID: id, SUPABASE_URL: url, SUPABASE_KEY: key, SEAL_KEY: secret, GOOGLE_CERTS: certs } = env, some = id || url || key; if (!some) return null;
  if (!id || !url || !key || !secret) { console.error('Cuentas apagadas: faltan', Object.entries({ GOOGLE_CLIENT_ID: id, SUPABASE_URL: url, SUPABASE_KEY: key, SEAL_KEY: secret }).filter(e => !e[1]).map(e => e[0]).join(', ')); return null; }
  try { return new Accounts(profiles, new Google(id.trim(), certs ? { certs } : {}), new Table(url.trim(), key.trim()), { secret }); } catch (e) { console.error('Cuentas apagadas:', e.message); return null; }
}
