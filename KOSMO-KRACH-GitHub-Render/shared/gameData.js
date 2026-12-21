// Shared game rules used by both the Node multiplayer server and the browser client.
// Keep this file free of browser or Node specific imports.

export const MAX_PLAYERS = 10;

export const WORLD_IDS = ['basis', 'lumen', 'ignis', 'cryon', 'morvex', 'ferro', 'thalassa', 'nyx'];

export const WORLD_NAMES = {
  // 'space' ist keine Oberflächenwelt (nicht in WORLD_IDS), aber ein gültiges Reiseziel des Clients.
  space: 'Weltraum',
  basis: 'Aurora-Hauptbasis',
  lumen: 'Lumen-9',
  ignis: 'Ignis Prime',
  cryon: 'Cryon-7',
  morvex: 'Morvex',
  ferro: 'Ferro-4',
  thalassa: 'Thalassa',
  nyx: 'Nyx',
};

export const SPAWN_POINTS = {
  basis: { x: 0, y: 0, z: 20, yaw: 0 },
  lumen: { x: 0, y: 6, z: 36, yaw: 0 },
  ignis: { x: 0, y: 6, z: 36, yaw: 0 },
  cryon: { x: 0, y: 6, z: 36, yaw: 0 },
  morvex: { x: 0, y: 6, z: 36, yaw: 0 },
  ferro: { x: 0, y: 6, z: 36, yaw: 0 },
  thalassa: { x: 0, y: 6, z: 36, yaw: 0 },
  nyx: { x: 0, y: 6, z: 36, yaw: 0 },
};

