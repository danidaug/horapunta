// La estación: medidas, colisiones, puntos de aparición, objetos y rutas de los bots. Unidades en metros.
// x: ancho (pared de puertas a la izquierda, vías a la derecha) · y: alto (0 = andén) · z: largo del andén.
export const INFO = {
  id: 'metro', name: 'El andén', text: 'Pasa el metro: ojo con las vías', event: 'train', start: 'pa_start', links: 8.2,
  stage: { p: [-.45, 0, 19.9], yaw: Math.PI + .28, cam: [-1.35, 1.42, 24.2], face: 0, menu: .06, vote: .24, end: -.33 }, shot: [[-6.4, 1.9, 9], -.62, -.06],
};
export const G = {
  wall: -9, corr0: -12.6, edge: 5.4, pit: -1.1, far: 9.4, z0: -36, z1: 36, colL: -4, colR: 3.2, colW: .8, aisleY: 3.3, naveY: 4.8,
  cols: [-28, -20, -12, -4, 4, 12, 20, 28], doors: [-20, -2, 16], doorW: 1.5, doorH: 2.3, corrZ0: -24.4, corrZ1: 20.4, corrY: 2.7,
  stairZ: 29.8, stairN: 12, rise: .2, run: .35, landZ: 34, landY: 2.4, endZ: 39, stairX0: -3.5, stairX1: 2.7, niches: [-14, 14], nicheW: 1.7,
};
export const BOXES = []; // [x0,y0,z0,x1,y1,z1]
const add = (...b) => (BOXES.push(b), b);

// suelos
add(-13, -3, -37, G.edge, 0, 40); add(G.edge, -3, -48, 11, G.pit, 48);
// pared de las puertas y pasillo de servicio
{ let z = G.z0 - .4; for (const d of [...G.doors, null]) { const e = d === null ? 40 : d - G.doorW / 2; add(G.wall - .4, 0, z, G.wall, 5, e); if (d !== null) { add(G.wall - .4, G.doorH, e, G.wall, 5, e + G.doorW); z = e + G.doorW; } } }
add(-13, 0, -26, G.corr0, 3, 22); add(-13, 0, -26, G.wall, 3, G.corrZ0); add(-13, 0, G.corrZ1, G.wall, 3, 22); add(-13, G.corrY, -26, G.wall, 3.4, 22);
// fondo norte, laterales sur y rellano
add(-13, 0, -37, G.edge, 6, G.z0); add(G.wall, 0, G.z1, G.stairX0, 6, 37); add(G.stairX1, 0, G.z1, G.edge, 6, 37);
add(G.stairX0 - .4, 0, G.landZ, G.stairX0, 6, 40); add(G.stairX1, 0, G.landZ, G.stairX1 + .4, 6, 40); add(-4, 0, G.endZ, 3.2, 6, 40);
for (let i = 0; i < G.stairN; i++) add(G.stairX0, 0, G.stairZ + i * G.run, G.stairX1, (i + 1) * G.rise, G.landZ);
add(G.stairX0, 0, G.landZ, G.stairX1, G.landY, G.endZ);
// techos y vigas
add(G.wall, G.aisleY, -36, -4.5, 5, 36); add(-4.5, G.aisleY, -36, -3.5, 5.2, 36); add(2.7, G.aisleY, -36, 3.7, 5.2, 36); add(-3.5, G.naveY, -36, 2.7, 5.4, 40); add(3.7, 4.9, -48, 11, 5.6, 48);
for (let z = -32; z <= 28; z += 4) add(-3.5, 4.35, z - .22, 2.7, G.naveY, z + .22);
// columnas con capitel
for (const x of [G.colL, G.colR]) for (const z of G.cols) { const h = G.colW / 2; add(x - h, 0, z - h, x + h, 2.8, z + h); add(x - .58, 2.8, z - .58, x + .58, G.aisleY, z + .58); }
// muro de las vías con nichos de refugio, y cierre invisible de los túneles
{ let z = -48; for (const n of [...G.niches, null]) { const e = n === null ? 48 : n - G.nicheW / 2; add(G.far, -2, z, 11, 5, e); if (n !== null) { add(G.far + 1.15, -2, e, 11.2, 5, e + G.nicheW); add(G.far, 1, e, 11, 5, e + G.nicheW); z = e + G.nicheW; } } }
export const TUNNEL_WALLS = [add(G.edge - .6, -2, -48, G.edge, 5, G.z0), add(G.edge - .6, -2, 37, G.edge, 5, 48), add(G.edge, -2, -46, 11, 5, -40), add(G.edge, -2, 40, 11, 5, 46)];

