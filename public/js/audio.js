// Sonido: efectos creados con ElevenLabs, colocados en 3D y con el eco de la estación.
import { en } from './idioma.js';
export class Audio3D {
  constructor() { this.b = {}; this.raw = {}; this.vol = .8; this.loops = {}; }
  async preload() { try { this.man = await (await fetch('/assets/sfx/manifest.json')).json(); await Promise.all(Object.entries(this.man).filter(([k]) => !(en && k.startsWith('pa_'))).map(async ([k, l]) => { this.raw[k] = await Promise.all(l.map(async f => (await fetch('/assets/sfx/' + f)).arrayBuffer())); })); } catch (e) { console.warn('Sin sonido:', e.message); this.raw = {}; } if (this.ctx) await this.decode(); }
  start() { // hace falta un gesto de la persona para poder sonar
    this.session('playback');
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.vol; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.master.connect(comp).connect(c.destination);
    const n = Math.floor(c.sampleRate * 1.7), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, v = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < 700 ? i / 700 : 1); lp += (v - lp) * (.55 - .4 * t); d[i] = lp; } } this.verb = c.createConvolver(); this.verb.buffer = ir; const g = this.room = c.createGain(); g.gain.value = this.wet ?? .85; this.verb.connect(g).connect(this.master);
    const m = c.sampleRate, slide = c.createBuffer(1, m, m), d = slide.getChannelData(0); let a = 0, b = 0; for (let i = 0; i < m; i++) { a += (Math.random() * 2 - 1 - a) * .22; b += (a - b) * .02; d[i] = (a - b) * .9; } this.b.slide = [slide]; // roce al deslizarse: ruido filtrado
    this.decoded = this.decode();
  }
  async decode() { const j = []; for (const [k, l] of Object.entries(this.raw)) if (!this.b[k]) j.push(Promise.all(l.map(a => this.ctx.decodeAudioData(a.slice(0)))).then(b => { this.b[k] = b; }).catch(() => { })); await Promise.all(j); this.raw = {}; if (this.want) for (const f of this.want.splice(0)) f(); }
  echo(v) { this.wet = v; if (this.room) this.room.gain.setTargetAtTime(v, this.ctx.currentTime, .1); }
  session(t) { try { if (navigator.audioSession && navigator.audioSession.type !== t && !(t === 'playback' && this.mic)) navigator.audioSession.type = t; } catch { /* solo iPhone y iPad */ } } // sin esto, el interruptor de silencio del iPhone calla el juego
  volume(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  listener(p, f) { if (!this.ctx) return; const l = this.ctx.listener, t = this.ctx.currentTime; if (l.positionX) { l.positionX.setTargetAtTime(p[0], t, .02); l.positionY.setTargetAtTime(p[1], t, .02); l.positionZ.setTargetAtTime(p[2], t, .02); l.forwardX.setTargetAtTime(f[0], t, .02); l.forwardY.setTargetAtTime(f[1], t, .02); l.forwardZ.setTargetAtTime(f[2], t, .02); l.upY.value = 1; } else { l.setPosition(...p); l.setOrientation(...f, 0, 1, 0); } }
  panner(p, ref, roll) { const n = this.ctx.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = roll; n.maxDistance = 200; this.move(n, p); return n; }
  move(n, p) { if (n.positionX) { const t = this.ctx.currentTime; n.positionX.setValueAtTime(p[0], t); n.positionY.setValueAtTime(p[1], t); n.positionZ.setValueAtTime(p[2], t); } else n.setPosition(...p); }
  play(name, { p, vol = 1, rate = 1, vary = .05, ref = 3, roll = 1.1, wet = .25, delay = 0, radio } = {}) {
    const l = this.b[name]; if (!l?.length || !this.ctx || this.ctx.state !== 'running') return null; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol; let out = s; if (radio) { const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), sh = c.createWaveShaper(); hp.type = 'highpass'; hp.frequency.value = 480; lp.type = 'lowpass'; lp.frequency.value = 3100; const k = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; k[i] = Math.tanh(x * 3) * .7; } sh.curve = k; s.connect(hp).connect(sh).connect(lp); out = lp; }
    out.connect(g); const o = p ? g.connect(this.panner(p, ref, roll)) : g; o.connect(this.master); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w).connect(this.verb); } s.start(c.currentTime + delay); return s;
  }
  loop(id, name, { p, vol = 1, ref = 2, roll = 1.4, wet = 0, rate = 1 } = {}) { // crea o actualiza un sonido continuo
    let l = this.loops[id]; if (!l) { if (!this.b[name] || vol <= 0) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.b[name][0]; s.loop = true; g.gain.value = 0; s.connect(g); const n = p ? this.panner(p, ref, roll) : null, o = n ? g.connect(n) : g; o.connect(this.master); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; o.connect(w).connect(this.verb); } s.start(0, Math.random() * s.buffer.duration); l = this.loops[id] = { s, g, n }; }
    l.g.gain.setTargetAtTime(vol, this.ctx.currentTime, .06); l.s.playbackRate.value = rate; if (l.n && p) this.move(l.n, p);
  }
  ring(time, k = 1) { // el pitido de la granada cegadora: tapa todo lo demás y se va poco a poco
    const c = this.ctx; if (!c || c.state !== 'running') return; const a = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.16 * k * this.vol, a + .05); g.gain.setValueAtTime(.16 * k * this.vol, a + time * .45); g.gain.exponentialRampToValueAtTime(.0004, a + time * 1.25); g.connect(c.destination);
    for (const [f, v] of [[3150, 1], [3163, .7], [6310, .18]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f; q.gain.value = v * .5; o.connect(q).connect(g); o.start(a); o.stop(a + time * 1.3); }
    const m = this.master.gain; m.cancelScheduledValues(a); m.setValueAtTime(this.vol, a); m.linearRampToValueAtTime(this.vol * (1 - .88 * k), a + .06); m.setValueAtTime(this.vol * (1 - .88 * k), a + time * .5); m.linearRampToValueAtTime(this.vol, a + time * 1.2);
  }
  blip(kind = 'move') { // pitidos de los menús: ondas cuadradas, como los de un chip
    const c = this.ctx; if (!c || c.state !== 'running') return; const N = { move: [[620, 0, .035]], ok: [[660, 0, .05], [990, .05, .09]], back: [[520, 0, .05], [330, .05, .09]], start: [[330, 0, .07], [495, .07, .07], [660, .14, .07], [990, .21, .3]] }[kind];
    for (const [f, t, d] of N) { const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(kind === 'move' ? .035 : .06, a); g.gain.exponentialRampToValueAtTime(.0008, a + d); o.connect(g).connect(this.master); if (kind === 'start' && this.verb) g.connect(this.verb); o.start(a); o.stop(a + d + .02); }
  }
  stop(id) { const l = this.loops[id]; if (!l) return; delete this.loops[id]; l.g.gain.setTargetAtTime(0, this.ctx.currentTime, .15); l.s.stop(this.ctx.currentTime + .9); }
}
