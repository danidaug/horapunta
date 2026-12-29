// Chat de voz por cercanía: se habla mientras se mantiene la V. El sonido va comprimido (Opus) por el servidor, que solo lo reparte a quien está cerca; aquí se coloca donde está cada persona.
import { tl } from './idioma.js'; import { VOICE } from '/shared/config.js';
const RATE = 48000, IDLE = 60, LAG = .12, LATE = .6; // IDLE: segundos sin hablar hasta soltar el micrófono; LAG: colchón contra tirones; LATE: lo que se retrasa como mucho
// Se ejecuta en el hilo de sonido: pasa el micrófono a 48 kHz y lo entrega en trozos de 20 ms.
const WORKLET = `registerProcessor('micro', class extends AudioWorkletProcessor {
  constructor() { super(); this.o = new Float32Array(960); this.n = 0; this.at = 0; this.last = 0; this.step = sampleRate / ${RATE}; }
  process([i]) { const d = i[0]; if (!d) return true; while (this.at < d.length) { const k = Math.floor(this.at), a = k ? d[k - 1] : this.last; this.o[this.n++] = a + (d[k] - a) * (this.at - k); if (this.n === 960) { this.port.postMessage(this.o, [this.o.buffer]); this.o = new Float32Array(960); this.n = 0; } this.at += this.step; } this.at -= d.length; this.last = d[d.length - 1]; return true; }
});`;
export class Voice {
  constructor({ audio, send, say, where, clear, muted, ask }) { Object.assign(this, { audio, send, say, where, clear, muted, ask }); this.l = new Map(); this.want = this.on = false; this.level = 0; this.vol = 1; this.used = 0; this.wake = 0; }
  get ctx() { return this.audio.ctx; }
  get can() { return typeof AudioEncoder === 'function' && typeof AudioDecoder === 'function' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode === 'function'; }
  bus() { if (this.out) return this.out; const c = this.ctx, g = c.createGain(), k = c.createDynamicsCompressor(); g.gain.value = this.vol; k.threshold.value = -20; k.ratio.value = 6; g.connect(k).connect(c.destination); return this.out = g; }
  volume(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  // ---------- hablar
  async talk() {
    if (this.want) return; this.want = true; clearTimeout(this.tail); if (this.on) return; this.audio.start();
    if (!isSecureContext) { this.want = false; this.say(tl('El micrófono solo funciona en la página de internet (https)')); return; } if (!this.can || !this.ctx) { this.want = false; this.say(tl('Este navegador no permite hablar. Actualízalo o prueba con otro')); return; }
    if (!this.mic) { try { await this.open(); } catch (e) { this.want = false; this.free(); this.say(e.name === 'NotAllowedError' ? tl('Micrófono bloqueado: actívalo junto a la dirección de la página') : e.name === 'NotFoundError' ? tl('No se encuentra ningún micrófono') : tl('No se puede usar el micrófono')); return; } }
    if (this.want && this.mic) this.go();
  }
  go() { this.on = true; this.first = true; this.mic.getAudioTracks()[0].enabled = true; }
  hush(now) { this.want = false; if (!this.on) return; clearTimeout(this.tail); const end = () => { this.on = false; this.level = 0; this.used = performance.now(); const t = this.mic?.getAudioTracks()[0]; if (t) t.enabled = false; if (this.enc?.state === 'configured') this.enc.flush().catch(() => { }); }; if (now) end(); else this.tail = setTimeout(() => { if (!this.want) end(); }, 180); } // una pizca más, para no comerse la última sílaba
  async open() {
    if (this.busy) return this.busy; const run = async () => {
      let ok = false; try { ok = (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { /* no lo dice */ } if (!ok) this.ask(); // el navegador va a preguntar: hay que soltar el ratón
      this.audio.mic = true; this.audio.session('play-and-record'); const n = this.wake, mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), drop = () => mic.getTracks().forEach(t => t.stop()); if (n !== this.wake) { drop(); return; } mic.getAudioTracks()[0].enabled = false;
      const c = this.ctx; if (!this.mod) { const u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); this.mod = c.audioWorklet.addModule(u).finally(() => URL.revokeObjectURL(u)); } try { await this.mod; await this.coder(); } catch (e) { drop(); throw e; } if (n !== this.wake) { drop(); return; }
      this.mic = mic; const s = this.src = c.createMediaStreamSource(mic), w = this.node = new AudioWorkletNode(c, 'micro', { channelCount: 1, channelCountMode: 'explicit' }), z = c.createGain(); z.gain.value = 0; s.connect(w).connect(z).connect(c.destination); w.port.onmessage = e => this.chunk(e.data); mic.getAudioTracks()[0].onended = () => { this.hush(true); this.free(); }; this.used = performance.now(); if (!ok) this.say(tl('Micrófono listo. Mantén pulsado para hablar'));
    }; this.busy = run(); try { await this.busy; } finally { this.busy = null; }
  }
  async coder() {
    const base = { codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 24000 }, best = { ...base, opus: { application: 'voip', frameDuration: 40000 } }; let use = base; try { if ((await AudioEncoder.isConfigSupported(best)).supported) use = best; } catch { /* sin ajustes finos */ }
    this.enc = new AudioEncoder({ output: k => { if (k.byteLength > VOICE.size) return; const b = new Uint8Array(k.byteLength); k.copyTo(b); this.send(b); }, error: () => { this.hush(true); this.free(); } }); this.enc.configure(use); this.ts = 0;
  }
  chunk(d) {
    if (!this.on || this.enc?.state !== 'configured') return; let q = 0; for (const v of d) q += v * v; this.level += (Math.min(1, Math.sqrt(q / d.length) * 7) - this.level) * .4; if (this.enc.encodeQueueSize > 20) return;
    const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: d.length, numberOfChannels: 1, timestamp: this.ts, data: d }); this.ts += d.length / RATE * 1e6; this.enc.encode(a); a.close();
  }
  free() { this.wake++; this.mic?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); this.node?.disconnect(); if (this.enc && this.enc.state !== 'closed') this.enc.close(); this.mic = this.src = this.node = this.enc = null; this.on = false; this.level = 0; this.audio.mic = false; this.audio.session('playback'); }
  // ---------- escuchar
  hear(buf) { // [id de quien habla, 4 bytes][1 si lo oye toda la sala][Opus]
    if (buf.byteLength < 6 || typeof AudioDecoder !== 'function' || this.ctx?.state !== 'running') return; const v = new DataView(buf), id = v.getUint32(0, true); if (this.muted(id) || this.vol <= 0) return; let t = this.l.get(id); if (!t) this.l.set(id, t = this.voice()); t.all = v.getUint8(4) === 1; t.heard = performance.now(); this.put(id, t);
    if (t.dec?.state !== 'configured') { if (t.heard < t.wait) return; t.wait = t.heard + 1000; t.dec = new AudioDecoder({ output: a => this.play(t, a), error: () => { } }); t.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 }); }
    if (t.dec.decodeQueueSize < 20) { t.ts += 40000; try { t.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: t.ts, data: new Uint8Array(buf, 5) })); } catch { /* trozo estropeado */ } }
  }
  voice() { const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), far = c.createGain(), n = c.createPanner(); f.type = 'lowpass'; f.frequency.value = 18000; n.panningModel = 'equalpower'; n.distanceModel = 'linear'; n.refDistance = VOICE.near; n.maxDistance = VOICE.far; n.rolloffFactor = 1; far.gain.value = 0; f.connect(g).connect(n).connect(this.bus()); f.connect(far).connect(this.bus()); return { f, g, far, n, at: 0, ts: 0, wait: 0, heard: 0, seen: 0, peak: 0 }; }
  play(t, a) {
    const c = this.ctx, k = a.numberOfFrames, b = c.createBuffer(1, k, a.sampleRate), d = b.getChannelData(0); a.copyTo(d, { planeIndex: 0, format: 'f32-planar' }); a.close(); let m = 0; for (let i = 0; i < k; i += 8) m = Math.max(m, Math.abs(d[i])); t.peak = m; t.got = (t.got || 0) + k; const n = c.currentTime; if (t.at < n + .01) t.at = n + LAG; else if (t.at > n + LATE) return; const s = c.createBufferSource(); s.buffer = b; s.connect(t.f); s.start(t.at); t.at += b.duration;
  }
  put(id, t) { // en su sitio; tras una pared, más apagada
    const c = this.ctx, w = c.currentTime, p = t.all ? null : this.where(id), all = t.all || !p; t.g.gain.setTargetAtTime(all ? 0 : t.wall ? .6 : 1, w, .05); t.far.gain.setTargetAtTime(all ? .8 : 0, w, .03); if (p) this.audio.move(t.n, p);
    if (performance.now() > t.seen) { t.seen = performance.now() + 150; t.wall = !all && !this.clear(p); t.f.frequency.setTargetAtTime(t.wall ? 900 : 18000, w, .08); }
  }
  update() { // devuelve quién está hablando ahora
    const n = performance.now(), l = []; for (const [id, t] of this.l) { if (n - t.heard < 350) { this.put(id, t); l.push(id); } else if (n - t.heard > 15000) this.drop(id); } if (this.mic && !this.on && !this.want && n - this.used > IDLE * 1000) this.free(); return l;
  }
  drop(id) { const t = this.l.get(id); if (!t) return; this.l.delete(id); if (t.dec && t.dec.state !== 'closed') t.dec.close(); t.f.disconnect(); t.g.disconnect(); t.far.disconnect(); t.n.disconnect(); }
  stop() { this.want = false; clearTimeout(this.tail); this.free(); for (const id of [...this.l.keys()]) this.drop(id); }
}
