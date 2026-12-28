// El modelo del podio: chapa oscura, letras del juego, un aro de luz del color que toque y el resplandor que sube.
import * as THREE from 'three'; import { dynamic, tex } from './psx.js'; import { TALL } from './podio.js';
const N = 16, C = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return tex(c); };
const speck = (x, w, h, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(150,190,170,${a * .6})`; x.fillRect(Math.random() * w | 0, Math.random() * h | 0, 1 + Math.random() * 3 | 0, 1); } };
const rust = (x, w, h, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * w | 0, l = 3 + Math.random() * h * .4 | 0; x.fillStyle = `rgba(96,48,22,${.15 + Math.random() * .3})`; x.fillRect(a, 0, 1 + Math.random() * 2 | 0, l); } };
function side(x, w, h) { // cuatro paneles con el nombre, remaches y juntas
  x.fillStyle = '#24483d'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const a = i * w / 4, q = w / 4; x.fillStyle = '#2f5d4f'; x.fillRect(a + 3, 4, q - 6, h - 8); x.fillStyle = '#4b8270'; x.fillRect(a + 3, 4, q - 6, 2); x.fillStyle = '#142b24'; x.fillRect(a + 3, h - 6, q - 6, 2); x.fillStyle = '#081411'; x.fillRect(a, 0, 2, h); x.fillStyle = '#86b5a4'; for (const [u, v] of [[6, 8], [q - 8, 8], [6, h - 11], [q - 8, h - 11]]) x.fillRect(a + u, v, 2, 2); x.font = `${h * .62 | 0}px MGSCodec, VT323, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#06110e'; x.fillText('GIBBED', a + q / 2 + 2, h / 2 + 3); x.fillStyle = '#f0c93c'; x.fillText('GIBBED', a + q / 2, h / 2 + 1); } speck(x, w, h, 260, .22); rust(x, w, h, 26);
}
function lid(x, w) { // tapa: rejilla, aros y la sombra de quien está encima
  const m = w / 2, disc = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(m, m, r * m, 0, 7); x.fill(); }; x.fillStyle = '#16302a'; x.fillRect(0, 0, w, w); disc(.98, '#3c6b5c'); disc(.9, '#11241f'); disc(.86, '#2a5145'); x.save(); x.beginPath(); x.arc(m, m, .84 * m, 0, 7); x.clip(); x.fillStyle = '#1c3a32'; for (let i = 0; i < w; i += 8) { x.fillRect(i, 0, 3, w); x.fillRect(0, i, w, 3); } x.restore(); disc(.5, '#24483d'); disc(.46, '#2f5d4f'); const g = x.createRadialGradient(m, m, 0, m, m, m * .62); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(.5, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); speck(x, w, w, 240, .18);
}
const plate = (x, w, h) => { x.fillStyle = '#1b2f29'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a5b50'; x.fillRect(0, 0, w, 2); for (let i = -h; i < w + h; i += 16) { x.fillStyle = '#c9a227'; x.beginPath(); x.moveTo(i, h - 2); x.lineTo(i + 8, h - 2); x.lineTo(i + 8 + h, 3); x.lineTo(i + h, 3); x.fill(); } speck(x, w, h, 160, .3); };
const glow = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.55, '#1c1c1c'); g.addColorStop(1, '#8a8a8a'); x.fillStyle = g; x.fillRect(0, 0, w, h); };
const ring = (r0, r1, y0, y1, u = 1) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, N, 1, true).toNonIndexed(), v = g.attributes.uv; g.translate(0, (y0 + y1) / 2, 0); g.rotateY(Math.PI / N); for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * u); g.computeVertexNormals(); return g; };
const top = (r, y, r0 = 0) => { const g = r0 ? new THREE.RingGeometry(r0, r, N, 1) : new THREE.CircleGeometry(r, N); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / N); g.translate(0, y, 0); return g; };
// Foco: donde el mapa está oscuro, sube la luz hasta que se vea bien, sin cambiar su color
export function spot(m, least) { const { uAmb: { value: a }, uDirC: { value: d } } = m.uniforms, l = (a.x + a.y + a.z) / 3 + (d.x + d.y + d.z) / 6; if (l < least) { const k = (least - l) * .75, f = 1 + (least - l) * .25 / Math.max(.05, l); a.multiplyScalar(f).addScalar(k); } }
export class Peana {
  constructor() { this.o = new THREE.Group(); this.o.visible = false; this.k = [.56, .94, .8]; this.want = this.k; }
  build() { // al enseñarlo por primera vez, cuando ya están las letras
    this.built = true; const m = this.solid = [], add = (g, map, o) => { const t = dynamic(map, o), q = new THREE.Mesh(g, t); q.frustumCulled = false; this.o.add(q); return t; };
    const paint = () => C(1024, 48, side), body = add(ring(.7, .665, .1, .31), paint()), foot = C(256, 16, plate), cap = C(128, 128, lid); m.push(body, add(ring(.82, .795, 0, .1, 3), foot), add(top(.795, .1, .64), cap), add(ring(.685, .685, .35, TALL, 3), cap), add(top(.685, TALL), cap));
    const white = C(4, 4, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); }); this.light = add(ring(.65, .65, .31, .35), white, { flat: true }); this.halo = add(ring(.685, .8, TALL, 1.35), C(8, 64, glow), { flat: true, add: true, side: THREE.BackSide }); /* solo la mitad de atrás: por delante taparía los colores de la ropa */
    document.fonts?.load('32px MGSCodec', 'GIBBED').then(() => { const old = body.uniforms.map.value; body.uniforms.map.value = paint(); old.dispose(); }).catch(() => {});
  }
  // color: [r, g, b] del aro; station: quien sabe la luz del sitio
  update(dt, p, color, station, t, eye) {
    if (!this.o.visible) return; if (!this.built) this.build(); this.o.position.set(...p); this.o.rotation.y = Math.atan2(eye.x - p[0], eye.z - p[2]) + Math.PI / 4; /* un nombre, siempre de frente */ const f = 1 - Math.exp(-dt * 6); this.k = this.k.map((v, i) => v + (color[i] - v) * f); const b = 1 + Math.sin(t * 2.1) * .12;
    for (const m of this.solid) { station.light(p, m, 1.05); spot(m, .78); } this.light.uniforms.uTint.value.set(...this.k).multiplyScalar(1.15 * b); this.halo.uniforms.uTint.value.set(...this.k).multiplyScalar(.4 * b);
  }
}
