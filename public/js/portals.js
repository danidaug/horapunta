// Las bocas de la pistola de portales: el aro de color y, dentro, lo que se ve desde la otra boca. Lo que se ve se dibuja aparte,
// con una cámara puesta al otro lado como si la pared no estuviera. Las cuentas de por dónde se sale están en /shared/portals.js.
import * as THREE from 'three'; import { PORTAL, frame, link, turn, carry } from '/shared/portals.js'; import { clear } from '/shared/physics.js'; import { U } from './psx.js';
export const COLOR = [[.16, .5, 1.5], [1.5, .2, .13]]; // azul y rojo
const V = a => new THREE.Vector3(...a), EDGE = 1.32, SHOW = 2, FAR = 48; // cuántas se dibujan por dentro a la vez y hasta qué distancia
const VERT = `varying vec2 q; varying float f; uniform vec2 uFogR; void main() { q = position.xy * vec2(${(1 / PORTAL.rx).toFixed(4)}, ${(1 / PORTAL.ry).toFixed(4)}); vec4 mv = modelViewMatrix * vec4(position, 1.); f = clamp((-mv.z - uFogR.x) / (uFogR.y - uFogR.x), 0., 1.); f = f * (2. - f) * .97; gl_Position = projectionMatrix * mv; }`;
const HEAD = 'varying vec2 q; varying float f; uniform float time, grow; uniform vec3 col, uFog; float wob(float a) { return sin(a * 5. + time * 3.1) * .012 + sin(a * 9. - time * 4.7) * .009; }';
const DISC = HEAD + /* glsl */` uniform sampler2D view; uniform vec2 uRes; uniform float live;
void main() {
  float a = atan(q.y, q.x), r = length(q) / max(grow, .02) + wob(a); if (r > 1.) discard;
  float s = sin(a * 3. - r * 9. + time * 2.4) * .5 + .5, w = sin(a * 5. + r * 13. - time * 3.3) * .5 + .5; vec3 swirl = col * (.05 + .22 * s * w + .3 * r * r * r);
  vec3 c = mix(swirl, texture2D(view, gl_FragCoord.xy / uRes).rgb, live);
  float rim = smoothstep(.87, .93, r); c = mix(c, col * (.75 + .35 * sin(a * 7. + time * 6.)) + vec3(.5) * smoothstep(.95, .985, r) * (1. - smoothstep(.985, 1., r) * .5), rim * (1. - f * .7)); c += col * .28 * smoothstep(.68, .9, r) * (1. - rim);
  gl_FragColor = vec4(c, 1.);
}`;
const HALO = HEAD + ' void main() { float r = length(q) / max(grow, .02) + wob(atan(q.y, q.x)); if (r < .99) discard; float k = max(0., 1. - (r - 1.) / .3); gl_FragColor = vec4(col * k * k * .5 * (1. - f), 1.); }';

