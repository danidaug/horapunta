// Chat escrito.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocket } from 'ws';
import { Game } from '../server/game.js'; import { mild } from '../server/names.js'; import { CHARACTERS } from '../shared/characters.js'; import { BUILD, CHAT, WEAPONS } from '../shared/config.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), wait = ms => new Promise(r => setTimeout(r, ms));
const table = (names, o = {}) => { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, vote: false, map: 'dunas', ...o }), l = names.map(name => { const log = [], p = g.add({ name, char: 0, send: s => log.push(JSON.parse(s)) }); p.log = log; return p; }); return { c, g, l }; }, said = p => p.log.filter(m => m.t === 'say').map(m => m.x);

test('chat: llega a toda la sala, limpio y recortado', () => {
  const { g, l: [a, b] } = table(['Ana', 'Beto']); g.say(a, { x: '  hola \n <b>a</b> todos ' }); assert.deepEqual(said(b), ['hola ba/b todos']); assert.deepEqual(said(a), said(b)); assert.equal(b.log.at(-1).id, a.id); for (const x of [undefined, null, 5, {}, [], '', '   ', '\u0000\u200b']) g.say(a, { x }); assert.equal(said(b).length, 1); g.say(a, { x: 'x'.repeat(9999) }); assert.equal(said(b)[1].length, CHAT.len);
});
test('chat: quien escribe sin parar espera, y los demás no', () => {
  const { c, g, l: [a, b] } = table(['Ana', 'Beto']); for (let i = 0; i < 20; i++) g.say(a, { x: 'n' + i }); assert.equal(said(b).length, CHAT.max); assert.equal(a.log.filter(m => m.t === 'hush').length, 20 - CHAT.max); assert.equal(b.log.filter(m => m.t === 'hush').length, 0); g.say(b, { x: 'yo sí' }); assert.equal(said(a).at(-1), 'yo sí'); c.t += CHAT.per + .01; g.say(a, { x: 'otra' }); assert.equal(said(b).at(-1), 'otra');
});
test('chat: lo inapropiado sale con asteriscos, aunque se escriba con trampas', () => {
  assert.equal(mild('eres una puta mierda'), 'eres una **** ******'); assert.equal(mild('PUTA!'), '****!'); assert.equal(mild('hola,puta'), 'hola,****'); assert.equal(mild('eres un maricón de m4ric0n'), 'eres un ******* de *******');
  for (const x of ['p u t a', 'p.u.t.a', 'pu-ta', 'put4', 'puuuta', 'рuta', 'ｐｕｔａ', 'c0ñ0', 'ma ricon', 'fu ck', 'f u c k', '5h1t', 'n1gger', 'a$$', 'hijodeputa', 'tu putamadre', 'gilipollas', 'Jódete', 'pendejo', 'sudaca!', 'heil hitler', 'suck my dick', 'send nudes', 'kill yourself', 'Scheiße', 'merda', 'mira https://malo.xyz/abc', 'pornhub.com', 'correo a@b.com']) assert.match(mild(x), /\*{3}/, x);
});
test('chat: lo normal se lee igual', () => {
  for (const x of ['hola qué tal', 'Nigeria y Níger', 'nos vemos a las 14:30, ¿vale?', 'jajaja 100% :)', 'kkkkkk', '455 puntos', 'el diputado', 'disputa por la computadora', 'reputación', 'Scunthorpe', 'therapist', 'passed the assassin', 'cocktail', 'en culebra', 'a b c d e', 'a la 1 y a la 2', 'tienen armas', 'analizar el mapa', 'document', 'te mato', 'el negro y el mono', 'sexto', 'te cubro... espera', 'cañón de riel', 'ven a gibbed.io/?sala=ABC', 'https://gibbed.io/?sala=XY12']) assert.equal(mild(x), x);
  for (const w of WEAPONS) assert.equal(mild(w.name), w.name); for (const c of CHARACTERS) assert.equal(mild(c.name), c.name);
});
test('chat por red: no sale de su sala, y los envíos de voz de una página antigua se ignoran', { timeout: 30000 }, async () => {
  const PORT = 34613, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-')), srv = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT, BOTS: '0', BOARD_FILE: path.join(dir, 'lb.json') }, stdio: ['ignore', 'pipe', 'inherit'] }), open = async n => (await (await fetch(`http://localhost:${PORT}/api/rooms`, { method: 'POST', body: JSON.stringify({ n }) })).json()).id;
  const join = (room, name) => new Promise((ok, no) => { const ws = new WebSocket(`ws://localhost:${PORT}/ws`), c = { ws, log: [], ear: [] }; ws.on('error', no); ws.on('open', () => ws.send(JSON.stringify({ t: 'join', v: BUILD, name, room }))); ws.on('message', (r, bin) => { if (bin) { c.ear.push(r); return; } const m = JSON.parse(r); c.log.push(m); if (m.t === 'welcome') { c.id = m.id; ok(c); } }); });
  try {
    await new Promise(r => srv.stdout.once('data', r)); const x = await open('Una'), y = await open('Otra'), a = await join(x, 'Ana'), b = await join(x, 'Beto'), c = await join(y, 'Cris'); a.ws.send(JSON.stringify({ t: 'say', x: 'hola, puta' })); a.ws.send(Buffer.from([1, 2, 3])); await wait(300);
    assert.equal(b.log.find(m => m.t === 'say').x, 'hola, ****'); assert.equal(b.ear.length, 0); assert.equal(a.ear.length, 0); assert.equal(c.ear.length, 0); assert.ok(!c.log.some(m => m.t === 'say'));
    const w = new WebSocket(`ws://localhost:${PORT}/ws`); await new Promise(r => w.on('open', r)); w.send(Buffer.from([1, 2])); await wait(150); assert.equal(a.ws.readyState, 1, 'sigue dentro'); w.close(); assert.equal(srv.exitCode, null);
  } finally { srv.kill(); }
});
