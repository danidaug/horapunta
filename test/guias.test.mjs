// Las guías para Google: que estén al día, que se enlacen bien y que el servidor y la web publicada las den.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build, PAGES } from '../tools/build-guias.mjs'; import { english } from '../server/en.js'; import { Files } from '../server/files.js'; import { WEAPONS, MODES } from '../shared/config.js'; import { MAPS } from '../shared/map.js'; import { EN } from '../shared/en.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), pub = path.join(root, 'public'), read = f => fs.readFileSync(path.join(pub, f), 'utf8').replaceAll('\r\n', '\n'), out = build(), all = Object.values(PAGES).flat(), esc = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
test('las guías y el mapa del sitio están recién hechos', () => { for (const [f, s] of Object.entries(out)) assert.ok(read(f) === s, `${f} se ha quedado atrás: npm run build:guias`); });
test('salen todas las armas, los mapas y los modos, en los dos idiomas', () => {
  for (const l of [0, 1]) { const n = s => esc(l ? EN[s] ?? s : s), h = k => out[PAGES[k][l] + 'index.html']; for (const w of WEAPONS) assert.ok(h('armas').includes(`<h3>${n(w.name)}</h3>`), w.name); for (const m of Object.values(MAPS)) assert.ok(h('mapas').includes(`<h2>${n(m.INFO.name)}</h2>`), m.INFO.name); for (const m of Object.values(MODES)) assert.ok(h('jugar').includes(`<dt>${n(m.name)}</dt>`), m.name); }
});
test('cada página tiene lo que mira un buscador, y no se repite', () => {
  const titles = new Set(), texts = new Set(); for (const u of all) {
    const h = out[u + 'index.html'], t = h.match(/<title>(.*?)<\/title>/)[1], d = h.match(/name="description" content="(.*?)"/)[1]; titles.add(t); texts.add(d); assert.ok(t.length <= 65, t); assert.ok(d.length <= 170, d.length + d); assert.equal(h.split('<h1>').length, 2); assert.ok(h.includes(`rel="canonical" href="https://gibbed.io${u}"`)); JSON.parse(h.match(/ld\+json">(.*?)<\/script>/)[1]); assert.ok(out['/sitemap.xml'].includes(`<loc>https://gibbed.io${u}</loc>`)); assert.ok(h.startsWith('<!doctype html>') && h.includes(`<html lang="${u.startsWith('/en/') ? 'en' : 'es'}">`)); assert.doesNotMatch(h, /undefined|NaN|noindex|display: ?none| hidden/);
  } assert.equal(titles.size, all.length); assert.equal(texts.size, all.length);
});
test('ningún enlace lleva a una página que no está', () => {
  const ok = u => { const [p, id] = u.split('#'), f = path.join(pub, p.endsWith('/') ? p + 'index.html' : p); assert.ok(p === '/en/' || fs.existsSync(f), u); if (id) assert.ok(read(path.relative(pub, f)).includes(`id="${id}"`), u); };
  for (const u of all) for (const m of out[u + 'index.html'].matchAll(/(?:href|src)="(\/[^"]*)"/g)) ok(m[1]); const home = read('index.html'), en = english(home); for (const [es, e] of Object.values(PAGES)) { assert.ok(home.includes(`<a href="${es}" data-en="${e}"`), es); assert.ok(en.includes(`<a href="${e}"`), e); assert.ok(!en.includes(`href="${es}"`)); }
});
test('el servidor las da, con la dirección terminada en barra', async () => {
  const files = new Files(root, { fixed: true }); for (const u of all) { const r = await new Promise((ok, no) => { let s, h; files.serve({ headers: {}, method: 'GET' }, { writeHead(a, b) { s = a; h = b; return this; }, end(b) { ok({ s, h, b: String(b) }); } }, u).catch(no); }); assert.equal(r.s, 200, u); assert.match(r.h['content-type'], /^text\/html/); assert.match(r.b, /\/css\/v-[0-9a-f]{10}\/guia\.css/); assert.ok(r.b.includes(`href="https://gibbed.io${u}"`)); }
});
