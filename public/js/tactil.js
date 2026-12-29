// Móvil y tableta: palanca para moverse a la izquierda, arrastrar para mirar a la derecha y botones. Convierte los dedos en las mismas teclas y ratón que usa el resto del juego.
import { tl } from './idioma.js'; import { $ } from './hud.js';
const root = document.documentElement, R = 52, RUN = 1.2, LOOK = 2.5; // R: radio de la palanca; RUN: a partir de cuánto se corre; LOOK: giro por píxel, frente al ratón
export const isTouch = () => root.classList.contains('touch');
const ART = { // iconos de 12×12
  fire: '.....##.....|.....##.....|...######...|..##.##.##..|..#..##..#..|############|############|..#..##..#..|..##.##.##..|...######...|.....##.....|.....##.....',
  aim: '...######...|..#......#..|.#...##...#.|#....##....#|#..........#|#.##....##.#|#.##....##.#|#..........#|#....##....#|.#...##...#.|..#......#..|...######...',
  heavy: '..........##|.........###|........###.|.......###..|......###...|.....###....|.#..###.....|.#####......|..###.......|..####......|.##.##......|##..........',
  jump: '.....##.....|....####....|...######...|..########..|.##########.|....####....|....####....|....####....|....####....|............|.##########.|.##########.',
  low: '.##########.|.##########.|............|....####....|....####....|....####....|....####....|.##########.|..########..|...######...|....####....|.....##.....',
  reload: '....#####...|..#########.|.###....####|.##....#####|##......####|##..........|##..........|##........##|.##......##.|.###....###.|..########..|....####....',
  dyn: '.........##.|........##..|.......##...|......##....|....####....|...######...|..#####.....|..####......|.####.......|.###........|..#.........|............',
  kick: '.####.......|.####.......|.####.......|.####.......|.####.......|.#####......|.########...|.##########.|.###########|.###########|............|.##.##.##.##',
  drop: '.........##.|...#....###.|..##...###..|.#######....|########....|.#######....|..##...##...|...#....##..|.........##.|............|.##########.|.##########.',
  dance: '....########|....########|....##....##|....##....##|....##....##|....##....##|....##....##|..####..####|.#####.#####|.#####.#####|..###...###.|............',
  mic: '....####....|....####....|....####....|....####....|.#..####..#.|.#..####..#.|.#..####..#.|.##......##.|..########..|.....##.....|.....##.....|...######...',
  chat: '.##########.|############|##........##|##.##.##.###|##.##.##.###|##........##|############|.##########.|..###.......|..##........|..#.........|............',
  list: '............|##..########|##..########|............|............|##..########|##..########|............|............|##..########|##..########|............',
  pause: '............|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|.####..####.|............',
}, NAME = { fire: tl('Disparar'), aim: tl('Apuntar'), jump: tl('Saltar'), low: tl('Agacharse o deslizarse'), reload: tl('Recargar'), dyn: tl('Lanzar dinamita'), kick: tl('Patada'), drop: tl('Lanzar el arma'), dance: tl('Bailar'), mic: tl('Mantener para hablar'), chat: tl('Escribir en el chat'), list: tl('Marcador'), pause: tl('Pausa') };
const icon = k => `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${ART[k].split('|').map((r, y) => [...r.matchAll(/#+/g)].map(m => `<rect x="${m.index}" y="${y}" width="${m[0].length}" height="1"/>`).join('')).join('')}</svg>`;
export const TOUCH = {
  f: 0, s: 0, run: false, zoom: false, low: 0, // f y s: avance y lado, de -1 a 1; low: 1, agachado hasta que se diga; 2, solo lo que dure el deslizamiento
  start({ keys, mouse, act, live, change }) { // act: { reload, dyn, kick, … }, por el data-k de cada botón; live(): ¿se está jugando?; change(): se ha pasado de ratón a dedo o al revés
    Object.assign(this, { keys, mouse, act }); const pads = $('#pads'), look = new Map(); let stick = null;
    for (const b of pads.querySelectorAll('button')) { const k = b.dataset.k; b.innerHTML = icon(k) + (k === 'dyn' ? '<small></small>' : ''); b.setAttribute('aria-label', NAME[k]); b.tabIndex = -1; }
    for (const b of document.querySelectorAll('[data-mic], [data-chat]')) b.tabIndex = 0;
    const turn = (id, e) => { const l = look.get(id); if (!l) return; if (live()) { mouse.dx += (e.clientX - l[0]) * LOOK; mouse.dy += (e.clientY - l[1]) * LOOK; } l[0] = e.clientX; l[1] = e.clientY; };
    const draw = () => { const b = $('#stick'); b.hidden = !stick; if (stick) { b.style.left = stick.x + 'px'; b.style.top = stick.y + 'px'; b.classList.toggle('run', this.run); b.firstElementChild.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`; } };
    const surface = $('#touch'); surface.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); pads.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // sin lupa, zoom ni menús del navegador
    surface.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; act.touch(); surface.setPointerCapture(e.pointerId); if (!stick && e.clientX < innerWidth * .42) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; draw(); } else look.set(e.pointerId, [e.clientX, e.clientY]); });
    surface.addEventListener('pointermove', e => {
      if (stick?.id !== e.pointerId) { turn(e.pointerId, e); return; } let x = e.clientX - stick.x, y = e.clientY - stick.y, l = Math.hypot(x, y) || 1; if (l > R * 1.7) { const k = 1 - R * 1.7 / l; stick.x += x * k; stick.y += y * k; x = e.clientX - stick.x; y = e.clientY - stick.y; l = R * 1.7; } // la base sigue al dedo si se aleja
      const m = Math.min(1, R / l); stick.dx = x * m; stick.dy = y * m; const on = l > R * .2; this.s = on ? x / l : 0; this.f = on ? -y / l : 0; if (Math.abs(this.f) < .2) this.f = 0; if (Math.abs(this.s) < .2) this.s = 0; this.run = l > R * RUN && this.f > .55; draw();
    });
    const end = e => { look.delete(e.pointerId); if (stick?.id === e.pointerId) { stick = null; this.f = this.s = 0; this.run = false; draw(); } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(t, end);
    pads.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); look.set(e.pointerId, [e.clientX, e.clientY]); navigator.vibrate?.(8); this.down(b.dataset.k); });
    pads.addEventListener('pointermove', e => { const k = e.target.closest('button')?.dataset.k; if (['fire', 'aim', 'jump'].includes(k)) turn(e.pointerId, e); }); // se puede apuntar sin soltar el botón
    const up = e => { const b = e.target.closest?.('button'); look.delete(e.pointerId); if (!b?.classList.contains('down')) return; b.classList.remove('down'); this.up(b.dataset.k); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pads.addEventListener(t, up);
    this.drop = () => { stick = null; look.clear(); draw(); for (const b of pads.querySelectorAll('.down')) b.classList.remove('down'); };
    for (const li of document.querySelectorAll('#slots li')) li.addEventListener('pointerdown', e => { if (isTouch() && live()) { e.preventDefault(); act.weapon(+li.dataset.w); } }); $('#grab').addEventListener('pointerdown', e => { if (isTouch() && live()) { e.preventDefault(); act.swap(); } });
    for (const b of document.querySelectorAll('[data-mic]')) { b.addEventListener('pointerdown', () => act.mic(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => act.mic(false)); b.addEventListener('contextmenu', e => e.preventDefault()); } for (const b of document.querySelectorAll('[data-chat]')) b.onclick = () => act.chat();
    $('#turn button').onclick = () => root.classList.add('upright');
    const set = on => { if (on === isTouch()) return; root.classList.toggle('touch', on); this.clear(); change(on); }; addEventListener('pointerdown', e => { if (e.pointerType === 'touch') set(true); else if (e.pointerType === 'mouse') set(false); }, true); // en un portátil con pantalla táctil, manda lo último que se ha usado
    document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => { if (isTouch()) e.preventDefault(); });
  },
  aims: '', // qué hace ahora el botón de apuntar: 'aim' se queda puesto; lo demás, mientras se pulsa
  down(k) {
    const { keys, mouse, act } = this; if (k === 'fire') { mouse.l = mouse.click = true; } else if (k === 'aim') { if (this.aims === 'aim') mouse.r = this.zoom = !this.zoom; else mouse.r = true; } else if (k === 'jump') { this.stand(); keys.add('Space'); act.jump(); }
    else if (k === 'low') { if (this.low) this.stand(); else { this.low = act.sprinting() ? 2 : 1; this.since = performance.now(); keys.add('KeyC'); } } else if (k === 'mic') act.mic(true); else act[k]?.();
  },
  up(k) { const { keys, mouse, act } = this; if (k === 'fire') mouse.l = false; else if (k === 'aim') { if (this.aims !== 'aim') mouse.r = false; } else if (k === 'jump') keys.delete('Space'); else if (k === 'mic') act.mic(false); },
  stand() { this.low = 0; this.keys?.delete('KeyC'); },
  clear() { if (!this.mouse) return; this.drop(); this.f = this.s = 0; this.run = this.zoom = false; this.mouse.l = this.mouse.r = false; this.keys.delete('Space'); this.stand(); this.act.mic(false); }, // al morir, pausar o votar
  frame({ aims, slide, dyn, gun, mag, race }) { // cada imagen: qué botones hacen falta
    if (this.low === 2 && !slide && performance.now() - this.since > 250) this.stand(); if (aims !== this.aims) { this.aims = aims; this.zoom = this.mouse.r = false; } const id = [aims, this.zoom, !!this.low, dyn, gun, mag, race].join(); if (id === this.id) return; this.id = id;
    const b = k => $(`#pads [data-k=${k}]`), a = $('#pads .aim'); a.hidden = !aims; if (aims) { const art = aims === 'aim' ? 'aim' : 'heavy'; if (a.art !== art) { a.art = art; a.innerHTML = icon(art); } a.setAttribute('aria-label', aims === 'aim' ? tl('Apuntar') : aims); } a.classList.toggle('on', this.zoom); b('low').classList.toggle('on', !!this.low); b('dyn').hidden = race; b('dyn').lastChild.textContent = dyn; b('dyn').classList.toggle('none', !dyn); b('drop').hidden = !gun; b('reload').hidden = !mag; b('reload').classList.toggle('none', mag === 'no');
  },
};
// En Android, a pantalla completa y tumbado. iPhone no lo permite desde una página: allí se consigue añadiendo el juego a la pantalla de inicio.
let awake = null;
export async function full(on) {
  if (!isTouch()) return; try { if (on) { awake ??= await navigator.wakeLock?.request('screen').catch(() => null); awake?.addEventListener('release', () => { awake = null; }); } else { awake?.release(); awake = null; } } catch { /* sin eso */ }
}
export function wide() { if (!isTouch() || !screen.orientation?.lock || document.fullscreenElement || !root.requestFullscreen) return; root.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => { }); } // dentro de un toque
export function narrow() { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); }
