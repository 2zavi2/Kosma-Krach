import * as THREE from 'three';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, addScatter, holoSign, holoBeam,
} from './worldCommon.js';
import { getTerrainHeight, FORTRESS_SITE, OUTPOST_SITE, LANDING_SITE, scatterPoints } from './terrain.js';
import { buildPlanetBase } from './planetCommon.js';
import { makeRng } from './utils.js';

const PALETTE = {
  hull: 0x3b2557, accent: 0xff4b8e, glow: 0xff3d81, css: '#ff3d81', crate: 0x6f2d5a,
};

function buildFortress(root, updates) {
  const fx = FORTRESS_SITE.x, fz = FORTRESS_SITE.z;
  const fy = getTerrainHeight('morvex', fx, fz);
  const g = new THREE.Group();
  g.position.set(fx, fy, fz);
  root.add(g);

  const obsidian = M(0x160f24, { roughness: 0.32, metalness: 0.62 });
  const obsidian2 = M(0x24143a, { roughness: 0.38, metalness: 0.55 });
  const hull = M(0x35204f, { roughness: 0.42, metalness: 0.5 });
  const metal = M(0x3e3552, { roughness: 0.38, metalness: 0.8 });
  const crimson = GLOW(0xff3d81, 2.3);
  const crimsonHot = GLOW(0xff8a6a, 2.5);
  const violet = GLOW(0x9a55ff, 2.0);

  // octagonal tiers
  cyl(g, 21, 24, 2.6, obsidian, 0, 1.3, 0, 8);
  cyl(g, 16.5, 18, 1.8, obsidian2, 0, 3.5, 0, 8);
  torus(g, 21, 0.22, crimson, 0, 2.65, 0, 36).rotation.x = Math.PI / 2;
  // glowing moat ring strip (dark purple with red highlights)
  torus(g, 23.8, 0.4, GLOW(0x7a1e5e, 1.4), 0, 0.3, 0, 44).rotation.x = Math.PI / 2;

  // main hall
  rounded(g, 17, 7.6, 13, 0.6, hull, 0, 7.5, -1.5);
  box(g, 17.4, 0.8, 13.4, obsidian, 0, 11.45, -1.5);
  // battlements
  for (let i = -4; i <= 4; i++) {
    box(g, 1.1, 1.15, 0.8, obsidian, i * 1.9, 12.4, -8.2);
    box(g, 0.8, 1.15, 1.1, obsidian, -8.5, 12.4, -1.5 + i * 1.5);
    box(g, 0.8, 1.15, 1.1, obsidian, 8.5, 12.4, -1.5 + i * 1.5);
  }
  // warm/crimson slit windows along hall
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    box(g, 0.28, 2.3, 0.14, crimson, i * 3.0, 7.7, 5.02, false, false);
    box(g, 0.14, 2.1, 0.28, crimson, -8.52, 7.7, -1.5 + i * 2.6, false, false);
    box(g, 0.14, 2.1, 0.28, crimson, 8.52, 7.7, -1.5 + i * 2.6, false, false);
  }
  // gate house / monstrous maw
  const gate = new THREE.Group();
  gate.position.set(0, 0, 5.2);
  g.add(gate);
  rounded(gate, 11.6, 9.2, 2.6, 0.5, obsidian2, 0, 7.8, 0.6);
  // gate opening
  rounded(gate, 5.4, 6.8, 0.8, 0.9, obsidian, 0, 5.2, 1.8);
  const portalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3d81).multiplyScalar(1.3), toneMapped: false });
  const portal = rounded(gate, 4.3, 5.9, 0.25, 0.8, new THREE.MeshStandardMaterial({ color: 0x25071a, roughness: 0.2, metalness: 0.2, emissive: 0xff2a6a, emissiveIntensity: 1.25 }), 0, 4.75, 2.2, false, false);
  // jagged teeth around the gate (maw)
  for (let i = 0; i < 6; i++) {
    const x = -1.9 + i * 0.76;
    const up = addMesh(gate, new THREE.ConeGeometry(0.34, 1.25, 5), metal, x, 7.72, 2.35);
    up.rotation.x = Math.PI;
    const dn = addMesh(gate, new THREE.ConeGeometry(0.34, 1.25, 5), metal, x, 1.82, 2.35);
    dn.rotation.x = 0.08;
  }
  for (let i = 0; i < 4; i++) {
    const y = 2.5 + i * 1.35;
    for (const sx of [-1, 1]) {
      const tooth = addMesh(gate, new THREE.ConeGeometry(0.28, 1.0, 5), metal, sx * 2.2, y, 2.35);
      tooth.rotation.z = sx * Math.PI / 2;
    }
  }
  // arch crown
  const arch = addMesh(gate, new THREE.TorusGeometry(2.75, 0.5, 10, 26, Math.PI), obsidian, 0, 8.2, 2.15);
  arch.scale.set(1, 1.1, 1);
  const eyesGlow = sphere(gate, 1.0, crimsonHot, 0, 11.3, 2.3, 14, false);
  eyesGlow.scale.set(1.8, 0.55, 0.5);
  // twin gate towers with horns
  for (const sx of [-1, 1]) {
    const tw = new THREE.Group();
    tw.position.set(sx * 5.4, 0, 0.6);
    gate.add(tw);
    cyl(tw, 2.15, 2.6, 15.5, hull, 0, 7.75, 0, 12);
    torus(tw, 2.3, 0.22, metal, 0, 4.4, 0, 18).rotation.x = Math.PI / 2;
    torus(tw, 2.15, 0.22, metal, 0, 10.6, 0, 18).rotation.x = Math.PI / 2;
    torus(tw, 2.2, 0.18, crimson, 0, 12.8, 0, 18).rotation.x = Math.PI / 2;
    // horn pointing up and outward
    const horn = addMesh(tw, new THREE.ConeGeometry(1.15, 5.6, 8), obsidian, sx * 0.9, 17.6, 0.2);
    horn.rotation.z = sx * -0.42;
    sphere(tw, 0.42, crimson, sx * 2.0, 20.2, 0.2, 10, false);
    // glowing eye slits
    for (const y of [5.6, 8.6, 11.2]) {
      box(tw, 0.9, 0.22, 0.16, crimson, 0, y, 2.2, false, false);
    }
  }
  const gateSign = holoSign('MORVEX', { width: 1024, height: 256, bg: '#13030d', accent: '#ff3d81', fg: '#ffe8f1', sub: 'FESTUNG VON LORD KRAWALL' }, 9.0, 2.25);
  gateSign.position.set(0, 13.5, 3.15);
  gate.add(gateSign);

  // main tall spire
  const tower = new THREE.Group();
  tower.position.set(0, 0, -3.4);
  g.add(tower);
  cyl(tower, 3.6, 4.4, 13.5, hull, 0, 18.3, 0, 14);
  torus(tower, 4.05, 0.3, metal, 0, 16.0, 0, 22).rotation.x = Math.PI / 2;
  torus(tower, 3.7, 0.24, crimson, 0, 20.2, 0, 22).rotation.x = Math.PI / 2;
  cyl(tower, 2.7, 3.5, 5.6, obsidian2, 0, 27.8, 0, 12);
  torus(tower, 3.1, 0.26, metal, 0, 29.8, 0, 22).rotation.x = Math.PI / 2;
  // spire window slits
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i % 2) * Math.PI * 0.5;
    for (let k = 0; k < 4; k++) {
      const y = 14.5 + k * 2.8;
      const w = box(tower, 0.34, 1.6, 0.16, k % 2 ? violet : crimson, Math.sin(a) * 3.75, y, Math.cos(a) * 3.75, false, false);
      w.rotation.y = a;
    }
  }
  // horn crown around spire
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const horn = addMesh(tower, new THREE.ConeGeometry(0.72, 5.2, 6), obsidian, Math.cos(a) * 3.5, 31.6, Math.sin(a) * 3.5);
    horn.rotation.z = -Math.cos(a) * 0.35;
    horn.rotation.x = Math.sin(a) * 0.35;
    sphere(tower, 0.26, i % 2 ? violet : crimson, Math.cos(a) * 4.25, 34.2, Math.sin(a) * 4.25, 8, false);
  }
  // apex crystal + beam
  const apex = new THREE.Group();
  apex.position.set(0, 36.0, 0);
  tower.add(apex);
  const apexCrystal = addMesh(apex, new THREE.OctahedronGeometry(1.55, 0), new THREE.MeshStandardMaterial({
    color: 0xff3d81, roughness: 0.12, metalness: 0.25, emissive: 0xff2a6a, emissiveIntensity: 2.0, transparent: true, opacity: 0.94,
  }), 0, 0, 0, false, false);
  apexCrystal.scale.set(0.78, 1.5, 0.78);
  apexCrystal.rotation.y = 0.6;
  torus(apex, 2.4, 0.1, violet, 0, 0, 0, 34).rotation.x = 1.25;
  torus(apex, 2.9, 0.07, crimson, 0, 0, 0, 34).rotation.x = 1.9;
  const apexGlow = glowSprite(0xff3d81, 16, 0.8);
  apex.add(apexGlow);
  const beam = holoBeam(0xff3d81, 1.15, 75, 0.16);
  beam.position.set(0, -2, 0);
  tower.add(beam);

  // side ramparts + spikes
  for (const sx of [-1, 1]) {
    rounded(g, 7.5, 4.4, 9, 0.4, hull, sx * 11.2, 5.8, -2.2);
    for (let i = 0; i < 4; i++) {
      const sp = addMesh(g, new THREE.ConeGeometry(0.65, 3.0, 6), obsidian, sx * (8.4 + i * 1.85), 9.4, -5.8);
      sp.rotation.z = sx * -0.12;
    }
    box(g, 0.3, 2.6, 0.16, crimson, sx * 13.6, 6.2, 2.32, false, false);
    box(g, 2.4, 0.24, 0.18, violet, sx * 11.0, 7.2, 2.32, false, false);
  }
  // giant front steps
  for (let i = 0; i < 5; i++) {
    box(g, 11 - i * 0.4, 0.55, 1.5, obsidian2, 0, 4.4 - i * 0.62, 13.8 + i * 1.25);
    box(g, 10.6 - i * 0.4, 0.06, 0.22, crimson, 0, 4.72 - i * 0.62, 14.48 + i * 1.25, false, false);
  }
  // approach obelisks
  for (const dz of [15.5, 21, 26.2]) {
    for (const sx of [-1, 1]) {
      const x = sx * (6.4 + (dz - 15.5) * 0.12);
      const yb = 0.5;
      const ob = new THREE.Group();
      ob.position.set(x, yb, dz);
      g.add(ob);
      const h = 4.2 - (dz - 15.5) * 0.05;
      addMesh(ob, new THREE.CylinderGeometry(0.55, 0.82, h, 4), obsidian, 0, h / 2, 0);
      addMesh(ob, new THREE.ConeGeometry(0.55, 1.25, 4), obsidian2, 0, h + 0.62, 0);
      sphere(ob, 0.23, dz > 20 ? violet : crimson, 0, h + 1.35, 0, 8, false);
      torus(ob, 0.56, 0.07, crimson, 0, h * 0.55, 0, 4).rotation.x = Math.PI / 2;
    }
  }
  // banners (cloth planes) hanging from gate towers
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x5c0d3a, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide, emissive: 0x30051f, emissiveIntensity: 0.4 });
  for (const sx of [-1, 1]) {
    const b = addMesh(gate, new THREE.PlaneGeometry(1.7, 5.0), bannerMat, sx * 8.25, 8.8, 1.35, false, false);
    b.rotation.y = sx * 0.6;
    const emblem = addMesh(gate, new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3d81).multiplyScalar(1.7), toneMapped: false }), sx * 8.25, 9.5, 1.38, false, false);
    emblem.rotation.y = sx * 0.6;
    const spike = addMesh(gate, new THREE.ConeGeometry(0.42, 1.2, 5), metal, sx * 5.3, 18.7, 0.9);
    spike.rotation.z = sx * -0.3;
  }

  const gateLight = new THREE.PointLight(0xff3d81, 75, 34, 2);
  gateLight.position.set(0, 6.0, 11.0);
  g.add(gateLight);
  const topLight = new THREE.PointLight(0xa45bff, 55, 30, 2);
  topLight.position.set(0, 32, -2);
  g.add(topLight);

  updates.push((dt, t) => {
    apexCrystal.rotation.y += dt * 0.5;
    apexGlow.scale.setScalar(14 + Math.sin(t * 2.2) * 2.2);
    beam.material.opacity = 0.13 + Math.sin(t * 2.4) * 0.04;
    gateLight.intensity = 66 + Math.sin(t * 3.1) * 12;
    portal.material.emissiveIntensity = 1.1 + Math.sin(t * 2.6) * 0.3;
    eyesGlow.scale.x = 1.8 + Math.sin(t * 1.8) * 0.1;
  });
}

