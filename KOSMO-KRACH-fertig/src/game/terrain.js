import * as THREE from 'three';
import { createNoise2D, fbm, ridged, smoothstep, clamp, lerp, makeRng } from './utils.js';
import { getDetailTexture } from './textures.js';

export const PLANET_RADIUS = 92;
export const BASE_RADIUS = 40.5;
export const TERRAIN_SIZE = 264;

export const OUTPOST_SITE = {
  lumen: { x: -15, z: 22, r: 11 },
  ignis: { x: -16, z: 21, r: 11 },
  cryon: { x: -15, z: 22, r: 11 },
  morvex: { x: 15, z: 25, r: 10 },
  ferro: { x: -15, z: 22, r: 11 },
  thalassa: { x: -15, z: 22, r: 11 },
  nyx: { x: -15, z: 22, r: 11 },
};

export const LANDING_SITE = { x: 0, z: 36, r: 12 };

export const LAVA_POOLS = [
  { x: -29, z: 2, r: 10.5 },
  { x: 25, z: -13, r: 9.5 },
  { x: -3, z: -31, r: 8.5 },
];

export const ICE_LAKES = [
  { x: -30, z: 1, r: 11.5 },
  { x: 23, z: -17, r: 10.5 },
  { x: 8, z: -41, r: 9.5 },
];

export const FORTRESS_SITE = { x: 0, z: -45, r: 27 };
export const SCRAP_SITE = { x: 16, z: -22, r: 11 };
export const CRYSTAL_SITE = { x: 14, z: -22, r: 11 };

// Thalassa: shallow lagoon basins + water surface height
export const WATER_POOLS = [
  { x: -30, z: -2, r: 10 },
  { x: 28, z: -14, r: 9 },
  { x: 4, z: -34, r: 9 },
];
export const WATER_LEVEL = -0.85;

const noises = {
  lumen: createNoise2D(101),
  ignis: createNoise2D(202),
  cryon: createNoise2D(303),
  morvex: createNoise2D(404),
  ferro: createNoise2D(505),
  thalassa: createNoise2D(606),
  nyx: createNoise2D(707),
};

function flattenTo(h, x, z, cx, cz, r, target) {
  const d = Math.hypot(x - cx, z - cz);
  const t = 1 - smoothstep(r * 0.5, r, d);
  return lerp(h, target, t);
}

function edgeWall(h, x, z, noise, strength = 1) {
  const r = Math.hypot(x, z);
  if (r <= 82) return h;
  const t = smoothstep(82, 124, r);
  const n = ridged(noise, x * 0.045 + 3, z * 0.045 - 7, 4);
  const n2 = fbm(noise, x * 0.02 - 8, z * 0.02 + 2, 3);
  return h + t * (14 + 24 * n + 8 * n2) * strength + Math.max(0, r - 100) * 0.14;
}

function rawLumen(x, z) {
  const n = noises.lumen;
  let h = 2.7 * fbm(n, x * 0.032, z * 0.032, 4) + 1.35 * fbm(n, x * 0.085 + 10, z * 0.085 - 4, 3);
  h += Math.sin(x * 0.055 + z * 0.04) * 0.7 + 0.9 * Math.sin(x * 0.021 - z * 0.027 + 1.2);
  // crater-like valley in the center for the old ruins
  const dc = Math.hypot(x - 4, z + 4);
  h -= 1.1 * (1 - smoothstep(3, 16, dc));
  return h;
}

function rawIgnis(x, z) {
  const n = noises.ignis;
  const ridge = ridged(n, x * 0.042 + 5, z * 0.042 - 3, 4);
  let h = 2.4 * fbm(n, x * 0.03, z * 0.03, 4) + 3.4 * (ridge - 0.52) + 0.8 * fbm(n, x * 0.11, z * 0.11 + 20, 2);
  return h;
}

function rawCryon(x, z) {
  const n = noises.cryon;
  let h = 2.1 * fbm(n, x * 0.028, z * 0.028, 4) + 2.3 * fbm(n, x * 0.06 + 8, z * 0.06 + 2, 3);
  h += 0.7 * Math.sin(x * 0.05 + z * 0.03) + 0.5 * Math.cos(z * 0.07 - x * 0.025);
  return h;
}

function rawMorvex(x, z) {
  const n = noises.morvex;
  const ridge = ridged(n, x * 0.05 + 4, z * 0.05 + 9, 4);
  let h = 2.3 * fbm(n, x * 0.032, z * 0.032, 4) + 3.6 * (ridge - 0.5) + 0.7 * fbm(n, x * 0.12 - 5, z * 0.12 + 3, 2);
  return h;
}

