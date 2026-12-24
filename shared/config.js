// Reglas del juego, compartidas por el servidor y el navegador.
export const TICK = 30;            // simulaciones por segundo
export const SNAP_EVERY = 1.5;     // un snapshot cada 1,5 ticks (20 por segundo)
export const ROUND_TIME = 300;     // 5 minutos por ronda
export const END_TIME = 14;        // segundos de clasificación entre rondas cuando no hay votación
export const RESULT_TIME = 9;      // segundos de clasificación antes de abrir la votación
export const VOTE_TIME = 25;       // segundos para votar la siguiente partida
export const VOTED_TIME = 3;       // lo que se espera cuando ya ha votado todo el mundo
export const TIMES = [180, 300, 600]; // duraciones que se pueden votar
export const RESPAWN_TIME = 3;
export const SPAWN_SHIELD = 2.5;   // segundos de protección al reaparecer
export const MAX_PLAYERS = 16;
export const MAX_HP = 100;
export const INTERP_MS = 100;      // retardo con el que se dibuja a los demás

export const MOVE = { walk: 4.7, run: 6.7, back: .82, accel: 58, airAccel: 14, friction: 11, jump: 5.3, gravity: 15.5, hw: .32, h: 1.72, eye: 1.58, step: .38 };

// Las armas con found no se tienen de salida: se cogen del suelo, no se recargan y, vacías, se tiran a la cabeza de alguien.
// near, far y farK: el daño baja con la distancia. kick: empujón que recibe quien dispara. dash: impulso hacia delante.
export const WEAPONS = [
  { id: 'fists', name: 'Puños', dmg: 34, head: 1.35, cd: .44, range: 1.95, pellets: 1, spread: 0, knock: 5 },
  { id: 'revolver', name: 'Revólver', dmg: 38, head: 2.4, cd: .42, range: 120, pellets: 1, spread: .004, move: .022, mag: 6, reserve: 24, max: 48, reload: 1.9, knock: 1.6 },
  { id: 'shotgun', name: 'Escopeta', dmg: 13, head: 1.4, cd: .36, range: 45, pellets: 9, spread: .062, move: .075, near: 7, far: 22, farK: .3, mag: 2, reserve: 10, max: 24, reload: 2.2, knock: 1.15 },
  { id: 'smg', name: 'Subfusil', con: 'con el subfusil', found: true, auto: true, dual: true, dmg: 12, head: 1.5, cd: .08, range: 60, pellets: 1, spread: .017, move: .04, near: 9, far: 28, farK: .45, mag: 32, knock: .5 },
  { id: 'trabuco', name: 'Trabuco', con: 'con el trabuco', found: true, dmg: 9, head: 1.2, cd: .8, range: 20, pellets: 22, spread: .14, move: .15, near: 3.5, far: 10, farK: .12, mag: 3, knock: .75, kick: 8.5 },
  { id: 'minigun', name: 'Ametralladora', con: 'con la ametralladora', found: true, auto: true, dmg: 11, head: 1.5, cd: .055, range: 80, pellets: 1, spread: .026, move: .05, near: 15, far: 45, farK: .5, mag: 140, knock: .45, spin: .7, slow: .6 },
  { id: 'canon', name: 'Atraviesamuros', con: 'con el atraviesamuros', found: true, dmg: 150, head: 1, cd: 1.1, range: 70, pellets: 1, spread: 0, mag: 4, knock: 9, charge: .85, pierce: true, kick: 9.5 },
  { id: 'rocket', name: 'Lanzacohetes', con: 'con el lanzacohetes', found: true, dmg: 0, cd: .9, range: 80, pellets: 1, spread: 0, mag: 4, speed: 25 },
  { id: 'katana', name: 'Catana', con: 'con la catana', found: true, blade: true, dmg: 55, head: 1.4, cd: .5, range: 2.7, pellets: 1, spread: 0, knock: 3.5, dash: 6, run: 1.13, jump: 1.12, lunge: { dmg: 120, cd: 1.3, dash: 14, time: .34, reach: 1.75 } },
  { id: 'taser', name: 'Táser', con: 'con el táser', found: true, dmg: 10, head: 1, cd: 1.1, range: 8.5, pellets: 1, spread: .004, mag: 3, knock: 0, stun: 1.6 },
  { id: 'mina', name: 'Minas', con: 'con una mina', found: true, dmg: 0, cd: .6, range: 2.8, pellets: 1, spread: 0, mag: 3 },
];

export const W = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i])); // número de cada arma por su nombre
export const DUAL = { cd: .56, spread: 1.4 }; // un subfusil en cada mano
export const BUILD = 6;             // versión del protocolo: si no coincide, el navegador recarga la página