function addFissures(root) {
  const curves = [
    [[-70, -30], [-50, -36], [-34, -42], [-14, -56], [6, -66], [26, -70]],
    [[-58, 34], [-44, 20], [-38, 2], [-30, -16], [-22, -30]],
    [[64, 28], [50, 16], [36, 8], [22, 4], [8, 14]],
    [[-10, 2], [2, 6], [14, 2], [24, -6], [0, -18]],
    [[44, -40], [30, -44], [16, -50], [0, -52]],
  ];
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3d7a).multiplyScalar(1.9), toneMapped: false });
  const matHot = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa06a).multiplyScalar(2.1), toneMapped: false });
  curves.forEach((pts, ci) => {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, getTerrainHeight('morvex', x, z) + 0.16, z));
    const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.5);
    const tube = addMesh(root, new THREE.TubeGeometry(curve, 64, 0.35, 6, false), mat, 0, 0, 0, false, false);
    const inner = addMesh(root, new THREE.TubeGeometry(curve, 64, 0.13, 5, false), matHot, 0, 0.06, 0, false, false);
    for (let k = 1; k < 4; k++) {
      const p = curve.getPoint(k / 4);
      const gl = glowSprite(ci % 2 ? 0xff5a8e : 0xb45bff, 4.5, 0.28);
      gl.position.copy(p).add(new THREE.Vector3(0, 0.5, 0));
      root.add(gl);
    }
  });
}

