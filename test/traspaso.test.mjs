// La mudanza de la colección de gibbed.vercel.app a gibbed.io: se ejecutan los guiones de las dos páginas con navegadores de mentira
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const page = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), HOME = page('index.html').match(/<script id="traspaso">([^]*?)<\/script>/)[1], PASS = page('pasar.html').match(/<script>([^]*?)<\/script>/)[1], K = 'ultimo-metro';
const seal = v => Buffer.from(JSON.stringify(v)).toString('base64url') + '.firma', col = (key, own, pts = 0, more = {}) => ({ key, seal: seal({ own, pts }), hi: false, ...more }), OLD = 'https://gibbed.vercel.app', NEW = 'https://gibbed.io', A1 = 'ABCDEFGHJKLMNPQR', B1 = 'STUVWXYZ23456789';
class Store { constructor() { this.m = new Map(); } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } }
function browser() {
  const disk = {}, tab = {}, at = (o, u) => o[u] ||= new Store(); const b = { visits: [], store: o => at(disk, o), get: o => JSON.parse(at(disk, o).getItem(K)), put: (o, v) => at(disk, o).setItem(K, JSON.stringify(v)), newTab() { for (const k in tab) delete tab[k]; } };
  b.open = (url, { agent = 'Chrome', referrer = '' } = {}) => { for (let i = 0; i < 9; i++) { const u = new URL(url); let next = null; b.visits.push(u.href); const doc = { referrer, write() { } }; const w = { location: { get origin() { return u.origin; }, get pathname() { return u.pathname; }, get search() { return u.search; }, get hash() { return u.hash; }, replace(x) { next = new URL(x, u).href; } }, localStorage: at(disk, u.origin), sessionStorage: at(tab, u.origin), document: doc, navigator: { userAgent: agent }, history: { replaceState(a, c, x) { u.href = new URL(x, u).href; } }, matchMedia: () => ({ matches: false }), crypto, atob }; w.top = w.self = w; vm.runInNewContext(u.pathname === '/pasar.html' ? PASS : HOME, w); if (!next) { b.referrer = doc.referrer; return u.href; } referrer = u.origin + '/'; url = next; } throw new Error('da vueltas sin parar'); };
  return b;
}
test('traspaso: quien ya jugaba en la dirección antigua encuentra su colección en la nueva, y se conservan enlace y procedencia', () => {
  const b = browser(); b.put(OLD, col(A1, ['n9', 'k2'], 40, { name: 'Ñandú 🎯', sens: 2 })); assert.equal(b.open(NEW + '/en/?sala=ABCDE&x=1#debug', { referrer: 'https://ejemplo.com/' }), NEW + '/en/?sala=ABCDE&x=1#debug'); assert.equal(b.referrer, 'https://ejemplo.com/'); const s = b.get(NEW); assert.equal(s.key, A1); assert.equal(s.name, 'Ñandú 🎯'); assert.equal(s.sens, 2); assert.equal(s.hi, false); assert.equal(b.visits.length, 3);
  b.newTab(); b.open(NEW + '/'); assert.equal(b.visits.length, 4, 'solo la primera vez'); assert.equal(b.open(OLD + '/?sala=ABCDE'), NEW + '/?sala=ABCDE');
});
test('traspaso: con dos colecciones se queda la que más vale y la otra se guarda', () => {
  let b = browser(); b.put(OLD, col(A1, ['n9', 'k2', 'd3'])); b.put(NEW, col(B1, ['n5'], 10, { name: 'Ana', lang: 'en' })); b.open(NEW + '/'); let s = b.get(NEW); assert.equal(s.key, A1); assert.equal(s.name, 'Ana'); assert.equal(s.lang, 'en'); assert.equal(s.antes.key, B1); assert.ok(s.antes.seal);
  b = browser(); b.put(OLD, col(A1, ['n9'])); b.put(NEW, col(B1, ['n5', 'n6', 'n7'], 10)); b.open(NEW + '/'); s = b.get(NEW); assert.equal(s.key, B1); assert.equal(s.antes.key, A1);
  b = browser(); b.put(OLD, { key: A1, name: 'Ana', hi: false }); b.put(NEW, col(B1, ['n5'])); b.open(NEW + '/'); assert.equal(b.get(NEW).key, B1);
});
test('traspaso: quien llega por primera vez, los buscadores y las demás direcciones no notan nada', () => {
  let b = browser(); assert.equal(b.open(NEW + '/'), NEW + '/'); assert.equal(b.get(NEW), null, 'sigue siendo la primera visita'); b.open(NEW + '/'); assert.equal(b.visits.length, 4);
  for (const [u, agent] of [[NEW + '/', 'Googlebot/2.1'], [OLD + '/', 'Chrome'], ['http://192.168.1.129:3000/', 'Chrome'], ['http://localhost:3000/#debug', 'Chrome']]) { b = browser(); assert.equal(b.open(u, { agent }), u); assert.equal(b.visits.length, 1); }
});
test('traspaso: un enlace de otra persona no cambia la colección ni saca la tuya a otro sitio', () => {
  let b = browser(); b.put(NEW, col(B1, ['n5'])); const evil = encodeURIComponent(JSON.stringify(col(A1, Array(40).fill('n9')))); assert.equal(b.open(`${NEW}/#traspaso=${'a'.repeat(24)}.${evil}`), NEW + '/'); assert.equal(b.get(NEW).key, B1); b.open(`${NEW}/#traspaso=.${evil}`); assert.equal(b.get(NEW).key, B1);
  for (const to of ['//malo.com/', '@malo.com/', 'https://malo.com/', '/\\malo.com', '.malo.com/', '%', '/x#traspaso=1.2']) { b = browser(); b.put(OLD, col(A1, ['n9'])); assert.equal(new URL(b.open(`${OLD}/pasar.html#${'a'.repeat(24)}.${to === '%' ? to : encodeURIComponent(to)}`)).origin, NEW, to); assert.ok(b.visits.every(v => [OLD, NEW].includes(new URL(v).origin)), to); }
});