function rawFerro(x, z) {
  const n = noises.ferro;
  let h = 2.0 * fbm(n, x * 0.03, z * 0.03, 4) + 1.7 * fbm(n, x * 0.075 + 6, z * 0.075 - 2, 3);
  h += 0.85 * Math.sin(x * 0.05 + z * 0.035) + 0.6 * Math.cos(z * 0.06 - x * 0.02 + 0.8);
  // long dune ridges
  const dune = Math.sin(x * 0.045 - z * 0.02 + fbm(n, x * 0.02 + 3, z * 0.02, 2) * 2.2);
  h += 0.55 * dune;
  return h;
}

function rawThalassa(x, z) {
  const n = noises.thalassa;
  let h = 2.05 + 1.15 * fbm(n, x * 0.034, z * 0.034, 4) + 0.55 * fbm(n, x * 0.08 + 9, z * 0.08 - 3, 3);
  h += 0.32 * Math.sin(x * 0.05 - z * 0.032) + 0.22 * Math.cos(z * 0.06 + x * 0.025);
  return h;
}

function rawNyx(x, z) {
  const n = noises.nyx;
  const ridge = ridged(n, x * 0.055 + 7, z * 0.055 - 2, 4);
  let h = 1.7 * fbm(n, x * 0.03, z * 0.03, 4) + 2.7 * (ridge - 0.5) + 0.5 * fbm(n, x * 0.11 + 4, z * 0.11 + 8, 2);
  return h;
}

function computeHeightRaw(id, x, z) {
  switch (id) {
    case 'lumen': {
      let h = rawLumen(x, z);
      const spawnH = rawLumen(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.lumen;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawLumen(o.x, o.z));
      const ruin = { x: 16, z: -18, r: 12 };
      h = flattenTo(h, x, z, ruin.x, ruin.z, ruin.r, rawLumen(ruin.x, ruin.z) - 0.3);
      return edgeWall(h, x, z, noises.lumen);
    }
    case 'ignis': {
      let h = rawIgnis(x, z);
      const spawnH = rawIgnis(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.ignis;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawIgnis(o.x, o.z));
      const forge = { x: 18, z: -20, r: 10 };
      h = flattenTo(h, x, z, forge.x, forge.z, forge.r, rawIgnis(forge.x, forge.z) - 0.2);
      // carve lava basins
      for (const p of LAVA_POOLS) {
        const d = Math.hypot(x - p.x, z - p.z);
        const carve = 1 - smoothstep(p.r * 0.25, p.r * 1.04, d);
        h -= carve * 1.65;
        const rim = Math.exp(-Math.pow((d - p.r * 1.05) / (p.r * 0.16), 2));
        h += rim * 0.55;
      }
      return edgeWall(h, x, z, noises.ignis);
    }
    case 'cryon': {
      let h = rawCryon(x, z);
      const spawnH = rawCryon(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.cryon;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawCryon(o.x, o.z));
      const wreck = { x: 24, z: -16, r: 10 };
      h = flattenTo(h, x, z, wreck.x, wreck.z, wreck.r, rawCryon(wreck.x, wreck.z));
      for (const p of ICE_LAKES) {
        const d = Math.hypot(x - p.x, z - p.z);
        const carve = 1 - smoothstep(p.r * 0.3, p.r * 1.05, d);
        h -= carve * 1.15;
      }
      return edgeWall(h, x, z, noises.cryon);
    }
    case 'morvex': {
      let h = rawMorvex(x, z);
      const spawnH = rawMorvex(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.morvex;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawMorvex(o.x, o.z));
      // fortress plateau
      h = flattenTo(h, x, z, FORTRESS_SITE.x, FORTRESS_SITE.z, FORTRESS_SITE.r, rawMorvex(FORTRESS_SITE.x, FORTRESS_SITE.z));
      // glowing ground fissures as gentle canyons
      const n = noises.morvex;
      const fissure = Math.abs(fbm(n, x * 0.05 + 11, z * 0.05 - 3, 3));
      h -= (1 - smoothstep(0.0, 0.035, fissure)) * 0.9;
      return edgeWall(h, x, z, noises.morvex, 1.15);
    }
    case 'ferro': {
      let h = rawFerro(x, z);
      const spawnH = rawFerro(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.ferro;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawFerro(o.x, o.z));
      h = flattenTo(h, x, z, SCRAP_SITE.x, SCRAP_SITE.z, SCRAP_SITE.r, rawFerro(SCRAP_SITE.x, SCRAP_SITE.z) - 0.25);
      return edgeWall(h, x, z, noises.ferro, 1.05);
    }
    case 'thalassa': {
      let h = rawThalassa(x, z);
      const spawnH = rawThalassa(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.thalassa;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawThalassa(o.x, o.z));
      for (const p of WATER_POOLS) {
        const d = Math.hypot(x - p.x, z - p.z);
        const carve = 1 - smoothstep(p.r * 0.3, p.r * 1.06, d);
        h -= carve * 2.4;
        const rim = Math.exp(-Math.pow((d - p.r * 1.08) / (p.r * 0.2), 2));
        h += rim * 0.28;
      }
      // gently sink the outer rim into the sea
      const r = Math.hypot(x, z);
      h = lerp(h, -1.8, smoothstep(86, 118, r));
      return h;
    }
    case 'nyx': {
      let h = rawNyx(x, z);
      const spawnH = rawNyx(LANDING_SITE.x, LANDING_SITE.z);
      h = flattenTo(h, x, z, LANDING_SITE.x, LANDING_SITE.z, LANDING_SITE.r, spawnH);
      const o = OUTPOST_SITE.nyx;
      h = flattenTo(h, x, z, o.x, o.z, o.r, rawNyx(o.x, o.z));
      h = flattenTo(h, x, z, CRYSTAL_SITE.x, CRYSTAL_SITE.z, CRYSTAL_SITE.r, rawNyx(CRYSTAL_SITE.x, CRYSTAL_SITE.z) - 0.3);
      return edgeWall(h, x, z, noises.nyx, 1.1);
    }
    default:
      return 0;
  }
}

