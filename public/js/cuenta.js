// Cuenta de Google, opcional: guarda los puntos y la colección en el servidor para tenerlos en cualquier aparato. El botón solo sale si el servidor la ofrece.
import { tl, en } from './idioma.js'; import { api, awake } from './api.js'; import { $, S } from './hud.js'; import { SHOP, signed } from './shop.js';
const post = async o => { const r = await fetch(api('/api/cuenta'), { method: 'POST', body: JSON.stringify(o) }); if (!r.ok) throw new Error(r.status); return r.json(); }, note = (t, bad) => { $('#cuentanota').textContent = t; $('#cuentanota').classList.toggle('bad', !!bad); };
let client = null, ready = null, busy = false, sure = 0;
const google = () => ready ??= new Promise((ok, no) => { // lo de Google no se carga hasta que alguien abre este apartado
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client?hl=' + (en ? 'en' : 'es'); s.async = true; s.onerror = () => { ready = null; s.remove(); no(new Error('google')); }; s.onload = () => { try { window.google.accounts.id.initialize({ client_id: client, callback: enter, ux_mode: 'popup', auto_select: false }); ok(window.google.accounts.id); } catch (e) { ready = null; no(e); } }; document.head.append(s);
});
export async function paint() {
  const on = signed(); $('#cuentafuera').hidden = on; $('#cuentadentro').hidden = !on; sure = 0; $('#cuentaborrar').textContent = tl('Borrar la cuenta'); if (on) return;
  try { const g = await google(), box = $('#googlebtn'); box.replaceChildren(); g.renderButton(box, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', locale: en ? 'en' : 'es', width: Math.max(200, Math.min(320, box.clientWidth || 280)) }); } catch { note(tl('No se ha podido cargar Google. Puede que lo corte un bloqueador de anuncios.'), true); }
}
async function enter({ credential }) {
  if (busy || signed()) return; busy = true; note(tl('Entrando…')); try { const m = await post({ a: 'entrar', t: credential, k: S.key, s: S.seal }); SHOP.adopt(m.k, m.me); await paint(); note(m.born ? tl('Cuenta creada. Lo que ya tenías está en ella.') : m.more ? tl('Has entrado. Lo que tenías aquí se ha juntado con tu cuenta.') : tl('Has entrado. Esta es tu colección.')); $('#back').focus({ preventScroll: true }); } catch (e) { note(e.message === '401' ? tl('Google no ha confirmado la entrada. Prueba otra vez.') : tl('No se ha podido entrar. Tu colección sigue aquí. Prueba dentro de un momento.'), true); } finally { busy = false; }
}
export async function start() {
  $('#cuentasalir').onclick = async () => { if (busy) return; busy = true; window.google?.accounts.id.disableAutoSelect(); await SHOP.leave(); busy = false; await paint(); note(tl('Has salido. Tu colección te espera en tu cuenta.')); };
  $('#cuentaborrar').onclick = async () => { // hay que pulsar dos veces
    if (busy) return; if (!sure) { sure = 1; $('#cuentaborrar').textContent = tl('Sí, borrar para siempre'); note(tl('Se borran tus puntos y tu colección, y no se pueden recuperar. Pulsa otra vez para borrarla.'), true); return; }
    busy = true; try { await post({ a: 'borrar', k: S.key }); await SHOP.leave(); busy = false; await paint(); note(tl('Cuenta borrada.')); } catch { note(tl('No se ha podido borrar. Prueba dentro de un momento.'), true); } busy = false;
  };
  const b = $('#list [data-tab=cuenta]'); b.addEventListener('click', () => { note(''); paint(); }); for (const a of document.querySelectorAll('a[href="/privacidad.html"]')) if (en) a.href += '#en';
  b.hidden = !signed(); if (!await awake) return; try { client = (await (await fetch(api('/api/cuenta'))).json()).google; } catch { /* un servidor sin cuentas */ } b.hidden = !client;
}
