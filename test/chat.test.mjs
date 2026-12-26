// Chat escrito y voz por cercanía.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocket } from 'ws';
import { Game } from '../server/game.js'; import { mild } from '../server/names.js'; import { BUILD, CHAT, VOICE } from '../shared/config.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), wait = ms => new Promise(r => setTimeout(r, ms));
const table = (names, o = {}) => { const c = { t: 100 }, g = new Game({ now: () => c.t, bots: 0, vote: false, map: 'dunas', ...o }), l = names.map(name => { const log = [], p = g.add({ name, char: 0, send: s => log.push(JSON.parse(s)) }); p.log = log; p.ear = []; p.voice = b => p.ear.push(b); return p; }); return { c, g, l }; }, said = p => p.log.filter(m => m.t === 'say').map(m => m.x);

test('chat: llega a toda la sala, limpio y recortado', () => {
  const { g, l: [a, b] } = table(['Ana', 'Beto']); g.say(a, { x: '  hola \n <b>a</b> todos ' }); assert.deepEqual(said(b), ['hola ba/b todos']); assert.deepEqual(said(a), said(b)); assert.equal(b.log.at(-1).id, a.id); for (const x of [undefined, null, 5, {}, [], '', '   ', '\u0000\u200b']) g.say(a, { x }); assert.equal(said(b).length, 1); g.say(a, { x: 'x'.repeat(9999) }); assert.equal(said(b)[1].length, CHAT.len);
});
test('chat: quien escribe sin parar espera, y los demás no', () => {
  const { c, g, l: [a, b] } = table(['Ana', 'Beto']); for (let i = 0; i < 20; i++) g.say(a, { x: 'n' + i }); assert.equal(said(b).length, CHAT.max); assert.equal(a.log.filter(m => m.t === 'hush').length, 20 - CHAT.max); assert.equal(b.log.filter(m => m.t === 'hush').length, 0); g.say(b, { x: 'yo sí' }); assert.equal(said(a).at(-1), 'yo sí'); c.t += CHAT.per + .01; g.say(a, { x: 'otra' }); assert.equal(said(b).at(-1), 'otra');
});
test('chat: tapa el odio, no los tacos ni las palabras normales', () => {
  assert.equal(mild('eres un maricón de m4ric0n'), 'eres un *** de ***'); assert.equal(mild('sudaca!'), '***'); for (const x of ['joder qué puta suerte', 'vaya mierda de tiro', 'Nigeria y Níger', 'nos vemos a las 14:30, ¿vale?', 'jajaja 100% :)']) assert.equal(mild(x), x);
});
test('voz: solo llega a quien está cerca, con quién habla, y nunca a uno mismo', () => {
  const { g, l: [a, b, c] } = table(['Ana', 'Beto', 'Cris']); g.phase = 'play'; a.body.p = [0, 0, 0]; b.body.p = [VOICE.far - 1, 0, 0]; c.body.p = [VOICE.far + 1, 0, 0]; g.talk(a, Buffer.from([9, 8, 7])); assert.deepEqual([a.ear.length, b.ear.length, c.ear.length], [0, 1, 0]); const m = b.ear[0]; assert.equal(m.readUInt32LE(0), a.id); assert.equal(m[4], 0); assert.deepEqual([...m.subarray(5)], [9, 8, 7]);
  for (const phase of ['vote', 'end']) { g.phase = phase; g.talk(a, Buffer.from([1])); assert.equal(c.ear.at(-1)[4], 1); } assert.equal(c.ear.length, 2, 'votando y al final se oye toda la sala');
});
test('voz: trozos vacíos, enormes o sin parar no pasan', () => {
  const { c, g, l: [a, b] } = table(['Ana', 'Beto']); a.body.p = [0, 0, 0]; b.body.p = [1, 0, 0]; g.talk(a, Buffer.alloc(0)); g.talk(a, Buffer.alloc(VOICE.size + 1)); assert.equal(b.ear.length, 0); for (let i = 0; i < 500; i++) g.talk(a, Buffer.alloc(100)); assert.equal(b.ear.length, VOICE.max); c.t += .5; for (let i = 0; i < 500; i++) g.talk(a, Buffer.alloc(100)); assert.ok(Math.abs(b.ear.length - VOICE.max * 1.5) <= 1);
  const d = table(['Ana'], { bots: 4 }); for (let i = 0; i < 60; i++) { d.c.t += 1 / 30; d.g.tick(); } d.g.phase = 'vote'; assert.doesNotThrow(() => d.g.talk(d.l[0], Buffer.alloc(9)), 'los bots no escuchan');
});
test('chat y voz por red: no salen de su sala', { timeout: 30000 }, async () => {
  const PORT = 34613, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-')), srv = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT, BOTS: '0', BOARD_FILE: path.join(dir, 'lb.json') }, stdio: ['ignore', 'pipe', 'inherit'] }), open = async n => (await (await fetch(`http://localhost:${PORT}/api/rooms`, { method: 'POST', body: JSON.stringify({ n }) })).json()).id;
  const join = (room, name) => new Promise((ok, no) => { const ws = new WebSocket(`ws://localhost:${PORT}/ws`), c = { ws, log: [], ear: [] }; ws.on('error', no); ws.on('open', () => ws.send(JSON.stringify({ t: 'join', v: BUILD, name, room }))); ws.on('message', (r, bin) => { if (bin) { c.ear.push(r); return; } const m = JSON.parse(r); c.log.push(m); if (m.t === 'welcome') { c.id = m.id; ok(c); } }); });
  try {
    await new Promise(r => srv.stdout.once('data', r)); const x = await open('Una'), y = await open('Otra'), a = await join(x, 'Ana'), b = await join(x, 'Beto'), c = await join(y, 'Cris'); a.ws.send(JSON.stringify({ t: 'say', x: 'hola' })); a.ws.send(Buffer.from([1, 2, 3])); await wait(300);
    assert.equal(b.log.find(m => m.t === 'say').x, 'hola'); assert.equal(b.ear.length, 1); assert.equal(b.ear[0].readUInt32LE(0), a.id); assert.equal(a.ear.length, 0); assert.equal(c.ear.length, 0); assert.ok(!c.log.some(m => m.t === 'say'));
    const w = new WebSocket(`ws://localhost:${PORT}/ws`); await new Promise(r => w.on('open', r)); w.send(Buffer.from([1, 2])); await wait(150); assert.equal(b.ear.length, 1, 'sin entrar no se habla'); w.close(); assert.equal(srv.exitCode, null);
  } finally { srv.kill(); }
});
