import * as THREE from 'three';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, addScatter,
} from './worldCommon.js';
import { getTerrainHeight, getLakeSurfaces, ICE_LAKES, OUTPOST_SITE, LANDING_SITE, scatterPoints } from './terrain.js';
import { buildPlanetBase } from './planetCommon.js';
import { makeRng, randRange } from './utils.js';

const PALETTE = {
  hull: 0x3a78b5, accent: 0x8fe8ff, glow: 0x7fdcff, css: '#7ddcff', crate: 0xd9ecfa,
};

let iceTex = null;
function getIceTexture() {
  if (iceTex) return iceTex;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(909);
  const grad = g.createRadialGradient(256, 256, 30, 256, 256, 350);
  grad.addColorStop(0, '#9fdcf5');
  grad.addColorStop(0.55, '#63add9');
  grad.addColorStop(1, '#3c7fb4');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  // frosty patches
  for (let i = 0; i < 40; i++) {
    const x = rng() * 512, y = rng() * 512, r = 20 + rng() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(230,248,255,0.22)');
    gr.addColorStop(1, 'rgba(230,248,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // cracks
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let x = 60 + rng() * 392, y = 60 + rng() * 392;
    let a = rng() * Math.PI * 2;
    g.strokeStyle = `rgba(235,250,255,${0.35 + rng() * 0.4})`;
    g.lineWidth = 1 + rng() * 2.2;
    g.beginPath(); g.moveTo(x, y);
    const steps = 4 + Math.floor(rng() * 6);
    for (let k = 0; k < steps; k++) {
      a += (rng() - 0.5) * 1.2;
      x += Math.cos(a) * (18 + rng() * 32);
      y += Math.sin(a) * (18 + rng() * 32);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // snow dust on top
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.4})`;
    g.fillRect(rng() * 512, rng() * 512, 1 + rng() * 3, 1 + rng() * 3);
  }
  iceTex = new THREE.CanvasTexture(c);
  iceTex.colorSpace = THREE.SRGBColorSpace;
  iceTex.anisotropy = 8;
  return iceTex;
}

function makeSpireCluster(rng, root, x, z, baseY) {
  const g = new THREE.Group();
  g.position.set(x, baseY - 0.3, z);
  root.add(g);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xa9e2fb, roughness: 0.08, metalness: 0.22, transparent: true, opacity: 0.88,
    emissive: 0x1f6fb5, emissiveIntensity: 0.38, clearcoat: 1, clearcoatRoughness: 0.08, flatShading: true,
  });
  const matDark = new THREE.MeshPhysicalMaterial({
    color: 0x5da4d8, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.9,
    emissive: 0x1a4f8a, emissiveIntensity: 0.35, flatShading: true,
  });
  const n = 3 + Math.floor(rng() * 3);
  let maxH = 0;
  for (let i = 0; i < n; i++) {
    const ox = (rng() - 0.5) * 2.6, oz = (rng() - 0.5) * 2.6, h = 4.5 + rng() * 8.5;
    const rad = 0.65 + rng() * 0.95;
    maxH = Math.max(maxH, h);
    const sp = addMesh(g, new THREE.ConeGeometry(rad, h, 6, 2), i === 0 ? mat : matDark, ox, h / 2 - 0.2, oz);
    sp.rotation.y = rng() * 3;
    sp.rotation.z = (rng() - 0.5) * 0.25;
    sp.rotation.x = (rng() - 0.5) * 0.25;
    // smaller companion shard
    const sh = addMesh(g, new THREE.OctahedronGeometry(rad * 0.55, 0), mat, ox + (rng() - 0.5) * 1.6, 0.45, oz + (rng() - 0.5) * 1.6);
    sh.scale.set(0.8, 1.8, 0.8);
    sh.rotation.z = (rng() - 0.5) * 0.6;
  }
  const gl = glowSprite(0x8fe6ff, maxH * 1.1, 0.28);
  gl.position.y = maxH * 0.55;
  g.add(gl);
  return g;
}

function buildWreck(root, updates) {
  const wx = 24, wz = -16;
  const wy = getTerrainHeight('cryon', wx, wz);
  const g = new THREE.Group();
  g.position.set(wx, wy, wz);
  g.rotation.y = 0.55;
  root.add(g);
  const hull = M(0xd7e4ee, { roughness: 0.4, metalness: 0.5 });
  const hullDark = M(0x536b84, { roughness: 0.45, metalness: 0.6 });
  const blue = M(0x2f7fc4, { roughness: 0.4, metalness: 0.5 });
  const dark = M(0x1b2536, { roughness: 0.55, metalness: 0.6 });
  const ice = new THREE.MeshPhysicalMaterial({ color: 0xbfe9fb, roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.82, emissive: 0x2a78b0, emissiveIntensity: 0.25 });
  const snow = M(0xf2fbff, { roughness: 0.85, metalness: 0.02 });

  // scorch mark / dark ice
  const scorch = addMesh(g, new THREE.CircleGeometry(6.2, 30), M(0x243244, { roughness: 0.7, metalness: 0.2, transparent: true, opacity: 0.72 }), 0, 0.06, 0, false, true);
  scorch.rotation.x = -Math.PI / 2;
  // main fuselage, nose buried
  const fuse = new THREE.Group();
  fuse.position.set(0.4, 1.2, 0);
  fuse.rotation.z = 0.32;
  fuse.rotation.x = -0.12;
  g.add(fuse);
  cyl(fuse, 2.0, 2.2, 7.2, hull, 0, 0, 0, 22).rotation.z = Math.PI / 2;
  // nose cone
  const nose = addMesh(fuse, new THREE.ConeGeometry(2.0, 3.2, 22), hullDark, -5.1, 0, 0, true);
  nose.rotation.z = Math.PI / 2;
  // stripes & windows
  torus(fuse, 2.08, 0.14, blue, -1.8, 0, 0, 26).rotation.y = Math.PI / 2;
  torus(fuse, 2.12, 0.15, blue, 1.2, 0, 0, 26).rotation.y = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const win = rounded(fuse, 0.65, 0.5, 0.18, 0.1, M(0x0d1b2e, { roughness: 0.15, metalness: 0.7, emissive: 0x2b8cff, emissiveIntensity: 0.25 }), -1.0 + i * 0.95, 0.62, 2.0);
    win.rotation.x = 0.12;
  }
  // cockpit ring
  addMesh(fuse, new THREE.SphereGeometry(1.85, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.15, clearcoat: 1 }), -2.4, 0.55, 0);
  // torn wing
  const wing = new THREE.Group();
  wing.position.set(0.8, 0.6, -1.6);
  wing.rotation.set(0.35, 0.2, -0.45);
  fuse.add(wing);
  box(wing, 3.4, 0.24, 5.2, hull, 0, 0, -1.4);
  box(wing, 0.7, 0.28, 5.3, blue, 1.1, 0.02, -1.4);
  box(wing, 0.8, 0.5, 0.5, dark, 0.4, 0.15, -4.0);
  // broken wing stub on the other side
  box(fuse, 2.0, 0.25, 1.5, hullDark, 0.2, -0.3, 2.1).rotation.x = 0.25;
  // engine nacelle with cracked glow
  const eng = new THREE.Group();
  eng.position.set(3.2, -0.5, 1.5);
  fuse.add(eng);
  cyl(eng, 1.15, 1.3, 3.6, hullDark, 0, 0, 0, 18).rotation.z = Math.PI / 2;
  torus(eng, 1.2, 0.15, blue, 1.2, 0, 0, 22).rotation.y = Math.PI / 2;
  const engGlowMat = GLOW(0x6fe6ff, 2.2);
  const engDisc = addMesh(eng, new THREE.CircleGeometry(1.0, 22), engGlowMat, 1.85, 0, 0, false, false);
  engDisc.rotation.y = Math.PI / 2;
  const engLight = new THREE.PointLight(0x5fd8ff, 26, 16, 2);
  engLight.position.set(2.6, 0.2, 0);
  eng.add(engLight);
  // snow drifts covering the wreck
  for (const [x, y, z, sx, sy, sz] of [[-2.4, 0.4, 1.6, 3.0, 0.8, 2.2], [1.0, 0.1, 2.4, 3.8, 0.7, 2.0], [3.0, 0.5, -1.0, 2.4, 0.9, 2.2], [-4.5, 0.2, -0.8, 2.2, 0.8, 1.8]]) {
    const d = sphere(g, 1, snow, x, y, z, 14);
    d.scale.set(sx, sy, sz);
  }
  // scattered debris & ice chunks
  for (let i = 0; i < 9; i++) {
    const a = i * 0.9 + 0.4, r = 5.0 + (i % 3) * 1.4;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r * 0.8;
    const b = rounded(g, 0.5 + (i % 3) * 0.3, 0.25 + (i % 2) * 0.2, 0.6 + (i % 4) * 0.2, 0.06, i % 2 ? hullDark : hull, px, 0.25, pz);
    b.rotation.set(i * 0.3, i * 0.8, i * 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + 1.2, r = 3.8 + (i % 2) * 2.4;
    const cr = addMesh(root, new THREE.ConeGeometry(0.5 + (i % 3) * 0.2, 1.8 + (i % 2) * 1.2, 5), ice, wx + Math.cos(a) * r, wy + 0.7, wz + Math.sin(a) * r);
    cr.rotation.z = Math.cos(a) * 0.3;
  }
  // distress beacon
  const beacon = new THREE.Group();
  beacon.position.set(-3.8, 0, 3.9);
  g.add(beacon);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = addMesh(beacon, new THREE.CylinderGeometry(0.05, 0.07, 1.8, 6), dark, Math.cos(a) * 0.3, 0.8, Math.sin(a) * 0.3);
    leg.rotation.z = Math.cos(a) * 0.35; leg.rotation.x = -Math.sin(a) * 0.35;
  }
  const bBox = rounded(beacon, 0.7, 0.9, 0.6, 0.12, blue, 0, 1.8, 0);
  const bLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5566).multiplyScalar(2.4), toneMapped: false });
  sphere(beacon, 0.15, bLightMat, 0, 2.4, 0, 10, false);
  const bGlow = glowSprite(0xff6677, 3.2, 0.6);
  bGlow.position.set(0, 2.4, 0);
  beacon.add(bGlow);
  updates.push((dt, t) => {
    const blink = Math.pow(Math.max(0, Math.sin(t * 3.4)), 3);
    bGlow.material.opacity = 0.15 + blink * 0.75;
    bGlow.scale.setScalar(2.6 + blink * 2.4);
    engLight.intensity = 22 + Math.sin(t * 9) * 6;
  });
}

function buildSnowman(root, x, z, scale = 1, rot = 0) {
  const y = getTerrainHeight('cryon', x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  g.rotation.y = rot;
  root.add(g);
  const snow = M(0xf7fcff, { roughness: 0.85, metalness: 0.01 });
  const coal = M(0x15161c, { roughness: 0.5 });
  const carrot = M(0xff7a2f, { roughness: 0.5 });
  sphere(g, 0.78, snow, 0, 0.7, 0, 16);
  sphere(g, 0.56, snow, 0, 1.62, 0, 14);
  sphere(g, 0.4, snow, 0, 2.3, 0, 14);
  // eyes
  for (const sx of [-0.14, 0.14]) sphere(g, 0.055, coal, sx, 2.38, -0.34, 8);
  // carrot
  const nose = addMesh(g, new THREE.ConeGeometry(0.075, 0.42, 10), carrot, 0, 2.28, -0.56);
  nose.rotation.x = -Math.PI / 2;
  // smile coals
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.25 + (i / 4) * Math.PI * 0.5;
    sphere(g, 0.036, coal, Math.cos(a) * 0.25, 2.08 - Math.sin(a) * 0.06, -0.35 - Math.sin(a) * 0.02, 6);
  }
  // buttons
  for (let i = 0; i < 3; i++) sphere(g, 0.055, coal, 0, 1.86 - i * 0.3, -0.52 + i * 0.035, 8);
  // stick arms
  for (const sx of [-1, 1]) {
    const arm = cyl(g, 0.03, 0.045, 1.0, M(0x5a3f2c, { roughness: 0.9 }), sx * 0.75, 1.85, 0, 6);
    arm.rotation.z = sx * 1.05;
    arm.rotation.x = 0.25;
    const twig = cyl(g, 0.02, 0.03, 0.42, M(0x5a3f2c, { roughness: 0.9 }), sx * 1.08, 2.05, -0.12, 6);
    twig.rotation.z = sx * 0.4;
  }
  // blue scarf
  torus(g, 0.42, 0.1, M(0x3d8bd9, { roughness: 0.6 }), 0, 1.96, 0, 20).rotation.x = Math.PI / 2;
  const tail = box(g, 0.2, 0.72, 0.1, M(0x3d8bd9, { roughness: 0.6 }), 0.28, 1.55, -0.36);
  tail.rotation.z = 0.15;
  // little top hat
  cyl(g, 0.26, 0.28, 0.42, coal, 0, 2.85, 0, 14);
  cyl(g, 0.42, 0.42, 0.06, coal, 0, 2.66, 0, 16);
  torus(g, 0.275, 0.03, GLOW(0x8fe8ff, 1.4), 0, 2.74, 0, 16).rotation.x = Math.PI / 2;
}

export function buildCryon(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'cryon', scene, renderer, palette: PALETTE,
    collectibleCoords: [[-42, 44], [38, 50], [46, 14], [-46, -24], [4, -64]],
    beaconCoords: [[-36, 28], [34, 6], [2, -30]],
    weaponPos: [-26.0, 26.5],
    paletteCss: '#7ddcff',
    weatherSpecs: [
      {
        count: 420, colors: ['#ffffff', '#d6f1ff', '#eaf8ff'], area: 35, height: 30, yOffset: 0,
        size: 0.29, fall: 2.2, rise: 0.02, drift: [0.9, 0.25], sway: 1.5, swaySpeed: 0.7, additive: false, opacity: 0.92, seed: 51,
      },
      {
        count: 110, colors: ['#c8f3ff', '#ffffff', '#b48cff'], area: 32, height: 22, yOffset: 0,
        size: 0.32, fall: 0.35, rise: 0.2, drift: [0.5, 0.2], sway: 1.1, additive: true, opacity: 0.75, seed: 52,
      },
    ],
    mistSpecs: [
      { count: 12, color: '#dff4ff', opacity: 0.14, size: 17, seed: 14, height: [1.5, 8], area: 74, blending: THREE.NormalBlending },
      { count: 6, color: '#9fe4ff', opacity: 0.08, size: 22, seed: 16, height: [4, 11], area: 80, blending: THREE.AdditiveBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;
  const rng = makeRng(6161);

  // ── Frozen lakes ──────────────────────────────────────────
  const lakes = getLakeSurfaces('cryon');
  const iceMat = new THREE.MeshStandardMaterial({
    map: getIceTexture(), color: 0xffffff, roughness: 0.07, metalness: 0.35, emissive: 0x1f6da8, emissiveIntensity: 0.25,
    transparent: true, opacity: 0.93,
  });
  const chunkMat = new THREE.MeshPhysicalMaterial({ color: 0xbfeafb, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85, emissive: 0x2a7fc0, emissiveIntensity: 0.3, flatShading: true });
  lakes.forEach((p, i) => {
    const geo = new THREE.CircleGeometry(p.r * 0.97, 60);
    geo.rotateX(-Math.PI / 2);
    const m = addMesh(root, geo, iceMat, p.x, p.y + 0.04, p.z, false, true);
    m.renderOrder = 0;
    // icy rim chunks
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + i * 0.4;
      const rr = p.r * (0.96 + rng() * 0.05);
      const cx = p.x + Math.cos(a) * rr, cz = p.z + Math.sin(a) * rr;
      const cy = getTerrainHeight('cryon', cx, cz);
      const ch = addMesh(root, new THREE.ConeGeometry(0.45 + rng() * 0.5, 1.0 + rng() * 1.4, 5), chunkMat, cx, cy + 0.35, cz);
      ch.rotation.z = (rng() - 0.5) * 0.6;
      ch.rotation.y = rng() * 3;
    }
    const gl = glowSprite(0x8fe6ff, p.r * 2.2, 0.18);
    gl.position.set(p.x, p.y + 0.3, p.z);
    root.add(gl);
  });

  // ── Ice spire clusters ────────────────────────────────────
  const spireSpots = scatterPoints('cryon', {
    seed: 71, count: 15, minR: 16, maxR: 84, avoid: [
      ...ICE_LAKES.map((p) => ({ x: p.x, z: p.z, r: p.r + 4 })),
      { x: 24, z: -16, r: 11 }, { x: -36, z: 28, r: 5 }, { x: 34, z: 6, r: 5 }, { x: 2, z: -30, r: 5 },
    ], minDist: 10,
  });
  for (const p of spireSpots) {
    makeSpireCluster(rng, root, p.x, p.z, p.y);
  }
  // hand-placed framing spires
  for (const [x, z] of [[-13, 42], [15, 40], [34, 31], [-36, -2], [12, -8]]) {
    makeSpireCluster(rng, root, x, z, getTerrainHeight('cryon', x, z));
  }

  // ── Crashed survey ship ───────────────────────────────────
  buildWreck(root, updates);

  // ── Snowmen crew ──────────────────────────────────────────
  buildSnowman(root, -9.6, 28.2, 1.0, 0.4);
  buildSnowman(root, -8.8, 27.2, 0.72, -0.3);
  buildSnowman(root, 8.2, 28.6, 0.9, 0.1);
  buildSnowman(root, 20.6, 24.2, 0.82, -0.5);

  // ── Snow drifts, ice crystals, snow-capped rocks ──────────
  const avoid = [
    ...ICE_LAKES.map((p) => ({ x: p.x, z: p.z, r: p.r + 1.6 })),
    { x: 24, z: -16, r: 11 }, { ...OUTPOST_SITE.cryon, r: 9 }, { ...LANDING_SITE, r: 11 },
  ];
  addScatter(root, 'cryon', {
    geometryFactory: () => new THREE.SphereGeometry(1, 12, 7), count: 65, seed: 81, minScale: 1.4, maxScale: 3.8,
    colorA: '#d9ecf8', colorB: '#ffffff', minR: 8, maxR: 88, avoid, minDist: 5, roughness: 0.85, metalness: 0.02,
    ySink: 0.32, scaleYFactor: 0.17, randomRotXZ: 0.05, castShadow: false, name: 'cryon-drifts',
  });
  addScatter(root, 'cryon', {
    geometry: 'rock', count: 70, seed: 82, minScale: 0.5, maxScale: 2.0, colorA: '#6e8eab', colorB: '#cfe6f4',
    minR: 9, maxR: 88, avoid, minDist: 4.2, roughness: 0.78, metalness: 0.04, name: 'cryon-rocks',
  });
  addScatter(root, 'cryon', {
    geometry: 'crystal', count: 60, seed: 83, minScale: 0.45, maxScale: 1.05, colorA: '#9fe6ff', colorB: '#e5f8ff',
    minR: 10, maxR: 86, avoid, minDist: 4, roughness: 0.1, metalness: 0.25, emissive: 0x3faeff, emissiveIntensity: 0.9,
    flatShading: true, ySink: 0.42, scaleYFactor: 2.1, randomRotXZ: 0.32, castShadow: false, name: 'cryon-crystals',
  });

  // ── Twinkling ground sparkles near the player ─────────────
  const sparkles = new THREE.Group();
  root.add(sparkles);
  const sparkMat = GLOW(0xd6f6ff, 2.0);
  for (let i = 0; i < 26; i++) {
    const s = sphere(sparkles, 0.06 + rng() * 0.04, sparkMat, (rng() - 0.5) * 46, 0.3 + rng() * 1.2, (rng() - 0.5) * 46, 5, false);
    s.userData = { phase: rng() * 10 };
  }
  updates.push((dt, t) => {
    sparkles.children.forEach((s, i) => {
      const k = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + s.userData.phase + i));
      s.scale.setScalar(k);
      s.position.y += Math.sin(t * 0.8 + i) * dt * 0.12;
    });
  });

  return W;
}
