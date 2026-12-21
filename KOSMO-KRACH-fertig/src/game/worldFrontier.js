import * as THREE from 'three';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, addScatter,
} from './worldCommon.js';
import {
  getTerrainHeight, OUTPOST_SITE, LANDING_SITE, WATER_POOLS, WATER_LEVEL, SCRAP_SITE, CRYSTAL_SITE, scatterPoints,
} from './terrain.js';
import { buildPlanetBase } from './planetCommon.js';
import { makeRng } from './utils.js';

// ═════════════════════════════════════════════════════════════════════════════
// Ferro-4 – Rostwüste mit Schrottfeld, Felsbögen und Staubstürmen
// ═════════════════════════════════════════════════════════════════════════════
const PALETTE_FERRO = { hull: 0x9a4a2a, accent: 0xffb347, glow: 0xffa24a, css: '#ff9a4a', crate: 0x7a8896 };

function buildScrapField(root, updates) {
  const rng = makeRng(5151);
  const sx = SCRAP_SITE.x, sz = SCRAP_SITE.z;
  const sy = getTerrainHeight('ferro', sx, sz);
  const g = new THREE.Group();
  g.position.set(sx, sy, sz);
  root.add(g);

  const rust = M(0x8a4426, { roughness: 0.78, metalness: 0.42 });
  const rustDark = M(0x4c2a20, { roughness: 0.85, metalness: 0.35 });
  const plate = M(0xb56a3c, { roughness: 0.62, metalness: 0.5, flatShading: true });
  const steel = M(0x6d7b8c, { roughness: 0.4, metalness: 0.8 });
  const glow = GLOW(0xffb347, 2.1);

  // Half-buried freighter hull
  const hull = sphere(g, 1, rustDark, -2.2, 1.0, 1.6, 16);
  hull.scale.set(6.2, 2.0, 3.4);
  hull.rotation.set(0.18, 0.5, -0.22);
  box(g, 6.4, 0.5, 2.4, rust, -2.0, 2.3, 1.4, true).rotation.set(0.05, 0.5, -0.22);
  for (let i = 0; i < 4; i++) {
    const z = 0.2 + i * 0.85;
    box(g, 0.16, 1.1, 0.9, glow, -1.2 + i * 0.5, 2.1, z, false, false).rotation.y = 0.5;
  }
  // broken engine bells
  for (const [x, z] of [[3.4, -1.2], [4.2, 0.4]]) {
    const bell = addMesh(g, new THREE.ConeGeometry(0.85, 1.8, 14, 1, true), rust, x, 1.05, z);
    bell.rotation.z = 0.9;
    torus(g, 0.85, 0.08, glow, x + 0.8, 1.05, z, 18).rotation.y = Math.PI / 2;
  }
  // leaning hull plates and girders
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const r = 4.2 + rng() * 6.0;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const w = 1.4 + rng() * 1.8, h = 0.16 + rng() * 0.14, d = 1.0 + rng() * 1.2;
    const p = box(g, w, h, d, rng() > 0.5 ? plate : rust, px, 0.7 + rng() * 0.5, pz);
    p.rotation.set((rng() - 0.5) * 0.9, rng() * 6, (rng() - 0.5) * 0.9);
    const beam = box(g, 0.16, 2.4 + rng() * 2.2, 0.16, steel, px * 0.82, 1.2, pz * 0.82);
    beam.rotation.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7);
  }
  // salvage crates
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4;
    rounded(g, 1.05, 1.05, 1.05, 0.08, i % 2 ? rust : steel, Math.cos(a) * 6.4, 0.55, Math.sin(a) * 6.4).rotation.y = a;
  }
  const light = new THREE.PointLight(0xffa24a, 26, 18, 2);
  light.position.set(0, 3.4, 0);
  g.add(light);
  updates.push((dt, t) => { light.intensity = 22 + Math.sin(t * 3.1) * 8; });
}

