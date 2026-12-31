// Servidor web y de partida. Variables de entorno: PORT; ROUND (segundos), MAP, MODE, BOTS (rellena la sala con bots hasta ese número; 0, solo personas) y LEVEL (dificultad de los bots) fijan esa opción en todas las salas y la quitan de la votación; VOTE=0 quita la votación. PUBLIC=1: el juego está en internet, detrás de un proxy; PER_IP, conexiones a la vez desde la misma casa; ROOMS, salas a la vez; COMPRESS, 1 o 0: comprimir lo que se manda (de serie, solo en internet); CPU, núcleos que tiene el servidor, si el sistema no lo dice; SEAL_KEY, clave secreta para que cada navegador guarde una copia firmada de su colección. GOOGLE_CLIENT_ID, SUPABASE_URL y SUPABASE_KEY encienden las cuentas.
import http from 'node:http'; import os from 'node:os'; import dgram from 'node:dgram'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
import { Files } from './files.js'; import { Limits, LIMITS, who } from './limits.js'; import { nick, rude } from './names.js'; import { Game, TICK } from './game.js'; import { Rooms, ROOMS } from './rooms.js'; import { Board } from './board.js'; import { Profiles } from './profiles.js'; import { accounts } from './cuentas.js'; import { Press, cores } from './compresion.js'; import { BUILD } from '../shared/config.js'; import { FREE, FOUNDER } from '../shared/loot.js'; import { CHARACTERS } from '../shared/characters.js'; 
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), num = (v, d) => Number.isFinite(+v) && v !== undefined && v !== '' ? +v : d;
const PUBLIC = process.env.PUBLIC === '1', PORT = num(process.env.PORT, 3000), BOARD = process.env.BOARD_FILE || path.join(root, 'data/leaderboard.json'), board = new Board(BOARD), profiles = new Profiles(process.env.PROFILE_FILE || path.join(path.dirname(BOARD), 'profiles.json'), { lag: 1500, secret: process.env.SEAL_KEY || '' }), make = () => new Game({ board, profiles, bots: num(process.env.BOTS, null) === null ? null : Math.max(0, Math.min(12, Math.floor(+process.env.BOTS))), level: process.env.LEVEL, roundTime: process.env.ROUND ? Math.max(20, num(process.env.ROUND, 300)) : null, mode: process.env.MODE, map: process.env.MAP, vote: process.env.VOTE !== '0' });
const users = accounts(profiles, process.env); // null si no hay cuentas
const rooms = new Rooms({ make, max: Math.max(1, num(process.env.ROOMS, PUBLIC ? ROOMS.web : ROOMS.max)) });
const files = new Files(root, { fixed: PUBLIC }), limits = new Limits({ limits: { ...LIMITS, conns: num(process.env.PER_IP, LIMITS.conns) } });
// Direcciones para entrar desde la misma red. La primera es la de la conexión principal: conectar un socket UDP solo consulta la ruta, no envía nada.
const mainIp = () => new Promise(ok => { const s = dgram.createSocket('udp4'), end = ip => { try { s.close(); } catch { /* ya cerrado */ } ok(ip); }; s.once('error', () => end(null)); s.connect(53, '1.1.1.1', () => end(s.address().address)); });
async function lan() { const main = await mainIp(), all = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => i.address); return all.sort((a, b) => (b === main) - (a === main)).map(ip => `http://${ip}:${PORT}`); }
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/; // solo se enseña a quien ya entra por la red local
// La colección de alguien. Las nuevas van contadas: cada una trae un sobre de regalo y ocupa sitio.
const profile = (k, name, ip, seal) => profiles.valid(k) && k.length > 16 ? profiles.get(k) : profiles.valid(k) && (seal && profiles.unseal(k, seal), true) && (profiles.has(k) || limits.take('fresh', ip)) ? profiles.get(k) : null;
const read = (req, f, max = 4096) => { let s = ''; req.setEncoding('utf8'); req.on('error', () => { }); req.on('data', d => { s += d; if (s.length > max) req.destroy(); }); req.on('end', () => { let m = null; try { m = JSON.parse(s); } catch { } f(m && typeof m === 'object' ? m : null); }); };
const json = (res, o) => res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(o));
// Salas: GET da la lista; POST { n: nombre, p: contraseña } crea una.
function lobby(req, res) {
  if (req.method !== 'POST') { json(res, { l: rooms.list() }); return; }
  read(req, m => { if (!m) { res.writeHead(400).end(); return; } const ip = who(req, PUBLIC); if (!limits.take('room', ip)) { json(res, { no: 'wait' }); return; } const { room, no } = rooms.open({ name: m.n, pass: m.p, by: ip }); json(res, room ? rooms.card(room) : { no }); });
}
// Colección: { k: código, n: nombre, a: 'get', 'open' (con b: el sobre) o 'wear' }. Va en el cuerpo, para que el código no quede en ninguna dirección.
function collection(req, res) {
  read(req, async m => {
    if (!m || !profiles.valid(m.k)) { res.writeHead(400).end(); return; } if (m.k.length > 16) { try { if (!users) throw new Error('sin cuentas'); if (!await users.load(m.k)) { json(res, { gone: true }); return; } } catch (e) { fail(res, e); return; } } const r = profile(m.k, m.n, who(req, PUBLIC), m.s); if (!r) { res.writeHead(429).end(); return; }
    const out = m.a === 'open' ? profiles.open(r, m.b) : m.a === 'wear' ? { ok: profiles.wear(r, m) } : {}; json(res, { ...out, me: profiles.view(r), now: Date.now(), seal: profiles.seal(r) });
  });
}
const fail = (res, e) => { console.error('Cuentas:', e.message); if (!res.headersSent) res.writeHead(503).end(); };
// Cuentas: GET dice si las hay y cuántos números quedan para las primeras (left); POST { a: 'entrar', t: credencial de Google, k, s: la colección de ese navegador } da el código de la cuenta; { a: 'borrar', k } la borra para siempre.
function account(req, res) {
  if (req.method !== 'POST') { Promise.resolve(users?.left()).then(left => json(res, { google: users?.google.client || null, left })); return; } if (!users) { res.writeHead(404).end(); return; }
  read(req, async m => {
    const ip = who(req, PUBLIC); if (!m) { res.writeHead(400).end(); return; } if (!limits.take('login', ip)) { res.writeHead(429).end(); return; }
    try {
      if (m.a === 'borrar' && profiles.valid(m.k) && m.k.length > 16) { json(res, { ok: await users.drop(m.k) }); return; } if (m.a !== 'entrar') { res.writeHead(400).end(); return; }
      const mine = typeof m.k === 'string' && m.k.length === 16 ? profile(m.k, '', ip, m.s) : null, o = await users.enter(m.t, mine); if (!o) { res.writeHead(401).end(); return; } json(res, { k: o.key, born: o.born, more: o.more, me: profiles.view(o.r) });
    } catch (e) { fail(res, e); }
  }, 8192);
}
const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  if (url === '/health') { res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }).end('ok'); return; }
  if (url.startsWith('/api/')) res.setHeader('access-control-allow-origin', '*'); // la página puede estar en otro sitio; aquí no hay cookies: cada cual manda su código
  if (url.startsWith('/api/') && !limits.take('api', who(req, PUBLIC))) { res.writeHead(429, { 'retry-after': '5' }).end(); return; }
  if (url === '/api/collection' && req.method === 'POST') { collection(req, res); return; }
  if (url === '/api/cuenta' && ['GET', 'POST'].includes(req.method)) { account(req, res); return; }
  if (url === '/api/rooms' && ['GET', 'POST'].includes(req.method)) { lobby(req, res); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  if (url === '/api/leaderboard') { (LOCAL.test(req.headers.host || '') ? lan() : Promise.resolve([])).then(l => json(res, { top: board.top(10), online: rooms.online, lan: l[0] || null })); return; }
  files.serve(req, res, url).catch(e => { console.error('No se pudo servir', url, e.message); if (!res.headersSent) res.writeHead(500); res.end(); });
});
const press = new Press({ on: num(process.env.COMPRESS, PUBLIC ? 1 : 0) === 1, cores: cores(), say: s => console.log(s) });
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096, perMessageDeflate: false });
wss.on('connection', (ws, req) => {
  let p = null, room = null, wait = null, budget = 120, mark = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { }); const ip = who(req, PUBLIC);
  if (!limits.take('join', ip) || !limits.enter(ip)) { ws.send(JSON.stringify({ t: 'crowd' })); ws.close(); return; } const late = setTimeout(() => { if (!p) ws.terminate(); }, 10000); // quien conecta y no entra no ocupa sitio
  ws.on('message', (raw, bin) => {
    const n = Date.now(); budget = Math.min(160, budget + (n - mark) * .12); mark = n; if (--budget < 0) { ws.close(1008, 'demasiados mensajes'); return; }
    if (bin) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { hear(m); } catch (e) { console.error('Mensaje que ha fallado:', m.t, e); }
  });
  const hear = (m, ready) => {
    if (wait) { wait.push(m); return; } // se está trayendo su cuenta
    if (m.t === 'ping') { if (p && Number.isFinite(m.r)) p.ping = Math.max(0, Math.min(999, m.r)); ws.send(JSON.stringify({ t: 'pong', c: m.c, now: rooms.now() })); return; }
    if (!p) { if (m.t !== 'join') return; if (!ready && users && profiles.valid(m.key) && m.key.length > 16 && !profiles.has(m.key)) { wait = []; users.load(m.key).catch(e => console.error('Cuentas:', e.message)).then(() => { const l = wait; wait = null; if (ws.readyState !== 1) return; hear(m, true); for (const x of l) hear(x); }).catch(e => console.error('Al entrar con cuenta:', e)); return; } if (m.v !== BUILD) { ws.send(JSON.stringify({ t: m.v ? 'old' : 'closed' })); ws.close(); return; } /* página antigua: que recargue */
      const bye = t => { ws.send(JSON.stringify({ t })); ws.close(); }, name = nick(m.name); if (rude(name)) { bye('name'); return; }
      if (rooms.find(m.room)?.key && !limits.take('pass', ip)) { bye('crowd'); return; } /* para que nadie pruebe contraseñas sin parar */ const got = rooms.enter(m.room, m.pass); if (got.no) { bye(got.no); return; } room = got.room; rooms.run(room, game => {
      const prof = profile(m.key, m.name, ip, m.seal), zip = press.wire(m.z === 1), out = s => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(zip(s)); }; p = game.add({ name: name || CHARACTERS[prof && prof.skin !== FOUNDER.n ? prof.skin : FREE[0]].name, char: prof ? prof.skin : FREE[0], prof, send: null }); p.send = out; p.quit = () => ws.close(); ws.send(JSON.stringify({ ...game.welcome(p), room: rooms.card(room) })); game.cast({ t: 'joined', id: p.id, name: p.name }, p); for (const q of game.players.values()) if (!q.dead) out(JSON.stringify({ t: 'spawn', id: q.id, p: q.body.p, y: q.yaw, life: q.life, w: q.weapon })); if (!p.dead) game.ammo(p); }); return; }
    rooms.run(room, game => { if (m.t === 's') game.onState(p, m); else if (m.t === 'f') game.fire(p, m); else if (m.t === 'r') game.startReload(p); else if (m.t === 'k') game.kick(p, m); else if (m.t === 'g') game.toss(p, m); else if (m.t === 'c') game.hold(p, !!m.on); else if (m.t === 'x') game.hurl(p, m); else if (m.t === 'e') game.swap(p); else if (m.t === 'b') game.detonate(p); else if (m.t === 'h') game.unhook(p); else if (m.t === 'i') game.inspect(p); else if (m.t === 'v') game.vote(p, m); else if (m.t === 'q') game.pick(p, m); else if (m.t === 'w') game.choose(p, m); else if (m.t === 'say') game.say(p, m); });
  };
  ws.on('close', () => { clearTimeout(late); limits.leave(ip); if (p) rooms.run(room, game => game.remove(p)); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
setInterval(() => rooms.roster(), 2000);
let next = performance.now(); (function loop() { const n = performance.now(); let i = 0; press.tick(n - next); press.check(n / 1000); while (n >= next && i++ < 4) { rooms.tick(); next += 1000 / TICK; } if (n - next > 500) next = n; setTimeout(loop, Math.max(0, next - performance.now())); })();
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, async () => { profiles.flush(); if (users) await Promise.race([users.save(), new Promise(r => setTimeout(r, 9000))]); process.exit(0); }); // al apagar no se pierde ningún punto
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${PORT} está ocupado. Prueba con otro: $env:PORT=3001; npm start` : e); process.exit(1); });
server.listen(PORT, async () => { const l = await lan(); console.log(`GIBBED\n  En este equipo:  http://localhost:${PORT}\n  En la misma red: ${l[0] || '(sin red)'}${l.length > 1 ? `\n  Otras conexiones de este equipo: ${l.slice(1).join('  ')}` : ''}`); });