// Patada: poco daño y mucho empujón. Dinamita y bidones: daño según la distancia.
export const KICK = { dmg: 15, range: 2.15, cone: .55, cd: .85, push: 9.5, up: 3.4 };
export const DYNAMITE = { speed: 13, up: 2.4, fuse: 2.3, max: 3, start: 1, cd: .5, regen: 2.2 };
export const BLAST = { dyn: { dmg: 125, r: 6, full: 1.5, push: 12 }, bar: { dmg: 135, r: 6.6, full: 1.9, push: 13 }, roc: { dmg: 120, r: 4.8, full: 1.1, push: 13, self: .27, jump: 1.3 }, min: { dmg: 125, r: 3.6, full: 1.3, push: 12 }, self: .5 }; // self: lo que se hace uno mismo; jump: empujón extra para saltar con el cohete
export const BARREL = { hp: 30, r: .3, h: .92, respawn: 26, chain: .16 };

// Armas por el suelo: cada mapa tiene las suyas (RACKS). Lanzar un arma hace daño; las minas esperan a que alguien las pise.
export const FLOOR = { respawn: 20, bare: 9, drop: 18, reach: 1.7, throw: { dmg: 35, speed: 17, up: 2.2, knock: 5 } };
export const MINE = { arm: 1, r: 1.15, max: 4, size: .12 };
export const STUN = { safe: 2.5 }; // segundos sin que te puedan volver a electrocutar

// Objetos especiales: aparecen de uno en uno y duran unos segundos.
export const POWERS = { furia: { name: 'Furia', text: 'daño doble' }, turbo: { name: 'Turbo', text: 'corres y saltas más' }, fantasma: { name: 'Fantasma', text: 'casi invisible' } };
export const POWER = { time: 14, first: 25, every: [30, 45], speed: 1.35, jump: 1.18, dmg: 2 };

// Modos de juego. Se votan; si nadie elige, la primera ronda y una de cada tres son normales.
export const MODES = {
  normal: { name: 'Todos contra todos', text: '' },
  luna: { name: 'Gravedad lunar', text: 'Aquí nadie pesa: salta', gravity: 4.6 },
  cabezones: { name: 'Cabezones', text: 'Cabezas enormes, fáciles de acertar', head: 2.1 },
  punos: { name: 'A puño limpio', text: 'Sin armas: puñetazos y patadas', melee: true },
  dinamita: { name: 'Lluvia de dinamita', text: 'Dinamita sin límite con la G', dyn: true },
  punta: { name: 'Hora punta', text: 'Los trenes no dejan de pasar', every: [9, 16] },
  tiro: { name: 'Un solo tiro', text: 'Cualquier bala mata', oneshot: true },
  suelo: { name: 'Desarmados', text: 'Sin nada: coge armas del suelo', bare: true },
};

// Bots: cuántos se pueden votar y con qué dificultad. Cómo se porta cada una está en server/bots.js.
export const BOTS = ['no', 3, 6, 10];
export const LEVELS = {
  facil: { name: 'Fácil', text: 'Lentos y con mala puntería' },
  normal: { name: 'Normal', text: 'Se defienden bien' },
  dificil: { name: 'Difícil', text: 'Rápidos y certeros' },
  pesadilla: { name: 'Pesadilla', text: 'Casi no perdonan' },
};

// Apagones de la oficina: cada cuánto y cuánto duran.
export const DARK = { warn: .9, every: [40, 70], time: [6, 11] };
// Bancos de niebla del barrio.
export const FOG = { warn: 2.2, every: [45, 75], time: [14, 20] };
export const isDark = (d, t) => !!d && t >= d.t0 && t < d.t1;

export const PICKUPS = { med: { hp: 50, respawn: 22 }, ammo: { rounds: [0, 12, 6], respawn: 18 } };

// Metro: tras el aviso tarda TRAIN.warn segundos en salir del túnel.
export const TRAIN = { speed: 25, cars: 4, carLen: 15, gap: .6, warn: 6.5, start: 100, x0: 5.9, x1: 8.8, y0: -.95, y1: 2.65, every: [38, 62] };
TRAIN.length = TRAIN.cars * (TRAIN.carLen + TRAIN.gap) - TRAIN.gap;
TRAIN.duration = (TRAIN.start * 2 + TRAIN.length) / TRAIN.speed;

// Tramo que ocupa el metro en el instante t (segundos de servidor), o null si no hay metro en la zona.
export function trainSpan(train, t) {
  if (!train) return null; const e = t - train.t0; if (e < 0 || e > TRAIN.duration) return null;
  const front = -TRAIN.start + e * TRAIN.speed, back = front - TRAIN.length;
  return train.dir > 0 ? { front, z0: back, z1: front, dir: 1 } : { front: -front, z0: -front, z1: -back, dir: -1 };
}

// Generador determinista: el servidor y todos los clientes calculan los mismos perdigones.
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const aimDir = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export function pelletDirs(yaw, pitch, w, seed, moving, two) {
  const W = WEAPONS[w], r = rng(seed), s = (moving ? (W.move || W.spread) : W.spread) * (two ? DUAL.spread : 1), out = [];
  for (let i = 0; i < W.pellets; i++) { const a = r() * Math.PI * 2, m = Math.sqrt(r()) * s; out.push(aimDir(yaw + Math.cos(a) * m, pitch + Math.sin(a) * m)); }
  return out;
}
