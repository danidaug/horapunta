// Sandbox: el menú para elegir arma. Se abre al empezar y cada vez que mueres, sin soltar el ratón: con él capturado, la flecha la lleva este archivo.
import { en } from './idioma.js'; import { $, HUD, el, gunpic } from './hud.js'; import { face } from './shop.js';
const cut = n => n.replace(en ? /^(Flame|Blunder|Flash)(?=.)/ : /^(Lanza|Atravie|Ametra|Franco)(?=.)/, '$1\u00ad'); // por dónde se parten los nombres largos
const CALM = 350; // ms tras abrirse en los que no se hace caso: quien muere disparando no elige sin querer
export const ARSENAL = {
  on: false, at: 0, x: 0, y: 0, b: [],
  start(list, pick, tip) { // pick(w): el arma elegida; tip(w): su consejo
    this.b = [...list.keys()].slice(1).concat(0).map(w => { const b = el('button', 'arm'), pic = el('span', 'pic'); b.type = 'button'; b.dataset.w = w; if (w) pic.append(gunpic(w)); b.append(pic, el('b', '', cut(list[w].name))); b.onclick = () => { if (performance.now() - this.at < CALM) return; this.mark(w); pick(w); }; b.onfocus = () => { HUD.put('#arsenal p', b.note); }; b.note = `${list[w].name}${tip(w) ? ': ' + tip(w) : ''}`; return b; }); $('#arsenal .guns').replaceChildren(...this.b);
  },
  mark(w) { for (const b of this.b) { const on = +b.dataset.w === w; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } },
  show(on, w, knife) { // w: la última que se eligió, que es la que se queda si no se toca nada
    if (on === this.on) return; this.on = on; const S = $('#arsenal'); S.hidden = !on; if (!on) { $('#arrow').hidden = true; if (S.contains(document.activeElement)) document.activeElement.blur(); return; }
    this.at = performance.now(); this.mark(w); const now = this.b.find(b => +b.dataset.w === w), c = this.b.at(-1).firstChild; c.replaceChildren(face({ kind: 'knife', n: knife })); now.focus({ preventScroll: true }); HUD.put('#arsenal p', now.note); now.scrollIntoView({ block: 'nearest' }); const r = now.getBoundingClientRect(); this.x = r.left + r.width / 2; this.y = r.top + r.height * .6; this.move(0, 0);
  },
  move(dx, dy) { const A = $('#arrow'), B = this.under(); A.hidden = !document.pointerLockElement; this.x = Math.max(0, Math.min(innerWidth - 4, this.x + dx)); this.y = Math.max(0, Math.min(innerHeight - 4, this.y + dy)); A.style.transform = `translate(${this.x}px, ${this.y}px)`; const b = this.under(); if (b && b !== B) b.focus({ preventScroll: true }); },
  under() { return document.elementFromPoint(this.x, this.y)?.closest('#arsenal button') || null; },
  click() { this.under()?.click(); },
  time(s, max) { s = Math.max(0, s); HUD.put('#arsenaltime', Math.ceil(s)); $('#arsenaltime').classList.toggle('last', s <= 2); $('#arsenal .bar i').style.width = s / max * 100 + '%'; },
};