function makeDeadTree(rng, height) {
  const g = new THREE.Group();
  const bark = M(0x1d1128, { roughness: 0.85, metalness: 0.12 });
  const glowMat = GLOW(rng() > 0.5 ? 0xff3d81 : 0x9a55ff, 1.9);
  const trunk = addMesh(g, new THREE.CylinderGeometry(0.16, 0.38, height * 0.62, 7), bark, 0, height * 0.31, 0);
  trunk.rotation.z = (rng() - 0.5) * 0.25;
  const topY = height * 0.6;
  const branches = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + rng();
    const len = height * (0.34 + rng() * 0.22);
    const br = addMesh(g, new THREE.ConeGeometry(0.14, len, 5), bark, Math.cos(a) * len * 0.26, topY + len * 0.26, Math.sin(a) * len * 0.26);
    br.rotation.z = -Math.cos(a) * 0.85;
    br.rotation.x = Math.sin(a) * 0.85;
    const tipX = Math.cos(a) * len * 0.55, tipZ = Math.sin(a) * len * 0.55, tipY = topY + len * 0.55;
    sphere(g, 0.13, glowMat, tipX, tipY, tipZ, 8, false);
    // thorn twig
    const tw = addMesh(g, new THREE.ConeGeometry(0.075, len * 0.5, 4), bark, Math.cos(a + 0.9) * len * 0.3, topY + len * 0.38, Math.sin(a + 0.9) * len * 0.3);
    tw.rotation.z = -Math.cos(a + 0.9) * 0.9;
  }
  return g;
}