function buildRockArches(root) {
  const rock = M(0x8a4a2c, { roughness: 0.9, metalness: 0.05, flatShading: true });
  const rockDark = M(0x5c3222, { roughness: 0.92, metalness: 0.04, flatShading: true });
  const spots = [[-34, 12, 6.4, 0.5], [30, 24, 5.6, -0.7], [20, -46, 7.2, 1.1], [-10, -14, 4.8, 0.2]];
  spots.forEach(([x, z, radius, rot], i) => {
    const y = getTerrainHeight('ferro', x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    root.add(g);
    const arch = addMesh(g, new THREE.TorusGeometry(radius, radius * 0.2, 7, 16, Math.PI), i % 2 ? rock : rockDark, 0, 0, 0);
    arch.scale.set(1.15, 1.35, 1);
    for (const sx of [-1, 1]) {
      cyl(g, radius * 0.3, radius * 0.42, 3.2, rockDark, sx * radius, 0.6, 0, 9);
    }
    // cap rocks on top
    sphere(g, 1, rock, 0, radius * 1.36, 0, 9).scale.set(radius * 0.34, 0.7, radius * 0.28);
  });
}

function buildDustTurbines(root, updates) {
  const steel = M(0x6a7484, { roughness: 0.45, metalness: 0.8 });
  const rust = M(0x9a4a2a, { roughness: 0.7, metalness: 0.4 });
  const glow = GLOW(0xffb347, 1.8);
  const spots = [[-28, 34, 7.5], [32, 6, 8.5], [-6, -46, 7.0]];
  const rotors = [];
  spots.forEach(([x, z, h]) => {
    const y = getTerrainHeight('ferro', x, z);
    const g = new THREE.Group();
    g.position.set(x, y - 0.1, z);
    root.add(g);
    cyl(g, 0.22, 0.42, h, steel, 0, h / 2, 0, 8);
    torus(g, 0.5, 0.08, rust, 0, h * 0.55, 0, 12).rotation.x = Math.PI / 2;
    const head = rounded(g, 0.9, 0.7, 1.2, 0.14, rust, 0, h + 0.1, 0.15);
    sphere(g, 0.12, glow, 0, h + 0.1, -0.48, 8, false);
    const rotor = new THREE.Group();
    rotor.position.set(0, h + 0.1, -0.5);
    g.add(rotor);
    cyl(rotor, 0.16, 0.18, 0.3, steel, 0, 0, 0, 8).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const blade = box(rotor, 0.26, 2.6, 0.07, steel, 0, 1.3, 0);
      const holder = new THREE.Group();
      holder.rotation.z = (i / 3) * Math.PI * 2;
      rotor.remove(blade);
      blade.position.set(0, 1.25, 0);
      holder.add(blade);
      rotor.add(holder);
    }
    rotors.push({ rotor, speed: 0.5 + rotors.length * 0.18 });
    void head;
  });
  updates.push((dt, t) => {
    for (let i = 0; i < rotors.length; i++) {
      const r = rotors[i];
      r.rotor.rotation.z += dt * r.speed * (1.2 + Math.sin(t * 0.7 + i) * 0.25);
    }
  });
}

