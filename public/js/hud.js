// Todo lo que se dibuja con HTML encima de la escena.
import { WEAPONS } from '/shared/config.js'; import { CHARACTERS } from '/shared/characters.js';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const HOW = { 0: 'a puñetazos', kick: 'de una patada', boom: 'por los aires', train: 'a la vía', fall: 'al vacío', lava: 'a la lava', gun: 'a golpe de arma', roc: 'cohete', min: 'mina', gra: 'granada' }, how = (w, e) => HOW[e] || HOW[w] || WEAPONS[w]?.name.toLowerCase() || '';
export const rank = l => [...l].sort((a, b) => (b.r ?? 0) - (a.r ?? 0) || b.k - a.k || a.d - b.d || a.id - b.id);
export const HUD = {
  last: {},
  put(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } },
  show(on) { $('#hud').hidden = !on; },
  time(s, label, end) { s = Math.max(0, Math.ceil(s)); this.put('#time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); this.put('#round', end ? 'Siguiente ronda' : label); $('#clock').classList.toggle('last', !end && s <= 30); },
  hp(v) { v = Math.max(0, Math.ceil(v)); this.put('#hp', v); $('#hpbar').style.width = v + '%'; $('#health').classList.toggle('low', v <= 30); },
  ammo(w, mag, res, dyn, rules, gun, two) { const W = WEAPONS[w], S = $('#slots'), li = $('#found'); S.classList.toggle('melee', !!rules.melee); S.classList.toggle('bare', !!rules.bare || !!rules.ladder); li.hidden = !gun; li.dataset.w = gun || -1; if (gun) this.put('#found span', WEAPONS[gun].name + (two ? ' ×2' : '')); $('#dyn').hidden = !!rules.melee || !!rules.ladder; if (this.last.dyn !== dyn) { this.last.dyn = dyn; $('#dyn span').replaceChildren(...Array.from({ length: Math.max(0, dyn) }, () => el('i'))); $('#dyn').classList.toggle('none', dyn <= 0); } this.put('#mag', mag[w]); this.put('#res', W.found || rules.ladder ? '' : res[w]); this.put('#wname', W.found && W.mag && !mag[w] && !rules.ladder ? 'Vacía: haz clic para lanzarla' : W.name + (two && W.dual ? ' ×2' : '')); $('#ammo').className = W.mag ? mag[w] ? '' : 'dry' : 'fists'; for (const li of $('#slots').children) { const k = +li.dataset.w; li.classList.toggle('on', k === w); li.classList.toggle('out', !!WEAPONS[k]?.mag && !mag[k] && !res[k]); } },
  grab(name) { const g = $('#grab'); g.hidden = !name; if (name) this.put('#grab span', name); },
  charge(k) { const c = $('#charge'); c.hidden = !(k > 0); if (k > 0) { c.firstChild.style.width = Math.min(100, k * 100).toFixed(0) + '%'; c.classList.toggle('full', k >= 1); } },
  scope(on) { const s = $('#scope'); if (s.hidden === on) s.hidden = !on; },
  spread(g) { $('#cross').style.setProperty('--g', g.toFixed(1) + 'px'); }, cross(on) { $('#cross').hidden = !on; },
  mark(kind) { const m = $('#mark'); m.className = ''; void m.offsetWidth; m.className = 'on ' + (kind || ''); },
  hurt(angle) { const i = el('i'); i.style.transform = `rotate(${angle}rad)`; $('#hurtdir').append(i); setTimeout(() => i.remove(), 1000); },
  tag(t) { this.put('#tag', t || ''); },
  msg(html, name, s = 2.2) { const m = $('#msg'); m.replaceChildren(html, ...(name ? [' ', el('b', '', name)] : [])); clearTimeout(this.mt); this.mt = setTimeout(() => m.replaceChildren(), s * 1000); },
  call(title, text = '', s = 2.6) { const c = $('#call'); clearTimeout(this.ct); c.className = ''; if (!title) return; c.replaceChildren(el('b', '', title), el('span', '', text)); void c.offsetWidth; c.className = 'on'; this.ct = setTimeout(() => { c.className = ''; }, s * 1000); },
  power(name, k = 0, left = 0) { const p = $('#power'); p.hidden = !name; if (!name) return; this.put('#power span', `${name} ${Math.ceil(left)}`); p.querySelector('i').style.width = Math.max(0, k * 100) + '%'; },
  spot(at, d) { const s = $('#spot'); s.hidden = !at; if (!at) return; s.style.left = (at[0] * 50 + 50).toFixed(2) + '%'; s.style.top = (50 - at[1] * 50).toFixed(2) + '%'; this.put('#spot span', d + ' m'); },
  sign(t, s = 7) { $('#boardtext').textContent = t; $('#board').classList.add('on'); clearTimeout(this.st); this.st = setTimeout(() => $('#board').classList.remove('on'), s * 1000); },
  feed(a, b, w, head, mine, self, e) { const li = el('li', (mine ? 'me ' : '') + (['train', 'fall', 'lava'].includes(w) ? 'train' : '')); li.append(a || '', el('em', '', how(w, e) + (head ? ', a la cabeza' : '')), b); if (!a) li.replaceChildren(b, el('em', '', w === 'train' ? 'bajo las ruedas del metro' : w === 'fall' ? 'se ha caído al vacío' : w === 'lava' ? 'se ha fundido en la lava' : self ? e === 'roc' ? 'ha volado con su propio cohete' : e === 'gra' ? 'ha volado con su propia granada' : 'ha volado con su propia explosión' : 'ha volado por los aires')); const f = $('#feed'); f.append(li); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => li.remove(), 6500); },
  death(title, text) { $('#death').classList.toggle('on', !!title); if (title) { this.put('#death h2', title); this.put('#death p', text); } },
  mini(l, me, king) { const r = rank(l), i = r.findIndex(p => p.id === me), show = r.slice(0, 5); if (i > 4) show[4] = r[i]; $('#mini').replaceChildren(...show.map(p => { const li = el('li', p.id === me ? 'me' : ''), n = el('span', '', p.name); if (p.id === king) n.append(el('i', 'crown')); li.append(el('span', '', r.indexOf(p) + 1), n, el('span', '', p.n ? `${Math.min(p.r + 1, p.n)}/${p.n}` : p.k)); return li; })); },
  table(on, l = [], me, { title = 'Clasificación', sub = '', end = false, awards } = {}) { const t = $('#table'); t.hidden = !on; if (!on) return; t.classList.toggle('end', end); $('#awards').replaceChildren(...(end && awards || []).map(([a, b, c]) => { const li = el('li'); li.append(el('b', '', a), el('span', '', b), el('small', '', c)); return li; })); this.put('#tabletitle', title); this.put('#tablesub', sub); t.querySelector('tbody').replaceChildren(...(end ? l : rank(l)).map((p, i) => { const tr = el('tr', p.id === me ? 'me' : ''), n = el('td', '', p.name); if (p.bot) n.append(el('small', '', 'bot')); if (p.n) n.append(el('small', '', p.r >= p.n ? 'carrera completa' : `arma ${p.r + 1} de ${p.n}`)); tr.append(el('td', '', i + 1), n, el('td', '', p.k), el('td', '', p.d), el('td', '', p.bot || p.ping === undefined ? '–' : p.ping)); return tr; })); },
};

