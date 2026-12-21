import { clamp, makeRng } from './utils.js';

// ─────────────────────────────────────────────────────────────────────────────
// Colour palettes
// ─────────────────────────────────────────────────────────────────────────────
export const SHIP_PALETTES = {
  cyan: {
    id: 'cyan', name: 'Polarlicht', hull: 0x35b8dc, accent: 0xffc94a, trim: 0xf2f6f8, dark: 0x1b2b44,
    glow: 0x66f6ff, engine: 0x55e8ff, css: '#35d6ff', css2: '#ffc94a',
  },
  magenta: {
    id: 'magenta', name: 'Beere', hull: 0xe0459b, accent: 0x4df0d0, trim: 0xfff1fa, dark: 0x2c1638,
    glow: 0xff7ae0, engine: 0x5ff5e0, css: '#ff5fa2', css2: '#4df0d0',
  },
  solar: {
    id: 'solar', name: 'Sonnensturm', hull: 0xffb62e, accent: 0x30364a, trim: 0xfff4d6, dark: 0x252a3b,
    glow: 0xffe37a, engine: 0xff8a2a, css: '#ffb62e', css2: '#ff8a2a',
  },
  violet: {
    id: 'violet', name: 'Nachtfalter', hull: 0x7b5be6, accent: 0x9dff5a, trim: 0xece6ff, dark: 0x17132e,
    glow: 0xc59bff, engine: 0xb48cff, css: '#a47bff', css2: '#9dff5a',
  },
  lime: {
    id: 'lime', name: 'Limette', hull: 0x62c94a, accent: 0xffe156, trim: 0xf7ffe9, dark: 0x1b3326,
    glow: 0xb8ff6a, engine: 0x9dff5a, css: '#8ee04f', css2: '#ffe156',
  },
  crimson: {
    id: 'crimson', name: 'Feuerwehr', hull: 0xe4473f, accent: 0xf7f1e3, trim: 0xfff3d9, dark: 0x2a1b22,
    glow: 0xffa25b, engine: 0xff7a3d, css: '#ff5566', css2: '#ffd23f',
  },
  ice: {
    id: 'ice', name: 'Gletscher', hull: 0xb9e6f5, accent: 0x2d6cdf, trim: 0xffffff, dark: 0x1f2f4d,
    glow: 0x9ff3ff, engine: 0x7fdcff, css: '#b9e6f5', css2: '#2d6cdf',
  },
};
export const PALETTE_ORDER = ['cyan', 'magenta', 'solar', 'violet', 'lime', 'crimson', 'ice'];

// ─────────────────────────────────────────────────────────────────────────────
// Building blocks
// ─────────────────────────────────────────────────────────────────────────────
export const BLOCK_ORDER = [
  'cockpit', 'hull', 'armor', 'wing', 'fin', 'thruster', 'boost', 'laser', 'shield', 'core',
  'frame', 'glass', 'delta', 'cannon', 'missile', 'wheel', 'hover', 'battery', 'repair', 'neon',
];

