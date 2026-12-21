import * as THREE from 'three';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, addScatter,
} from './worldCommon.js';
import { getTerrainHeight, scatterPoints, OUTPOST_SITE, LANDING_SITE } from './terrain.js';
import { buildPlanetBase } from './planetCommon.js';
import { makeRng, randRange } from './utils.js';

const PALETTE = {
  hull: 0x2b9e82, accent: 0x9dff5a, glow: 0x5cffd0, css: '#3ff0b0', crate: 0xe0a83a,
};

function makeMushroom(rng, height, capR) {
  const g = new THREE.Group();
  const stemMat = M(0xd6ead9, { roughness: 0.65, metalness: 0.05, emissive: 0x2a7f70, emissiveIntensity: 0.18 });
  const capMat = M(rng() > 0.4 ? 0x16b58c : 0x2a8fd0, { roughness: 0.42, metalness: 0.15, emissive: 0x0a6b63, emissiveIntensity: 0.45 });
  const gillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6affd6).multiplyScalar(1.5), toneMapped: false, side: THREE.DoubleSide });
  // curved stem in 3 segments
  const bendX = (rng() - 0.5) * height * 0.16;
  const bendZ = (rng() - 0.5) * height * 0.12;
  const segs = 4;
  let px = 0, pz = 0, py = 0;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const r0 = capR * (0.22 - t0 * 0.1);
    const r1 = capR * (0.22 - t1 * 0.1);
    const nx = bendX * t1 * t1, nz = bendZ * t1 * t1, ny = height * t1;
    const midX = (px + nx) / 2, midZ = (pz + nz) / 2, midY = (py + ny) / 2;
    const seg = addMesh(g, new THREE.CylinderGeometry(r1, r0, ny - py + 0.08, 12, 1), stemMat, midX, midY, midZ);
    seg.rotation.z = -Math.atan2(nx - px, ny - py);
    seg.rotation.x = Math.atan2(nz - pz, ny - py);
    px = nx; pz = nz; py = ny;
  }
  // stem base flare
  cyl(g, capR * 0.28, capR * 0.42, 0.5, stemMat, 0, 0.25, 0, 12);
  torus(g, capR * 0.3, 0.1, M(0x7fe3b4, { roughness: 0.6, emissive: 0x2b9d7a, emissiveIntensity: 0.4 }), 0, 0.52, 0, 16).rotation.x = Math.PI / 2;
  // cap at top offset
  const cap = new THREE.Group();
  cap.position.set(px, py, pz);
  g.add(cap);
  const dome = addMesh(cap, new THREE.SphereGeometry(capR, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat, 0, 0, 0);
  dome.scale.set(1, 0.58, 1);
  const under = addMesh(cap, new THREE.CircleGeometry(capR * 0.97, 28), gillMat, 0, 0.02, 0, false, false);
  under.rotation.x = Math.PI / 2;
  // glowing gills
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const gill = box(cap, capR * 1.55, 0.035, 0.09, gillMat, 0, -0.01, 0, false, false);
    gill.rotation.y = a;
    gill.position.set(Math.sin(a) * capR * 0.36, -0.02, Math.cos(a) * capR * 0.36);
    gill.scale.x = 0.72;
  }
  torus(cap, capR * 0.97, 0.08, M(0xc9f5df, { roughness: 0.5 }), 0, 0.02, 0, 30).rotation.x = Math.PI / 2;
  // glowing spots on cap
  const spotMat = GLOW(rng() > 0.5 ? 0xffe27a : 0x8afff0, 1.9);
  const spots = 7 + Math.floor(rng() * 6);
  for (let i = 0; i < spots; i++) {
    const a = rng() * Math.PI * 2;
    const el = 0.18 + rng() * 1.05;
    const rr = Math.cos(el) * capR * 0.94;
    const sx = Math.cos(a) * rr, sy = Math.sin(el) * capR * 0.58 + 0.02, sz = Math.sin(a) * rr;
    const sp = sphere(cap, capR * (0.06 + rng() * 0.075), spotMat, sx, sy, sz, 8, false);
    sp.scale.set(1, 0.35, 1);
  }
  const glow = glowSprite(rng() > 0.5 ? 0x63ffd0 : 0x9dffd8, capR * 3.4, 0.22);
  glow.position.set(0, -0.6, 0);
  cap.add(glow);
  return g;
}