export function buildFerro(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'ferro', scene, renderer, palette: PALETTE_FERRO,
    collectibleCoords: [[-38, 42], [36, 46], [44, 2], [-44, -24], [8, -58]],
    beaconCoords: [[-26, 6], [26, 16], [-6, -42]],
    weaponPos: [-20.2, 24.2],
    paletteCss: '#ff9a4a',
    weatherSpecs: [
      {
        count: 200, colors: ['#f2c38a', '#d99a5c', '#ffe0ae'], area: 36, height: 24, yOffset: 0.4,
        size: 0.3, fall: 1.1, rise: 0.06, drift: [2.2, 0.5], sway: 1.4, swaySpeed: 0.7, additive: false, opacity: 0.5, seed: 71,
      },
      {
        count: 60, colors: ['#ffd27a', '#ff9a4a'], area: 32, height: 18, yOffset: 0.5,
        size: 0.32, fall: 0.2, rise: 0.55, drift: [1.1, 0.4], sway: 1.2, additive: true, opacity: 0.8, seed: 72,
      },
    ],
    mistSpecs: [
      { count: 10, color: '#e6b27a', opacity: 0.1, size: 20, seed: 15, height: [1.5, 8], area: 76, blending: THREE.NormalBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;

  buildScrapField(root, updates);
  buildRockArches(root);
  buildDustTurbines(root, updates);

  const avoid = [
    { ...OUTPOST_SITE.ferro, r: 9 }, { ...LANDING_SITE, r: 11 }, { ...SCRAP_SITE, r: 14 },
    { x: -26, z: 6, r: 4 }, { x: 26, z: 16, r: 4 }, { x: -6, z: -42, r: 4 },
    { x: -38, z: 42, r: 4 }, { x: 36, z: 46, r: 4 }, { x: 44, z: 2, r: 4 }, { x: -44, z: -24, r: 4 }, { x: 8, z: -58, r: 4 },
    { x: -34, z: 12, r: 9 }, { x: 30, z: 24, r: 8 }, { x: 20, z: -46, r: 9 },
  ];
  addScatter(root, 'ferro', {
    geometry: 'rock', count: 85, seed: 73, minScale: 0.6, maxScale: 2.6, colorA: '#7a3a22', colorB: '#c0703c',
    minR: 8, maxR: 89, avoid, roughness: 0.9, metalness: 0.05, minDist: 4.4, flatShading: true, name: 'ferro-rocks',
  });
  addScatter(root, 'ferro', {
    geometry: 'shard', count: 55, seed: 74, minScale: 0.5, maxScale: 1.6, colorA: '#7a4a30', colorB: '#b0764a',
    minR: 9, maxR: 86, avoid, roughness: 0.65, metalness: 0.45, minDist: 5, ySink: 0.25, scaleYFactor: 0.55,
    randomRotXZ: 0.45, castShadow: true, name: 'ferro-debris',
  });
  // dry shrubs
  const rng = makeRng(7575);
  const shrubMat = M(0x8f7a3a, { roughness: 0.9 });
  const shrubSpots = scatterPoints('ferro', { seed: 76, count: 26, minR: 10, maxR: 82, avoid, minDist: 7 });
  for (const p of shrubSpots) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y - 0.05, p.z);
    root.add(g);
    for (let i = 0; i < 4; i++) {
      const twig = cyl(g, 0.035, 0.07, 0.9 + rng() * 0.8, shrubMat, (rng() - 0.5) * 0.5, 0.45, (rng() - 0.5) * 0.5, 5);
      twig.rotation.z = (rng() - 0.5) * 1.1;
      twig.rotation.x = (rng() - 0.5) * 1.1;
    }
  }
  return W;
}

// ═════════════════════════════════════════════════════════════════════════════
// Thalassa – Ozeanwelt mit Lagunen, Palmen, Korallen und Meeresbrise
// ═════════════════════════════════════════════════════════════════════════════
const PALETTE_THALASSA = { hull: 0x1f7f9a, accent: 0x8fffd0, glow: 0x5fe8ff, css: '#3fe0ff', crate: 0xd98a3a };

function makePalm(rng, height = 5) {
  const g = new THREE.Group();
  const trunkMat = M(0x8a6a3f, { roughness: 0.85 });
  const leafMat = M(0x2fb86a, { roughness: 0.6, metalness: 0.02 });
  const leafMat2 = M(0x62d98a, { roughness: 0.55 });
  for (let i = 0; i < 5; i++) {
    const seg = cyl(g, 0.16 - i * 0.018, 0.2 - i * 0.02, height / 5 + 0.12, trunkMat, Math.sin(i * 0.4) * 0.28 + i * 0.1, (i + 0.5) * (height / 5), 0, 7);
    seg.rotation.z = 0.1 + i * 0.03;
  }
  const topX = Math.sin(4 * 0.4) * 0.28 + 0.5, topY = height + 0.1;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng();
    const len = 2.0 + rng() * 1.2;
    const leaf = addMesh(g, new THREE.ConeGeometry(0.34, len, 4), i % 2 ? leafMat : leafMat2, topX + Math.cos(a) * len * 0.42, topY - 0.15, Math.sin(a) * len * 0.42, true);
    leaf.rotation.z = -Math.cos(a) * 1.15;
    leaf.rotation.x = Math.sin(a) * 1.15;
    leaf.scale.set(1, 1, 0.28);
  }
  sphere(g, 0.22, M(0x6a4a2a, { roughness: 0.7 }), topX + 0.1, topY - 0.3, 0.1, 8);
  sphere(g, 0.19, M(0x6a4a2a, { roughness: 0.7 }), topX - 0.15, topY - 0.38, -0.1, 8);
  return g;
}