function buildFloatingIslands(root, updates) {
  const rng = makeRng(3131);
  const rockMat = M(0x1c102c, { roughness: 0.8, metalness: 0.15, flatShading: true });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9a55ff, roughness: 0.18, metalness: 0.2, emissive: 0x7a35ff, emissiveIntensity: 1.3, flatShading: true });
  const crystalMat2 = new THREE.MeshStandardMaterial({ color: 0xff3d81, roughness: 0.18, metalness: 0.2, emissive: 0xff2a6a, emissiveIntensity: 1.2, flatShading: true });
  const islands = [];
  const spots = [[-34, -6, 13, 3.6], [32, -8, 15, 3.0], [-24, -52, 17, 4.0], [26, -50, 19, 3.4], [-46, 24, 11, 2.4], [44, 26, 12, 2.6], [12, 8, 20, 2.8], [-8, -74, 22, 3.2]];
  spots.forEach(([x, z, h, s], i) => {
    const g = new THREE.Group();
    const baseY = getTerrainHeight('morvex', x, z) + h;
    g.position.set(x, baseY, z);
    root.add(g);
    const rockGeo = new THREE.DodecahedronGeometry(s, 1);
    const pos = rockGeo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const f = 0.8 + rng() * 0.4;
      pos.setXYZ(k, pos.getX(k) * f, pos.getY(k) * f * 0.62, pos.getZ(k) * f);
    }
    rockGeo.computeVertexNormals();
    const rock = addMesh(g, rockGeo, rockMat, 0, 0, 0);
    // inverted rock tip
    const tip = addMesh(g, new THREE.ConeGeometry(s * 0.72, s * 1.5, 7), rockMat, 0, -s * 0.95, 0);
    tip.rotation.x = Math.PI;
    // crystals on top
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const cr = addMesh(g, new THREE.ConeGeometry(0.28 + rng() * 0.3, 1.6 + rng() * 1.6, 5), k % 2 ? crystalMat : crystalMat2, (rng() - 0.5) * s * 1.2, s * 0.42, (rng() - 0.5) * s * 1.2);
      cr.rotation.z = (rng() - 0.5) * 0.4;
    }
    // small chained rock chunks
    for (let k = 0; k < 2; k++) {
      const a = rng() * 6;
      const small = addMesh(g, new THREE.IcosahedronGeometry(0.4 + rng() * 0.3, 0), rockMat, Math.cos(a) * s * 1.1, -s * 0.3 - k * 0.7, Math.sin(a) * s * 1.1);
    }
    const gl = glowSprite(i % 2 ? 0x9a55ff : 0xff3d81, s * 2.8, 0.28);
    gl.position.y = 0.3;
    g.add(gl);
    islands.push({ g, baseY, phase: rng() * 6, speed: 0.35 + rng() * 0.25 });
  });
  updates.push((dt, t) => {
    for (const it of islands) {
      it.g.position.y = it.baseY + Math.sin(t * it.speed + it.phase) * 0.7;
      it.g.rotation.y += dt * 0.035;
    }
  });
}

