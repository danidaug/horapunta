// Compresión de lo que se manda a los jugadores y su apagado automático.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocket } from 'ws';
import zlib from 'node:zlib';
import { inflate } from '../public/js/inflar.js'; import { Game } from '../server/game.js'; import { Press, LOAD, MIN, cores } from '../server/compresion.js'; import { BUILD } from '../shared/config.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), wait = ms => new Promise(r => setTimeout(r, ms));
// Un servidor de mentira: run(segundos, parte del procesador, ms de retraso)
const fake = (o = {}) => { let t = 0, u = 0; const log = [], p = new Press({ cores: .15, used: () => u, say: s => log.push(s), ...o }); p.check(0); return { p, log, run(s, share, late = 1) { for (let i = 0; i < s; i++) { t++; u += share * .15; for (let k = 0; k < 30; k++) p.tick(late); p.check(t); } return p.on; } }; };

test('compresión: se apaga con el servidor cargado, no por un tirón suelto', () => {
  const a = fake(); assert.equal(a.run(60, .3), true); assert.equal(a.run(2, 1), true, 'un tirón'); assert.equal(a.run(20, .3), true); assert.equal(a.run(6, .9), false); assert.match(a.log[0], /apagada/); assert.equal(a.log.length, 1);
  const b = fake(); assert.equal(b.run(6, .2, 80), false, 'también si la partida se retrasa'); const c = fake(); assert.equal(c.run(300, .65), true, 'por debajo del tope sigue');
});
test('compresión: vuelve tras un rato tranquilo, y cada vez espera más para no ir y venir', () => {
  const { p, log, run } = fake(); run(6, .9); assert.equal(run(LOAD.hold - 6, .2), false); assert.equal(run(8, .2), true); run(6, .9); assert.equal(run(LOAD.hold + 6, .2), false, 'la segunda vez espera el doble'); assert.equal(run(LOAD.hold, .2), true);
  run(6, .9); assert.equal(run(600, .5), false, 'a media carga no vuelve'); assert.equal(run(LOAD.most, .2), true); assert.equal(run(700, .2), true); assert.equal(p.wait, LOAD.hold, 'si aguanta bien, se olvida'); assert.equal(log.length, 6);
});
const text = z => typeof z === 'string' ? z : null;
test('compresión: la página recupera cada mensaje, y ocupa menos de la mitad', () => {
  const c = { t: 100 }, p = new Press(), g = new Game({ now: () => c.t, bots: 11, vote: false, map: 'dunas' }), zip = p.wire(true), old = p.wire(false); let ref, a = 0, b = 0, n = 0, turn = 0;
  g.add({ name: 'Ñoño', char: 0, send: s => { p.on = ++turn % 50 < 40; /* a ratos apagada */ assert.equal(old(s), s, 'las páginas antiguas, sin comprimir'); const z = zip(s), t = text(z) ?? Buffer.from(inflate(z, ref)).toString(); assert.equal(t, s); if (typeof z !== 'string') { n++; a += s.length; b += z.length; } else assert.ok(!p.on || s.length < MIN); if (JSON.parse(t).t === 'snap') ref = Buffer.from(t); } });
  for (let i = 0; i < 900; i++) { c.t += 1 / 30; g.tick(); } assert.ok(n > 300, n + ' comprimidos'); assert.ok(b / a < .45, `queda en ${b / a}`);
});
test('compresión: toda la sala comparte el mismo trabajo', () => {
  const p = new Press(), l = Array.from({ length: 5 }, () => p.wire(true)), snap = i => JSON.stringify({ t: 'snap', T: i, l: Array(9).fill([i, 2, 3, 4]) }); for (let i = 0; i < 5; i++) { const s = snap(i), z = l.map(w => w(s)); assert.ok(z.every(b => b === z[0])); }
  const s = snap(9), late = p.wire(true)(s); assert.equal(Buffer.from(inflate(late)).toString(), s, 'quien acaba de entrar no tiene referencia'); assert.notEqual(l[0](s), late);
});
test('compresión: descomprimir aguanta de todo y no se cuelga con datos rotos', () => {
  let r = 7; const rnd = n => (r = r * 48271 % 2147483647) % n; for (let i = 0; i < 400; i++) { const b = Buffer.from(Array.from({ length: rnd(3000) }, () => rnd(1 + i % 250))), d = i % 2 ? b.subarray(0, b.length >> 1) : Buffer.from('hola'); assert.equal(Buffer.compare(Buffer.from(inflate(zlib.deflateRawSync(b, { level: i % 10, strategy: i % 7 ? 0 : 4, dictionary: d }), d)), b), 0); }
  const z = zlib.deflateRawSync('hola '.repeat(50)); assert.throws(() => inflate(z.subarray(0, 5))); for (let i = 0; i < 300; i++) { try { inflate(Uint8Array.from({ length: 60 }, () => rnd(256))); } catch { /* lo normal */ } } assert.throws(() => inflate(zlib.deflateRawSync(Buffer.alloc(1 << 20))), 'no llena la memoria');
});
test('compresión: sabe cuánto procesador tiene', () => {
  const at = f => p => { if (p in f) return f[p]; throw new Error('no está'); }, V2 = '/sys/fs/cgroup/cpu.max', V1 = '/sys/fs/cgroup/cpu/cpu.cfs_';
  assert.equal(cores({}, at({ [V2]: '15000 100000\n' })), .15); assert.equal(cores({}, at({ [V1 + 'quota_us']: '50000', [V1 + 'period_us']: '100000' })), .5); assert.equal(cores({ PUBLIC: '1' }, at({ [V2]: 'max 100000' })), .15); assert.equal(cores({}, at({})), 1); assert.equal(cores({ CPU: '2' }, at({ [V2]: '15000 100000' })), 2);
});
test('compresión por red: mismo juego con muchos menos datos', { timeout: 30000 }, async () => {
  const boot = async (PORT, env) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-')), srv = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT, BOTS: '6', VOTE: '0', MAP: 'dunas', MODE: 'normal', CPU: '8', BOARD_FILE: path.join(dir, 'b.json'), PROFILE_FILE: path.join(dir, 'p.json'), ...env }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r)); srv.stdout.resume(); return srv; };
  const enter = async (PORT, z) => { const room = (await (await fetch(`http://localhost:${PORT}/api/rooms`, { method: 'POST', body: '{"n":"Zip"}' })).json()).id; return new Promise((ok, no) => { const ws = new WebSocket(`ws://localhost:${PORT}/ws`), c = { ws, text: 0, wire: 0, snaps: 0, zips: 0 }; let ref; ws.on('error', no); ws.on('open', () => ws.send(JSON.stringify({ t: 'join', v: BUILD, name: 'Ana', room, ...z }))); ws.on('message', (r, bin) => { const x = bin ? Buffer.from(inflate(r, ref)) : r, m = JSON.parse(x); c.zips += bin; c.wire += r.length; c.text += x.length; if (m.t === 'snap') { ref = x; c.snaps++; } if (m.t === 'welcome') { c.wire = c.text = 0; ok(c); } }); }); };
  const a = await boot(34651, { COMPRESS: '1' }), b = await boot(34652, {}); try {
    const [x, old, y] = await Promise.all([enter(34651, { z: 1 }), enter(34651, {}), enter(34652, { z: 1 })]); await wait(4000); for (const c of [x, old, y]) assert.ok(c.snaps > 50, 'llegan ' + c.snaps);
    assert.ok(x.wire / x.text < .5, `comprimido queda en ${x.wire / x.text}`); assert.equal(old.zips, 0, 'una página que no sabe descomprimir'); assert.equal(y.zips, 0, 'en la red local no hace falta');
  } finally { a.kill(); b.kill(); }
});
