// El idioma. Los textos se escriben en español y se traducen al enseñarlos: tl('Jugar'), o tl`Ronda ${n}` cuando llevan huecos. La traducción está en shared/en.js.
// Lo que viene del servidor (nombres de bots, premios, puntos) llega siempre en español. Cuál toca lo decide index.html antes de pintar nada y lo deja en <html lang>.
import { EN } from '/shared/en.js'; import { WEAPONS, MODES, POWERS, TEAMS, LEVELS } from '/shared/config.js'; import { CHARACTERS } from '/shared/characters.js'; import { RARITIES, GOODS, PACKS } from '/shared/loot.js'; import { MAPS } from '/shared/map.js';
export const en = document.documentElement.lang === 'en';
export function tl(s, ...v) {
  if (typeof s === 'string') return en ? EN[s] ?? s : s; let k = s[0]; for (let i = 1; i < s.length; i++) k += `{${i - 1}}` + s[i];
  return (en ? EN[k] ?? k : k).replace(/\{(\d)\}/g, (_, i) => v[i]);
}
const BORN = CHARACTERS.map(c => c.name); // quien no escribe nombre lleva el de su personaje, que pone el servidor
export const known = (name, bot, char) => { if (!en || !name) return name; const [, n, x = ''] = name.match(/^(.*?)( \d+)?$/); return bot ? EN[name] || (EN[n] ? EN[n] + x : name) : n === BORN[char] ? tl(n) + x : name; };
export const award = ([title, name, text], final = []) => { const p = final.find(p => p.name === name); return [tl(title), p ? known(name, p.bot, p.char) : name, text.replace(/^(\d+ )?(.+)$/, (_, n = '', t) => n + tl(t))]; };
// Cambia de idioma y vuelve a cargar la página. En /en/ manda la dirección, así que para el español hay que salir de ahí.
export function speak(lang) { const at = lang === 'en' ? location.pathname : location.pathname.replace(/^\/en(\/|$)/, '/'); if (at === location.pathname) location.reload(); else location.replace(at + location.search + location.hash); }
if (en) {
  // los datos que comparten el servidor y el navegador
  const put = (o, ...k) => { for (const x of k) if (typeof o?.[x] === 'string') o[x] = tl(o[x]); };
  for (const l of [WEAPONS, Object.values(MODES), Object.values(POWERS), Object.values(LEVELS), CHARACTERS, Object.values(RARITIES), Object.values(PACKS), GOODS]) for (const o of l) put(o, 'name', 'text', 'con'); for (const o of TEAMS) put(o, 'name', 'all', 'win');
  for (const { INFO: m } of Object.values(MAPS)) { put(m, 'name', 'text', 'say'); put(m.rush, 'name', 'text'); for (const w of Object.values(m.words || {})) w.forEach((x, i) => { w[i] = tl(x); }); }
  // la página
  document.title = tl(document.title); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), said = s => EN[s.replace(/\s+/g, ' ').trim()];
  for (let n; (n = w.nextNode());) { const x = !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && said(n.data); if (x) n.data = n.data.replace(/^(\s*)[^]*?(\s*)$/, (_, a, b) => a + x + b); }
  for (const e of document.querySelectorAll('a[data-en]')) e.href = e.dataset.en; // enlaces que tienen su página en inglés
  for (const a of ['data-help', 'aria-label', 'placeholder', 'title', 'alt']) for (const e of document.querySelectorAll(`[${a}]`)) { const x = said(e.getAttribute(a)); if (x) e.setAttribute(a, x); }
}