// mobiliario: [tipo, x, z, giro (cuartos de vuelta), y]
export const PROPS = [
  ['kiosk', -.4, -16, 0], ['bench', -8.45, -30, 1], ['bench', -8.45, -9, 1], ['bench', -8.45, 5, 1], ['bench', -8.45, 24, 1],
  ['bench', -.85, -5.5, 1], ['bench', .05, -5.5, 3], ['bench', -.85, 18, 1], ['bench', .05, 18, 3], ['vending', -8.55, -14.5, 1], ['vending', -8.55, -13.4, 1], ['vending', -8.55, 10.5, 1],
  ['ticket', -2.9, -35.55, 0], ['ticket', 2.1, -35.55, 0], ['bin', 3.95, -11.7, 0], ['bin', 3.95, 12.4, 0], ['bin', -4.75, 4.2, 0], ['bin', -4.75, -20, 0], ['bin', -3.2, 28.3, 0],
  ['barrier', -1.4, 7.5, 0], ['barrier', .8, 8.3, 0], ['crate', 1.9, 26, 0], ['crate', -4.6, 34.2, 0], ['crate', -5.6, 34.9, 0], ['crate', -4.7, 35.2, 0], ['crate', -4.65, 34.6, 0, .9],
  ['cabinet', -12.1, -12, 1], ['cabinet', -12.1, 8, 1], ['crate', -10, -5.6, 0], ['crate', -9.95, 11.6, 0], ['crate', -12, 1.5, 0], ['crate', 4.5, -31, 0],
];
const SIZE = { kiosk: [2.6, 2.5, 1.7], bench: [1.9, .46, .5], vending: [1, 1.95, .85], ticket: [.9, 1.8, .7], bin: [.52, .85, .52], barrier: [1.9, 1, .5], crate: [.95, .9, .95], cabinet: [1.4, 2.05, .8] };
export const propSize = t => SIZE[t];
for (const [t, x, z, r, y = 0] of PROPS) { const [w, h, d] = SIZE[t], [a, b] = r % 2 ? [d / 2, w / 2] : [w / 2, d / 2]; add(x - a, y, z - b, x + a, y + h, z + b); }

export const SPAWNS = [[-6.6, 0, -33], [-.4, 0, -31], [4.5, 0, -24], [-6.6, 0, -17], [-11, 0, -22], [-11, 0, -8], [-11, 0, 4.5], [-11, 0, 18], [-6.6, 0, 1.5], [-.4, 0, 1], [4.5, 0, 0], [-6.6, 0, 20], [-.4, 0, 24], [4.5, 0, 22], [-7.5, 0, 34], [4.4, 0, 34], [-.4, 2.4, 36.5], [1.6, 0, -20]];
export const ITEMS = [['med', -.4, 2.4, 37.6], ['med', -11.6, 0, -2], ['med', 9.95, G.pit, 14], ['med', -.4, 0, -33.6], ['med', 4.5, 0, 8], ['ammo', 9.95, G.pit, -14], ['ammo', -11, 0, -23.4], ['ammo', -11, 0, 19.4], ['ammo', -.4, 0, 10.6], ['ammo', -6.6, 0, -25], ['ammo', 2.1, 2.4, 35.2], ['ammo', 4.5, 0, -16]];

// armas por el suelo: el lanzacohetes y un atraviesamuros están en la vía, que para eso son los mejores
export const RACKS = [['rocket', 7.3, G.pit, 0], ['canon', 7.3, G.pit, 28], ['minigun', -6.6, 0, -11], ['smg', -2.3, 0, 5.5], ['smg', 1.5, 0, -27.5], ['smg', -6.6, 0, 27.5], ['trabuco', -2.3, 0, 16.5], ['trabuco', -7.6, 0, -20], ['katana', 4.5, 0, -11], ['katana', -11, 0, 10.8], ['mina', -11, 0, -13.8]];

// bidones que explotan (x, y, z de la base) y sitios donde aparece el objeto especial
export const BARRELS = [[4.35, 0, -19.4], [-5.2, 0, -28.6], [-8.4, 0, -4.6], [4.4, 0, 14.6], [-5.2, 0, 12.9], [2.35, 0, 29.1], [-12.1, 0, -16.5], [-12.1, 0, 13.5], [9.08, G.pit, 4]];
export const POWER_SPOTS = [[7.3, G.pit, -4], [7.3, G.pit, 18], [-.4, 0, -10], [-11, 0, 6.5], [-.4, 2.4, 35.6], [-.4, 0, 21.5]];

// nodos para los bots
export const NODES = [];
for (let z = -33; z <= 33; z += 5.5) { NODES.push([-6.6, 0, z]); if (z > -34) NODES.push([4.5, 0, z]); }
for (let z = -33; z <= 27.5; z += 5.5) NODES.push([-2.3, 0, z], [1.5, 0, z]);
for (let z = -22; z <= 19; z += 4.1) NODES.push([-11, 0, z]);
for (const d of G.doors) NODES.push([-9.2, 0, d], [-7.6, 0, d], [-11, 0, d]);
NODES.push([-.4, 0, 28.8], [-.4, 2.4, 34.8], [-.4, 2.4, 37.6], [-.4, 0, -33.6], [4.5, 0, 8], [-.4, 0, 10.6], [-11, 0, -23], [-11, 0, 19.4], [1.8, 2.4, 35.4]);
