// La oficina, sacada de un vídeo: recepción con cocina, pasillo, sala de reuniones, baño, estudio de fotos, despachos y zona de mesas.
// Está un poco ensanchada para que se pueda jugar. x: oeste → este · z: norte → sur (la entrada queda al sur) · y: alto.
export const INFO = {
  id: 'oficina', name: 'La oficina', text: 'Despachos, pasillo y apagones', event: 'dark', start: 'pa_oficina', end: 'pa_end_of', minute: 'pa_minute_of', special: 'pa_power_of', rush: { name: 'Cortes de luz', text: 'La luz no deja de irse', pa: 'pa_cortes' }, links: 2.7,
  stage: { p: [3.05, 0, 7.7], yaw: .22, cam: [4.5, 1.42, 3.7], face: Math.PI, menu: .06, vote: .2, end: -.5 }, shot: [[7.7, 1.85, 4.5], Math.PI - 1.1, -.1],
};
export const H = 2.8, T = .1, DOOR = [1.16, 2.2]; // alto del techo, medio grosor de pared y hueco de las puertas

// Habitaciones: [nombre, x0, x1, z0, z1, suelo, pared]. Las que tienen forma de L van en dos trozos.
export const ROOMS = [
  ['recepcion', 0, 8.4, 2.3, 9.2, 'parquet', 'wall'], ['recepcion', 0, 4.9, 0, 2.3, 'parquet', 'wall'], ['pasillo', 0, 2.4, -8.6, 0, 'parquet', 'wall'],
  ['reuniones', 2.4, 8.4, -8.6, -2, 'parquet', 'wall'], ['reuniones', 2.4, 4.9, -2, 0, 'parquet', 'wall'], ['bano', 4.9, 8.4, -2, 2.3, 'tile', 'tiles'],
  ['estudio', 8.4, 15, -8.6, -3.9, 'parquet', 'wall'], ['trastero', 8.4, 15, -3.9, 1.4, 'cement', 'dirty'], ['paso', 13.4, 15, 1.4, 4.9, 'cement', 'dirty'],
  ['despacho', 8.4, 13.4, 1.4, 4.9, 'parquet', 'wall'], ['taller', 8.4, 21.4, 4.9, 9.2, 'parquet', 'wall'], ['armario', 17.4, 21.4, 9.2, 12.6, 'cement', 'dirty'],
  ['mesas', 0, 11, -18, -8.6, 'parquet', 'wall'], ['direccion', 11, 17, -15, -8.6, 'parquet', 'wall'],
];
export const roomAt = (x, z) => ROOMS.findIndex(r => x >= r[1] && x < r[2] && z >= r[3] && z < r[4]);

// Paredes: [eje, posición, desde, hasta, centros de las puertas]. Eje x: la pared está en x = posición y corre a lo largo de z.
export const WALLS = [
  ['x', 0, -18, 9.2], ['z', 9.2, 0, 21.4, 19.4], ['z', -18, 0, 11], ['x', 11, -18, -8.6, -10.2], ['z', -15, 11, 17], ['x', 17, -15, -8.6], ['z', -8.6, 2.4, 17, 9.7, 12.9], ['x', 15, -8.6, 4.9],
  ['x', 2.4, -8.6, 0], ['z', 0, 2.4, 4.9, 3.65], ['x', 4.9, -2, 2.3, 1.2], ['z', 2.3, 4.9, 8.4], ['z', -2, 4.9, 8.4], ['x', 8.4, -8.6, 9.2, -5, -2.9, 3.6, 6.4],
  ['z', -3.9, 8.4, 15], ['z', 1.4, 8.4, 15, 10.6, 14.2], ['x', 13.4, 1.4, 4.9], ['z', 4.9, 8.4, 21.4, 14.2], ['x', 21.4, 4.9, 12.6], ['x', 17.4, 9.2, 12.6], ['z', 12.6, 17.4, 21.4],
];
export const BOXES = []; // [x0,y0,z0,x1,y1,z1]
const add = (...b) => (BOXES.push(b), b);
add(-1, -1, -19, 22.4, 0, 13.6); add(-1, H, -19, 22.4, H + .6, 13.6);
export const SOLID = []; // tramos de pared: {ax, c, a, b, y0, a0, b0}; a0 y b0 dicen si ese extremo da a una puerta
for (const [ax, c, a, b, ...doors] of WALLS) {
  let p = a, open = false; const put = (u, v, y0, o1, o2) => { SOLID.push({ ax, c, a: u, b: v, y0, a0: o1, b0: o2 }); const e = o1 ? u : u - T, f = o2 ? v : v + T; if (ax === 'x') add(c - T, y0, e, c + T, H, f); else add(e, y0, c - T, f, H, c + T); };
  for (const d of doors) { put(p, d - DOOR[0] / 2, 0, open, true); put(d - DOOR[0] / 2, d + DOOR[0] / 2, DOOR[1], true, true); p = d + DOOR[0] / 2; open = true; } put(p, b, 0, open, false);
}
// Hojas de puerta abiertas, pegadas a su marco
export const LEAVES = [[8.5, 4.2, 9.6, 4.25], [8.5, 7, 9.6, 7.05], [3.02, -1.2, 3.07, -.1], [5, .56, 6.1, .61], [8.5, -5.65, 9.6, -5.6], [10.29, -9.8, 10.34, -8.7], [11.1, -10.84, 12.2, -10.79]];
for (const [x0, z0, x1, z1] of LEAVES) add(x0, 0, z0, x1, 2.1, z1);