function buildCoralTower(root, x, z, height, colorA, colorB, seed = 1) {
  const rng = makeRng(seed * 97 + 5);
  const y = getTerrainHeight('thalassa', x, z);
  const g = new THREE.Group();
  g.position.set(x, y - 0.15, z);
  root.add(g);
  const matA = new THREE.MeshStandardMaterial({ color: colorA, roughness: 0.42, metalness: 0.08, emissive: colorA, emissiveIntensity: 0.35 });
  const matB = new THREE.MeshStandardMaterial({ color: colorB, roughness: 0.35, metalness: 0.1, emissive: colorB, emissiveIntensity: 0.45 });
  for (let i = 0; i < 6; i++) {
    const h = height * (0.45 + rng() * 0.6);
    const a = rng() * Math.PI * 2;
    const arm = addMesh(g, new THREE.ConeGeometry(0.55 + rng() * 0.5, h, 7), i % 2 ? matA : matB, Math.cos(a) * 1.1, h * 0.46, Math.sin(a) * 1.1);
    arm.rotation.z = Math.cos(a) * 0.32;
    arm.rotation.x = Math.sin(a) * 0.32;
    sphere(g, 0.26 + rng() * 0.16, i % 2 ? matB : matA, Math.cos(a) * 2.0, h * 0.9, Math.sin(a) * 2.0, 9, false);
  }
  const gl = glowSprite(0x7dffe0, height * 2.4, 0.24);
  gl.position.y = height * 0.45;
  g.add(gl);
}

