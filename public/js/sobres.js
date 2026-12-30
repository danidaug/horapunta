// Abrir un sobre, a pantalla completa: llega, se carga, se rasga, gira la ruleta y sale el premio. Cuanto más caro es el sobre y más raro lo que toca, más se exagera todo.
import { tl, en } from './idioma.js'; import { $ } from './hud.js'; import { RARITIES } from '/shared/loot.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], TAU = Math.PI * 2;
export const art = id => `/assets/ui/sobre-${id}${en ? '-en' : ''}.webp`;
export const INKS = { comun: ['#8ff0cc', '#d3f0e0', '#4f9c86'], raro: ['#5fb0f0', '#c4e6ff', '#2a6fd0'], epico: ['#d67bf2', '#f6d2ff', '#8a35c8'], legendario: ['#ffb23a', '#fff0a8', '#e0781a'], unico: ['#ff4d4d', '#ffd0a0', '#ffb23a'] }, RANK = Object.keys(RARITIES);
// tier: cuánto se exagera; charge y spin: segundos que se carga y que gira; hum: sonido de la carga, con su velocidad
const SHOWS = {
  azul: { tier: 0, ink: ['#4c9dff', '#cfe8ff', '#1f5fd0'], dark: '#06245e', charge: 1.15, spin: 4.4, hum: ['sobre_carga', 1.5, .55] },
  morado: { tier: 1, ink: ['#b35cff', '#f0d0ff', '#6a1fc0'], dark: '#2c0a5c', charge: 1.75, spin: 5.2, hum: ['sobre_carga', 1.02, .7] },
  legendario: { tier: 2, ink: ['#ffb52e', '#fff3b0', '#e06a10'], dark: '#5a2a04', charge: 1.7, spin: 6.2, hum: ['sobre_oro', 1, .95] },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => calm.matches;
const LIP = 7.2, SAW = Array.from({ length: 27 }, (_, i) => [i / 26 * 100, LIP + (i % 2 ? .75 : -.35)]), cut = l => `polygon(${l.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`; // por dónde se rasga, en % del alto

export const RIP = {
  on: false, bits: [], shake: 0, flash: 0, spinRays: 0, glow: 0, turn: 0,
  // ---------- pantalla ----------
  start(id, sound) {
    const r = $('#rip'), q = s => r.querySelector(s); Object.assign(this, { r, show: SHOWS[id], id, sound, foil: q('.foil'), body: q('.body'), lip: q('.lip'), leak: q('.leak'), beam: q('.beam'), reel: q('.reel'), strip: q('.strip'), prizeBox: q('.prize'), quake: q('.quake'), white: q('.flash'), rays: q('.rays'), tip: q('.skip'), cv: q('canvas') });
    this.x = this.cv.getContext('2d'); this.bits.length = 0; this.rain = null; this.shake = this.flash = this.glow = 0; this.spinRays = 6; this.step = null; this.born = performance.now(); this.ink(this.show.ink, this.show.dark); r.className = `t${this.show.tier}`; this.foil.hidden = this.reel.hidden = this.prizeBox.hidden = true; this.tip.hidden = false; this.prizeBox.replaceChildren(); r.hidden = false; r.focus({ preventScroll: true });
    this.lip.style.clipPath = cut([[0, 0], [100, 0], ...SAW.slice().reverse()]); this.body.style.clipPath = cut([...SAW, [100, 100], [0, 100]]); for (const e of [this.body, this.lip]) { e.style.backgroundImage = `url(${art(id)})`; e.style.transform = ''; e.style.opacity = 1; }
    if (!this.on) { this.on = true; this.last = 0; this.loop(performance.now()); }
  },
  ink([a, b, c], dark) { this.pal = [a, a, b, c, '#ffffff']; this.r.style.setProperty('--c', a); this.r.style.setProperty('--l', b); if (dark) this.r.style.setProperty('--d', dark); },
  close() { if (!this.on) return; this.on = false; this.hush(); const s = this.step; this.step = null; this.r.hidden = true; this.bits.length = 0; this.answer?.('close'); this.answer = null; s?.ok(); },
  hush() { try { this.voice?.stop(); } catch { /* ya había terminado */ } this.voice = null; },
  // Tocar o pulsar Intro o Espacio pasa a lo siguiente. Al principio no cuenta, por si se ha pulsado dos veces al comprar
  skip() { if (this.step && performance.now() - this.born > 600) this.step.cut = true; },
  back() { if (this.answer) this.answer('close'); else this.skip(); },
  phase(T, f) { return new Promise(ok => { if (!this.on) return ok(); this.step = { t: 0, T: still() ? Math.min(T, .25) : T, f, ok, cut: false }; }); },
  loop(ms) {
    if (!this.on) return; const real = this.last ? Math.min(.25, Math.max(0, (ms - this.last) / 1000)) : 0, dt = Math.min(.05, real); this.last = ms; if (document.hidden) setTimeout(() => this.loop(performance.now()), 60); else requestAnimationFrame(t => this.loop(t));
    const s = this.step; if (s) { s.t += real; const u = s.cut || s.T <= 0 ? 1 : Math.min(1, s.t / s.T); s.f(u, dt, s.t); if (u >= 1 && this.step === s) { this.step = null; s.ok(); } } this.rain?.(dt);
    this.turn = (this.turn + dt * this.spinRays) % 360; this.rays.style.transform = `rotate(${this.turn.toFixed(2)}deg) scale(4)`; this.rays.style.opacity = this.glow.toFixed(3); this.shake *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 5.5);
    const a = still() ? 0 : this.shake; this.quake.style.transform = a > .15 ? `translate(${rnd(-a, a).toFixed(1)}px, ${rnd(-a, a).toFixed(1)}px) rotate(${(rnd(-a, a) * .06).toFixed(2)}deg)` : ''; this.white.style.opacity = (this.flash * (still() ? .25 : 1)).toFixed(3); this.draw(dt);
  },
  // ---------- chispas: un lienzo de píxeles gordos ----------
  fit() { const p = Math.max(2, Math.round(parseFloat(getComputedStyle(document.documentElement).fontSize) / 5)), w = Math.ceil(innerWidth / p), h = Math.ceil(innerHeight / p); this.px = p; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } },
  spot(e, fx = .5, fy = .5) { const b = e.getBoundingClientRect(); return [(b.left + b.width * fx) / this.px, (b.top + b.height * fy) / this.px]; },
  add(b) { if (this.bits.length < 760) this.bits.push(b); },
  burst([x, y], n, { v = 150, up = 0, g = 110, life = 1.1, size = 2.4, pal = this.pal, arc = [0, TAU] } = {}) { if (still()) n = Math.min(n, 16); const k = this.cv.height / 260; for (let i = 0; i < n; i++) { const a = rnd(...arc), s = v * k * rnd(.12, 1) ** .7; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up * k, g: g * k, drag: 1.5, t: 0, life: life * rnd(.45, 1.1), c: pick(pal), s: rnd(1, size), tail: Math.random() < .4 }); } },
  ring([x, y], { v = 220, life = .55, c = this.pal[2], w = 3 } = {}) { if (!still()) this.add({ ring: true, x, y, r: 2, v: v * this.cv.height / 260, t: 0, life, c, w }); },
  pull([x, y], n) { const R = Math.max(this.cv.width, this.cv.height) * .5; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = rnd(.35, 1) * R; this.add({ to: [x, y], x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * .8, t: 0, life: rnd(.35, .7), c: pick(this.pal), s: rnd(1, 2.4), tail: true, ox: x + Math.cos(a) * d, oy: y + Math.sin(a) * d * .8 }); } },
  bolt([x, y], len) { if (still()) return; const l = [[x, y]], a = rnd(0, TAU); for (let i = 1; i < 9; i++) l.push([x + Math.cos(a) * len * i / 8 + rnd(-6, 6), y + Math.sin(a) * len * i / 8 + rnd(-6, 6)]); this.add({ bolt: l, t: 0, life: rnd(.08, .18), c: pick([this.pal[2], '#ffffff']) }); },
  drop(kind, pal = this.pal) { this.add({ kind, x: rnd(0, this.cv.width), y: -4, vx: rnd(-9, 9), vy: rnd(24, 60) * this.cv.height / 260, g: kind === 'coin' ? 120 : 12, drag: kind === 'coin' ? .1 : .5, t: 0, life: 4.5, c: pick(pal), s: kind === 'coin' ? rnd(3, 5) : rnd(1.6, 3), f: rnd(4, 11), o: rnd(0, 6) }); },
  draw(dt) {
    this.fit(); const { x: g, cv } = this; g.clearRect(0, 0, cv.width, cv.height); let n = 0;
    for (const b of this.bits) {
      b.t += dt; if (b.t >= b.life || b.y > cv.height + 8) continue; this.bits[n++] = b; const u = b.t / b.life; g.fillStyle = b.c; g.globalAlpha = 1;
      if (b.ring) { b.r += b.v * dt * (1 - u * .6); const w = Math.max(1, Math.round(b.w * (1 - u))), k = Math.min(220, Math.ceil(b.r * 3)); g.globalAlpha = 1 - u; for (let i = 0; i < k; i++) { const a = i / k * TAU; g.fillRect(Math.round(b.x + Math.cos(a) * b.r), Math.round(b.y + Math.sin(a) * b.r), w, w); } continue; }
      if (b.bolt) { for (let i = 1; i < b.bolt.length; i++) { const [x0, y0] = b.bolt[i - 1], [x1, y1] = b.bolt[i], k = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let j = 0; j < k; j++) g.fillRect(Math.round(x0 + (x1 - x0) * j / k), Math.round(y0 + (y1 - y0) * j / k), 2, 1); } continue; }
      const ox = b.x, oy = b.y; if (b.to) { const e = u * u * u; b.x = b.ox + (b.to[0] - b.ox) * e; b.y = b.oy + (b.to[1] - b.oy) * e; } else { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy = b.vy * k + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      if (b.kind) { const w = Math.max(1, Math.round(Math.abs(Math.cos(b.t * b.f + b.o)) * b.s)), h = Math.round(b.kind === 'coin' ? b.s : b.s * .7); g.fillRect(Math.round(b.x - w / 2), Math.round(b.y), w, Math.max(1, h)); if (b.kind === 'coin' && w > 2) { g.fillStyle = '#fff7cf'; g.fillRect(Math.round(b.x - w / 2), Math.round(b.y), 1, Math.max(1, h - 1)); } continue; }
      if (!b.to && u > .7 && Math.floor(b.t * 30) % 2) continue; const s = Math.max(1, Math.round(b.s * (b.to ? 1 : 1 - u * .5))); g.fillRect(Math.round(b.x), Math.round(b.y), s, s); if (b.tail) { g.globalAlpha = .45; g.fillRect(Math.round(b.x - (b.x - ox) * 1.6), Math.round(b.y - (b.y - oy) * 1.6), s, s); }
    }
    this.bits.length = n; g.globalAlpha = 1;
  },
  boom(at, k, o) { this.burst(at, [46, 95, 170, 290, 360][k], { v: 130 + k * 45, life: .9 + k * .22, size: 2.2 + k * .5, up: 25, ...o }); for (let i = 0; i <= Math.min(3, k); i++) setTimeout(() => this.on && this.ring(at, { v: 170 + k * 40 - i * 25, w: 2 + k, c: this.pal[i % 3] }), i * 95); this.shake = Math.max(this.shake, [5, 9, 15, 22, 26][k]); this.flash = [.3, .45, .7, 1, 1][k]; },
  // ---------- 1 y 2: llega y se carga hasta que contesta el servidor ----------
  async charge(wait) {
    const { show: S, foil, leak, beam } = this, k = S.tier; foil.hidden = false; foil.style.transform = 'scale(0)'; leak.style.opacity = beam.style.opacity = 0; leak.style.transform = ''; const img = new Image(); img.src = art(this.id); await Promise.race([img.decode().catch(() => { }), new Promise(r => setTimeout(r, 1500))]); this.fit(); this.sound('swing', { vol: .7, rate: .7, wet: .4 });
    await this.phase(.5, u => { const e = 1 - (1 - u) ** 3, b = 1 + Math.sin(u * Math.PI) * .16; this.glow = u * .16; foil.style.transform = `translateY(${((1 - e) * 60).toFixed(2)}vh) scale(${(e * b).toFixed(3)}) rotateY(${((1 - e) * -400).toFixed(1)}deg)`; }); if (!this.on) return;
    this.shake = 4 + k * 4; this.boomed = 0; this.burst(this.spot(foil), 14 + k * 16, { v: 90, life: .6 }); this.sound('impact', { vol: .35 + k * .15, rate: .7 }); this.voice = this.sound(S.hum[0], { vol: S.hum[2], rate: S.hum[1], vary: 0, wet: .3 }); let got = false, beat = 0; wait = wait.then(m => { got = true; return m; });
    const hold = (u, dt, t) => { const e = u * u, a = (still() ? 0 : 1) * (1.2 + k * 1.3) * e; foil.style.transform = `translate(${rnd(-a, a).toFixed(2)}%, ${rnd(-a, a).toFixed(2)}%) scale(${(1 + e * (.06 + k * .05) + Math.sin(t * (9 + u * 16)) * .012 * (1 + k)).toFixed(3)}) rotate(${(rnd(-a, a) * .8).toFixed(2)}deg)`; this.glow = .16 + e * (.2 + k * .13); this.spinRays = 6 + e * (30 + k * 45); leak.style.opacity = (e * .95).toFixed(2); leak.style.transform = `scaleX(${(.15 + e * .85).toFixed(3)})`; const at = this.spot(foil, .5, .3); if (!still() && Math.random() < dt * (14 + k * 26) * (.3 + u)) this.pull(at, 1 + k); beat += dt; if (k && beat > .62 - u * .36) { beat = 0; this.ring(at, { v: 120 + k * 50 * u, life: .5, w: 1 + k }); this.shake = Math.max(this.shake, (2 + k * 3) * u); if (k > 1) this.sound('kick', { vol: .35 + u * .4, rate: .6 + u * .25, vary: 0 }); } if (k > 1 && Math.random() < dt * 16 * u) this.bolt(this.spot(foil, rnd(.1, .9), rnd(.1, .9)), rnd(30, 90) * this.cv.height / 260); };
    await this.phase(S.charge, hold); while (this.on && !got) await this.phase(.4, (u, dt, t) => hold(1, dt, t)); return wait;
  },
  // ---------- 3: se rasga ----------
  async tear() {
    const { show: S, foil, lip, body, leak, beam } = this, k = S.tier; this.hush(); this.sound('sobre_rasga', { vol: .85, rate: 1.08 - k * .06, vary: .02, wet: .3 }); foil.style.transform = `scale(${1.06 + k * .05})`; leak.style.transform = ''; leak.style.opacity = 1;
    await this.phase(.24 + k * .05, (u, dt) => { lip.style.transform = `translateY(${-u * 3}%) rotate(${(u * 5).toFixed(2)}deg)`; const at = this.spot(foil, u, LIP / 100); this.burst(at, 3 + k * 3, { v: 80, up: 30, life: .5 }); this.shake = Math.max(this.shake, 3 + k * 2); }); if (!this.on) return;
    const mouth = this.spot(foil, .5, LIP / 100); this.boom(mouth, k + 1, { up: 70 + k * 30, pal: [...this.pal, '#ffffff'] }); this.sound('explosion', { vol: [.22, .45, .8][k], rate: 1.25 - k * .25, wet: .5 }); if (k > 1) for (let i = 0; i < 9; i++) this.bolt(mouth, rnd(50, 140) * this.cv.height / 260);
    this.reel.hidden = false; this.reel.style.opacity = 0; this.place(0); this.glow = .34 + k * .16; this.spinRays = 26 + k * 26;
    await this.phase(.62, u => { const e = 1 - (1 - u) ** 3; lip.style.transform = `translate(${(e * 70).toFixed(1)}%, ${(-e * 900).toFixed(0)}%) rotate(${(5 + e * 260).toFixed(0)}deg)`; lip.style.opacity = 1 - u; leak.style.opacity = 1 - u; beam.style.opacity = ((u < .25 ? u * 4 : 1 - (u - .25) / .75) * (.7 + k * .15)).toFixed(2); foil.style.transform = `translateY(${(u * u * 85).toFixed(1)}vh) scale(${(1.06 + k * .05 - u * .25).toFixed(3)}) rotate(${(-u * u * 14).toFixed(1)}deg)`; this.reel.style.opacity = Math.min(1, u * 1.8).toFixed(2); this.reel.style.transform = `scale(${(.12 + e * .88 + Math.sin(u * Math.PI) * .1).toFixed(3)})`; }); foil.hidden = true; this.reel.style.transform = '';
  },
  // ---------- 4: la ruleta ----------
  load(cards) { this.cards = cards; this.reel.style.transform = 'scale(.1)'; this.reel.hidden = false; this.strip.replaceChildren(...cards.map(c => c.e)); const l = this.strip.children; this.w = l[1].offsetLeft - l[0].offsetLeft; this.half = l[0].offsetWidth / 2; this.reel.hidden = true; this.at = -1; },
  place(x) { // x: qué carta está en el centro, con decimales
    this.strip.style.transform = `translate3d(${(innerWidth / 2 - this.half - x * this.w).toFixed(1)}px, 0, 0)`; const i = Math.round(x), l = this.strip.children; for (let j = Math.max(0, i - 4); j <= Math.min(l.length - 1, i + 4); j++) { const d = Math.max(0, 1 - Math.abs(j - x)); l[j].style.transform = d ? `scale(${(1 + d * .2).toFixed(3)})` : ''; l[j].style.zIndex = d ? 1 : ''; l[j].classList.toggle('mid', j === i); }
    if (i === this.at) return false; this.at = i; this.r.style.setProperty('--n', INKS[this.cards[i]?.rar]?.[0]); return true;
  },
  async spin(to) {
    const { show: S } = this, k = S.tier, off = rnd(-.38, .38), end = to + off; let beat = 0; this.reel.classList.remove('slow');
    await this.phase(S.spin, (u, dt) => {
      const x = end * (1 - (1 - u * .95) ** 2.8) / (1 - .05 ** 2.8), v = (1 - u) ** 2.6; if (this.place(x)) { const c = this.cards[this.at], q = RANK.indexOf(c?.rar); this.sound('dry', { vol: .2 + u * .14, rate: 1.2 + u * .75 + q * .06, vary: .02, wet: 0 }); if (u > .3 || Math.random() < .5) { const [mx, my] = this.spot(this.reel, .5, 0), [, my2] = this.spot(this.reel, .5, 1); for (const y of [my, my2]) this.burst([mx, y], 1 + k + (q > 2 ? 4 : 0), { v: 45 + v * 60, life: .45, pal: INKS[c?.rar] }); } if (q > 2) this.shake = Math.max(this.shake, 2 + k); }
      const z = u > .62 ? (u - .62) / .38 : 0; this.reel.style.transform = `scale(${(1 + z * z * (.08 + k * .035)).toFixed(3)})`; this.glow = .34 + k * .16 - z * .16; if (z) { beat += dt; if (beat > .5) { beat = 0; this.sound('kick', { vol: (.18 + z * .3) * (.6 + k * .25), rate: .55, vary: 0 }); } this.reel.classList.add('slow'); }
    }); if (!this.on) return; const x0 = end; await this.phase(.3, u => this.place(x0 + (to - x0) * (1 - (1 - u) ** 3))); this.place(to);
  },
  // ---------- 5: el premio ----------
  prize(won, { dup, face, title, acts }) {
    if (!this.on) return Promise.resolve('close'); const q = RANK.indexOf(won.rar), k = Math.max(q, dup ? 0 : this.show.tier), P = this.prizeBox, card = el('div', `loot ${won.rar}`), name = el('b', '', won.name), rar = el('h2', won.rar), row = el('div', 'acts'), S = ['premio', 'premio', 'premio_epico', 'premio_legendario', 'premio_legendario'][q];
    this.ink(INKS[won.rar]); this.r.className = `t${this.show.tier} q${q}`; this.tip.hidden = true; [...tl(RARITIES[won.rar].name)].forEach((c, i) => { const s = el('span', '', c); s.style.animationDelay = `${.12 + i * .045}s`; rar.append(s); }); rar.setAttribute('aria-label', RARITIES[won.rar].name); card.append(face); if (dup) card.append(el('i', 'stamp', tl('Repetido'))); const txt = el('p', '', title); txt.setAttribute('role', 'status'); txt.append(name); P.append(rar, card, txt, row); this.reel.hidden = true; P.hidden = false; P.classList.remove('in'); void P.offsetWidth; P.classList.add('in');
    const out = new Promise(ok => { const ready = performance.now() + 450; this.answer = a => { this.answer = null; ok(a); }; for (const [id, text, help] of acts) { const b = el('button', id, text); b.type = 'button'; if (help) b.dataset.help = help; b.onkeydown = e => { if (e.repeat) e.preventDefault(); }; b.onclick = () => { if (performance.now() > ready) this.answer?.(id); }; row.append(b); } }); // los botones no valen hasta medio segundo después: quien iba pulsando para acelerar no compra otro sin querer
    const at = this.spot(card); this.boom(at, q); this.glow = [.22, .34, .5, .72, .8][q]; this.spinRays = [10, 16, 26, 40, 48][q]; this.sound(S, { vol: [.5, .75, .9, 1, 1][q], rate: [.9, 1, 1, 1, .94][q], vary: 0, wet: .35 }); if (q > 2) this.sound('explosion', { vol: .7, rate: .8, wet: .6 });
    if (q > 0 && !still()) { let t = 0, more = q > 2; const T = [0, 1.2, 2.4, 5, 7][q], N = [0, 22, 40, 60, 75][q]; this.rain = dt => { t += dt; if (t > T) { this.rain = null; return; } let n = N * dt * (1 - t / T * .6); while (n > 0) { if (Math.random() < n) this.drop(q > 2 && Math.random() < .55 ? 'coin' : 'paper', q > 2 ? ['#ffb23a', '#ffd86a', '#fff0a8', ...this.pal] : this.pal); n--; } if (more && t > .45) { more = false; this.boom([this.cv.width * .22, this.cv.height * .35], 2); setTimeout(() => this.on && this.answer && this.boom([this.cv.width * .78, this.cv.height * .3], 2), 380); } }; }
    row.firstChild.focus({ preventScroll: true }); return out;
  },
};
{ const r = $('#rip'); r.addEventListener('pointerdown', e => { if (!e.target.closest('button')) RIP.skip(); }); r.addEventListener('keydown', e => { if (!RIP.answer && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); RIP.skip(); } }); }
