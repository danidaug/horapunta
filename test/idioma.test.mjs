// El inglés: que no falte ningún texto, que cuadren los huecos y que la página /en/ salga bien.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { EN, SAME } from '../shared/en.js'; import { english } from '../server/en.js'; import { WEAPONS, MODES, POWERS, TEAMS, LEVELS } from '../shared/config.js'; import { CHARACTERS } from '../shared/characters.js'; import { RARITIES, GOODS, PACKS } from '../shared/loot.js'; import { MAPS } from '../shared/map.js'; import { BOT_NAMES } from '../server/bots.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8'), js = fs.readdirSync(path.join(root, 'public/js')).filter(f => f.endsWith('.js') && f !== 'idioma.js').map(f => [f, fs.readFileSync(path.join(root, 'public/js', f), 'utf8')]);
const missing = l => [...new Set(l)].filter(s => s && /\p{L}{2}/u.test(s) && !(s in EN) && !SAME.has(s)), clean = s => s.replace(/\s+/g, ' ').trim();
// Lee las plantillas tl`…${…}…`, con otras dentro
function templates(s) {
  const out = [], read = i => { let k = '', n = 0; for (; s[i] !== '`'; i++) { if (s[i] === '\\') { k += s[i + 1] === 'n' ? '\n' : s[i + 1]; i++; } else if (s[i] === '$' && s[i + 1] === '{') { k += `{${n++}}`; let d = 1; for (i += 2; d; i++) { if (s[i] === '{') d++; else if (s[i] === '}') d--; else if (s[i] === '`') i = read(i + 1)[1]; else if (s[i] === "'") for (i++; s[i] !== "'"; i++) if (s[i] === '\\') i++; } i--; } else k += s[i]; } return [k, i]; };
  for (const m of s.matchAll(/\btl`/g)) out.push(read(m.index + 3)[0]); return out;
}
test('cada texto del código tiene su traducción', () => {
  const l = js.flatMap(([, s]) => [...[...s.matchAll(/\btl\('((?:[^'\\]|\\.)*)'\)/g)].map(m => m[1].replace(/\\(.)/g, '$1')), ...templates(s)]); assert.ok(l.length > 350, `solo ${l.length} textos`); assert.deepEqual(missing(l), []);
});
test('no queda ningún texto en español sin pasar por tl', () => {
  const free = []; for (const [f, s] of js) if (!/-tex\.js$|^(textures|barrio|castillo|centro|dunas|pueblo|audio|models|piezas)\.js$/.test(f)) for (const m of s.replace(/^\s*\/\/.*$|\/\*[^]*?\*\/|\s\/\/ .*$/gm, '').matchAll(/(tl\(|replace\()?'([^'\n]*[áéíóúñ¡¿…][^'\n]*)'/g)) if (!m[1] && m[2] !== 'el segundo botón' && !/[`{}]/.test(m[2])) free.push(`${f}: ${m[2]}`); assert.deepEqual(free, []);
});
test('la página, los datos y lo que manda el servidor están traducidos', () => {
  const body = html.slice(html.indexOf('<body')).replace(/<!--[^]*?-->|<(script|style)\b[^]*?<\/\1>/g, ''); assert.deepEqual(missing([...[...body.matchAll(/>([^<]+)</g)].map(m => clean(m[1])), ...[...body.matchAll(/\b(?:data-help|aria-label|placeholder|title|alt)="([^"]+)"/g)].map(m => clean(m[1]))]), []);
  const maps = Object.values(MAPS).map(m => m.INFO), l = [WEAPONS, Object.values(MODES), Object.values(POWERS), Object.values(LEVELS), CHARACTERS, Object.values(RARITIES), Object.values(PACKS), GOODS, maps, maps.map(m => m.rush || {})].flat(); assert.deepEqual(missing([...l.flatMap(o => [o.name, o.text, o.con, o.say]), ...TEAMS.flatMap(t => t ? [t.name, t.all, t.win] : []), ...maps.flatMap(m => Object.values(m.words || {}).flat()), ...BOT_NAMES]), []);
  const game = fs.readFileSync(path.join(root, 'server/game.js'), 'utf8'), prizes = game.match(/this\.awards = \[(.+?)\]\.map/)[1], pay = game.match(/l = \[\['Jugar'.+?l\.push\(.+?\);/)[0]; assert.deepEqual(missing([...prizes.matchAll(/\['([^']+)', '\w+', '([^']+)'\]/g)].flatMap(m => [m[1], m[2]])), []); assert.deepEqual(missing([...pay.matchAll(/\['([^']+)'/g)].map(m => m[1])), []);
});
test('los huecos son los mismos en los dos idiomas y no hay claves de más', () => {
  const holes = s => (s.match(/\{\d\}/g) || []).sort().join(); for (const [k, v] of Object.entries(EN)) { assert.equal(holes(v), holes(k), k); assert.ok(v && (/^\s/.test(k) === /^\s/.test(v)) && (/\s$/.test(k) === /\s$/.test(v)), `espacios: ${k}`); }
  const src = fs.readFileSync(path.join(root, 'shared/en.js'), 'utf8'), keys = [...src.matchAll(/(?:^ {2}|', |, )'((?:[^'\\]|\\.)*)': '/gm)].map(m => m[1]); assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], 'claves repetidas');
});
test('la página /en/ es la misma, en inglés', () => {
  const e = english(html), n = (s, x) => s.split(x).length; assert.match(e, /<html lang="en">/); assert.match(e, /<title>GIBBED: free online shooter/); assert.match(e, /rel="canonical" href="https:\/\/gibbed\.io\/en\/"/); assert.match(e, /"inLanguage":"en"/); assert.match(e, /hreflang="es" href="https:\/\/gibbed\.io\/"/); assert.doesNotMatch(e, />Jugar<|>Ajustes</);
  assert.equal(n(e, '<'), n(html, '<')); assert.equal(n(e, 'id="'), n(html, 'id="')); JSON.parse(e.match(/ld\+json">([^]*?)<\/script>/)[1]); assert.deepEqual([...e.matchAll(/<script>[^]*?<\/script>/g)].map(String), [...html.matchAll(/<script>[^]*?<\/script>/g)].map(String));
});
