// Conexión con el servidor y reloj común.
import { socket } from './api.js';
export class Net {
  constructor(on) { this.on = on; this.off = 0; this.best = 9; this.rtt = 0; this.samples = []; }
  connect(hello) {
    this.close(); const ws = this.ws = new WebSocket(socket()); this.samples = []; ws.binaryType = 'arraybuffer';
    ws.onopen = () => { if (ws !== this.ws) return; this.send({ t: 'join', ...hello }); this.ping(); this.timer = setInterval(() => this.ping(), 1000); };
    ws.onmessage = e => { if (ws !== this.ws) return; if (typeof e.data !== 'string') { this.raw?.(e.data); return; } const m = JSON.parse(e.data); if (m.t === 'pong') { this.pong(m); return; } if (m.t === 'welcome' && !this.samples.length) this.off = m.now - performance.now() / 1000; this.on(m); };
    ws.onclose = () => { if (ws !== this.ws) return; clearInterval(this.timer); this.ws = null; this.on({ t: 'closed' }); };
  }
  ping() { this.send({ t: 'ping', c: performance.now(), r: Math.round(this.rtt * 1000) }); }
  pong(m) { const n = performance.now(), rtt = (n - m.c) / 1000; this.rtt = this.rtt ? this.rtt * .7 + rtt * .3 : rtt; this.samples.push([rtt, m.now + rtt / 2 - n / 1000]); if (this.samples.length > 12) this.samples.shift(); const b = this.samples.reduce((a, s) => s[0] < a[0] ? s : a); this.off = this.samples.length < 3 ? b[1] : this.off + (b[1] - this.off) * .25; }
  now() { return performance.now() / 1000 + this.off; }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  bytes(b) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 32768) this.ws.send(b); }
  close() { clearInterval(this.timer); const w = this.ws; this.ws = null; w?.close(); }
}