// ---------- votación ----------
const CATEGORIES = ['map', 'mode', 'time', 'bots', 'level'];
export const VOTE = { // sheet: { map: [[id, nombre, texto, foto]], mode: [[id, nombre, texto]], time: [[id, nombre]], bots: [[id, nombre]], level: [[id, nombre, texto]] }
  sheet(data, send, leave) {
    this.b = []; CATEGORIES.forEach((c, k) => { const root = document.querySelector(`#vote [data-c=${c}] > div`); root.replaceChildren(...data[c].map(([id, name, text, pic]) => { const b = el('button'), n = el('b', '', name), t = text === undefined ? null : el('small', '', text), count = el('em'), who = el('u'); b.type = 'button'; if (pic) { const i = el('img'); i.src = pic; i.alt = ''; b.append(i); } b.append(n, count, ...(t ? [t] : []), who); b.onclick = () => send({ t: 'v', c, o: id }); this.b.push({ c, k: k + 1, id, b, n, t, count, who }); return b; })); });
    $('#ready').onclick = () => send({ t: 'v', c: 'ready' }); $('#voteleave').onclick = leave;
  },
  show(on) { $('#vote').hidden = !on; },
  // votes: [[id de jugador, mapa, modo, duración, bots, dificultad, ha terminado]]; people: quienes votan
  paint({ votes, fixed, all, now }, me, people, modeName) {
    const mine = votes.find(v => v[0] === me), names = new Map(people.map(p => [p.id, p.name])), done = votes.filter(v => v[6]).length, top = {}; for (const x of this.b) { x.v = votes.filter(v => v[x.k] === x.id); top[x.c] = Math.max(top[x.c] || 0, x.v.length); }
    for (const c of CATEGORIES) document.querySelector(`#vote [data-c=${c}]`).hidden = !!fixed[c] || (c === 'level' && fixed.bots === 'no'); $('#vote [data-c=level]').disabled = !fixed.bots && !votes.some(v => v[4] > 0) && !(now && !votes.some(v => v[4])); /* sin bots no hay dificultad que elegir; si nadie los vota, siguen los de antes */ const lead = this.b.filter(x => x.c === 'map' && top.map && x.v.length === top.map), map = fixed.map || (lead.length === 1 ? lead[0].id : null);
    for (const x of this.b) { const on = !!mine && mine[x.k] === x.id; x.b.classList.toggle('on', on); x.b.setAttribute('aria-pressed', on); x.b.classList.toggle('win', x.v.length > 0 && x.v.length === top[x.c]); x.count.textContent = x.v.length || ''; x.who.textContent = x.v.map(v => v[0] === me ? 'Tú' : names.get(v[0]) || '').filter(Boolean).join(', '); x.b.classList.toggle('has', x.v.length > 0); if (!x.t) x.b.title = x.who.textContent; if (x.c === 'mode') { const [n, t] = modeName(x.id, map); x.n.textContent = n; x.t.textContent = x.b.title = t; } }
    const r = $('#ready'), ready = !!mine && !!mine[6]; r.disabled = ready; r.textContent = ready ? 'Voto hecho' : mine ? 'Listo' : 'Me da igual'; $('#voteinfo').textContent = all ? '¡Empezamos!' : people.length < 2 ? 'Elige cómo será la partida.' : `Gana lo más votado; los empates, a suertes. ${done === 1 ? 'Ha votado 1 persona' : `Han votado ${done}`} de ${people.length}.`;
  },
  time(s) { s = Math.max(0, Math.ceil(s)); HUD.put('#votetime', s); $('#votetime').classList.toggle('last', s <= 5); },
};