export const BLOCKS = {
  cockpit: {
    id: 'cockpit', name: 'Cockpit', cat: 'Basis', icon: '◉', limit: 1, required: true,
    desc: 'Steuerzentrale. Genau einmal vorhanden und Keimzelle jedes Schiffs.',
    stats: { hull: 25, mass: 3 }, glyph: 'C',
  },
  hull: {
    id: 'hull', name: 'Rumpfblock', cat: 'Struktur', icon: '▦',
    desc: 'Leichter Standard-Rumpf. Verbindet alle Bauteile miteinander.',
    stats: { hull: 22, mass: 2 }, glyph: 'R',
  },
  armor: {
    id: 'armor', name: 'Panzerplatte', cat: 'Struktur', icon: '▣',
    desc: 'Schwere Panzerung: viel Hülle, kostet etwas Wendigkeit.',
    stats: { hull: 46, mass: 4, handling: -1 }, glyph: 'P',
  },
  wing: {
    id: 'wing', name: 'Tragfläche', cat: 'Aero', icon: '◁',
    desc: 'Verbessert Wendigkeit und Höchstgeschwindigkeit.',
    stats: { handling: 6, speed: 2, mass: 1 }, glyph: 'F',
  },
  fin: {
    id: 'fin', name: 'Stabilisator', cat: 'Aero', icon: '△',
    desc: 'Hält den Flug ruhig und bringt einen Tempobonus.',
    stats: { handling: 4, speed: 4, mass: 1 }, glyph: 'S',
  },
  thruster: {
    id: 'thruster', name: 'Ionen-Düse', cat: 'Antrieb', icon: '➤',
    desc: 'Solider Standardantrieb. Schub nach hinten (+Z).',
    stats: { thrust: 24, speed: 12, mass: 3 }, glyph: 'D',
  },
  boost: {
    id: 'boost', name: 'Turbo-Düse', cat: 'Antrieb', icon: '⚡',
    desc: 'Große Schubdüse für schnelle Schiffe. Etwas schwerer.',
    stats: { thrust: 36, speed: 20, mass: 4, handling: -1 }, glyph: 'T',
  },
  laser: {
    id: 'laser', name: 'Laser-Kanone', cat: 'Waffe', icon: '✦',
    desc: 'Zwillingskanone für dein Raumschiff. Mehr Kanonen, mehr Schaden.',
    stats: { fire: 8, hull: 4, mass: 2 }, glyph: 'L',
  },
  shield: {
    id: 'shield', name: 'Schild-Generator', cat: 'Spezial', icon: '◈',
    desc: 'Stärkt die Hülle und baut ein Schutzschild auf, das Angriffe abschwächt (bis 60 %).',
    stats: { hull: 20, shield: 14, handling: -1, mass: 2 }, glyph: 'G',
  },
  core: {
    id: 'core', name: 'Energiekern', cat: 'Spezial', icon: '✹',
    desc: 'Versorgt Düsen und Waffen. Bringt Schub, Tempo und etwas Hülle.',
    stats: { hull: 10, speed: 6, thrust: 8, mass: 2 }, glyph: 'E',
  },
  frame: {
    id: 'frame', name: 'Stahl-Rahmen', cat: 'Struktur', icon: '▥',
    desc: 'Leichtes Fachwerk aus Stahlrohren. Perfekt als stabile Basis für Fahrzeuge und filigrane Schiffe.',
    stats: { hull: 14, mass: 1 }, glyph: 'F',
  },
  glass: {
    id: 'glass', name: 'Panorama-Kanzel', cat: 'Struktur', icon: '◇',
    desc: 'Gläserne Kuppel mit wenig Gewicht. Sieht schick aus und macht wendiger – aber wenig Schutz.',
    stats: { hull: 8, mass: 1, handling: 2 }, glyph: 'O',
  },
  delta: {
    id: 'delta', name: 'Delta-Flügel', cat: 'Aero', icon: '◭',
    desc: 'Pfeilförmige Aerodynamik-Fläche. Bringt deutlich mehr Wendigkeit und Tempo als eine Tragfläche.',
    stats: { handling: 7, speed: 5, mass: 1 }, glyph: 'Δ',
  },
  cannon: {
    id: 'cannon', name: 'Donner-Kanone', cat: 'Waffe', icon: '✹',
    desc: 'Schwerer Schiffslaser mit dickem Lauf. Jede Kanone erhöht den Schaden deiner Laserkanonen.',
    stats: { fire: 14, hull: 2, mass: 3 }, glyph: 'K',
  },
  missile: {
    id: 'missile', name: 'Raketen-Werfer', cat: 'Waffe', icon: '➹',
    desc: 'Vierfach-Raketenpod für massiven Angriff. Sehr schwer und kostet etwas Tempo.',
    stats: { fire: 18, hull: 4, mass: 4, speed: -1 }, glyph: 'M',
  },
  wheel: {
    id: 'wheel', name: 'Allrad-Reifen', cat: 'Fahrzeug', icon: '◉',
    desc: 'Geländereifen mit tiefem Profil. Ein Fahrzeug braucht mindestens 2 Räder, mehr Räder geben besseren Grip.',
    stats: { hull: 12, mass: 2 }, glyph: 'W',
  },
  hover: {
    id: 'hover', name: 'Schwebetriebwerk', cat: 'Antrieb', icon: '≋',
    desc: 'Kompakter Schubvektor: bringt Schub für Schiffe und beschleunigt Fahrzeuge über Stock und Stein.',
    stats: { thrust: 14, speed: 4, hull: 4, mass: 2 }, glyph: 'H',
  },
  battery: {
    id: 'battery', name: 'Hochenergie-Akku', cat: 'Spezial', icon: '⚡',
    desc: 'Speichert Extra-Energie für den Nachbrenner und gibt Düsen mehr Wumms.',
    stats: { hull: 8, mass: 2, thrust: 10, boost: 24 }, glyph: 'A',
  },
  repair: {
    id: 'repair', name: 'Reparatur-Droide', cat: 'Spezial', icon: '✚',
    desc: 'Automatischer Schweißdroide: repariert die Hülle langsam selbst, wenn du nicht getroffen wirst.',
    stats: { hull: 12, repair: 4, mass: 2 }, glyph: '+',
  },
  neon: {
    id: 'neon', name: 'Neon-Leuchtstreifen', cat: 'Spezial', icon: '✦',
    desc: 'Pures Show-Blech: leuchtet in deiner Lackierung und wiegt fast nichts.',
    stats: { hull: 2, mass: 0, neon: 1 }, glyph: 'N',
  },
};