export function buildMorvex(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'morvex', scene, renderer, palette: PALETTE,
    collectibleCoords: [[-34, 48], [42, 40], [-22, -22]],
    beaconCoords: [],
    weaponPos: null,
    paletteCss: '#ff3d81',
    weatherSpecs: [
      {
        count: 260, colors: ['#ff6b9e', '#b45bff', '#ffa06a'], area: 34, height: 28, yOffset: 0,
        size: 0.34, fall: 0.2, rise: 0.8, drift: [1.2, 0.4], sway: 1.3, swaySpeed: 0.8, additive: true, opacity: 0.9, seed: 91,
      },
      {
        count: 150, colors: ['#6a5478', '#3a2a4d', '#8a6a94'], area: 36, height: 28, yOffset: 0,
        size: 0.3, fall: 1.1, rise: 0.02, drift: [1.5, 0.5], sway: 1.5, additive: false, opacity: 0.5, seed: 92,
      },
    ],
    mistSpecs: [
      { count: 12, color: '#8a2a60', opacity: 0.14, size: 18, seed: 19, height: [1.5, 9], area: 74, blending: THREE.NormalBlending },
      { count: 6, color: '#c04aff', opacity: 0.08, size: 22, seed: 21, height: [5, 12], area: 80, blending: THREE.AdditiveBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;
  const rng = makeRng(7474);

  // ── Lord Krawall's fortress ───────────────────────────────
  buildFortress(root, updates);

  // ── Glowing fissures ──────────────────────────────────────
  addFissures(root);

  // ── Floating obsidian islands ─────────────────────────────
  buildFloatingIslands(root, updates);

  // ── Twisted dead trees ────────────────────────────────────
  const treeSpots = scatterPoints('morvex', {
    seed: 93, count: 16, minR: 16, maxR: 82, avoid: [
      { x: FORTRESS_SITE.x, z: FORTRESS_SITE.z, r: 31 }, { x: -22, z: -22, r: 6 }, { x: -34, z: 48, r: 5 }, { x: 42, z: 40, r: 5 },
    ], minDist: 8,
  });
  for (const p of treeSpots) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y - 0.15, p.z);
    g.rotation.y = rng() * Math.PI * 2;
    g.add(makeDeadTree(rng, 3.4 + p.rng * 3.8));
    root.add(g);
  }

  // ── Crystals, obsidian shards, dark rocks ─────────────────
  const avoid = [
    { x: FORTRESS_SITE.x, z: FORTRESS_SITE.z, r: 28.5 }, { x: -22, z: -22, r: 6 }, { x: -34, z: 48, r: 5 }, { x: 42, z: 40, r: 5 },
    { ...OUTPOST_SITE.morvex, r: 9 }, { ...LANDING_SITE, r: 11 },
  ];
  addScatter(root, 'morvex', {
    geometry: 'rock', count: 75, seed: 94, minScale: 0.55, maxScale: 2.4, colorA: '#1d102d', colorB: '#482552',
    minR: 8, maxR: 89, avoid, roughness: 0.8, metalness: 0.15, minDist: 4.5, name: 'morvex-rocks',
  });
  addScatter(root, 'morvex', {
    geometry: 'shard', count: 75, seed: 95, minScale: 0.55, maxScale: 1.9, colorA: '#170d26', colorB: '#3c2154',
    minR: 10, maxR: 87, avoid, roughness: 0.2, metalness: 0.42, minDist: 4, ySink: 0.15, scaleYFactor: 1.05,
    randomRotXZ: 0.38, castShadow: true, name: 'morvex-shards',
  });
  addScatter(root, 'morvex', {
    geometry: 'crystal', count: 55, seed: 96, minScale: 0.5, maxScale: 1.35, colorA: '#6b2dff', colorB: '#ff3d9e',
    minR: 11, maxR: 86, avoid, roughness: 0.16, metalness: 0.25, emissive: 0x8a3dff, emissiveIntensity: 1.15,
    minDist: 4.2, ySink: 0.5, scaleYFactor: 2.0, randomRotXZ: 0.3, castShadow: false, name: 'morvex-crystals',
  });

  // ── Lightning storm controller ────────────────────────────
  let nextBolt = 2.5;
  updates.push((dt, t, center, ctx) => {
    nextBolt -= dt;
    if (nextBolt <= 0) {
      nextBolt = 3.2 + rng() * 6.5;
      ctx?.env?.triggerLightning?.(0.75 + rng() * 0.55);
    }
  });

  return W;
}
