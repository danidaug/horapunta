// Cuenta de Google, opcional: guarda los puntos y la colección en el servidor para tenerlos en cualquier aparato. El botón solo sale si el servidor la ofrece.
import { tl, en } from './idioma.js'; import { api, awake, limit } from './api.js'; import { $, S, save } from './hud.js'; import { SHOP, BAG, face, signed } from './shop.js'; import { FOUNDER, FREE, GOOD, SKINS, digits, badge } from '/shared/loot.js';
const post = async o => { const r = await fetch(api('/api/cuenta'), { method: 'POST', body: JSON.stringify(o), signal: limit(20000) }); if (!r.ok) throw new Error(r.status); return r.json(); }, note = (t, bad) => { for (const e of [$('#cuentanota'), $('#signupnote')]) { e.textContent = t; e.classList.toggle('bad', !!bad); } };
let client = null, left, /* cuántos números quedan para las primeras cuentas */ ready = null, busy = false, sure = 0;
const google = () => ready ??= new Promise((ok, no) => { // lo de Google solo se carga si se va a enseñar su botón: en este apartado o en la ventana de la entrada
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client?hl=' + (en ? 'en' : 'es'); s.async = true; s.onerror = () => { ready = null; s.remove(); no(new Error('google')); }; s.onload = () => { try { window.google.accounts.id.initialize({ client_id: client, callback: enter, ux_mode: 'popup', auto_select: false }); ok(window.google.accounts.id); } catch (e) { ready = null; no(e); } }; document.head.append(s);
});
const button = (g, box) => { box.replaceChildren(); g.renderButton(box, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', locale: en ? 'en' : 'es', width: Math.max(200, Math.min(320, box.clientWidth || 280)) }); };
const offer = () => tl`Las 100 primeras cuentas se llevan la skin Beta con su propio número en la espalda. Quedan ${left}.`;
export async function paint() {
  const on = signed(), n = $('#cuentanum'); n.hidden = !(on ? BAG.num : left); n.textContent = on ? tl`Tu número de las 100 primeras cuentas es el ${digits(BAG.num)}.` : offer(); $('#cuentafuera').hidden = on; $('#cuentadentro').hidden = !on; sure = 0; $('#cuentaborrar').textContent = tl('Borrar la cuenta'); if (on) return;
  try { button(await google(), $('#googlebtn')); } catch { note(tl('No se ha podido cargar Google. Puede que lo corte un bloqueador de anuncios.'), true); }
}
async function enter({ credential }) {
  if (busy || signed()) return; busy = true; note(tl('Entrando…')); try { const m = await post({ a: 'entrar', t: credential, k: S.key, s: S.seal }); SHOP.adopt(m.k, m.me); await paint(); note(m.born ? tl('Cuenta creada. Lo que ya tenías está en ella.') : m.more ? tl('Has entrado. Lo que tenías aquí se ha juntado con tu cuenta.') : tl('Has entrado. Esta es tu colección.')); if (HELLO.open) HELLO.done(); else $('#back').focus({ preventScroll: true }); } catch (e) { note(e.message === '401' ? tl('Google no ha confirmado la entrada. Prueba otra vez.') : tl('No se ha podido entrar. Tu colección sigue aquí. Prueba dentro de un momento.'), true); } finally { busy = false; }
}
// La ventana de la entrada: invita a registrarse o a iniciar sesión. Sale al abrir el juego si no se ha entrado con una cuenta y no se ha pedido que no salga más.
export const HELLO = {
  open: false,
  // ¿Hay que enseñarla? Espera a saber si el servidor ofrece cuentas y a tener el botón de Google; si un bloqueador lo corta, no sale
  async able() { await known; if (this.prize()) return true; if (!client || signed() || S.solo) return false; try { await google(); return true; } catch { return false; } },
  prize: () => signed() && BAG.num > 0 && S.num !== BAG.num, // tiene número y aún no se le ha dicho en este navegador
  show(then) {
    this.open = true; this.then = then; this.from = document.activeElement; note(''); $('#menu').inert = true; $('#signup').hidden = false; $('#signup').scrollTop = 0; $('#promo').hidden = !left; if (left) { $('#promo p').textContent = offer(); $('#promo i').replaceWith(face(GOOD.get(FOUNDER.id))); } if (!signed()) button(window.google.accounts.id, $('#signupbtn')); $('#signup').focus({ preventScroll: true }); // el cursor no empieza en ningún botón: así una tecla de más no la cierra
    $('#signupgo').onclick = () => this.hide(); $('#signupnever').onclick = () => { if (busy) return; S.solo = true; save(); this.hide(); }; $('#signupwear').onclick = async () => { if (busy) return; await SHOP.wear(GOOD.get(FOUNDER.id)); this.hide(); }; if (signed()) this.done();
  },
  done() { for (const q of ['#signuptext', '#signupsmall', '#signupnever']) $(q).hidden = true; $('#signupbtn').replaceChildren(); $('#signuptitle').textContent = tl('Cuenta'); $('#signupgo').textContent = tl('Jugar'); const won = this.prize(); $('#promo').hidden = !won; $('#signupwear').hidden = !won || S.char === FOUNDER.n;
    if (won) { S.num = BAG.num; save(); $('#signuptitle').textContent = (S.name.trim() || SKINS[FREE[0]].name) + badge(BAG.num); $('#promo i').replaceWith(face(GOOD.get(FOUNDER.id))); $('#promo p').textContent = tl`Eres la cuenta ${digits(BAG.num)} de las 100 primeras. La skin Beta es tuya, con tu número en la espalda. Nadie más tendrá el mismo.`; } $(won && S.char !== FOUNDER.n ? '#signupwear' : '#signupgo').focus({ preventScroll: true });
  },
  hide() { if (!this.open || busy) return; this.open = false; $('#signup').hidden = true; $('#menu').inert = false; this.from?.focus?.({ preventScroll: true }); this.then?.(); },
};
let told; const known = new Promise(ok => { told = ok; });
export async function start() {
  $('#cuentasalir').onclick = async () => { if (busy) return; busy = true; window.google?.accounts.id.disableAutoSelect(); await SHOP.leave(); busy = false; await paint(); note(tl('Has salido. Tu colección te espera en tu cuenta.')); };
  $('#cuentaborrar').onclick = async () => { // hay que pulsar dos veces
    if (busy) return; if (!sure) { sure = 1; $('#cuentaborrar').textContent = tl('Sí, borrar para siempre'); note(BAG.num ? tl('Se borran tus puntos, tu colección y tu número, y no se pueden recuperar. Pulsa otra vez para borrarla.') : tl('Se borran tus puntos y tu colección, y no se pueden recuperar. Pulsa otra vez para borrarla.'), true); return; }
    busy = true; try { await post({ a: 'borrar', k: S.key }); await SHOP.leave(); busy = false; await paint(); note(tl('Cuenta borrada.')); } catch { note(tl('No se ha podido borrar. Prueba dentro de un momento.'), true); } busy = false;
  };
  const b = $('#list [data-tab=cuenta]'); b.addEventListener('click', () => { note(''); paint(); }); for (const a of document.querySelectorAll('a[href="/privacidad.html"]')) if (en) a.href += '#en';
  b.hidden = !signed(); if (!await awake) { told(); return; } try { const m = await (await fetch(api('/api/cuenta'))).json(); client = m.google; left = m.left; } catch { /* un servidor sin cuentas */ } b.hidden = !client; told();
}