export const BLOCK_CATEGORIES = ['Basis', 'Struktur', 'Aero', 'Antrieb', 'Waffe', 'Fahrzeug', 'Spezial'];

export const GRID_BOUNDS = { xMin: -8, xMax: 8, yMin: -3, yMax: 5, zMin: -8, zMax: 8, maxParts: 64 };
export const ROVER_DRIVE_BLOCKS = ['wheel', 'hover'];
export const SHIP_DRIVE_BLOCKS = ['thruster', 'boost', 'hover'];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
const part = (t, x, y, z, r = 0) => ({ t, x, y, z, r });
const clone = (obj) => JSON.parse(JSON.stringify(obj));
export const cellKey = (x, y, z) => `${x},${y},${z}`;
export const partKey = (p) => cellKey(p.x, p.y, p.z);

export function inBounds(x, y, z) {
  const b = GRID_BOUNDS;
  // Nur ganze Rasterplätze sind gültig (schützt auch vor kaputten Werten aus Spielstand/Netzwerk).
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return false;
  return x >= b.xMin && x <= b.xMax && y >= b.yMin && y <= b.yMax && z >= b.zMin && z <= b.zMax;
}

// ─────────────────────────────────────────────────────────────────────────────
// Starter custom blueprint + presets
// ─────────────────────────────────────────────────────────────────────────────
const KAEferParts = [
  part('cockpit', 0, 0, 0), part('hull', 0, 0, -1), part('hull', 0, 0, 1), part('thruster', 0, 0, 2),
  part('hull', -1, 0, 1), part('wing', -2, 0, 1), part('hull', 1, 0, 1), part('wing', 2, 0, 1),
  part('fin', 0, 1, 1), part('core', 0, -1, 1), part('laser', -1, -1, 1), part('laser', 1, -1, 1),
];

export const DEFAULT_CUSTOM_BLUEPRINT = {
  name: 'Mein Wunderwerk',
  palette: 'lime',
  parts: clone(KAEferParts),
};

const ROVER_PARTS = [
  part('cockpit', 0, 0, 0), part('frame', 0, 0, -1), part('frame', 0, 0, 1),
  part('frame', -1, 0, 0), part('frame', 1, 0, 0),
  part('frame', -1, 0, -1), part('frame', 1, 0, -1), part('frame', -1, 0, 1), part('frame', 1, 0, 1),
  part('hull', 0, 1, -1), part('glass', 0, 1, 0), part('hull', 0, 1, 1),
  part('battery', 0, -1, 0), part('hover', 0, -1, 1), part('neon', 0, 1, 2),
  part('wheel', -2, 0, -1), part('wheel', 2, 0, -1), part('wheel', -2, 0, 1), part('wheel', 2, 0, 1),
];