// Lake levels (the lava / frozen surfaces sit slightly above the basin floor)
const lakeLevels = { ignis: [], cryon: [] };
if (LAVA_POOLS) {
  for (const p of LAVA_POOLS) lakeLevels.ignis.push(rawIgnis(p.x, p.z) - 0.55);
  for (const p of ICE_LAKES) lakeLevels.cryon.push(rawCryon(p.x, p.z) - 0.34);
}

/** World height at a given XZ coordinate. */
export function getTerrainHeight(worldId, x, z) {
  if (worldId === 'basis') return 0;
  return computeHeightRaw(worldId, x, z);
}

/** Returns the surface kind under the given position. */
export function getSurfaceType(worldId, x, z, y) {
  if (worldId === 'cryon') {
    for (let i = 0; i < ICE_LAKES.length; i++) {
      const p = ICE_LAKES[i];
      if (Math.hypot(x - p.x, z - p.z) < p.r * 0.93 && Math.abs(y - lakeLevels.cryon[i]) < 0.9) return 'ice';
    }
  }
  return 'ground';
}

/** Returns hazard info if the point is inside a lava pool. */
export function getHazardAt(worldId, x, z, y) {
  if (worldId === 'ignis') {
    for (let i = 0; i < LAVA_POOLS.length; i++) {
      const p = LAVA_POOLS[i];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r * 0.92 && y < lakeLevels.ignis[i] + 1.2) {
        return { type: 'lava', amount: 14 };
      }
    }
  }
  return null;
}

export function getLakeSurfaces(worldId) {
  if (worldId === 'ignis') return LAVA_POOLS.map((p, i) => ({ ...p, y: lakeLevels.ignis[i] }));
  if (worldId === 'cryon') return ICE_LAKES.map((p, i) => ({ ...p, y: lakeLevels.cryon[i] }));
  return [];
}

/** Clamp a position to the playable radius of a world. Returns {x,z,clamped}. */
export function clampToWorld(worldId, pos) {
  const R = worldId === 'basis' ? BASE_RADIUS : PLANET_RADIUS;
  const d = Math.hypot(pos.x, pos.z);
  if (d > R) {
    const s = R / d;
    pos.x *= s; pos.z *= s;
    return true;
  }
  return false;
}