export function buildThalassa(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'thalassa', scene, renderer, palette: PALETTE_THALASSA,
    collectibleCoords: [[-40, 40], [36, 44], [46, 6], [-44, -26], [10, -62]],
    beaconCoords: [[-24, 10], [26, 20], [6, -48]],
    weaponPos: [-20.2, 24.2],
    paletteCss: '#3fe0ff',
    weatherSpecs: [
      {
        count: 130, colors: ['#d9fbff', '#a8eeff', '#ffffff'], area: 34, height: 20, yOffset: 0.6,
        size: 0.26, fall: 2.4, rise: 0.05, drift: [0.9, 0.3], sway: 1.5, swaySpeed: 0.6, additive: false, opacity: 0.55, seed: 61,
      },
      {
        count: 70, colors: ['#8fffe0', '#ffffff'], area: 30, height: 16, yOffset: 0.5,
        size: 0.3, fall: 0.1, rise: 0.4, drift: [0.8, 0.3], sway: 1.6, additive: true, opacity: 0.75, seed: 62,
      },
    ],
    mistSpecs: [
      { count: 12, color: '#d6fbff', opacity: 0.11, size: 22, seed: 11, height: [1.6, 9], area: 78, blending: THREE.NormalBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;
  const rng = makeRng(6262);

  // ── Ocean surface + lagoons ──────────────────────────────
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1fa8d8, roughness: 0.12, metalness: 0.22, transparent: true, opacity: 0.82,
    emissive: 0x0e5f8a, emissiveIntensity: 0.4, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide,
  });
  const water = addMesh(root, new THREE.CircleGeometry(132, 72), waterMat, 0, WATER_LEVEL, 0, false, false);
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = 1;
  for (const p of WATER_POOLS) {
    const ring = torus(root, p.r * 0.84, 0.07, GLOW(0x8fffe0, 1.5), p.x, WATER_LEVEL + 0.05, p.z, 44);
    ring.rotation.x = Math.PI / 2;
    const rim = torus(root, p.r * 1.03, 0.22, M(0xe0d6a8, { roughness: 0.85 }), p.x, WATER_LEVEL + 0.03, p.z, 44);
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = 0.35;
  }
  updates.push((dt, t) => {
    water.position.y = WATER_LEVEL + Math.sin(t * 0.8) * 0.035;
    waterMat.emissiveIntensity = 0.36 + Math.sin(t * 1.3) * 0.07;
  });

  // ── Coral towers framing the lagoons ─────────────────────
  [[-38, 4, 6.5, 0x2fd8c8, 0xff7ad0, 1], [40, 4, 7.6, 0xff8a5c, 0x7dffb8, 2], [-22, -16, 5.4, 0xb48cff, 0x4fe8ff, 3], [18, -26, 6.2, 0xffc857, 0xff7a9e, 4], [-39, 46, 5.8, 0x4fe8ff, 0xffb347, 5], [26, 44, 6.8, 0xff7ad0, 0x8fffe0, 6]].forEach(([x, z, h, a, b, s]) => buildCoralTower(root, x, z, h, a, b, s));

  const avoid = [
    { ...OUTPOST_SITE.thalassa, r: 9 }, { ...LANDING_SITE, r: 11 },
    { x: -24, z: 10, r: 4 }, { x: 26, z: 20, r: 4 }, { x: 6, z: -48, r: 4 },
    { x: -40, z: 40, r: 4 }, { x: 36, z: 44, r: 4 }, { x: 46, z: 6, r: 4 }, { x: -44, z: -26, r: 4 }, { x: 10, z: -62, r: 4 },
  ];

  // ── Alien palms ──────────────────────────────────────────
  const palmSpots = scatterPoints('thalassa', { seed: 63, count: 22, minR: 12, maxR: 82, avoid, minDist: 7 });
  for (const p of palmSpots) {
    const palm = makePalm(rng, 4.2 + p.rng * 2.8);
    palm.position.set(p.x, p.y - 0.1, p.z);
    palm.rotation.y = rng() * Math.PI * 2;
    root.add(palm);
  }

  // ── Rocks & coral scatter ────────────────────────────────
  addScatter(root, 'thalassa', {
    geometry: 'rock', count: 55, seed: 64, minScale: 0.5, maxScale: 2.0, colorA: '#5a6f6a', colorB: '#93a89a',
    minR: 8, maxR: 86, avoid, roughness: 0.85, metalness: 0.04, minDist: 5, name: 'thalassa-rocks',
  });
  addScatter(root, 'thalassa', {
    geometry: 'crystal', count: 50, seed: 65, minScale: 0.45, maxScale: 1.15, colorA: '#ff8fb8', colorB: '#5ff2e0',
    minR: 11, maxR: 84, avoid, roughness: 0.3, metalness: 0.12, emissive: 0x3fd8c8, emissiveIntensity: 0.65,
    minDist: 5, ySink: 0.45, scaleYFactor: 1.5, randomRotXZ: 0.3, castShadow: false, name: 'thalassa-corals',
  });

  // seagull-ish sky gliders
  const gliders = [];
  for (let i = 0; i < 6; i++) {
    const gl = new THREE.Group();
    const mat = M(0xf4fbff, { roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const wing = addMesh(gl, new THREE.BoxGeometry(1.5, 0.06, 0.5), mat, sx * 0.85, 0, 0);
      wing.rotation.z = sx * 0.28;
    }
    sphere(gl, 0.2, mat, 0, 0, 0, 8);
    root.add(gl);
    gliders.push({ gl, radius: 22 + i * 7, height: 16 + (i % 3) * 4, speed: 0.16 + i * 0.03, phase: i * 1.7 });
  }
  updates.push((dt, t) => {
    for (const b of gliders) {
      const a = t * b.speed + b.phase;
      b.gl.position.set(Math.cos(a) * b.radius, b.height + Math.sin(t * 0.9 + b.phase) * 1.5, Math.sin(a) * b.radius + 6);
      b.gl.rotation.y = -a;
      b.gl.rotation.z = Math.sin(t * 3 + b.phase) * 0.25;
    }
  });
  return W;
}

// ═════════════════════════════════════════════════════════════════════════════
// Nyx – Kristall-Nachtwelt mit leuchtenden Spitzen und schwebenden Splittern
// ═════════════════════════════════════════════════════════════════════════════
const PALETTE_NYX = { hull: 0x2a2566, accent: 0x9d7bff, glow: 0x7cf2ff, css: '#9d8cff', crate: 0x5a49a0 };

function makeCrystalCluster(root, x, z, scale = 1, seed = 1) {
  const rng = makeRng(seed * 131 + 7);
  const y = getTerrainHeight('nyx', x, z);
  const g = new THREE.Group();
  g.position.set(x, y - 0.25, z);
  root.add(g);
  const matV = new THREE.MeshStandardMaterial({ color: 0x8a6bff, roughness: 0.16, metalness: 0.2, emissive: 0x5c3dff, emissiveIntensity: 1.25, flatShading: true });
  const matC = new THREE.MeshStandardMaterial({ color: 0x5cf2ff, roughness: 0.14, metalness: 0.22, emissive: 0x2fc8ff, emissiveIntensity: 1.25, flatShading: true });
  const n = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const h = (2.2 + rng() * 4.6) * scale;
    const a = rng() * Math.PI * 2, r = rng() * 1.7 * scale;
    const cr = addMesh(g, new THREE.ConeGeometry((0.35 + rng() * 0.42) * scale, h, 5), i % 2 ? matV : matC, Math.cos(a) * r, h * 0.44, Math.sin(a) * r);
    cr.rotation.z = Math.cos(a) * 0.34;
    cr.rotation.x = Math.sin(a) * 0.34;
  }
  const gl = glowSprite(0x9a7bff, 13 * scale, 0.3);
  gl.position.y = 1.6 * scale;
  g.add(gl);
  return g;
}