export const DEFAULT_ROVER_BLUEPRINT = {
  name: 'Wüstenfloh',
  palette: 'solar',
  kind: 'rover',
  parts: clone(ROVER_PARTS),
};

// ─────────────────────────────────────────────────────────────────────────────
// Fertige Gefährte für den Builder-Schnellstart („für Faule“)
// ─────────────────────────────────────────────────────────────────────────────
// Komet-1: voll bewaffneter Allrounder (4 Laser, 2 Donner-Kanonen, 2 Raketen-Werfer,
// 4 Schild-Generatoren, Reparatur-Droide, 2 Düsen + Akku). Alle Teile docken am Rumpf an.
const READY_SHIP_PARTS = [
  part('cockpit', 0, 0, 0), part('hull', 0, 0, -1), part('hull', 0, 0, -2), part('armor', 0, 0, -3),
  part('core', 0, 0, 1), part('thruster', 0, 0, 2), part('boost', 0, 0, 3),
  part('shield', 0, 1, 0), part('fin', 0, 1, 1), part('delta', 0, 1, 2),
  part('repair', 0, -1, 0), part('shield', 0, -1, 1), part('battery', 0, -1, 2),
  part('hull', -1, 0, 0), part('wing', -2, 0, 0), part('delta', -3, 0, 0),
  part('hull', -1, 0, 1), part('wing', -2, 0, 1), part('delta', -3, 0, 1),
  part('laser', -1, -1, 1), part('laser', -2, -1, 1),
  part('cannon', -1, 0, -1), part('missile', -2, 0, -1),
  part('neon', -2, 0, 2), part('shield', -1, 1, 1),
  part('hull', 1, 0, 0), part('wing', 2, 0, 0), part('delta', 3, 0, 0),
  part('hull', 1, 0, 1), part('wing', 2, 0, 1), part('delta', 3, 0, 1),
  part('laser', 1, -1, 1), part('laser', 2, -1, 1),
  part('cannon', 1, 0, -1), part('missile', 2, 0, -1),
  part('neon', 2, 0, 2), part('shield', 1, 1, 1),
];

export const READY_SHIP_BLUEPRINT = {
  name: 'Komet-1',
  palette: 'crimson',
  parts: clone(READY_SHIP_PARTS),
};

export const READY_ROVER_BLUEPRINT = {
  name: 'Wüstenfloh',
  palette: 'solar',
  parts: clone(ROVER_PARTS),
};

export const READY_PRESETS = [
  { kind: 'ship', icon: '🚀', title: 'Komet-1', sub: 'Fertigschiff · 8 Waffen', blueprint: READY_SHIP_BLUEPRINT },
  { kind: 'rover', icon: '🛞', title: 'Wüstenfloh', sub: 'Fertiger Rover · 4 Räder', blueprint: READY_ROVER_BLUEPRINT },
];