/** Builds the high-detail terrain mesh for a planet world. */
export function buildTerrainMesh(worldId, renderer) {
  const seg = worldId === 'morvex' ? 150 : 140;
  const size = TERRAIN_SIZE;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const n = noises[worldId];
  const c = new THREE.Color();
  const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color(), tmp = new THREE.Color();

  // Palette setup per world
  const palettes = {
    lumen: { low: '#10382f', mid: '#1d6b4a', high: '#44a85d', peak: '#7bd46b', rock: '#2a4a45', accent: '#21c79a' },
    ignis: { low: '#1e1414', mid: '#3a2220', high: '#633528', peak: '#7c4430', rock: '#2e2a2f', accent: '#ff7a2f' },
    cryon: { low: '#6f9dc4', mid: '#a8cfe8', high: '#d9edf8', peak: '#fbfdff', rock: '#58718f', accent: '#9fe6ff' },
    morvex: { low: '#140a21', mid: '#27123a', high: '#44205a', peak: '#642c68', rock: '#1d1130', accent: '#ff3d81' },
    ferro: { low: '#5a2c1c', mid: '#8f4a26', high: '#c4773a', peak: '#e6a45c', rock: '#4a2a22', accent: '#ffb347' },
    thalassa: { low: '#c9b98a', mid: '#3f9c7c', high: '#5fc07a', peak: '#9fe08a', rock: '#4e6a66', accent: '#3fe0ff' },
    nyx: { low: '#0a1230', mid: '#172456', high: '#2a3a82', peak: '#4656b8', rock: '#111838', accent: '#8a6bff' },
  };
  const pal = palettes[worldId];

  const heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = getTerrainHeight(worldId, x, z);
    heights[i] = h;
    pos.setY(i, h);
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = heights[i];
    // approximate slope from finite differences
    const hx = getTerrainHeight(worldId, x + 0.9, z);
    const hz = getTerrainHeight(worldId, x, z + 0.9);
    const slope = Math.hypot(hx - y, hz - y) / 0.9;
    const r = Math.hypot(x, z);
    const n1 = fbm(n, x * 0.07 + 50, z * 0.07 - 20, 3);
    const n2 = fbm(n, x * 0.2 - 10, z * 0.2 + 30, 2);

    if (worldId === 'lumen') {
      const t = smoothstep(-3.5, 5.5, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.55, t)).lerp(cC, smoothstep(0.5, 1, t));
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.15, 0.6, n1 + 0.15) * 0.22 * (1 - smoothstep(0.15, 0.5, slope)));
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.5, 0.95, n2) * 0.25 * (0.4 + t * 0.6));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.45, 1.2, slope) * 0.65);
      if (r > 90) c.lerp(tmp.set('#183a38'), smoothstep(90, 112, r) * 0.45);
    } else if (worldId === 'ignis') {
      const t = smoothstep(-2.5, 5, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.5, t)).lerp(cC, smoothstep(0.45, 1, t));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.55, 1.3, slope) * 0.6);
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.55, 0.85, n1 + 0.2) * 0.16 * (1 - smoothstep(0.2, 0.5, slope)));
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.4, 0.9, n2) * 0.18);
      // glow tint near lava pools
      for (const p of LAVA_POOLS) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r * 1.5) {
          c.lerp(tmp.set('#ff8a3d'), (1 - smoothstep(p.r * 0.85, p.r * 1.55, d)) * 0.55);
        }
      }
    } else if (worldId === 'cryon') {
      const t = smoothstep(-2.5, 5, y);
      cA.set(pal.mid); cB.set(pal.high); cC.set(pal.peak);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.6, t)).lerp(cC, smoothstep(0.5, 1, t));
      tmp.set(pal.low); c.lerp(tmp, smoothstep(0.35, 1.0, slope) * 0.55);
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.85, 1.6, slope) * 0.6);
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.35, 0.8, n1 + 0.25) * 0.13);
      // blue tint near lakes
      for (const p of ICE_LAKES) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r * 1.4) c.lerp(tmp.set('#7cc7ee'), (1 - smoothstep(p.r * 0.8, p.r * 1.45, d)) * 0.35);
      }
      if (r > 88) c.lerp(tmp.set('#9ec7e6'), smoothstep(88, 112, r) * 0.3);
    } else if (worldId === 'ferro') {
      const t = smoothstep(-2, 6, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.55, t)).lerp(cC, smoothstep(0.5, 1, t));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.5, 1.25, slope) * 0.55);
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.35, 0.75, n1 + 0.15) * 0.18 * (1 - smoothstep(0.2, 0.5, slope)));
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.45, 0.95, n2) * 0.22);
      // pale playa around the scrap field
      const d = Math.hypot(x - SCRAP_SITE.x, z - SCRAP_SITE.z);
      if (d < 16) c.lerp(tmp.set('#b8a08a'), (1 - smoothstep(8, 16, d)) * 0.3);
    } else if (worldId === 'thalassa') {
      const t = smoothstep(-0.6, 4.2, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.35, t)).lerp(cC, smoothstep(0.35, 1, t));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.5, 1.3, slope) * 0.5);
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.45, 0.95, n2) * 0.22);
      // turquoise sand around lagoons and coast
      for (const p of WATER_POOLS) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r * 1.7) c.lerp(tmp.set('#7fd8c8'), (1 - smoothstep(p.r * 0.85, p.r * 1.7, d)) * 0.45);
      }
      const rr = Math.hypot(x, z);
      if (rr > 80) c.lerp(tmp.set('#8fd0c0'), smoothstep(80, 96, rr) * 0.4);
    } else if (worldId === 'nyx') {
      const t = smoothstep(-2, 6, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.55, t)).lerp(cC, smoothstep(0.5, 1, t));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.5, 1.3, slope) * 0.55);
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.3, 0.7, n1 + 0.2) * 0.22 * (1 - smoothstep(0.25, 0.6, slope)));
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.45, 0.95, n2) * 0.24);
      const d = Math.hypot(x - CRYSTAL_SITE.x, z - CRYSTAL_SITE.z);
      if (d < CRYSTAL_SITE.r * 1.5) c.lerp(tmp.set('#5c4ad8'), (1 - smoothstep(CRYSTAL_SITE.r * 0.8, CRYSTAL_SITE.r * 1.5, d)) * 0.4);
    } else {
      const t = smoothstep(-2.5, 5.5, y);
      cA.set(pal.low); cB.set(pal.mid); cC.set(pal.high);
      c.copy(cA).lerp(cB, smoothstep(0.0, 0.55, t)).lerp(cC, smoothstep(0.5, 1, t));
      tmp.set(pal.rock); c.lerp(tmp, smoothstep(0.55, 1.3, slope) * 0.55);
      tmp.set(pal.accent); c.lerp(tmp, smoothstep(0.32, 0.62, n1 + 0.12) * 0.2 * (1 - smoothstep(0.25, 0.6, slope)));
      tmp.set(pal.peak); c.lerp(tmp, smoothstep(0.45, 0.95, n2) * 0.22);
    }
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detail = getDetailTexture();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: detail,
    roughness: worldId === 'cryon' ? 0.84 : worldId === 'ignis' ? 0.9 : worldId === 'thalassa' ? 0.88 : 0.94,
    metalness: worldId === 'cryon' || worldId === 'nyx' ? 0.08 : 0.03,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = `terrain-${worldId}`;
  if (renderer) {
    detail.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  return mesh;
}

