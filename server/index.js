// Servidor web y de partida. Variables de entorno: PORT; ROUND (segundos), MAP, MODE, BOTS (rellena la sala con bots hasta ese número; 0, solo personas) y LEVEL (dificultad de los bots) fijan esa opción y la quitan de la votación; VOTE=0 quita la votación.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import dgram from 'node:dgram'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
import { Game, TICK } from './game.js'; import { Board } from './board.js'; import { MAX_PLAYERS, BUILD } from '../shared/config.js'; import { CHARACTERS } from '../shared/characters.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), num = (v, d) => Number.isFinite(+v) && v !== undefined && v !== '' ? +v : d;
const PORT = num(process.env.PORT, 3000), board = new Board(process.env.BOARD_FILE || path.join(root, 'data/leaderboard.json')), game = new Game({ board, bots: num(process.env.BOTS, null) === null ? null : Math.max(0, Math.min(12, Math.floor(+process.env.BOTS))), level: process.env.LEVEL, roundTime: process.env.ROUND ? Math.max(20, num(process.env.ROUND, 300)) : null, mode: process.env.MODE, map: process.env.MAP, vote: process.env.VOTE !== '0' });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml' };
const MOUNTS = [['/shared/', path.join(root, 'shared')], ['/vendor/three/', path.join(root, 'node_modules/three/build')], ['/vendor/fonts/', path.join(root, 'node_modules/@fontsource')], ['/', path.join(root, 'public')]];
// Direcciones para entrar desde la misma red. La primera es la de la conexión principal: conectar un socket UDP solo consulta la ruta, no envía nada.
const mainIp = () => new Promise(ok => { const s = dgram.createSocket('udp4'), end = ip => { try { s.close(); } catch { /* ya cerrado */ } ok(ip); }; s.once('error', () => end(null)); s.connect(53, '1.1.1.1', () => end(s.address().address)); });
async function lan() { const main = await mainIp(), all = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => i.address); return all.sort((a, b) => (b === main) - (a === main)).map(ip => `http://${ip}:${PORT}`); }
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/; // solo se enseña a quien ya entra por la red local
const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  if (url === '/api/leaderboard') { (LOCAL.test(req.headers.host || '') ? lan() : Promise.resolve([])).then(l => res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify({ top: board.top(10), online: game.humans().length, lan: l[0] || null }))); return; }
  if (url.endsWith('/')) url += 'index.html'; const [prefix, dir] = MOUNTS.find(([p]) => url.startsWith(p)), file = path.join(dir, url.slice(prefix.length));
  if (!file.startsWith(dir + path.sep) || url.includes('\0')) { res.writeHead(403).end(); return; }
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado'); return; }
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, head = { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head).end(); return; }
    res.writeHead(200, { ...head, 'content-length': st.size }); if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024, perMessageDeflate: false });
const clean = s => String(s ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Viajero';
wss.on('connection', ws => {
  let p = null, budget = 120, mark = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { });
  ws.on('message', raw => {
    const n = Date.now(); budget = Math.min(160, budget + (n - mark) * .12); mark = n; if (--budget < 0) { ws.close(1008, 'demasiados mensajes'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') { if (p && Number.isFinite(m.r)) p.ping = Math.max(0, Math.min(999, m.r)); ws.send(JSON.stringify({ t: 'pong', c: m.c, now: game.now() })); return; }
    if (!p) { if (m.t !== 'join') return; if (m.v !== BUILD) { ws.send(JSON.stringify({ t: m.v ? 'old' : 'closed' })); ws.close(); return; } /* página antigua: que recargue */ if (game.humans().length >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }
      const char = Number.isInteger(m.char) && CHARACTERS[m.char] ? m.char : 0, out = s => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(s); }; p = game.add({ name: clean(m.name), char, send: null }); p.send = out; ws.send(JSON.stringify(game.welcome(p))); game.cast({ t: 'joined', id: p.id, name: p.name }, p); for (const q of game.players.values()) if (!q.dead) out(JSON.stringify({ t: 'spawn', id: q.id, p: q.body.p, y: q.yaw, life: q.life, w: q.weapon })); if (!p.dead) game.ammo(p); return; }
    if (m.t === 's') game.onState(p, m); else if (m.t === 'f') game.fire(p, m); else if (m.t === 'r') game.startReload(p); else if (m.t === 'k') game.kick(p, m); else if (m.t === 'g') game.toss(p, m); else if (m.t === 'c') game.hold(p, !!m.on); else if (m.t === 'x') game.hurl(p, m); else if (m.t === 'e') game.swap(p); else if (m.t === 'v') game.vote(p, m);
  });
  ws.on('close', () => { if (p) game.remove(p); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
setInterval(() => game.roster(), 2000);
let next = performance.now(); (function loop() { const n = performance.now(); let i = 0; while (n >= next && i++ < 4) { game.tick(); next += 1000 / TICK; } if (n - next > 500) next = n; setTimeout(loop, Math.max(0, next - performance.now())); })();
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${PORT} está ocupado. Prueba con otro: $env:PORT=3001; npm start` : e); process.exit(1); });
server.listen(PORT, async () => { const l = await lan(); console.log(`ÚLTIMO METRO\n  En este equipo:  http://localhost:${PORT}\n  En la misma red: ${l[0] || '(sin red)'}${l.length > 1 ? `\n  Otras conexiones de este equipo: ${l.slice(1).join('  ')}` : ''}`); });