// Muebles: [tipo, x, z, giro, opciones]. Con giro 0 el frente mira al sur (+z); cada unidad es un cuarto de vuelta hacia el este.
const cluster = (x, z, s) => [
  ['desk', x - .72, z - .38, 2, { w: 1.4, d: .7, m: [0], on: s & 1, junk: 1 }], ['desk', x + .72, z - .38, 2, { w: 1.4, d: .7, m: [0], on: s & 2, junk: 2 }], ['desk', x - .72, z + .38, 0, { w: 1.4, d: .7, m: [0], on: s & 4, junk: 2 }], ['desk', x + .72, z + .38, 0, { w: 1.4, d: .7, m: [0], on: s & 8, junk: 1 }],
  ['panel', x, z, 0, { w: 2.96 }], ['panel', x, z, 1, { w: 1.56 }], ['chair', x - .72, z - 1.08, 0, { c: 'grey', tall: 1 }], ['chair', x + .78, z - 1.12, 0, { c: 'black' }], ['chair', x - .78, z + 1.12, 2, { c: 'black', coat: s & 1 ? 'cream' : 0 }], ['chair', x + .7, z + 1.08, 2, { c: 'grey', tall: 1 }],
];
export const FURN = [
  // recepción y cocina
  ['cart', .36, 7.95, 1], ['fridge', .47, 7.1, 1], ['kitchen', .36, 5.35, 1], ['cooler', .32, 3.65, 1], ['pillar', .28, 3.05, 0, { w: .36 }], ['tree', 6.15, 8.62, 0], ['tv', 6.6, 3.2, 0, { w: 1.6, y: .82 }], ['pouf', 5.45, 4.6, 0, { c: 'blue' }], ['pouf', 6.05, 5.1, 0, { c: 'black' }], ['cube', 7.85, 2.85, 0],
  ['carton', 5.35, 2.72, 0, { s: [.62, .5, .5] }], ['carton', 7.75, 8.6, 0, { s: [.8, .6, .7] }], ['carton', 7.8, 8.62, 0, { s: [.55, .36, .5], y: .6 }], ['carton', 7.05, 8.72, 0, { s: [.45, .42, .42] }],
  // pasillo
  ['carton', .45, -3.3, 1, { s: [.6, .5, .5] }], ['carton', .43, -3.32, 1, { s: [.46, .34, .4], y: .5 }], ['crate', 2.02, -6.5, 3], ['bin', 2.12, -1.1, 0],
  // sala de reuniones
  ['table', 5.7, -5.3, 1, { w: 2.8, d: 1.2 }], ...[-6.25, -5.3, -4.35].flatMap(z => [['seat', 4.62, z, 1], ['seat', 6.78, z, 3]]), ['seat', 7.8, -7.9, 3], ['tv', 5.6, -8.1, 0, { w: 1.9, y: .85 }], ['board', 2.88, -4.3, 1], ['board', 2.88, -6.1, 1],
  // baño
  ['step', 7.35, -1.25, 0, { w: 1.9, d: 1.3 }], ['toilet', 7.35, -1.5, 0, { y: .18 }], ['sink', 8.06, .5, 3], ['bin', 5.2, -1.6, 0],
  // despacho
  ['desk', 12.88, 3.2, 3, { w: 1.6, d: .8, m: [0], on: 1, junk: 1 }], ['chair', 12.05, 3.25, 1, { c: 'grey', tall: 1 }], ['carton', 9.05, 1.88, 0, { s: [.75, .55, .6] }], ['carton', 9.0, 1.9, 0, { s: [.6, .4, .5], y: .55 }], ['printer', 11.9, 4.5, 2], ['bin', 12.95, 4.4, 0], ['carton', 10.1, 4.5, 0, { s: [.55, .45, .5] }],
  // trastero y paso
  ['rack', 9.95, -3.55, 0], ['rack', 11.15, -3.55, 0], ['rack', 12.4, 1.08, 2], ['rack', 14.66, -1.8, 3], ['suitcase', 8.85, .85, 1], ['carton', 11.5, -1.1, 0, { s: [.95, .8, .75] }], ['carton', 11.42, -1.1, 0, { s: [.6, .45, .5], y: .8 }], ['carton', 12.3, -1.25, 1, { s: [.6, .55, .5] }], ['carton', 14.55, 3.2, 1, { s: [.7, .5, .5] }],
  // estudio de fotos
  ['softbox', 14.4, -7.5, 3], ['softbox', 14.35, -6.3, 3, { on: 1 }], ['speaker', 14.55, -8.15, 3], ['seat', 13.6, -5.3, 3], ['desk', 11.1, -4.35, 2, { w: 1.3, d: .65, m: [], dark: 1 }], ['seat', 9.0, -7.9, 1], ['carton', 14.45, -4.4, 0, { s: [.6, .7, .6] }],
  // zona de mesas
  ...cluster(4.3, -11.9, 5), ...cluster(4.3, -15.6, 10), ...cluster(8.2, -14.3, 9), ['sofa', 6.4, -9.17, 2], ['plants', 10.72, -16.7, 3], ['crate', 10.64, -15.7, 3], ['crate', 10.64, -15.7, 3, { y: .3 }], ['crate', 10.62, -15.1, 3], ['pot', .45, -13.6, 0], ['pot', 10.5, -17.5, 0], ['bin', 6.2, -12.1, 0], ['bin', 6.35, -15.4, 0], ['pillar', .3, -9.3, 0, { w: .4 }],
  // dirección
  ['desk', 14.9, -12.1, 1, { w: 1.7, d: .8, m: [-.38, .38], on: 1, junk: 1 }], ['chair', 15.75, -12.1, 3, { c: 'white', tall: 1 }], ['chair', 13.95, -11.7, 1, { c: 'white' }], ['cabinet', 11.36, -12.6, 1], ['crate', 12.9, -14.62, 0], ['pot', 13.6, -14.55, 0], ['crate', 14.3, -14.62, 0], ['pot', 16.5, -14.5, 0], ['bin', 14.6, -13.4, 0],
  // taller, al fondo la estantería
  ['desk', 10.75, 5.4, 0, { w: 1.5, d: .8, m: [-.35, .32], pc: 1, junk: 2 }], ['desk', 12.3, 5.4, 0, { w: 1.5, d: .8, m: [0], pc: 1, on: 1, junk: 1 }], ['chair', 10.7, 6.2, 2, { c: 'grey', tall: 1 }], ['chair', 12.4, 6.25, 2, { c: 'black', coat: 'black' }], ['pillar', 15.32, 5.2, 0, { w: .42 }],
  ['desk', 16.4, 5.4, 0, { w: 1.5, d: .8, m: [-.33, .33], on: 1, junk: 1 }], ['desk', 17.95, 5.4, 0, { w: 1.5, d: .8, m: [0], on: 1, junk: 2 }], ['chair', 16.4, 6.2, 2, { c: 'black' }], ['chair', 18, 6.25, 2, { c: 'black' }], ['glass', 15.3, 7.3, 1], ['rollator', 12.6, 8.6, 1], ['crate', 11.75, 8.85, 2], ['pillar', 11.0, 9.0, 0, { w: .4 }],
  ['carton', 17.1, 8.72, 0, { s: [.85, .5, .6] }], ['carton', 17.05, 8.74, 0, { s: [.75, .24, .45], y: .5 }], ['carton', 16.35, 8.82, 0, { s: [.5, .36, .4] }], ['bookcase', 21.06, 7.05, 3], ['desk', 20.05, 5.36, 0, { w: 1.3, d: .7, m: [], junk: 2 }], ['chair', 20, 6.15, 2, { c: 'black', tall: 1 }],
  // armario del fondo
  ['suitcase', 20.95, 12.1, 0], ['suitcase', 20.4, 12.2, 0], ['carton', 17.72, 10.4, 1, { s: [1.2, .95, .22] }], ['rack', 19.1, 12.28, 2],
];
// Cajas de choque de cada mueble, con giro 0 y centradas en su sitio
const PARTS = {
  desk: ({ w, d, m = [], pc }) => [[-w / 2, .7, -d / 2, w / 2, .75, d / 2], [-w / 2, 0, -d / 2 + .06, -w / 2 + .05, .7, d / 2 - .06], [w / 2 - .05, 0, -d / 2 + .06, w / 2, .7, d / 2 - .06], ...m.map(x => [x - .29, .86, -d / 2 + .1, x + .29, 1.22, -d / 2 + .15]), ...(pc ? [[w / 2 - .28, .75, -d / 2 + .06, w / 2 - .06, 1.17, .16]] : [])],
  chair: ({ tall }) => [[-.05, .08, -.05, .05, .42, .05], [-.25, .42, -.24, .25, .5, .25], [-.23, .55, -.28, .23, tall ? 1.24 : 1, -.21]],
  seat: () => [[-.22, .42, -.22, .22, .46, .22], [-.22, .5, -.25, .22, .84, -.2]],
  panel: ({ w }) => [[-w / 2, 0, -.03, w / 2, 1.24, .03]],
  sofa: () => [[-.95, .12, -.4, .95, .44, .42], [-.95, .44, -.42, .95, .84, -.2], [-.95, .44, -.2, -.79, .62, .42], [.79, .44, -.2, .95, .62, .42]],
  pouf: () => [[-.23, 0, -.23, .23, .45, .23]], cube: () => [[-.24, 0, -.24, .24, .5, .24]],
  tv: ({ w, y }) => [[-w / 2, y, -.04, w / 2, y + w * .57, .04], [-.06, .08, -.12, .06, y + .3, -.04], [-.5, 0, -.36, .5, .08, .36]],
  fridge: () => [[-.32, 0, -.34, .32, 1.72, .34]], kitchen: () => [[-1.25, 0, -.24, 1.25, .88, .24], [.5, .88, -.18, .84, 1.24, .18], [-.95, 1.46, -.24, .35, 1.5, -.06]], cooler: () => [[-.17, 0, -.17, .17, 1, .17], [-.14, 1, -.14, .14, 1.42, .14]],
  cart: () => [[-.3, 0, -.2, .3, .82, .2]], tree: () => [[-.14, 0, -.14, .14, 1.2, .14]], pillar: ({ w }) => [[-w / 2, 0, -w / 2, w / 2, H, w / 2]], carton: ({ s }) => [[-s[0] / 2, 0, -s[2] / 2, s[0] / 2, s[1], s[2] / 2]], crate: () => [[-.26, 0, -.2, .26, .3, .2]], bin: () => [[-.14, 0, -.14, .14, .32, .14]],
  table: ({ w, d }) => [[-w / 2, .71, -d / 2, w / 2, .76, d / 2], [-w / 2 + .25, 0, -.3, -w / 2 + .31, .71, .3], [w / 2 - .31, 0, -.3, w / 2 - .25, .71, .3]], board: () => [[-.62, .72, -.03, .62, 1.9, .03], [-.6, 0, -.26, -.54, .06, .26], [.54, 0, -.26, .6, .06, .26]],
  step: ({ w, d }) => [[-w / 2, 0, -d / 2, w / 2, .18, d / 2]], toilet: () => [[-.19, 0, -.2, .19, .42, .34], [-.2, .42, -.34, .2, .84, -.16]], sink: () => [[-.29, .72, -.22, .29, .88, .22]], printer: () => [[-.35, 0, -.24, .35, .62, .24], [-.26, .62, -.2, .26, .9, .2]],
  rack: () => [[-.52, 0, -.2, .52, 1.9, .2]], suitcase: () => [[-.23, 0, -.15, .23, .74, .15]], softbox: () => [[-.03, 0, -.03, .03, 1.5, .03], [-.34, 1.45, -.16, .34, 2.1, .16]], speaker: () => [[-.36, 1.95, -.2, .36, 2.4, .2]], cabinet: () => [[-.6, 0, -.22, .6, 2.3, .22]],
  plants: () => [[-.6, 0, -.17, .6, 2.45, .17]], pot: () => [[-.15, 0, -.15, .15, .32, .15]], glass: () => [[-.65, 0, -.025, .65, 2, .025], [-.65, 0, -.18, .65, .05, .18]], rollator: () => [[-.29, 0, -.3, -.24, .82, .3], [.24, 0, -.3, .29, .82, .3], [-.24, .5, -.1, .24, .55, .16]], bookcase: () => [[-1.72, 0, -.22, 1.72, 2.7, .22]],
};
export const turn = (x, z, r) => r === 1 ? [z, -x] : r === 2 ? [-x, -z] : r === 3 ? [-z, x] : [x, z];
for (const [t, x, z, r, o = {}] of FURN) for (const b of PARTS[t](o)) { const p = turn(b[0], b[2], r), q = turn(b[3], b[5], r), y = o.y && t !== 'tv' ? o.y : 0; add(x + Math.min(p[0], q[0]), y + b[1], z + Math.min(p[1], q[1]), x + Math.max(p[0], q[0]), y + b[4], z + Math.max(p[1], q[1])); }