function buildFloatingShards(root, updates) {
  const rng = makeRng(8787);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a7bff, roughness: 0.18, metalness: 0.25, emissive: 0x4d3dff, emissiveIntensity: 0.95, transparent: true, opacity: 0.9, flatShading: true });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x5cf2ff, roughness: 0.15, metalness: 0.25, emissive: 0x2fb8ff, emissiveIntensity: 0.95, transparent: true, opacity: 0.88, flatShading: true });
  const shards = [];
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, r = 16 + rng() * 62;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const baseY = getTerrainHeight('nyx', x, z) + 9 + rng() * 16;
    const s = 0.7 + rng() * 1.4;
    const m = addMesh(root, new THREE.OctahedronGeometry(s, 0), i % 2 ? mat : mat2, x, baseY, z);
    m.scale.set(0.65, 1.9, 0.65);
    m.rotation.set(rng() * 2, rng() * 6, rng() * 2);
    shards.push({ m, baseY, phase: rng() * 6, speed: 0.4 + rng() * 0.4, spin: 0.25 + rng() * 0.5, tilt: m.rotation.x });
  }
  updates.push((dt, t) => {
    for (const s of shards) {
      s.m.position.y = s.baseY + Math.sin(t * s.speed + s.phase) * 1.2;
      s.m.rotation.y += dt * s.spin;
    }
  });
}