export class Portals {
  constructor(scene, screen, fx, audio) {
    Object.assign(this, { scene, screen, fx, audio, l: new Map(), gates: [], time: 0 }); this.plane = new THREE.PlaneGeometry(PORTAL.rx * 2 * EDGE, PORTAL.ry * 2 * EDGE); this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; this.rts = [];
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blank.needsUpdate = true; this.box = new THREE.Frustum(); this._m = new THREE.Matrix4();
  }
  get list() { return [...this.l.values()].map(x => x.g); }
  relink() { const n = this.gates.length; this.gates = link(this.list); return this.gates.length > n; }
  // pone una boca, y devuelve si con ella se ha abierto la pareja
  set(m, quiet) {
    const key = m.id + ':' + m.k; this.drop(key); const g = frame({ id: m.id, k: m.k, p: m.p, a: m.a, s: m.s, u: m.u }), col = { value: V(COLOR[g.k]) }, both = { time: { value: 0 }, grow: { value: quiet ? 1 : 0 }, col, uFog: U.uFog, uFogR: U.uFogR };
    const disc = new THREE.Mesh(this.plane, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DISC, uniforms: { ...both, view: { value: this.blank }, live: { value: 0 }, uRes: U.uRes }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })), halo = new THREE.Mesh(this.plane, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HALO, uniforms: both, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    const M = new THREE.Matrix4().makeBasis(V(g.r), V(g.u), V(g.n)); for (const o of [disc, halo]) { o.quaternion.setFromRotationMatrix(M); o.position.set(...g.p.map((v, i) => v + g.n[i] * .018)); this.scene.add(o); }
    this.l.set(key, { g, disc, halo, u: disc.material.uniforms, t: quiet ? 9 : 0, puff: 0 }); if (!quiet) this.burst(g); return this.relink();
  }
  burst(g, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, c = Math.cos(a), s = Math.sin(a), p = [0, 1, 2].map(j => g.p[j] + g.r[j] * c * PORTAL.rx + g.u[j] * s * PORTAL.ry + g.n[j] * .06), q = this.fx.part('spark', p, [0, 1, 2].map(j => g.n[j] * (1 + Math.random() * 2) + (g.r[j] * c + g.u[j] * s) * 1.5), { life: .2 + Math.random() * .3, size: .1 }); q?.m.material.uniforms.uAmb.value.set(...COLOR[g.k]); } }
  drop(key) { const x = this.l.get(key); if (!x) return; this.l.delete(key); for (const o of [x.disc, x.halo]) { this.scene.remove(o); o.material.dispose(); } this.audio.stop('portal' + key); }
  remove(id) { for (const k of [0, 1]) this.drop(id + ':' + k); this.relink(); }
  clear() { for (const k of [...this.l.keys()]) this.drop(k); this.gates = []; }
  load(list = []) { this.clear(); for (const m of list) this.set(m, true); }
  update(dt) {
    this.time += dt; for (const [key, x] of this.l) {
      x.t += dt; const k = Math.min(1, x.t / .28), open = !!x.g.to; x.u.time.value = this.time + x.g.k * 7; x.u.grow.value = k < 1 ? 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * .12 : 1; const at = x.g.p.map((v, i) => v + x.g.n[i] * .35); this.fx.glow(at, open ? 4.2 : 3, COLOR[x.g.k].map(v => v * (open ? .4 : .28)));
      if ((x.puff -= dt) <= 0) { x.puff = .09 + Math.random() * .1; this.burst(x.g, 1); } if (open) this.audio.loop('portal' + key, 'portal', { p: x.g.p, vol: .4, ref: 1.6, roll: 1.7 }); else this.audio.stop('portal' + key);
    }
  }
  seen(x, cam, eye) { // ¿se ve su cara desde aquí?
    const g = x.g, d = g.p.map((v, i) => eye[i] - v), front = d[0] * g.n[0] + d[1] * g.n[1] + d[2] * g.n[2], far = Math.hypot(...d); if (front < .02 || far > FAR || x.u.grow.value < .1) return 0; if (!this.box.intersectsSphere(new THREE.Sphere(V(g.p), 1.1))) return 0; if (far < 3) return far + .01;
    return [[0, 0], [.7, 0], [-.7, 0], [0, .8], [0, -.8]].some(([a, b]) => clear(eye, g.p.map((v, i) => v + g.r[i] * a * PORTAL.rx + g.u[i] * b * PORTAL.ry + g.n[i] * .05))) ? far : 0;
  }
  // Dibuja lo que hay al otro lado de las dos bocas más cercanas que se vean. draw(cam) pinta la escena con esa cámara.
  render(cam, draw) {
    for (const x of this.l.values()) { x.u.live.value = 0; x.u.view.value = this.blank; } if (!this.gates.length) return 0; cam.updateMatrixWorld(); const eye = cam.getWorldPosition(new THREE.Vector3()).toArray(); this.box.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const l = [...this.l.values()].filter(x => x.g.to).map(x => [this.seen(x, cam, eye), x]).filter(q => q[0]).sort((a, b) => a[0] - b[0]).slice(0, SHOW), r = this.screen.r, { width: W, height: H } = this.screen.rt;
    l.forEach(([, x], i) => {
      const rt = this.rts[i] ||= new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); if (rt.width !== W || rt.height !== H) rt.setSize(W, H); this.aim(cam, x.g, eye);
      r.setRenderTarget(rt); r.setClearColor(this.screen.back, 1); r.clear(); draw(this.cam);
    });
    l.forEach(([, x], i) => { x.u.view.value = this.rts[i].texture; x.u.live.value = 1; }); return l.length;
  }
  aim(cam, A, eye) { // la cámara del otro lado, que no ve nada de lo que quede detrás de la pared
    const c = this.cam, e = cam.matrixWorld.elements, ax = [0, 4, 8].map(i => V(turn(A, [e[i], e[i + 1], e[i + 2]]))), B = A.to; c.matrixWorld.makeBasis(...ax).setPosition(...carry(A, eye)); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.matrix.copy(c.matrixWorld); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far;
    const P = c.projectionMatrix.copy(cam.projectionMatrix).elements, n = V(B.n).transformDirection(c.matrixWorldInverse), p = V(B.p.map((v, i) => v + B.n[i] * .004)).applyMatrix4(c.matrixWorldInverse), C = new THREE.Vector4(n.x, n.y, n.z, -n.dot(p)), q = new THREE.Vector4((Math.sign(C.x) + P[8]) / P[0], (Math.sign(C.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); C.multiplyScalar(2 / C.dot(q)); P[2] = C.x; P[6] = C.y; P[10] = C.z + 1; P[14] = C.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
}