// aparición: [x, y, z, hacia dónde mira]
export const SPAWNS = [[7.4, 0, 7.6, .9], [1.3, 0, 8.3, 0], [3.4, 0, 1.0, Math.PI], [1.2, 0, -7.4, Math.PI], [3.7, 0, -7.7, Math.PI], [7.5, 0, -3.1, 1.6], [6.3, 0, 1.5, 1.57], [9.4, 0, -4.7, -.6], [12.5, 0, -7.4, .9], [9.7, 0, .7, -.9], [9.6, 0, 3.4, -1.57], [10.2, 0, 7.6, -1.57], [18.9, 0, 7.6, 1.57], [20.4, 0, 10.6, .8], [1.9, 0, -16.9, Math.PI], [9.8, 0, -17.1, 2.4], [9.2, 0, -10.6, 1.2], [15.6, 0, -10.2, .8], [12.2, 0, -14.0, 3.4], [14.2, 0, 4.2, 0]];
export const ITEMS = [['med', 5.7, 0, -.4], ['med', 19.4, 0, 11.2], ['med', 1.2, 0, -15.6], ['med', 16.2, 0, -13.6], ['med', 10.9, 0, -7.6], ['ammo', 4.2, 0, 3.6], ['ammo', 1.25, 0, -5.2], ['ammo', 7.6, 0, -7.2], ['ammo', 13.4, 0, -2.6], ['ammo', 10.6, 0, 3.2], ['ammo', 13.9, 0, 7.6], ['ammo', 6.2, 0, -17.1], ['ammo', 12.6, 0, -9.6]];
export const RACKS = [['canon', .8, 0, -11.5], ['smg', 4.2, 0, 8.6], ['smg', 7.9, 0, -16.2], ['smg', 16.8, 0, 7.05], ['trabuco', 4.28, 0, -10.36], ['trabuco', 6.6, 0, 4], ['katana', 3.75, 0, -5.3], ['katana', 12.78, 0, 2], ['taser', 1.8, 0, 5.2], ['taser', 11.7, 0, -5.66], ['mina', 10.4, 0, -1.9], ['mina', 14, 0, -13.1]];
export const BARRELS = [[7.95, 0, 5], [2.0, 0, -2.4], [10.55, 0, -12.2], [.5, 0, -17.5], [8.9, 0, -6.6], [8.9, 0, -1.2], [9, 0, 8.65], [16.45, 0, -9.15], [18.1, 0, 12.0]];
export const POWER_SPOTS = [[3.9, 0, 6], [4.1, 0, -3], [18.9, 0, 7.4], [13.6, 0, .3], [6.3, 0, -13.5], [13.4, 0, -10.4]];

// Los bots andan por una rejilla de puntos libres
const free = (x, z, r) => !BOXES.some(b => x + r > b[0] && x - r < b[3] && z + r > b[2] && z - r < b[5] && b[1] < 1.75 && b[4] > .02);
export const NODES = [[3.75, 0, -7.6], [3.75, 0, -6.4], [3.75, 0, -5.3], [3.75, 0, -4.1], [2.3, 0, -13.75], [4.3, 0, -13.75], [6.3, 0, -13.75]]; // pasos estrechos que la rejilla no pilla
for (const [, x0, x1, z0, z1] of ROOMS) { const nx = Math.max(1, Math.round((x1 - x0) / 1.25)), nz = Math.max(1, Math.round((z1 - z0) / 1.25)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + .5) * (x1 - x0) / nx, z = z0 + (j + .5) * (z1 - z0) / nz; if (free(x, z, .4)) NODES.push([x, 0, z]); } }
for (const [ax, c, , , ...doors] of WALLS) for (const d of doors) for (const s of [-.7, 0, .7]) { const p = ax === 'x' ? [c + s, d] : [d, c + s]; if (free(...p, .34)) NODES.push([p[0], 0, p[1]]); }