export function buildNyx(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'nyx', scene, renderer, palette: PALETTE_NYX,
    collectibleCoords: [[-36, 42], [38, 42], [44, -2], [-42, -22], [8, -60]],
    beaconCoords: [[-26, 8], [30, 16], [8, -36]],
    weaponPos: null,
    paletteCss: '#9d8cff',
    weatherSpecs: [
      {
        count: 220, colors: ['#c8b8ff', '#8ff2ff', '#ffffff'], area: 34, height: 26, yOffset: 0.6,
        size: 0.3, fall: 0.12, rise: 0.4, drift: [0.7, 0.3], sway: 1.3, swaySpeed: 0.6, additive: true, opacity: 0.85, seed: 81,
      },
      {
        count: 90, colors: ['#a898ff', '#6b5bd0'], area: 34, height: 22, yOffset: 0,
        size: 0.26, fall: 1.0, rise: 0.02, drift: [0.9, 0.4], sway: 1.2, additive: false, opacity: 0.45, seed: 82,
      },
    ],
    mistSpecs: [
      { count: 12, color: '#4a3a9a', opacity: 0.13, size: 19, seed: 22, height: [1.5, 9], area: 76, blending: THREE.NormalBlending },
      { count: 6, color: '#8a6bff', opacity: 0.08, size: 24, seed: 23, height: [5, 13], area: 82, blending: THREE.AdditiveBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;

  // ── Hero crystal spires (incl. crater field) ─────────────
  const heroes = [
    [CRYSTAL_SITE.x - 2, CRYSTAL_SITE.z + 1, 1.5, 1], [CRYSTAL_SITE.x + 4, CRYSTAL_SITE.z - 4, 1.1, 2], [CRYSTAL_SITE.x - 5, CRYSTAL_SITE.z - 3, 0.9, 3],
    [-32, 10, 1.7, 4], [30, -6, 1.5, 5], [-8, 46, 1.25, 6], [34, 24, 1.3, 7], [-36, -30, 1.15, 8], [10, -70, 1.4, 9],
  ];
  for (const [x, z, s, seed] of heroes) makeCrystalCluster(root, x, z, s, seed);

  buildFloatingShards(root, updates);

  const avoid = [
    { ...OUTPOST_SITE.nyx, r: 9 }, { ...LANDING_SITE, r: 11 }, { ...CRYSTAL_SITE, r: 15 },
    { x: -26, z: 8, r: 4 }, { x: 30, z: 16, r: 4 }, { x: 8, z: -36, r: 4 },
    { x: -36, z: 42, r: 4 }, { x: 38, z: 42, r: 4 }, { x: 44, z: -2, r: 4 }, { x: -42, z: -22, r: 4 }, { x: 8, z: -60, r: 4 },
    { x: -32, z: 10, r: 7 }, { x: 30, z: -6, r: 7 }, { x: -8, z: 46, r: 6 }, { x: 34, z: 24, r: 6 }, { x: -36, z: -30, r: 6 },
  ];
  addScatter(root, 'nyx', {
    geometry: 'rock', count: 70, seed: 83, minScale: 0.6, maxScale: 2.5, colorA: '#141c44', colorB: '#323c7c',
    minR: 8, maxR: 88, avoid, roughness: 0.82, metalness: 0.18, minDist: 4.6, flatShading: true, name: 'nyx-rocks',
  });
  addScatter(root, 'nyx', {
    geometry: 'crystal', count: 70, seed: 84, minScale: 0.5, maxScale: 1.4, colorA: '#6b4dff', colorB: '#5cf2ff',
    minR: 10, maxR: 86, avoid, roughness: 0.16, metalness: 0.22, emissive: 0x6a4dff, emissiveIntensity: 1.1,
    minDist: 4.4, ySink: 0.5, scaleYFactor: 2.0, randomRotXZ: 0.32, castShadow: false, name: 'nyx-crystals',
  });
  addScatter(root, 'nyx', {
    geometry: 'shard', count: 45, seed: 85, minScale: 0.5, maxScale: 1.5, colorA: '#1c2450', colorB: '#3d4890',
    minR: 10, maxR: 86, avoid, roughness: 0.24, metalness: 0.4, emissive: 0x2a2f8a, emissiveIntensity: 0.5,
    minDist: 5, ySink: 0.2, scaleYFactor: 1.4, randomRotXZ: 0.36, castShadow: true, name: 'nyx-shards',
  });
  return W;
}
