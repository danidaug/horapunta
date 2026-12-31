// El personaje de los menús tiene que caber entero en el hueco que dejan los paneles, en cualquier pantalla.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile, readdir } from 'node:fs/promises'; import { hueco, BOX, TALL } from '../public/js/podio.js';
const SIZES = [[1575, 880], [1280, 720], [1024, 768], [1920, 1080], [2560, 1440], [3440, 1440], [844, 390], [667, 375], [1180, 820], [390, 844], [360, 640], [820, 1180]];
const show = W => Math.max(240, W * .3), root = (W, H) => W >= 2400 && H >= 1200 ? 32 : W >= 1600 && H >= 860 ? 24 : 16; // como en game.css
const inside = (h, W, H, walls) => { const w = BOX.w * h.k / 2, t = BOX.h * h.k / 2, r = [h.x - w, h.y - t, h.x + w, h.y + t]; assert.ok(r[0] >= -1 && r[1] >= -1 && r[2] <= W + 1 && r[3] <= H + 1, 'se sale'); for (const q of walls) assert.ok(r[2] <= q[0] + 1 || r[0] >= q[2] - 1 || r[3] <= q[1] + 1 || r[1] >= q[3] - 1, 'lo tapa un panel'); };
for (const [W, H] of SIZES) test(`en la colección cabe entero: ${W}×${H}`, () => {
  const up = H > W, walls = [up ? [0, H * .32, W, H] : [0, 0, Math.min(58 * root(W, H), W - show(W)), H]], h = hueco(W, H, walls); assert.ok(h, 'no hay hueco'); inside(h, W, H, walls); assert.ok(1.8 * h.k > H * .17, `muy pequeño: ${Math.round(1.8 * h.k)} px`);
});
test('con la ficha en la esquina busca el lado donde sale más grande', () => {
  const W = 1575, H = 880, deck = [0, 0, 560, 844], card = [1151, 650, 1551, 820], h = hueco(W, H, [deck, card]); inside(h, W, H, [deck, card]); assert.ok(h.x < 1151, 'a la izquierda de la ficha'); const n = hueco(844, 390, [[0, 0, 452, 390], [492, 230, 844, 374]]); assert.ok(n.y < 230, 'encima de la ficha'); inside(n, 844, 390, [[0, 0, 452, 390], [492, 230, 844, 374]]);
});
test('sin paneles va al centro y con la pantalla tapada no hay hueco', () => { const h = hueco(1000, 500); assert.deepEqual([h.x, h.y], [500, 250]); assert.equal(hueco(390, 844, [[0, 0, 390, 844]]), null); });
test('en todos los mapas mira a la cámara y nada lo tapa', async () => {
  let n = 0; for (const f of (await readdir(new URL('../shared/maps/', import.meta.url))).filter(f => f.endsWith('.js'))) { const m = await import('../shared/maps/' + f); if (!m.INFO?.stage) continue; n++; const { p, yaw, cam } = m.INFO.stage, dx = cam[0] - p[0], dz = cam[2] - p[2], L = Math.hypot(dx, dz), d = yaw - Math.atan2(-dx, -dz); assert.ok(Math.cos(d) > .8, `${f}: de lado o de espaldas`);
    for (const w of [-.6, 0, .6]) for (const h of [TALL + .1, 1.2, 2.1]) { const t = [p[0] + dz / L * w, p[1] + h, p[2] - dx / L * w], k = [0, 1, 2].map(i => t[i] - cam[i]), hit = m.BOXES.find(b => { let a = 0, z = 1; for (let i = 0; i < 3; i++) { if (Math.abs(k[i]) < 1e-9) { if (cam[i] < b[i] || cam[i] > b[i + 3]) return false; continue; } const u = (b[i] - cam[i]) / k[i], v = (b[i + 3] - cam[i]) / k[i]; a = Math.max(a, Math.min(u, v)); z = Math.min(z, Math.max(u, v)); } return a <= z; }); assert.ok(!hit, `${f}: lo tapa ${hit}`); } } assert.equal(n, 17);
});
test('los estilos dejan ese sitio y el personaje pisa el podio', async () => {
  const at = f => readFile(new URL('../public/' + f, import.meta.url), 'utf8'), [css, main] = await Promise.all([at('css/game.css'), at('js/main.js')]); assert.match(css, /--show: max\(15rem, 30vw\)/); assert.match(css, /\.deck\.wide \{ width: min\(58rem, 100vw - var\(--show\)\)/); assert.match(css, /orientation: portrait\) \{[^\n]*top: 32dvh/); assert.match(main, /this\.p\[1\] \+ TALL/); assert.ok(TALL > .2);
});
