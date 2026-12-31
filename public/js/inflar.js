// Descomprime lo que manda el servidor (deflate sin cabecera, RFC 1951). dict: los bytes del último estado de la partida, que es la referencia con la que se comprimió. Va aquí, y no con DecompressionStream, para que sea inmediato y funcione en cualquier navegador.
const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const DIST = [], DX = []; for (let i = 0, d = 1; i < 30; i++) { DX[i] = i < 4 ? 0 : (i >> 1) - 1; DIST[i] = d; d += 1 << DX[i]; }
const tree = l => { const n = new Uint16Array(16), at = new Uint16Array(16), s = new Uint16Array(l.length); for (const x of l) n[x]++; n[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + n[i - 1]; for (let i = 0; i < l.length; i++) if (l[i]) s[at[l[i]]++] = i; return { n, s }; };
const FL = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), FD = tree(Array(30).fill(5));
export function inflate(b, dict = new Uint8Array(0), max = 1 << 18) {
  let o = new Uint8Array(dict.length + 1024), n = dict.length, i = 0, w = 0, k = 0; o.set(dict);
  const bad = () => { throw new Error('datos estropeados'); }, room = m => { if (n + m > o.length) { if (n + m > max) bad(); const q = new Uint8Array(Math.max(n + m, o.length * 2)); q.set(o); o = q; } };
  const bits = c => { while (k < c) { if (i >= b.length) bad(); w |= b[i++] << k; k += 8; } const v = w & (1 << c) - 1; w >>>= c; k -= c; return v; }, sym = t => { let c = 0, f = 0, x = 0; for (let l = 1; l < 16; l++) { c |= bits(1); const m = t.n[l]; if (c - m < f) return t.s[x + c - f]; x += m; f = f + m << 1; c <<= 1; } return bad(); };
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2); if (type === 3) bad(); if (!type) { w = k = 0; const m = b[i] | b[i + 1] << 8; i += 4; if (!(i + m <= b.length)) bad(); room(m); o.set(b.subarray(i, i + m), n); n += m; i += m; continue; }
    let L = FL, D = FD; if (type === 2) { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, c = Array(19).fill(0); for (let j = 0; j < hc; j++) c[ORDER[j]] = bits(3); const C = tree(c), l = []; while (l.length < hl + hd) { const s = sym(C); if (s < 16) l.push(s); else { const v = s === 16 ? l.at(-1) ?? bad() : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r; r--) l.push(v); } } L = tree(l.slice(0, hl)); D = tree(l.slice(hl)); }
    for (;;) { const s = sym(L); if (s < 256) { room(1); o[n++] = s; continue; } if (s === 256) break; if (s > 285) bad(); const m = LEN[s - 257] + bits(LX[s - 257]), e = sym(D); if (e > 29) bad(); const d = DIST[e] + bits(DX[e]); if (d > n) bad(); room(m); for (let j = 0; j < m; j++, n++) o[n] = o[n - d]; }
  }
  return o.slice(dict.length, n);
}
