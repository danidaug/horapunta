// Los menús se manejan como los de una consola: un solo cursor, con flechas, Intro y Escape. El ratón mueve ese mismo cursor.
import { $ } from './hud.js';
const PANELS = ['#signup', '#rip', '#shop', '#rooms', '#pause', '#arsenal', '#vote', '#teams', '#menu'], ITEMS = 'button, input, summary, a[href]', DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const panel = () => PANELS.map($).find(p => !p.hidden), writing = e => e?.tagName === 'INPUT' && e.type !== 'range';
const items = p => [...p.querySelectorAll(ITEMS)].filter(e => !e.disabled && !e.matches('fieldset:disabled *') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
function near(from, list, [dx, dy]) { // el más cercano en esa dirección; cuenta más lo que está en la misma fila o columna
  const a = from.getBoundingClientRect(); let best = null, low = Infinity;
  for (const e of list) {
    if (e === from) continue; const b = e.getBoundingClientRect(), ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom; if (ahead < -4) continue;
    const gap = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), off = dx ? Math.abs(b.top + b.bottom - a.top - a.bottom) / 2 : Math.abs(b.left - a.left); if (dx && gap > 0) continue; // de lado, solo en la misma fila
    const d = Math.max(0, ahead) + gap * 3 + off * .12; if (d < low) { low = d; best = e; }
  }
  return best;
}
export function pad({ blip, back }) { // blip(sonido): move, ok o back; back(): vuelve atrás y dice si había adónde
  let last = null;
  addEventListener('keydown', e => {
    const p = panel(); if (!p) return; const at = document.activeElement; if (at?.id === 'sayin') return; // escribiendo en el chat
    if (e.key === 'Escape') { if (writing(at) && !p.matches('#pause')) at.blur(); if (back()) { blip('back'); e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const d = DIR[e.key]; if (!d || e.ctrlKey || e.metaKey || e.altKey) return; if (d[0] && at?.tagName === 'INPUT') return; // de lado, el cursor del texto o el valor del ajuste
    e.preventDefault(); const l = items(p); if (!l.length) return; let to = p.contains(at) && l.includes(at) ? near(at, l, d) : l[0];
    if (!to && d[1]) to = d[1] > 0 ? l[0] : l.at(-1); /* del último al primero */ if (!to || to === at) return; to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' });
  }, true);
  addEventListener('pointerover', e => { const b = e.target.closest?.('button, summary, input[type=range]'), p = panel(); if (b && p?.contains(b) && !b.disabled && !writing(document.activeElement)) b.focus({ preventScroll: true }); });
  addEventListener('focusin', e => { const t = e.target; $('#help').textContent = t.dataset?.help || ''; const id = t.dataset?.id || t; if (id !== last && t.matches?.(ITEMS)) { if (last) blip('move'); last = id; } });
  addEventListener('click', e => { const b = e.target.closest?.('button, summary'); if (b && panel()?.contains(b) && !b.matches('.pack.can, .again')) blip(['back', 'signupgo', 'signupnever', 'shopclose', 'roomsback', 'voteleave', 'teamleave', 'leave'].includes(b.id) ? 'back' : 'ok'); }, true);
}
