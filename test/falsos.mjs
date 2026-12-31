// Un Google y una Supabase de mentira, para probar las cuentas sin salir de este equipo.
import http from 'node:http'; import crypto from 'node:crypto';
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const CLIENT = 'juego-de-prueba.apps.googleusercontent.com';
export function token(sub, { key = privateKey, kid = 'k1', alg = 'RS256', ...more } = {}) { const t = Math.floor(Date.now() / 1000), s = b64({ alg, kid, typ: 'JWT' }) + '.' + b64({ iss: 'https://accounts.google.com', aud: CLIENT, sub, email: 'nadie@example.com', name: 'Nadie', iat: t, exp: t + 3600, ...more }); return s + '.' + crypto.sign('RSA-SHA256', Buffer.from(s), key).toString('base64url'); }
export const stranger = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
export async function falsos() {
  const o = { rows: new Map(), down: false, certs: 0, puts: 0, nums: null, /* new Map(): está la tabla de los números */ asked: [], heads: [] }, body = req => new Promise(ok => { let s = ''; req.on('data', d => { s += d; }).on('end', () => ok(s)); });
  const sv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), send = (c, v) => res.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' }).end(v === undefined ? undefined : JSON.stringify(v));
    if (u.pathname === '/certs') { o.certs++; send(200, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] }); return; }
    if (o.nums && req.headers.apikey === 'sb_secret_prueba' && u.pathname === '/rest/v1/fundadores') { if (o.down) { send(503, {}); return; } send(200, o.nums.size ? [{ numero: Math.max(...o.nums.keys()) }] : []); return; }
    if (o.nums && req.headers.apikey === 'sb_secret_prueba' && u.pathname === '/rest/v1/rpc/dar_numero') { const { q } = JSON.parse(await body(req)); if (o.down) { send(503, {}); return; } o.calls = (o.calls || 0) + 1; let n = [...o.nums].find(e => e[1] === q)?.[0] ?? null; if (!n && o.rows.has(q)) { n = Math.max(0, ...o.nums.keys()) + 1; if (n > 100) n = null; else o.nums.set(n, q); } send(200, n); return; }
    if (u.pathname !== '/rest/v1/cuentas') { send(404, {}); return; } o.asked.push(req.method + ' ' + u.search); o.heads.push(req.headers); const s = await body(req); if (o.down) { send(503, { message: 'pausada' }); return; } if (req.headers.apikey !== 'sb_secret_prueba') { send(401, {}); return; }
    const col = ['quien', 'clave'].find(k => u.searchParams.has(k)), v = col && u.searchParams.get(col).replace(/^eq\./, ''), hit = col && [...o.rows.values()].find(r => r[col] === v);
    if (req.method === 'GET') send(200, hit ? [{ quien: hit.quien, clave: hit.clave, datos: hit.datos }] : []); else if (req.method === 'POST') { const r = JSON.parse(s); o.puts++; o.rows.set(r.quien, { ...o.rows.get(r.quien), ...r }); send(201); } else if (req.method === 'DELETE') { if (hit) { o.rows.delete(hit.quien); for (const [n, q] of o.nums || []) if (q === hit.quien) o.nums.set(n, null); } res.writeHead(204).end(); } else send(405, {});
  });
  await new Promise(ok => sv.listen(0, '127.0.0.1', ok)); o.url = 'http://127.0.0.1:' + sv.address().port; o.close = () => { sv.closeAllConnections?.(); sv.close(); }; o.env = { GOOGLE_CLIENT_ID: CLIENT, SUPABASE_URL: o.url, SUPABASE_KEY: 'sb_secret_prueba', SEAL_KEY: 'secreto', GOOGLE_CERTS: o.url + '/certs' }; return o;
}
