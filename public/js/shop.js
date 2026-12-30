// Sobres y colección: puntos, skins, bailes y cuchillos. Las cuentas las lleva el servidor; aquí solo se enseñan.
import { tl, en } from './idioma.js'; import { api, awake } from './api.js'; import { $, S, save } from './hud.js'; import { RIP, art } from './sobres.js'; import { PACKS, RARITIES, GOODS, GOOD, SKINS, DANCES, KNIVES, FREE, KEY, owns } from '/shared/loot.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const reset = () => { S.key = [...crypto.getRandomValues(new Uint8Array(16))].map(v => ABC[v % 32]).join(''); delete S.seal; save(); }; if (!KEY.test(S.key || '')) reset();
export const signed = () => S.key.length > 16; // ha entrado con su cuenta (cuenta.js)
const KINDS = { skin: { l: SKINS, name: tl('Skins'), set: 'char', on: tl('Puesta'), put: tl('Ponérmela'), got: tl('Nueva skin: ') }, dance: { l: DANCES, name: tl('Bailes'), set: 'dance', on: tl('Puesto'), put: tl('Usar este baile'), got: tl('Baile nuevo: ') }, knife: { l: KNIVES, name: tl('Cuchillos'), set: 'knife', on: tl('Puesto'), put: tl('Usar este cuchillo'), got: tl('Cuchillo nuevo: ') } };
export const BAG = { pts: 0, own: [], on: false };
const has = id => owns(BAG.own, id), mine = l => l.filter(g => has(g.id));
const take = me => { Object.assign(BAG, { pts: me.pts, own: me.own, on: true }); S.char = me.skin; S.dance = me.dance; S.knife = me.knife || 0; };
async function ask(a, more) { // habla con el servidor y se queda con lo que diga
  try { const r = await fetch(api('/api/collection'), { method: 'POST', body: JSON.stringify({ k: S.key, n: S.name, a, s: S.seal, ...more }) }); if (!r.ok) throw new Error(r.status); const m = await r.json(); if (m.gone) { reset(); SHOP.code?.(); return a === 'get' ? ask('get') : null; } /* la cuenta se borró desde otro aparato */ take(m.me); if (m.seal) S.seal = m.seal; save(); return m; } catch { return null; }
}
const ROWS = Math.ceil(GOODS.length / 8); // filas de la hoja de fotos, de ocho en ocho
export function face(g) { const i = el('i', 'face'), n = g.n + (g.kind === 'skin' ? 0 : SKINS.length + (g.kind === 'knife' ? DANCES.length : 0)); i.style.backgroundPosition = `${(n % 8) / 7 * 100}% ${Math.floor(n / 8) / (ROWS - 1) * 100}%`; i.style.backgroundSize = `800% ${ROWS * 100}%`; return i; }
const TINTS = { comun: [.56, .94, .8], raro: [.3, .66, 1], epico: [.85, .42, 1], legendario: [1, .66, .16], unico: [1, .22, .2] };
export const SHOP = {
  open: false, tab: 'skin', full: false, // full: hay un sobre abriéndose y tapa toda la pantalla
  // look(skin, baile, cuchillo): enseña algo en el personaje del fondo; sound(nombre, opciones); done(): al cerrar
  async start({ look, sound, done }) {
    this.look = look; this.sound = sound; this.done = done;
    $('#packs').replaceChildren(...Object.entries(PACKS).map(([id, p]) => { const b = el('button', `pack ${id}`), d = el('div'), o = el('ul'), i = el('i'), pc = n => (en ? `${n}` : `${n}`.replace('.', ',')) + '%'; b.type = 'button'; b.dataset.id = id; i.style.backgroundImage = `url(${art(id)})`; for (const [k, n] of Object.entries(p.odds)) { const l = el('li', k); l.append(el('span', '', RARITIES[k].name), el('span', '', pc(n))); o.append(l); } d.append(el('b', '', p.name), o); b.append(i, d, el('span', 'price', tl`${p.price} puntos`)); b.dataset.help = Object.entries(p.odds).map(([k, n]) => `${RARITIES[k].name} ${pc(n)}`).join(' · '); b.onclick = () => this.roll(id); return b; }));
    for (const b of document.querySelectorAll('#shop nav button')) b.onclick = () => { this.tab = b.dataset.k; this.see = null; this.paint(); this.pose(); };
    $('#shopclose').onclick = () => this.hide(); for (const b of document.querySelectorAll('.toshop')) b.onclick = () => this.show();
    $('#prev').onclick = () => this.turn(-1); $('#next').onclick = () => this.turn(1); addEventListener('keydown', e => { if (this.open && e.code === 'Escape') this.back(); });
    const code = $('#code'); this.code = () => { code.textContent = S.key.match(/.{4}/g).join('-'); $('#shop details').hidden = signed(); }; this.code(); $('#usecode').onsubmit = async e => { e.preventDefault(); const i = $('#newcode'), k = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''), note = $('#codenote'); if (!KEY.test(k) || k.length > 16) { note.textContent = tl('Ese código no vale: son 16 letras y números.'); return; } const old = S.key; S.key = k; if (!await ask('get')) { S.key = old; note.textContent = tl('No se ha podido comprobar. Prueba otra vez.'); return; } save(); code.textContent = k.match(/.{4}/g).join('-'); i.value = ''; note.textContent = tl('Hecho: esta es ahora tu colección.'); this.paint(); look(S.char, null); };
    if (await Promise.race([awake, new Promise(r => setTimeout(r, 2500, false))])) await ask('get'); else awake.then(ok => ok && this.sync()); if (!BAG.on || !has('n' + S.char)) S.char = BAG.on ? FREE[0] : S.char ?? FREE[0]; this.paint(); look(S.char, null);
  },
  pose(g = GOOD.get({ skin: 'n' + S.char, dance: 'd' + S.dance, knife: 'k' + S.knife }[this.tab])) { this.look(g.kind === 'skin' ? g.n : S.char, g.kind === 'dance' ? g.n : null, g.kind === 'knife' ? g.n : null); },
  tint() { const g = this.open && GOOD.get(this.see || { skin: 'n' + S.char, dance: 'd' + S.dance, knife: 'k' + S.knife }[this.tab]); return g ? TINTS[g.rar] : null; }, // el color de la rareza, para el podio
  turn(d) { const l = mine(SKINS), i = l.findIndex(g => g.n === S.char); this.wear(l[(i + d + l.length) % l.length]); },
  async show() { this.from = document.activeElement; this.open = true; this.see = null; $('#shop').hidden = false; $('#shop').scrollTop = 0; this.paint(); this.pose(); this.best().focus({ preventScroll: true }); await ask('get'); if (this.open) this.paint(); },
  best() { const l = [...document.querySelectorAll('.pack')]; return l.findLast(b => BAG.pts >= PACKS[b.dataset.id].price) || l[0]; }, // el mejor sobre que se puede pagar
  back() { if (RIP.on) RIP.back(); else this.hide(); },
  hide() { if (!this.open) return; RIP.close(); this.full = false; this.open = false; $('#shop').hidden = true; this.paint(); this.done(); this.from?.focus?.({ preventScroll: true }); },
  async wear(g) { this.see = g.id; this.pose(g); const { set } = KINDS[g.kind]; if (has(g.id) && S[set] !== g.n) { S[set] = g.n; this.paint(); await ask('wear', { [g.kind]: g.n }); } this.paint(); },
  paint() {
    const n = mine(GOODS).length, left = GOODS.length - n, { price } = PACKS.azul; for (const p of document.querySelectorAll('.points')) p.textContent = tl`${BAG.pts} puntos`; const skin = GOOD.get('n' + S.char), can = BAG.pts >= price; $('#cname').textContent = $('#name').placeholder = skin.name; $('#mug').replaceChildren(face(skin)); $('#nextbox span').textContent = !left ? tl('Colección completa') : can ? tl('¡Sobre listo!') : tl`Sobre ${BAG.pts}/${price}`; $('#nextbox').classList.toggle('full', can); $('#nextbox i').style.width = Math.min(100, BAG.pts / price * 100) + '%'; for (const b of document.querySelectorAll('.toshop')) b.classList.toggle('can', BAG.on && left > 0 && can);
    if (!this.open) return; for (const b of document.querySelectorAll('.pack')) { const ok = BAG.on && left > 0 && BAG.pts >= PACKS[b.dataset.id].price; b.classList.toggle('can', ok); b.setAttribute('aria-disabled', !ok); } $('#need').textContent = !BAG.on ? tl('No hay conexión con el servidor.') : !left ? tl('Has completado la colección.') : !can ? tl`Te faltan ${price - BAG.pts} puntos. Se ganan jugando rondas.` : tl('Primero sale lo que te falta. Si ya tienes toda una rareza, puede salir repetido.');
    for (const b of document.querySelectorAll('#shop nav button')) { b.classList.toggle('on', b.dataset.k === this.tab); const { l, name } = KINDS[b.dataset.k]; b.textContent = `${name} ${mine(l).length}/${l.length}`; }
    const l = KINDS[this.tab].l, order = [...mine(l), ...l.filter(g => !has(g.id))], active = document.activeElement?.dataset?.id;
    $('#goods').replaceChildren(...order.map(g => { const own = has(g.id), on = S[KINDS[g.kind].set] === g.n, b = el('button', `good ${g.rar}${own ? '' : ' locked'}${on ? ' on' : ''}${this.see === g.id ? ' see' : ''}`); b.type = 'button'; b.dataset.id = g.id; b.dataset.help = `${g.name} · ${RARITIES[g.rar].name}${on ? '' : own ? tl(' · Pulsa para usar') : tl(' · Sale en los sobres. Pulsa para probar')}`; b.setAttribute('aria-pressed', on); b.append(face(g), el('b', '', g.name), el('small', '', on ? KINDS[g.kind].on : own ? RARITIES[g.rar].name : `${RARITIES[g.rar].name}`)); b.onclick = () => this.wear(g); return b; }));
    if (active) $(`#goods [data-id="${active}"]`)?.focus({ preventScroll: true });
  },
  async roll(id) { // pide el sobre al servidor, que es quien sortea, y enseña cómo se abre
    if (this.rolling) return; const p = PACKS[id], note = $('#need'), btn = $(`.pack[data-id=${id}]`), deny = t => { if (t) note.textContent = t; btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no'); }; if (!BAG.on || GOODS.every(g => has(g.id))) return deny(); if (BAG.pts < p.price) return deny(tl`Te faltan ${p.price - BAG.pts} puntos para este sobre.`);
    this.rolling = this.full = true; const sound = this.sound, card = g => { const e = el('div', `loot ${g.rar}`); e.append(face(g), el('b', '', g.name), el('small', '', RARITIES[g.rar].name)); return { e, rar: g.rar }; }, any = () => { let n = Math.random() * 100; const r = Object.keys(p.odds).find(k => (n -= p.odds[k]) < 0) || 'comun', l = GOODS.filter(g => g.rar === r && !g.free); return l[Math.floor(Math.random() * l.length)]; }, AT = 42; let what, won, bad = false;
    do { // se pueden abrir varios seguidos sin salir
      RIP.start(id, sound); const m = await RIP.charge(ask('open', { b: id })); won = m?.id && GOOD.get(m.id); if (!won) { bad = true; break; } if (!RIP.on) break; // la ronda ha empezado: ya es tuyo, pero no hay tiempo de verlo
      RIP.load(Array.from({ length: AT + 9 }, (_, i) => card(i === AT ? won : any()))); await RIP.tear(); await RIP.spin(AT); if (!RIP.on) break; this.tab = won.kind; this.see = won.id; const K = KINDS[won.kind], more = BAG.pts >= p.price && !GOODS.every(g => has(g.id));
      what = await RIP.prize(won, { dup: m.dup, face: face(won), title: m.dup ? tl('Ya lo tenías: ') : K.got, acts: [...(S[K.set] === won.n ? [] : [['wear', K.put]]), ['close', tl('Seguir')], ...(more ? [['again', tl`Abrir otro · ${p.price}`, tl`Te quedan ${BAG.pts} puntos.`]] : [])] });
    } while (what === 'again' && this.open);
    RIP.close(); this.rolling = this.full = false; if (!this.open) { this.paint(); return; } if (won) { this.pose(won); if (what === 'wear') this.wear(won); } this.paint(); if (bad) deny(tl('No se ha podido abrir. Prueba otra vez.')); btn.focus({ preventScroll: true });
  },
  adopt(key, me) { S.key = key; delete S.seal; take(me); save(); this.see = null; this.code(); this.paint(); this.done(); }, // ha entrado con su cuenta
  async leave() { reset(); this.see = null; await ask('get'); this.code(); this.paint(); this.done(); }, // vuelve a una colección nueva de este navegador
  async sync() { if (!await ask('get')) return; this.paint(); if (!this.open) this.done(); }, // al despertar el servidor y al salir de una partida
  got(m) { BAG.pts = m.pts; if (m.seal) { S.seal = m.seal; save(); } this.paint(); }, // puntos al acabar una ronda
  next(n, d) { const l = mine(DANCES), i = l.findIndex(g => g.n === n); return l[(i + d + l.length) % l.length]; },
};