// Enemy squadrons orbit these anchor points. Positions come from the server so
// every player in a world sees and fights the same villains.
export const ENEMY_DEFS = {
  lumen: [
    { id: 'lumen_r1', name: 'Distel-Pirat', kind: 'raider', group: 'raider', hp: 120, cx: 0, cy: 21, cz: 2, r: 34, speed: 0.25, phase: 0.2, scale: 1.15 },
    { id: 'lumen_r2', name: 'Distel-Pirat', kind: 'raider', group: 'raider', hp: 120, cx: -8, cy: 25, cz: 8, r: 42, speed: -0.2, phase: 2.1, scale: 1.15 },
    { id: 'lumen_r3', name: 'Moor-Korsar', kind: 'raider', group: 'raider', hp: 140, cx: 14, cy: 23, cz: -10, r: 36, speed: 0.22, phase: 4.0, scale: 1.3 },
    { id: 'lumen_r4', name: 'Moor-Korsar', kind: 'raider', group: 'raider', hp: 140, cx: -18, cy: 27, cz: -14, r: 32, speed: -0.27, phase: 1.2, scale: 1.3 },
  ],
  ignis: [
    { id: 'ignis_r1', name: 'Schlacken-Pirat', kind: 'raider', group: 'raider', hp: 140, cx: 0, cy: 23, cz: 38, r: 38, speed: 0.22, phase: 0.7, scale: 1.2 },
    { id: 'ignis_r2', name: 'Schlacken-Pirat', kind: 'raider', group: 'raider', hp: 140, cx: 10, cy: 27, cz: 6, r: 44, speed: -0.19, phase: 2.8, scale: 1.2 },
    { id: 'ignis_r3', name: 'Glut-Korsar', kind: 'raider', group: 'raider', hp: 160, cx: -12, cy: 25, cz: -6, r: 34, speed: 0.25, phase: 4.4, scale: 1.35 },
    { id: 'ignis_r4', name: 'Glut-Korsar', kind: 'raider', group: 'raider', hp: 160, cx: 12, cy: 29, cz: -18, r: 30, speed: -0.23, phase: 1.9, scale: 1.35 },
  ],
  cryon: [
    { id: 'cryon_r1', name: 'Frost-Pirat', kind: 'raider', group: 'raider', hp: 125, cx: 0, cy: 22, cz: 36, r: 36, speed: 0.24, phase: 1.1, scale: 1.18 },
    { id: 'cryon_r2', name: 'Frost-Pirat', kind: 'raider', group: 'raider', hp: 125, cx: -14, cy: 26, cz: 4, r: 42, speed: -0.21, phase: 3.3, scale: 1.18 },
    { id: 'cryon_r3', name: 'Eis-Korsar', kind: 'raider', group: 'raider', hp: 150, cx: 16, cy: 24, cz: 36, r: 34, speed: 0.26, phase: 5.0, scale: 1.32 },
    { id: 'cryon_r4', name: 'Eis-Korsar', kind: 'raider', group: 'raider', hp: 150, cx: -6, cy: 28, cz: -22, r: 30, speed: -0.24, phase: 2.2, scale: 1.32 },
  ],
  morvex: [
    { id: 'morvex_d1', name: 'Wachdrohne Auge', kind: 'drone', group: 'drone', hp: 130, cx: 0, cy: 21, cz: 38, r: 30, speed: 0.3, phase: 0.3, scale: 1.25 },
    { id: 'morvex_d2', name: 'Wachdrohne Kralle', kind: 'drone', group: 'drone', hp: 130, cx: -16, cy: 22, cz: -4, r: 34, speed: -0.27, phase: 1.7, scale: 1.25 },
    { id: 'morvex_d3', name: 'Wachdrohne Zahn', kind: 'drone', group: 'drone', hp: 145, cx: 18, cy: 21, cz: 38, r: 32, speed: 0.29, phase: 3.0, scale: 1.35 },
    { id: 'morvex_d4', name: 'Wachdrohne Kralle', kind: 'drone', group: 'drone', hp: 130, cx: -10, cy: 25, cz: -26, r: 28, speed: 0.24, phase: 4.1, scale: 1.25 },
    { id: 'morvex_d5', name: 'Wachdrohne Zahn', kind: 'drone', group: 'drone', hp: 145, cx: 12, cy: 24, cz: -28, r: 26, speed: -0.31, phase: 5.3, scale: 1.35 },
    { id: 'morvex_boss', name: 'Lord Krawalls Flaggschiff', kind: 'boss', group: 'boss', hp: 1400, cx: 0, cy: 30, cz: 2, r: 26, speed: 0.15, phase: 2.5, scale: 2.4 },
  ],
  ferro: [
    { id: 'ferro_r1', name: 'Rost-Pirat', kind: 'raider', group: 'raider', hp: 135, cx: 0, cy: 20, cz: 34, r: 36, speed: 0.23, phase: 0.5, scale: 1.2 },
    { id: 'ferro_r2', name: 'Rost-Pirat', kind: 'raider', group: 'raider', hp: 135, cx: -16, cy: 22, cz: 8, r: 40, speed: -0.21, phase: 2.4, scale: 1.2 },
    { id: 'ferro_r3', name: 'Ketten-Korsar', kind: 'raider', group: 'raider', hp: 155, cx: 16, cy: 21, cz: -8, r: 34, speed: 0.26, phase: 4.2, scale: 1.34 },
    { id: 'ferro_r4', name: 'Ketten-Korsar', kind: 'raider', group: 'raider', hp: 155, cx: -8, cy: 24, cz: -24, r: 30, speed: -0.24, phase: 1.6, scale: 1.34 },
  ],
  thalassa: [
    { id: 'thalassa_r1', name: 'Wellen-Pirat', kind: 'raider', group: 'raider', hp: 140, cx: 0, cy: 21, cz: 36, r: 38, speed: 0.22, phase: 1.0, scale: 1.22 },
    { id: 'thalassa_r2', name: 'Wellen-Pirat', kind: 'raider', group: 'raider', hp: 140, cx: 18, cy: 24, cz: 4, r: 42, speed: -0.2, phase: 3.0, scale: 1.22 },
    { id: 'thalassa_r3', name: 'Sturm-Korsar', kind: 'raider', group: 'raider', hp: 160, cx: -16, cy: 25, cz: 10, r: 36, speed: 0.25, phase: 4.8, scale: 1.36 },
    { id: 'thalassa_r4', name: 'Sturm-Korsar', kind: 'raider', group: 'raider', hp: 160, cx: 6, cy: 27, cz: -26, r: 32, speed: -0.23, phase: 2.1, scale: 1.36 },
  ],
  nyx: [
    { id: 'nyx_r1', name: 'Schatten-Pirat', kind: 'raider', group: 'raider', hp: 150, cx: 0, cy: 22, cz: 34, r: 36, speed: 0.25, phase: 0.9, scale: 1.24 },
    { id: 'nyx_r2', name: 'Schatten-Pirat', kind: 'raider', group: 'raider', hp: 150, cx: -18, cy: 24, cz: 2, r: 40, speed: -0.22, phase: 2.7, scale: 1.24 },
    { id: 'nyx_r3', name: 'Kristall-Korsar', kind: 'raider', group: 'raider', hp: 170, cx: 18, cy: 25, cz: 30, r: 34, speed: 0.27, phase: 4.5, scale: 1.38 },
    { id: 'nyx_r4', name: 'Kristall-Korsar', kind: 'raider', group: 'raider', hp: 170, cx: -4, cy: 28, cz: -22, r: 30, speed: -0.26, phase: 1.9, scale: 1.38 },
  ],
};

export function publicEnemy(def) {
  return {
    id: def.id,
    world: def.world,
    name: def.name,
    kind: def.kind,
    group: def.group,
    maxHp: def.hp,
    hp: def.hp,
    alive: true,
    respawnAt: 0,
    x: def.cx + Math.cos(def.phase) * def.r,
    y: def.cy,
    z: def.cz + Math.sin(def.phase) * def.r,
    scale: def.scale,
  };
}
