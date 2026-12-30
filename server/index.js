// Servidor web y de partida. Variables de entorno: PORT; ROUND (segundos), MAP, MODE, BOTS (rellena la sala con bots hasta ese número; 0, solo personas) y LEVEL (dificultad de los bots) fijan esa opción en todas las salas y la quitan de la votación; VOTE=0 quita la votación. PUBLIC=1: el juego está en internet, detrás de un proxy; PER_IP, conexiones a la vez desde la misma casa; ROOMS, salas a la vez; SEAL_KEY, clave secreta para que cada navegador guarde una copia firmada de su colección.
import http from 'node:http'; import os from 'node:os'; import dgram from 'node:dgram'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
import { Files } from './files.js'; import { Limits, LIMITS, who } from './limits.js'; import { clean, rude } from './names.js'; import { Game, TICK } from './game.js'; import { Rooms, ROOMS } from './rooms.js'; import { Board } from './board.js'; import { Profiles } from './profiles.js'; import { BUILD } from '../shared/config.js'; import { FREE } from '../shared/loot.js'; import { CHARACTERS } from '../shared/characters.js'; 
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), num = (v, d) => Number.isFinite(+v) && v !== undefined && v !== '' ? +v : d;
const PUBLIC = process.env.PUBLIC === '1', PORT = num(process.env.PORT, 3000), BOARD = process.env.BOARD_FILE || path.join(root, 'data/leaderboard.json'), board = new Board(BOARD), profiles = new Profiles(process.env.PROFILE_FILE || path.join(path.dirname(BOARD), 'profiles.json'), { lag: 1500, secret: process.env.SEAL_KEY || '' }), make = () => new Game({ board, profiles, bots: num(process.env.BOTS, null) === null ? null : Math.max(0, Math.min(12, Math.floor(+process.env.BOTS))), level: process.env.LEVEL, roundTime: process.env.ROUND ? Math.max(20, num(process.env.ROUND, 300)) : null, mode: process.env.MODE, map: process.env.MAP, vote: process.env.VOTE !== '0' });
const rooms = new Rooms({ make, max: Math.max(1, num(process.env.ROOMS, PUBLIC ? ROOMS.web : ROOMS.max)) });
const files = new Files(root, { fixed: PUBLIC }), limits = new Limits({ limits: { ...LIMITS, conns: num(process.env.PER_IP, LIMITS.conns) } });
// Direcciones para entrar desde la misma red. La primera es la de la conexión principal: conectar un socket UDP solo consulta la ruta, no envía nada.
const mainIp = () => new Promise(ok => { const s = dgram.createSocket('udp4'), end = ip => { try { s.close(); } catch { /* ya cerrado */ } ok(ip); }; s.once('error', () => end(null)); s.connect(53, '1.1.1.1', () => end(s.address().address)); });
async function lan() { const main = await mainIp(), all = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => i.address); return all.sort((a, b) => (b === main) - (a === main)).map(ip => `http://${ip}:${PORT}`); }
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/; // solo se enseña a quien ya entra por la red local
// La colección de alguien. Las nuevas van contadas: cada una trae un sobre de regalo y ocupa sitio.
const profile = (k, name, ip, seal) => profiles.valid(k) && (seal && profiles.unseal(k, seal), true) && (profiles.has(k) || limits.take('fresh', ip)) ? profiles.get(k) : null;
const read = (req, f) => { let s = ''; req.setEncoding('utf8'); req.on('error', () => { }); req.on('data', d => { s += d; if (s.length > 4096) req.destroy(); }); req.on('end', () => { let m = null; try { m = JSON.parse(s); } catch { } f(m && typeof m === 'object' ? m : null); }); };
const json = (res, o) => res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(o));
// Salas: GET da la lista; POST { n: nombre, p: contraseña } crea una.
function lobby(req, res) {
  if (req.method !== 'POST') { json(res, { l: rooms.list() }); return; }
  read(req, m => { if (!m) { res.writeHead(400).end(); return; } const ip = who(req, PUBLIC); if (!limits.take('room', ip)) { json(res, { no: 'wait' }); return; } const { room, no } = rooms.open({ name: m.n, pass: m.p, by: ip }); json(res, room ? rooms.card(room) : { no }); });
}
// Colección: { k: código, n: nombre, a: 'get', 'open' (con b: el sobre) o 'wear' }. Va en el cuerpo, para que el código no quede en ninguna dirección.
function collection(req, res) {
  read(req, m => {
    if (!m || !profiles.valid(m.k)) { res.writeHead(400).end(); return; } const r = profile(m.k, m.n, who(req, PUBLIC), m.s); if (!r) { res.writeHead(429).end(); return; }
    const out = m.a === 'open' ? profiles.open(r, m.b) : m.a === 'wear' ? { ok: profiles.wear(r, m) } : {}; json(res, { ...out, me: profiles.view(r), seal: profiles.seal(r) });
  });
}
const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  if (url === '/health') { res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }).end('ok'); return; }
  if (url.startsWith('/api/')) res.setHeader('access-control-allow-origin', '*'); // la página puede estar en otro sitio; aquí no hay cookies: cada cual manda su código
  if (url.startsWith('/api/') && !limits.take('api', who(req, PUBLIC))) { res.writeHead(429, { 'retry-after': '5' }).end(); return; }
  if (url === '/api/collection' && req.method === 'POST') { collection(req, res); return; }
  if (url === '/api/rooms' && ['GET', 'POST'].includes(req.method)) { lobby(req, res); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  if (url === '/api/leaderboard') { (LOCAL.test(req.headers.host || '') ? lan() : Promise.resolve([])).then(l => json(res, { top: board.top(10), online: rooms.online, lan: l[0] || null })); return; }
  files.serve(req, res, url).catch(e => { console.error('No se pudo servir', url, e.message); if (!res.headersSent) res.writeHead(500); res.end(); });
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096, perMessageDeflate: false });
wss.on('connection', (ws, req) => {
  let p = null, room = null, budget = 120, mark = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { }); const ip = who(req, PUBLIC);
  if (!limits.take('join', ip) || !limits.enter(ip)) { ws.send(JSON.stringify({ t: 'crowd' })); ws.close(); return; } const late = setTimeout(() => { if (!p) ws.terminate(); }, 10000); // quien conecta y no entra no ocupa sitio
  ws.on('message', (raw, bin) => {
    const n = Date.now(); budget = Math.min(160, budget + (n - mark) * .12); mark = n; if (--budget < 0) { ws.close(1008, 'demasiados mensajes'); return; }
    if (bin) { if (p) room.game.talk(p, raw); return; } let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { hear(m); } catch (e) { console.error('Mensaje que ha fallado:', m.t, e); }
  });
  const hear = m => {
    if (m.t === 'ping') { if (p && Number.isFinite(m.r)) p.ping = Math.max(0, Math.min(999, m.r)); ws.send(JSON.stringify({ t: 'pong', c: m.c, now: rooms.now() })); return; }
    if (!p) { if (m.t !== 'join') return; if (m.v !== BUILD) { ws.send(JSON.stringify({ t: m.v ? 'old' : 'closed' })); ws.close(); return; } /* página antigua: que recargue */
      const bye = t => { ws.send(JSON.stringify({ t })); ws.close(); }, name = clean(m.name); if (rude(name)) { bye('name'); return; }
      if (rooms.find(m.room)?.key && !limits.take('pass', ip)) { bye('crowd'); return; } /* para que nadie pruebe contraseñas sin parar */ const got = rooms.enter(m.room, m.pass); if (got.no) { bye(got.no); return; } room = got.room; rooms.run(room, game => {
      const prof = profile(m.key, m.name, ip, m.seal), out = s => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(s); }; p = game.add({ name: name || CHARACTERS[prof ? prof.skin : FREE[0]].name, char: prof ? prof.skin : FREE[0], prof, send: null }); p.send = out; p.voice = b => { if (ws.readyState === 1 && ws.bufferedAmount < 48000) ws.send(b); }; /* si la conexión va justa, se pierde antes la voz que la partida */ p.quit = () => ws.close(); ws.send(JSON.stringify({ ...game.welcome(p), room: rooms.card(room) })); game.cast({ t: 'joined', id: p.id, name: p.name }, p); for (const q of game.players.values()) if (!q.dead) out(JSON.stringify({ t: 'spawn', id: q.id, p: q.body.p, y: q.yaw, life: q.life, w: q.weapon })); if (!p.dead) game.ammo(p); }); return; }
    rooms.run(room, game => { if (m.t === 's') game.onState(p, m); else if (m.t === 'f') game.fire(p, m); else if (m.t === 'r') game.startReload(p); else if (m.t === 'k') game.kick(p, m); else if (m.t === 'g') game.toss(p, m); else if (m.t === 'c') game.hold(p, !!m.on); else if (m.t === 'x') game.hurl(p, m); else if (m.t === 'e') game.swap(p); else if (m.t === 'b') game.detonate(p); else if (m.t === 'h') game.unhook(p); else if (m.t === 'i') game.inspect(p); else if (m.t === 'v') game.vote(p, m); else if (m.t === 'q') game.pick(p, m); else if (m.t === 'w') game.choose(p, m); else if (m.t === 'say') game.say(p, m); });
  };
  ws.on('close', () => { clearTimeout(late); limits.leave(ip); if (p) rooms.run(room, game => game.remove(p)); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
setInterval(() => rooms.roster(), 2000);
let next = performance.now(); (function loop() { const n = performance.now(); let i = 0; while (n >= next && i++ < 4) { rooms.tick(); next += 1000 / TICK; } if (n - next > 500) next = n; setTimeout(loop, Math.max(0, next - performance.now())); })();
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { profiles.flush(); process.exit(0); }); // al apagar no se pierde ningún punto
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${PORT} está ocupado. Prueba con otro: $env:PORT=3001; npm start` : e); process.exit(1); });
server.listen(PORT, async () => { const l = await lan(); console.log(`GIBBED\n  En este equipo:  http://localhost:${PORT}\n  En la misma red: ${l[0] || '(sin red)'}${l.length > 1 ? `\n  Otras conexiones de este equipo: ${l.slice(1).join('  ')}` : ''}`); });