/** Deterministic scatter helper that avoids lakes, camps and spawn areas. */
export function scatterPoints(worldId, { seed = 1, count = 100, minR = 10, maxR = 88, avoid = [], minDist = 4 } = {}) {
  const rng = makeRng(seed);
  const points = [];
  const avoidList = [
    { x: LANDING_SITE.x, z: LANDING_SITE.z, r: 13 },
    ...(OUTPOST_SITE[worldId] ? [{ ...OUTPOST_SITE[worldId], r: OUTPOST_SITE[worldId].r + 2 }] : []),
    ...avoid,
  ];
  if (worldId === 'ignis') for (const p of LAVA_POOLS) avoidList.push({ x: p.x, z: p.z, r: p.r * 1.08 });
  if (worldId === 'cryon') for (const p of ICE_LAKES) avoidList.push({ x: p.x, z: p.z, r: p.r * 1.05 });
  if (worldId === 'thalassa') for (const p of WATER_POOLS) avoidList.push({ x: p.x, z: p.z, r: p.r * 1.12 });
  let attempts = 0;
  while (points.length < count && attempts < count * 25) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (maxR * maxR - minR * minR) + minR * minR;
    const rr = Math.sqrt(r);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.hypot(x, z) > maxR) continue;
    let ok = true;
    for (const av of avoidList) if (Math.hypot(x - av.x, z - av.z) < av.r) { ok = false; break; }
    if (!ok) continue;
    for (const p of points) if (Math.hypot(x - p.x, z - p.z) < minDist) { ok = false; break; }
    if (!ok) continue;
    points.push({ x, z, y: getTerrainHeight(worldId, x, z), rng: rng(), rng2: rng() });
  }
  return points;
}