export const SHIP_PRESETS = [
  {
    id: 'kaefer',
    name: 'Käfer-1',
    className: 'Allrounder',
    desc: 'Der treue Käfer für alle Lebenslagen. Solide Hülle, zwei Laser und genug Schub für jedes Abenteuer.',
    cost: 0,
    palette: 'cyan',
    mods: {},
    parts: clone(KAEferParts),
  },
  {
    id: 'manta',
    name: 'Manta-X',
    className: 'Wendiger Jäger',
    desc: 'Breite Flügel, drei Düsen und ein Turbo. Fliegt sich wie ein Fisch im Wasser – nur schneller.',
    cost: 220,
    palette: 'magenta',
    mods: { speed: 2, handling: 0.06, hull: -10 },
    parts: [
      part('cockpit', 0, 0, 0), part('hull', 0, 0, -1), part('hull', 0, 0, -2),
      part('hull', 0, 0, 1), part('thruster', 0, 0, 2), part('boost', 0, 0, 3),
      part('core', 0, -1, 1), part('fin', 0, 1, 1),
      part('hull', -1, 0, 0), part('wing', -2, 0, 0), part('wing', -3, 0, 0),
      part('hull', -1, 0, 1), part('wing', -2, 0, 1), part('laser', -1, -1, 1),
      part('shield', -1, 1, 1), part('thruster', -1, 0, 2),
      part('hull', 1, 0, 0), part('wing', 2, 0, 0), part('wing', 3, 0, 0),
      part('hull', 1, 0, 1), part('wing', 2, 0, 1), part('laser', 1, -1, 1),
      part('shield', 1, 1, 1), part('thruster', 1, 0, 2),
    ],
  },
  {
    id: 'phantom',
    name: 'Phantom-7',
    className: 'Renn-Gleiter',
    desc: 'Ein pfeilschneller Flitzer mit Doppel-Turbo und langer Nase. Wenig Hülle, dafür kaum zu treffen.',
    cost: 360,
    palette: 'violet',
    mods: { speed: 10, handling: 0.1, hull: -20, firepower: -2 },
    parts: [
      part('cockpit', 0, 0, 0), part('hull', 0, 0, -1), part('hull', 0, 0, -2), part('armor', 0, 0, -3),
      part('hull', 0, 0, 1), part('boost', 0, 0, 2), part('boost', 0, 0, 3),
      part('fin', 0, 1, 1), part('fin', 0, 1, 2), part('core', 0, -1, 1), part('laser', 0, -1, 2),
      part('hull', -1, 0, 0), part('wing', -2, 0, 0), part('hull', -1, 0, 1),
      part('wing', -2, 0, 1), part('wing', -3, 0, 1), part('shield', -1, 1, 1),
      part('hull', 1, 0, 0), part('wing', 2, 0, 0), part('hull', 1, 0, 1),
      part('wing', 2, 0, 1), part('wing', 3, 0, 1), part('shield', 1, 1, 1),
    ],
  },
  {
    id: 'titan',
    name: 'Nova-Titan',
    className: 'Schwerer Kreuzer',
    desc: 'Ein fliegender Panzerschrank mit vier Laserkanonen. Träge, aber wenn er feuert, wird es laut.',
    cost: 520,
    palette: 'solar',
    mods: { hull: 45, firepower: 4, handling: -0.1, speed: -2 },
    parts: [
      part('cockpit', 0, 0, 0), part('armor', 0, 0, -1), part('hull', 0, 0, -2), part('armor', 0, 0, 1),
      part('core', 0, 1, 1), part('shield', 0, 2, 1), part('shield', 0, -1, 1),
      part('thruster', 0, 0, 2), part('boost', 0, 0, 3),
      part('hull', -1, 0, 0), part('hull', 1, 0, 0),
      part('armor', -1, 0, 1), part('armor', 1, 0, 1),
      part('thruster', -1, 0, 2), part('thruster', 1, 0, 2),
      part('wing', -2, 0, 1), part('wing', 2, 0, 1),
      part('armor', -2, 0, 0), part('armor', 2, 0, 0),
      part('laser', -2, 0, -1), part('laser', 2, 0, -1),
      part('laser', -1, -1, 1), part('laser', 1, -1, 1),
      part('fin', -1, 1, 1), part('fin', 1, 1, 1),
    ],
  },
];

const PRESET_MAP = Object.fromEntries(SHIP_PRESETS.map((s) => [s.id, s]));

