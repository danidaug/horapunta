// Chat escrito (T) y a quién se silencia. Sirve jugando, votando y al ver el resultado.
import { tl } from './idioma.js'; import { $ } from './hud.js'; import { CHAT } from '/shared/config.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, KEEP = 40, SHOW = 10; // líneas guardadas; segundos que se ve cada una
export const CHATTER = {
  open: false, muted: new Set(),
  start({ send, free }) { // send(texto); free(): suelta los controles mientras se escribe
    this.free = free; const i = $('#sayin'); i.maxLength = CHAT.len;
    i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const x = i.value.trim(); i.value = ''; if (x) send(x); this.hide(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); this.hide(); } });
    i.addEventListener('blur', () => this.hide()); // un clic vuelve al juego; lo escrito se guarda
  },
  show() { if (this.open) return; this.open = true; this.from = document.activeElement; this.free(); $('#chat').classList.add('open'); $('#say').hidden = false; $('#sayin').focus({ preventScroll: true }); this.end(); },
  hide() { if (!this.open) return; this.open = false; $('#say').hidden = true; $('#chat').classList.remove('open'); $('#sayin').blur(); if (this.from?.isConnected && this.from !== document.body) this.from.focus({ preventScroll: true }); this.end(); },
  end() { const l = $('#chatlog'); l.scrollTop = l.scrollHeight; },
  line(name, x, kind) { const l = $('#chatlog'), li = el('li', kind); if (name) li.append(el('b', '', name), ' '); li.append(x); l.append(li); while (l.children.length > KEEP) l.firstChild.remove(); setTimeout(() => li.classList.add('old'), SHOW * 1000); this.end(); },
  clear() { this.hide(); $('#sayin').value = ''; $('#chatlog').replaceChildren(); this.muted.clear(); },
  people(l) { // en la pausa: silenciar a alguien, voz y chat
    const box = $('#pausepeople'); box.hidden = !l.length; box.querySelector('ul').replaceChildren(...l.map(([id, name]) => { const li = el('li'), b = el('button', '', ''), paint = () => { const m = this.muted.has(id); b.textContent = m ? tl('Volver a oír') : tl('Silenciar'); b.setAttribute('aria-label', `${b.textContent} a ${name}`); li.classList.toggle('off', m); }; b.type = 'button'; b.onclick = () => { this.muted.has(id) ? this.muted.delete(id) : this.muted.add(id); paint(); }; paint(); li.append(el('span', '', name), b); return li; }));
  },
};