function makeFernTree(rng, height) {
  const g = new THREE.Group();
  const trunkMat = M(0x5a4638, { roughness: 0.85, metalness: 0.02 });
  const bend = (rng() - 0.5) * 0.5;
  const trunk = addMesh(g, new THREE.CylinderGeometry(0.18, 0.35, height, 8), trunkMat, bend * 0.5, height / 2, 0);
  trunk.rotation.z = bend * 0.2;
  const crown = new THREE.Group();
  crown.position.set(bend * 0.8, height, 0);
  g.add(crown);
  const leafMat = M(rng() > 0.5 ? 0x2fae67 : 0x3fc977, { roughness: 0.6, metalness: 0.05, emissive: 0x116b48, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.4;
    const leaf = new THREE.Group();
    leaf.rotation.y = a;
    const blade = addMesh(leaf, new THREE.SphereGeometry(1, 8, 6), leafMat, 1.5, -0.35, 0);
    blade.scale.set(1.75, 0.09, 0.44);
    blade.rotation.z = -0.38;
    const tipGlow = sphere(leaf, 0.11, GLOW(0x9dffcf, 1.8), 3.1, -0.86, 0, 8, false);
    crown.add(leaf);
  }
  sphere(crown, 0.38, leafMat, 0, -0.1, 0, 10);
  return g;
}

function buildRuins(root, updates) {
  const rx = 16, rz = -18;
  const ry = getTerrainHeight('lumen', rx, rz);
  const g = new THREE.Group();
  g.position.set(rx, ry, rz);
  root.add(g);
  const stone = M(0x5b7a70, { roughness: 0.85, metalness: 0.08 });
  const stoneDark = M(0x3b544d, { roughness: 0.88, metalness: 0.06 });
  const moss = M(0x2f9f6a, { roughness: 0.8, metalness: 0.04, emissive: 0x17895d, emissiveIntensity: 0.25 });
  const rune = GLOW(0x6bffd4, 2.0);
  const rng = makeRng(808);

  // circular dais
  cyl(g, 8.9, 9.5, 0.55, stoneDark, 0, 0.22, 0, 36);
  cyl(g, 7.9, 8.2, 0.22, stone, 0, 0.58, 0, 36);
  torus(g, 7.6, 0.09, rune, 0, 0.72, 0, 54).rotation.x = Math.PI / 2;
  torus(g, 5.6, 0.06, rune, 0, 0.72, 0, 44).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    box(g, 0.12, 0.03, 1.15, rune, Math.cos(a) * 6.6, 0.71, Math.sin(a) * 6.6, false, false).rotation.y = -a;
  }
  // broken pillars in a ring
  const pillarAngles = [0.45, 1.15, 1.95, 2.65, 3.4, 4.15, 4.9, 5.65];
  pillarAngles.forEach((a, i) => {
    const r = 7.1;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const full = i === 1 || i === 4 || i === 6;
    const h = full ? 5.2 + rng() * 1.2 : 1.6 + rng() * 2.2;
    box(g, 1.5, 0.45, 1.5, stoneDark, px, 0.82, pz).rotation.y = a;
    cyl(g, 0.5, 0.62, h, stone, px, 1.0 + h / 2, pz, 10);
    torus(g, 0.56, 0.08, moss, px, 1.25, pz, 14).rotation.x = Math.PI / 2;
    if (full) {
      box(g, 1.35, 0.4, 1.35, stoneDark, px, 1.1 + h + 0.2, pz).rotation.y = a;
      torus(g, 0.54, 0.06, rune, px, 2.6 + h * 0.35, pz, 14).rotation.x = Math.PI / 2;
    } else {
      torus(g, 0.42, 0.06, rune, px, 1.2 + h, pz, 12).rotation.x = Math.PI / 2;
    }
    // moss clumps
    sphere(g, 0.3 + rng() * 0.2, moss, px + (rng() - 0.5) * 0.9, 1.0, pz + (rng() - 0.5) * 0.9, 8).scale.set(1.2, 0.4, 1.2);
  });
  // grand arch
  const archH = 6.6;
  for (const sx of [-3.7, 3.7]) {
    box(g, 2.0, 0.6, 2.0, stoneDark, sx, 0.88, 0);
    cyl(g, 0.72, 0.92, archH, stone, sx, 1.15 + archH / 2, 0, 12);
    torus(g, 0.82, 0.1, moss, sx, 1.45, 0, 16).rotation.x = Math.PI / 2;
    torus(g, 0.8, 0.09, rune, sx, 1.15 + archH * 0.55, 0, 16).rotation.x = Math.PI / 2;
    box(g, 2.1, 0.55, 2.1, stoneDark, sx, 1.15 + archH + 0.25, 0);
  }
  const arch = addMesh(g, new THREE.TorusGeometry(3.75, 0.62, 10, 30, Math.PI), stone, 0, 1.15 + archH, 0);
  arch.scale.set(1, 1.08, 1);
  const archInner = addMesh(g, new THREE.TorusGeometry(3.05, 0.11, 8, 30, Math.PI), rune, 0, 1.15 + archH, 0, false, false);
  archInner.scale.set(1, 1.08, 1);
  // keystone crystal
  const crystal = addMesh(g, new THREE.OctahedronGeometry(1.05, 0), M(0x6bffd4, { roughness: 0.12, metalness: 0.2, emissive: 0x35e8bd, emissiveIntensity: 1.6, transparent: true, opacity: 0.92 }), 0, 1.15 + archH + 4.2, 0);
  crystal.scale.set(0.75, 1.35, 0.75);
  const cGlow = glowSprite(0x6bffd4, 9, 0.6);
  cGlow.position.set(0, 1.15 + archH + 4.2, 0);
  g.add(cGlow);
  // floating runes ring in front of the arch
  const runeRing = new THREE.Group();
  runeRing.position.set(0, 4.2, 0.6);
  g.add(runeRing);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const glyph = addMesh(runeRing, new THREE.BoxGeometry(0.32, 0.52, 0.07), rune, Math.cos(a) * 2.35, Math.sin(a) * 2.35, 0, false, false);
    glyph.rotation.z = a + Math.PI / 2;
  }
  // hanging vines
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.12 + rng() * 0.76);
    const vx = Math.cos(a) * 3.75, vy = 1.15 + archH + Math.sin(a) * 4.05;
    const len = 1.2 + rng() * 2.6;
    const vine = cyl(g, 0.035, 0.05, len, M(0x3ec97a, { roughness: 0.7, emissive: 0x1c8a54, emissiveIntensity: 0.3 }), vx, vy - len / 2, 0.15 + rng() * 0.3, 6);
    sphere(g, 0.13, GLOW(0x9dffcf, 1.8), vx, vy - len, 0.2, 8, false);
  }
  // fallen blocks
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2, r = 8.3 + rng() * 3.5;
    const b = rounded(g, 1.0 + rng() * 1.2, 0.6 + rng() * 0.5, 0.8 + rng() * 0.9, 0.12, rng() > 0.5 ? stone : stoneDark, Math.cos(a) * r, 0.35, Math.sin(a) * r);
    b.rotation.set(rng() * 0.5, rng() * 3, rng() * 0.4);
  }
  // moss patches
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, r = rng() * 8.2;
    const m = sphere(g, 0.35 + rng() * 0.4, moss, Math.cos(a) * r, 0.68, Math.sin(a) * r, 8);
    m.scale.set(1.3, 0.14, 1.3);
  }
  const light = new THREE.PointLight(0x5cffd0, 46, 26, 2);
  light.position.set(0, 5.5, 2.0);
  g.add(light);
  updates.push((dt, t) => {
    runeRing.rotation.z += dt * 0.35;
    runeRing.position.y = 4.3 + Math.sin(t * 1.1) * 0.2;
    crystal.rotation.y += dt * 0.6;
    crystal.position.y = 1.15 + archH + 4.2 + Math.sin(t * 1.3) * 0.25;
    cGlow.position.y = crystal.position.y;
    archInner.material.color.setRGB(0.42 * (2.2 + Math.sin(t * 2) * 0.5), 1.0 * (2.2 + Math.sin(t * 2) * 0.5), 0.83 * (2.2 + Math.sin(t * 2) * 0.5));
  });
}

