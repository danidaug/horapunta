// Salas: crear una, compartirla o entrar en la de otra persona. main.js conecta; aquí solo se elige.
import { tl } from './idioma.js'; import { api, wake, limit, SLEEPY } from './api.js'; import { $, S, save, status, base } from './hud.js'; import { isTouch } from './tactil.js'; import { MODES } from '/shared/config.js'; import { MAPS } from '/shared/map.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, TITLE = { pick: tl('Jugar'), new: tl('Crear sala'), share: tl('Sala creada'), list: tl('Unirse a una sala'), key: tl('Entrar en la sala') };
const people = n => n === 1 ? tl('1 persona') : tl`${n} personas`, where = r => r.phase === 'new' ? tl('Esperando gente') : r.phase === 'vote' ? tl('Votando la partida') : r.phase === 'pick' ? tl('Eligiendo equipo') : `${MAPS[r.map]?.INFO.name || ''} · ${MODES[r.mode]?.name || ''}${r.bots ? ` · ${r.bots} bots` : ''}`;
export const invited = () => new URLSearchParams(location.search).get('sala')?.trim().toUpperCase().slice(0, 12) || null; // enlace compartido: ?sala=CÓDIGO
export const mark = id => history.replaceState(null, '', location.pathname + (id ? `?sala=${id}` : '') + location.hash); // así, al recargar, se vuelve a la misma sala
export const link = r => `${base()}/?sala=${r.id}`;
export const message = r => tl`Únete a mi sala «${r.n}» en GIBBED: ${link(r)}${r.pass ? tl`\nContraseña: ${r.pass}` : ''}`;
// El portapapeles moderno solo existe en localhost o https; en la red local se copia a la antigua.
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* a la antigua */ }
  const at = document.activeElement, t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* no se puede */ } t.remove(); at?.focus?.({ preventScroll: true }); return ok;
}
export function copier(b, text) { const was = b.textContent; b.onclick = async () => { b.textContent = await copy(text()) ? tl('Copiado') : tl('No se ha podido copiar'); clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = was; }, 1600); }; }
const ask = async (path, body) => { const r = await fetch(api(path), { cache: 'no-store', signal: limit(15000), ...(body && { method: 'POST', body: JSON.stringify(body) }) }); if (!r.ok) throw new Error(r.status); return r.json(); };
export const LOBBY = {
  open: false, view: '', room: null, rows: new Map(), busy: false,
  start({ join, cancel }) { // join(sala): entra; cancel(): deja de intentarlo
    this.join = join; this.cancel = cancel; $('#roomsback').onclick = () => this.back(); $('#topick').onclick = () => this.show('new'); $('#tolist').onclick = () => this.show('list'); $('#tonew').onclick = () => this.show('new');
    $('#rooms-new').onsubmit = e => { e.preventDefault(); this.create(); }; $('#sharego').onclick = () => this.join(this.room); $('#rooms-key').onsubmit = e => { e.preventDefault(); this.join({ ...this.room, pass: this.room.lock ? $('#keypass').value.trim() : '' }); };
    copier($('#sharecopy'), () => message(this.room)); $('#sharesend').hidden = !navigator.share; $('#sharesend').onclick = () => navigator.share({ text: message(this.room) }).catch(() => { }); $('#keyname').oninput = e => { S.name = $('#name').value = e.target.value; save(); };
  },
  show(view, room, note) {
    this.open = true; if (room) this.room = room; this.view = view; $('#rooms').hidden = false; for (const v of document.querySelectorAll('#rooms .view')) v.hidden = v.id !== 'rooms-' + view; $('#roomstitle').textContent = TITLE[view]; $('#rooms').scrollTop = 0; this.wait(false); status(''); clearInterval(this.timer);
    if (view === 'pick') $('#topick').focus({ preventScroll: true });
    if (view === 'new') { $('#newname').placeholder = this.mine(); if (!isTouch()) $('#newname').focus({ preventScroll: true }); } /* con el dedo no: saldría el teclado encima */
    if (view === 'share') { $('#sharetext').textContent = message(this.room); $('#sharego').focus({ preventScroll: true }); }
    if (view === 'list') { $('#tonew').focus({ preventScroll: true }); this.refresh(true, note); this.timer = setInterval(() => this.refresh(), 3000); }
    if (view === 'key') { const r = this.room; $('#keyroom').textContent = r.n; $('#keyinfo').textContent = r.c === undefined ? '' : tl`${people(r.c)} dentro · ${where(r)}`; $('#keylock').hidden = !r.lock; $('#keypass').value = r.pass || ''; $('#keyname').value = S.name; $(r.lock && !isTouch() ? '#keypass' : '#keygo').focus({ preventScroll: true }); }
  },
  mine() { return S.name.trim() ? tl`Sala de ${S.name.trim()}` : tl('Mi sala'); },
  hide() { this.open = false; this.view = ''; clearInterval(this.timer); this.wait(false); $('#rooms').hidden = true; },
  back() { if (this.busy) { this.cancel(); this.wait(false); status(''); return; } if (this.view === 'pick') { this.hide(); mark(); $('#go').focus({ preventScroll: true }); } else { const from = this.view; this.show(from === 'key' ? 'list' : 'pick'); if (from === 'list') $('#tolist').focus({ preventScroll: true }); } },
  wait(on) { this.busy = on; for (const b of document.querySelectorAll('#rooms .view button, #rooms .view input')) b.disabled = on; clearInterval(this.timer); if (!on && this.view === 'list') this.timer = setInterval(() => this.refresh(), 3000); },
  async ready() { const at = this.view; this.waking = true; const ok = await wake(t => this.view === at && status(t, t !== SLEEPY)); this.waking = false; if (!ok && this.view === at) status(tl('El servidor no contesta. Prueba dentro de un rato.'), true); return ok && this.view === at; }, // false también si ya se ha ido a otra pantalla
  async create() {
    if (this.busy) return; const pass = $('#newpass').value.trim(); this.wait(true); status(tl('Creando la sala…')); if (!await this.ready()) { if (this.view === 'new') this.wait(false); return; }
    let m = null; try { m = await ask('/api/rooms', { n: $('#newname').value.trim() || this.mine(), p: pass }); } catch { /* sin conexión */ } if (this.view !== 'new' || !this.busy) return; this.wait(false);
    if (m?.id) { $('#newname').value = $('#newpass').value = ''; mark(m.id); this.show('share', { ...m, pass }); return; }
    status({ name: tl('Ese nombre no se puede usar. Escribe otro.'), full: tl('Ahora mismo no caben más salas. Únete a una o prueba dentro de un rato.'), wait: tl('Has creado muchas salas seguidas. Espera un momento.') }[m?.no] || tl('No se ha podido crear la sala. Prueba otra vez.'), true); $('#newname').focus({ preventScroll: true });
  },
  async refresh(first, note) {
    if (this.busy || !first && this.waking) return; if (first) { status(note || tl('Buscando salas…'), !!note); $('#roomsnone').hidden = true; if (!await this.ready()) return; } let l; try { l = (await ask('/api/rooms')).l; } catch { if (this.view === 'list') { this.lost = true; status(tl('No se han podido cargar las salas. Se vuelve a intentar solo.'), true); } return; } if (this.view !== 'list' || this.busy) return; if (this.lost || (first && !note)) status(''); this.lost = false;
    const ul = $('#roomlist'), on = document.activeElement?.closest?.('#roomlist button')?.dataset.id; for (const [id, b] of this.rows) if (!l.some(r => r.id === id)) { b.parentNode.remove(); this.rows.delete(id); }
    for (const [i, r] of l.entries()) {
      let b = this.rows.get(r.id); if (!b) { b = el('button', 'room'); b.type = 'button'; b.dataset.id = r.id; b.append(el('b'), el('small'), el('em'), el('span')); const li = el('li'); li.append(b); this.rows.set(r.id, b); }
      const [n, info, tag, c] = b.children; n.textContent = r.n; info.textContent = where(r); tag.textContent = r.lock ? tl('Privada') : tl('Pública'); b.classList.toggle('lock', !!r.lock); c.textContent = `${r.c}/${r.max}`; const full = r.c >= r.max; b.classList.toggle('full', full); b.disabled = full; b.dataset.help = full ? tl('Está llena.') : r.lock ? tl('Pide contraseña.') : tl('Entra directamente.'); b.setAttribute('aria-label', tl`${r.n}, ${r.lock ? tl('privada') : tl('pública')}, ${people(r.c)} de ${r.max}`);
      b.onclick = () => r.lock ? this.show('key', { ...r, pass: '' }) : this.join(r); if (ul.children[i] !== b.parentNode) ul.insertBefore(b.parentNode, ul.children[i] || null);
    }
    if (on && document.activeElement?.dataset?.id !== on) (this.rows.get(on) || $('#tonew')).focus({ preventScroll: true }); $('#roomsnone').hidden = l.length > 0;
  },
  async guest(id) { // ha llegado con un enlace
    this.show('pick'); status(tl('Buscando la sala…')); if (!await this.ready()) return; let r = null; try { r = (await ask('/api/rooms')).l.find(r => r.id === id); } catch { status(tl('No se ha podido cargar la sala. Prueba en «Unirse a una sala».'), true); return; } if (this.view !== 'pick') return;
    if (r) this.show('key', r); else { mark(); status(tl('Esa sala ya no existe. Crea una o únete a otra.'), true); }
  },
  fail(why) { // el servidor no ha dejado entrar
    this.wait(false); const r = this.room;
    if (why === 'pass') { this.show('key', { ...r, pass: '' }); status(tl('La contraseña no es esa.'), true); } else if (why === 'gone' || why === 'full') { if (why === 'gone') mark(); this.show('list', r, why === 'gone' ? tl('Esa sala ya no existe.') : tl('Esa sala está llena.')); }
  },
};