export function getPreset(id) {
  return PRESET_MAP[id] || PRESET_MAP.kaefer;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────
export function blueprintToMap(blueprint) {
  const map = new Map();
  for (const p of blueprint?.parts || []) {
    if (BLOCKS[p.t]) map.set(cellKey(p.x, p.y, p.z), p);
  }
  return map;
}

const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Returns keys of parts that would no longer be connected to the cockpit. */
export function disconnectedParts(parts) {
  const map = new Map();
  for (const p of parts) map.set(cellKey(p.x, p.y, p.z), p);
  let cockpit = null;
  for (const p of parts) if (p.t === 'cockpit') { cockpit = p; break; }
  if (!cockpit) return parts.map((p) => cellKey(p.x, p.y, p.z));
  const seen = new Set([cellKey(cockpit.x, cockpit.y, cockpit.z)]);
  const queue = [cockpit];
  while (queue.length) {
    const cur = queue.pop();
    for (const [dx, dy, dz] of NEIGHBORS) {
      const k = cellKey(cur.x + dx, cur.y + dy, cur.z + dz);
      if (map.has(k) && !seen.has(k)) {
        seen.add(k);
        queue.push(map.get(k));
      }
    }
  }
  return parts.filter((p) => !seen.has(cellKey(p.x, p.y, p.z))).map((p) => cellKey(p.x, p.y, p.z));
}

export function validateBlueprint(blueprint, kind = 'ship') {
  const parts = blueprint?.parts || [];
  const isRover = kind === 'rover';
  if (!parts.length) return { valid: false, error: isRover ? 'Das Fahrzeug braucht ein Cockpit.' : 'Das Schiff braucht ein Cockpit.' };
  if (parts.length > GRID_BOUNDS.maxParts) return { valid: false, error: `Maximal ${GRID_BOUNDS.maxParts} Blöcke pro ${isRover ? 'Fahrzeug' : 'Schiff'}.` };
  const occupied = new Set();
  let cockpits = 0;
  const counts = {};
  for (const p of parts) {
    if (!BLOCKS[p.t]) return { valid: false, error: 'Unbekannter Block.' };
    const k = cellKey(p.x, p.y, p.z);
    if (occupied.has(k)) return { valid: false, error: 'Zwei Blöcke belegen denselben Platz.' };
    if (!inBounds(p.x, p.y, p.z)) return { valid: false, error: 'Block liegt außerhalb des Baubereichs.' };
    occupied.add(k);
    counts[p.t] = (counts[p.t] || 0) + 1;
    if (p.t === 'cockpit') cockpits++;
  }
  if (cockpits !== 1) return { valid: false, error: 'Es muss genau ein Cockpit geben.' };
  const disconnected = disconnectedParts(parts);
  if (disconnected.length) return { valid: false, error: 'Alle Blöcke müssen mit dem Cockpit verbunden sein.' };
  if (isRover && (counts.wheel || 0) < 2) return { valid: false, error: 'Ein Fahrzeug braucht mindestens 2 Räder.' };
  return { valid: true, error: null, counts };
}

/** Checks whether removing the part at (x,y,z) keeps the ship valid. */
export function canRemovePart(blueprint, x, y, z) {
  const target = blueprintToMap(blueprint).get(cellKey(x, y, z));
  if (!target) return { ok: false, reason: 'Hier ist kein Block.' };
  if (target.t === 'cockpit') return { ok: false, reason: 'Das Cockpit kann nicht entfernt werden.' };
  const remaining = blueprint.parts.filter((p) => !(p.x === x && p.y === y && p.z === z));
  if (disconnectedParts(remaining).length) {
    return { ok: false, reason: 'Diesen Block brauchst du noch als Verbindung!' };
  }
  return { ok: true, reason: null };
}

export function canPlacePart(blueprint, x, y, z, type) {
  if (!BLOCKS[type]) return { ok: false, reason: 'Unbekannter Block.' };
  if (blueprint.parts.length >= GRID_BOUNDS.maxParts) return { ok: false, reason: `Maximal ${GRID_BOUNDS.maxParts} Blöcke!` };
  if (!inBounds(x, y, z)) return { ok: false, reason: 'Außerhalb des Baubereichs.' };
  const map = blueprintToMap(blueprint);
  if (map.has(cellKey(x, y, z))) return { ok: false, reason: 'Platz ist bereits belegt.' };
  if (type === 'cockpit') return { ok: false, reason: 'Nur ein Cockpit pro Schiff.' };
  let adjacent = false;
  for (const [dx, dy, dz] of NEIGHBORS) {
    if (map.has(cellKey(x + dx, y + dy, z + dz))) { adjacent = true; break; }
  }
  if (!adjacent) return { ok: false, reason: 'Blöcke müssen aneinander andocken.' };
  return { ok: true, reason: null };
}

// ─────────────────────────────────────────────────────────────────────────────
// Stats
// ─────────────────────────────────────────────────────────────────────────────
function sumBlockStats(blueprint) {
  const total = { hull: 0, speed: 0, handling: 0, fire: 0, thrust: 0, mass: 0, shield: 0, repair: 0, boost: 0, neon: 0, wheels: 0, parts: 0 };
  for (const p of blueprint?.parts || []) {
    const s = BLOCKS[p.t]?.stats || {};
    total.hull += s.hull || 0; total.speed += s.speed || 0; total.handling += s.handling || 0;
    total.fire += s.fire || 0; total.thrust += s.thrust || 0; total.mass += s.mass || 0;
    total.shield += s.shield || 0; total.repair += s.repair || 0; total.boost += s.boost || 0;
    total.neon += s.neon || 0;
    if (p.t === 'wheel') total.wheels++;
    total.parts++;
  }
  return total;
}

export function computeStats(blueprint, mods = {}) {
  const t = sumBlockStats(blueprint);
  const cockpit = blueprint?.parts?.some((p) => p.t === 'cockpit') ? 0 : -25;
  const finalSpeed = Math.round(clamp(40 + t.speed * 0.62 + (mods.speed || 0), 34, 92));
  const finalHandling = Number(clamp(1 + t.handling * 0.022, 0.7, 1.65).toFixed(2)) + (mods.handling || 0);
  const finalFire = Math.round(clamp(10 + t.fire + (mods.firepower || 0), 8, 38));
  const finalHull = Math.max(60, Math.round(70 + t.hull + cockpit + (mods.hull || 0)));
  const finalThrust = Math.round(18 + t.thrust + t.speed * 0.25);
  return {
    maxHp: finalHull,
    speed: finalSpeed,
    handling: Number(clamp(finalHandling, 0.65, 1.8).toFixed(2)),
    firepower: finalFire,
    thrust: finalThrust,
    mass: 4 + t.mass,
    boltDamage: Math.max(5, Math.round(finalFire * 0.55)),
    cooldown: Math.max(0.16, 0.34 - finalFire * 0.004),
    shield: Math.round(clamp(t.shield * 1.25, 0, 60)),
    repair: Math.round(t.repair * 0.6 * 10) / 10,
    maxBoost: Math.round(clamp(40 + t.boost, 40, 140)),
    neon: t.neon,
    parts: t.parts,
  };
}

/** Rover statistics: lower speeds, wheel grip instead of thrust. */
export function computeRoverStats(blueprint, mods = {}) {
  const t = sumBlockStats(blueprint);
  const cockpit = blueprint?.parts?.some((p) => p.t === 'cockpit') ? 0 : -25;
  const wheels = t.wheels;
  const finalSpeed = Math.round(clamp(18 + t.speed * 0.28 + t.thrust * 0.12 + (mods.speed || 0), 16, 36));
  const finalHandling = Number(clamp(1 + t.handling * 0.03, 0.8, 1.65).toFixed(2));
  const finalHull = Math.max(80, Math.round(90 + t.hull * 0.6 + cockpit + (mods.hull || 0)));
  const accel = Math.round(clamp(9 + t.thrust * 0.22 + t.speed * 0.1, 9, 26));
  const grip = Number(clamp(0.52 + wheels * 0.085, 0.52, 1).toFixed(2));
  return {
    maxHp: finalHull,
    speed: finalSpeed,
    handling: finalHandling,
    wheels,
    accel,
    grip,
    mass: 4 + t.mass,
    shield: Math.round(clamp(t.shield * 1.25, 0, 60)),
    repair: Math.round(t.repair * 0.6 * 10) / 10,
    maxBoost: Math.round(clamp(40 + t.boost, 40, 140)),
    firepower: 0,
    thrust: 0,
    boltDamage: 0,
    cooldown: 1,
    neon: t.neon,
    parts: t.parts,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Resolve a ship loadout from save/preset/network data
// ─────────────────────────────────────────────────────────────────────────────
export function getPresetBlueprint(presetId) {
  const preset = getPreset(presetId);
  return {
    name: preset.name,
    palette: preset.palette,
    parts: clone(preset.parts),
    mods: preset.mods,
    className: preset.className,
    presetId: preset.id,
  };
}

export function makeCustomBlueprint(bp) {
  const palette = SHIP_PALETTES[bp?.palette] ? bp.palette : 'lime';
  const rawParts = Array.isArray(bp?.parts) && bp.parts.length ? bp.parts : DEFAULT_CUSTOM_BLUEPRINT.parts;
  return {
    name: 'Eigenbau',
    palette,
    parts: clone(rawParts).slice(0, GRID_BOUNDS.maxParts),
    mods: {},
    className: 'Eigenbau',
    presetId: null,
  };
}

export function resolveRoverLoadout(customBlueprint) {
  const bp = {
    name: (customBlueprint?.name || DEFAULT_ROVER_BLUEPRINT.name).slice(0, 18),
    palette: SHIP_PALETTES[customBlueprint?.palette] ? customBlueprint.palette : DEFAULT_ROVER_BLUEPRINT.palette,
    parts: clone(customBlueprint?.parts?.length ? customBlueprint.parts : DEFAULT_ROVER_BLUEPRINT.parts),
    kind: 'rover',
    mods: {},
    className: 'Eigenbau-Fahrzeug',
    presetId: null,
  };
  if (!validateBlueprint(bp, 'rover').valid) {
    bp.parts = clone(DEFAULT_ROVER_BLUEPRINT.parts);
    bp.name = DEFAULT_ROVER_BLUEPRINT.name;
  }
  bp.stats = computeRoverStats(bp, {});
  return bp;
}

export function resolveShipLoadout(shipType, customBlueprint) {
  if (shipType === 'custom') {
    const bp = makeCustomBlueprint(customBlueprint);
    const check = validateBlueprint(bp);
    if (!check.valid) {
      const fallback = getPresetBlueprint('kaefer');
      fallback.stats = computeStats(fallback, fallback.mods);
      return fallback;
    }
    bp.stats = computeStats(bp, {});
    return bp;
  }
  const bp = getPresetBlueprint(shipType);
  bp.stats = computeStats(bp, bp.mods);
  return bp;
}

/** Compact form for network transfer. */
export function compactBlueprint(bp) {
  if (!bp) return null;
  return {
    p: bp.palette || 'cyan',
    b: (bp.parts || []).map((q) => [q.t, q.x, q.y, q.z, q.r || 0]),
  };
}

export function expandBlueprint(compact) {
  if (!compact || !Array.isArray(compact.b)) return null;
  return {
    palette: SHIP_PALETTES[compact.p] ? compact.p : 'cyan',
    parts: compact.b.slice(0, GRID_BOUNDS.maxParts)
      .filter((a) => Array.isArray(a) && a.length >= 4)
      .map((a) => ({ t: String(a[0]), x: a[1] | 0, y: a[2] | 0, z: a[3] | 0, r: a[4] | 0 })),
  };
}

export function getShipColorCss(paletteId) {
  return (SHIP_PALETTES[paletteId] || SHIP_PALETTES.cyan).css;
}

export function shipLoadoutFromNetwork(shipType, compact, rover = false) {
  if (shipType === 'custom' && compact) {
    const expanded = expandBlueprint(compact);
    if (rover && expanded && validateBlueprint(expanded, 'rover').valid) {
      const bp = makeCustomBlueprint(expanded);
      bp.kind = 'rover';
      bp.stats = computeRoverStats(bp, {});
      return bp;
    }
    if (!rover && expanded && validateBlueprint(expanded).valid) {
      const bp = makeCustomBlueprint(expanded);
      bp.stats = computeStats(bp, {});
      return bp;
    }
  }
  if (rover) return resolveRoverLoadout(null);
  return resolveShipLoadout(shipType);
}