export function buildLumen(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'lumen', scene, renderer, palette: PALETTE,
    collectibleCoords: [[-34, 40], [36, 46], [44, -6], [-40, -22], [8, -60]],
    beaconCoords: [[-26, 8], [28, 18], [8, -34]],
    weaponPos: [-26.0, 26.5],
    paletteCss: '#3ff0b0',
    weatherSpecs: [
      {
        count: 300, colors: ['#e7fff2', '#8fffd6', '#ffe98a'], area: 36, height: 24, yOffset: 0.5, size: 0.34,
        fall: 0.25, rise: 0.5, drift: [0.55, 0.2], sway: 1.1, swaySpeed: 0.5, additive: true, opacity: 0.85, seed: 11,
      },
      {
        count: 80, colors: ['#fff0a8', '#b8ffe0'], area: 30, height: 16, yOffset: 0.5, size: 0.48,
        fall: 0.7, rise: 0.1, drift: [0.8, 0.35], sway: 1.6, additive: true, opacity: 0.7, seed: 12,
      },
    ],
    mistSpecs: [
      { count: 14, color: '#b4ffe6', opacity: 0.13, size: 16, seed: 4, height: [1.5, 8], area: 74, blending: THREE.NormalBlending },
    ],
  });

  const root = W.root;
  const updates = W.updates;
  const rng = makeRng(4242);

  // ── Giant glowing mushrooms ───────────────────────────────
  const mushroomSpots = scatterPoints('lumen', {
    seed: 41, count: 20, minR: 15, maxR: 82, avoid: [
      { x: 16, z: -18, r: 14 }, { x: -26, z: 8, r: 5 }, { x: 28, z: 18, r: 5 }, { x: 8, z: -34, r: 5 },
    ], minDist: 10,
  });
  for (let i = 0; i < mushroomSpots.length; i++) {
    const p = mushroomSpots[i];
    const h = 5.0 + p.rng * 6.5;
    const capR = 2.0 + p.rng2 * 2.3;
    const m = makeMushroom(rng, h, capR);
    m.position.set(p.x, p.y - 0.15, p.z);
    m.rotation.y = rng() * Math.PI * 2;
    root.add(m);
  }
  // hand-placed hero mushrooms framing the landing site and outpost
  for (const [x, z, h, r] of [[-12, 43, 8.5, 3.4], [13, 42, 10.5, 4.0], [27, 2, 9.5, 3.6], [-34, 26, 11.5, 4.4], [6, -8, 10.0, 3.8]]) {
    const m = makeMushroom(rng, h, r);
    m.position.set(x, getTerrainHeight('lumen', x, z) - 0.15, z);
    m.rotation.y = rng() * Math.PI * 2;
    root.add(m);
  }

  // small glowing mushrooms clusters
  const smallGeo = new THREE.SphereGeometry(0.5, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const smallMat = M(0x7dffb8, { roughness: 0.45, emissive: 0x38e090, emissiveIntensity: 0.85 });
  const stemMat = M(0xe2f4e6, { roughness: 0.7 });
  const smallSpots = scatterPoints('lumen', { seed: 73, count: 46, minR: 9, maxR: 86, avoid: [{ x: 16, z: -18, r: 11 }], minDist: 3 });
  const capInst = new THREE.InstancedMesh(smallGeo, smallMat, smallSpots.length);
  const stemInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 1, 8), stemMat, smallSpots.length);
  const dm = new THREE.Object3D();
  for (let i = 0; i < smallSpots.length; i++) {
    const p = smallSpots[i];
    const s = 0.7 + p.rng * 1.3;
    dm.position.set(p.x, p.y + 0.46 * s, p.z);
    dm.rotation.set(0, p.rng2 * 6, 0);
    dm.scale.set(s, s * 0.72, s);
    dm.updateMatrix(); capInst.setMatrixAt(i, dm.matrix);
    dm.position.set(p.x, p.y + 0.3 * s, p.z);
    dm.scale.set(s, s * 0.75, s);
    dm.updateMatrix(); stemInst.setMatrixAt(i, dm.matrix);
  }
  capInst.castShadow = true;
  root.add(capInst, stemInst);

  // ── Fern trees ────────────────────────────────────────────
  const treeSpots = scatterPoints('lumen', {
    seed: 55, count: 24, minR: 16, maxR: 84, avoid: [
      { x: 16, z: -18, r: 14 }, { x: -26, z: 8, r: 5 }, { x: 28, z: 18, r: 5 }, { x: 8, z: -34, r: 6 },
    ], minDist: 7,
  });
  for (const p of treeSpots) {
    const t = makeFernTree(rng, 3.6 + p.rng * 3.4);
    t.position.set(p.x, p.y - 0.1, p.z);
    t.rotation.y = rng() * Math.PI * 2;
    root.add(t);
  }

  // ── Glowing ground bulbs / spores ─────────────────────────
  addScatter(root, 'lumen', {
    geometry: 'rock', count: 90, seed: 21, minScale: 0.5, maxScale: 1.9, colorA: '#3a5853', colorB: '#557463',
    minR: 8, maxR: 89, avoid: [{ x: 16, z: -18, r: 11 }, { ...OUTPOST_SITE.lumen, r: 9 }, { ...LANDING_SITE, r: 10 }],
    roughness: 0.9, metalness: 0.04, minDist: 4.2, name: 'lumen-rocks',
  });
  addScatter(root, 'lumen', {
    geometry: 'crystal', count: 55, seed: 23, minScale: 0.45, maxScale: 1.0, colorA: '#5cffc8', colorB: '#b8ffe6',
    minR: 10, maxR: 86, minDist: 5, avoid: [{ x: 16, z: -18, r: 11 }],
    roughness: 0.16, metalness: 0.2, flatShading: true, emissive: 0x2fd9a4, emissiveIntensity: 1.1,
    ySink: 0.55, scaleYFactor: 1.8, randomRotXZ: 0.25, castShadow: false, name: 'lumen-bulbs',
  });

  // ── Ancient ruins ─────────────────────────────────────────
  buildRuins(root, updates);

  // ── Light shafts ──────────────────────────────────────────
  const shaftMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xbaffea).multiplyScalar(1.1), transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  for (const [x, z, rad, h] of [[16, -18, 7.5, 30], [-15, 22, 5, 24], [2, 48, 6, 26]]) {
    const y0 = getTerrainHeight('lumen', x, z);
    const cone = addMesh(root, new THREE.ConeGeometry(rad, h, 24, 1, true), shaftMat, x, y0 + h / 2 - 1, z, false, false);
    cone.renderOrder = 1;
  }

  // ── Fireflies drifting around the player ──────────────────
  const fireflies = new THREE.Group();
  root.add(fireflies);
  const flyMat = GLOW(0xd8ff9a, 2.2);
  for (let i = 0; i < 22; i++) {
    const f = sphere(fireflies, 0.07 + rng() * 0.05, flyMat, (rng() - 0.5) * 30, 1 + rng() * 5, (rng() - 0.5) * 30, 6, false);
    f.userData.phase = rng() * 10;
  }
  updates.push((dt, t) => {
    fireflies.children.forEach((f, i) => {
      f.position.y += Math.sin(t * 1.7 + f.userData.phase + i) * dt * 0.45;
      f.position.x += Math.cos(t * 0.6 + i) * dt * 0.5;
      f.position.z += Math.sin(t * 0.5 + i * 1.7) * dt * 0.5;
    });
  });

  return W;
}