// ---------- menú y ajustes ----------
const KEY = 'ultimo-metro', CATS = [['todos', 'Todos'], ['viajeros', 'Viajeros'], ['policia', 'Policía'], ['servicios', 'Servicios'], ['asesinos', 'Asesinos'], ['monstruos', 'Monstruos']];
export const S = { name: '', char: Math.floor(Math.random() * CHARACTERS.length), sens: 1, vol: .8, lines: 288, fov: 72, ...(() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })() }; if (!CHARACTERS[S.char]) S.char = 0;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
const OPTS = [['sens', 'Sensibilidad', .2, 3, .05, v => v.toFixed(2)], ['vol', 'Volumen', 0, 1, .05, v => Math.round(v * 100) + ' %'], ['fov', 'Campo de visión', 55, 95, 1, v => v + '°']], RES = [[216, 'Muy pixelado (216 líneas)'], [288, 'PSX (288 líneas)'], [400, 'Suave (400 líneas)'], [560, 'Nítido (560 líneas)']];
export function options(root, change) {
  const paint = () => { root.replaceChildren(...OPTS.map(([k, label, a, b, st, f]) => { const d = el('div', 'opt'), l = el('label', '', label), i = el('input'), o = el('output', '', f(S[k])); i.type = 'range'; i.min = a; i.max = b; i.step = st; i.value = S[k]; i.id = l.htmlFor = root.id + k; i.oninput = () => { S[k] = +i.value; o.textContent = f(S[k]); save(); change(k); }; d.append(l, i, o); return d; }), (() => { const d = el('div', 'opt'), l = el('label', '', 'Resolución'), s = el('select'); s.id = l.htmlFor = root.id + 'res'; for (const [v, t] of RES) s.append(new Option(t, v, false, v === S.lines)); s.onchange = () => { S.lines = +s.value; save(); change('lines'); }; d.append(l, s); return d; })()); }; paint(); return paint;
}
export function menu({ pick, join }) {
  let cat = 'todos'; const list = () => CHARACTERS.filter(c => cat === 'todos' || c.cat === cat), show = () => { $('#cname').textContent = CHARACTERS[S.char].name; for (const b of $('#cats').children) b.classList.toggle('on', b.dataset.c === cat); }, step = d => { const l = list(), i = l.findIndex(c => c.id === S.char); S.char = l[(i + d + l.length) % l.length].id; save(); show(); pick(S.char); };
  $('#cats').append(...CATS.map(([c, t]) => { const b = el('button', '', t); b.type = 'button'; b.dataset.c = c; b.onclick = () => { cat = c; if (!list().some(x => x.id === S.char)) { S.char = list()[0].id; save(); pick(S.char); } show(); }; return b; })); $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#name').value = S.name; $('#name').oninput = e => { S.name = e.target.value; save(); };
  $('#join').onsubmit = e => { e.preventDefault(); join(); }; for (const b of document.querySelectorAll('#menu nav button')) b.onclick = () => { for (const o of document.querySelectorAll('#menu nav button')) { o.classList.toggle('on', o === b); $('#tab-' + o.dataset.tab).hidden = o !== b; } if (b.dataset.tab === 'top') top(); }; show();
}
function invite(url) { // dirección para los demás equipos; el portapapeles solo existe en localhost o https
  const p = $('#invite'), b = p.querySelector('button'); p.hidden = !url; if (!url) return; p.querySelector('b').textContent = url; b.hidden = !navigator.clipboard;
  b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'Copiada'; } catch { b.textContent = 'Selecciónala a mano'; } setTimeout(() => { b.textContent = 'Copiar'; }, 1600); };
}
export async function top() { try { const { top, online, lan } = await (await fetch('/api/leaderboard')).json(), t = $('#tab-top'); invite(lan); t.querySelector('.empty').hidden = top.length > 0; t.querySelector('table').hidden = !top.length; t.querySelector('tbody').replaceChildren(...top.map((p, i) => { const tr = el('tr'); tr.append(...[i + 1, p.name, p.wins, p.kills, p.best].map(v => el('td', '', v))); return tr; })); return online; } catch { return null; } }
export const status = (t, bad) => { $('#status').textContent = t; $('#status').classList.toggle('bad', !!bad); };
export { $ };
