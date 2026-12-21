import * as THREE from 'three';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, addScatter, holoSign, ringStrip,
} from './worldCommon.js';
import { getTerrainHeight, getLakeSurfaces, LAVA_POOLS, OUTPOST_SITE, LANDING_SITE, scatterPoints } from './terrain.js';
import { getCloudTexture, getHazardTexture } from './textures.js';
import { buildPlanetBase } from './planetCommon.js';
import { createNoise2D, makeRng, fbm } from './utils.js';

const PALETTE = {
  hull: 0x7a3f2c, accent: 0xffb347, glow: 0xff8a3d, css: '#ff7a2f', crate: 0xd9582f,
};

const LAVA_VERT = `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const LAVA_FRAG = `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vPos;
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uCrust;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
    return v;
  }
  void main() {
    vec2 p = vPos.xz * 0.085 + vec2(uSeed, -uSeed);
    float t = uTime * 0.035;
    float n = fbm(p + vec2(t, t * 0.6) + fbm(p * 1.6 - vec2(t * 0.8, 0.0)) * 0.7);
    float n2 = fbm(p * 2.8 - vec2(t * 0.5, t * 0.3));
    float crack = smoothstep(0.46, 0.52, n);
    vec3 col = mix(uMid * 0.75, uCrust, crack * 0.85);
    float hot = smoothstep(0.56, 0.76, n + n2 * 0.2);
    col = mix(col, uHot, hot * 0.9);
    float glowRing = smoothstep(0.78, 0.92, n + n2 * 0.15);
    col += uHot * glowRing * 0.7;
    // brighten near the pool edge slightly
    float edge = smoothstep(0.75, 0.98, length(vUv - 0.5) * 2.0);
    col = mix(col, uMid * 1.15, edge * 0.35);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createVolcano(root, updates) {
  const group = new THREE.Group();
  group.position.set(-17, 22, -108);
  root.add(group);
  const geo = new THREE.CylinderGeometry(5.5, 42, 52, 44, 10, true);
  const pos = geo.attributes.position;
  const noise = createNoise2D(919);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = (y + 26) / 52; // 0 bottom → 1 top
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const bump = 1 + (fbm(noise, Math.cos(a) * 2.2 + 3, Math.sin(a) * 2.2 + h * 3.2, 3) * 0.26 + Math.sin(a * 7 + h * 5) * 0.06) * (1 - h * 0.4);
    pos.setX(i, Math.cos(a) * r * bump);
    pos.setZ(i, Math.sin(a) * r * bump);
    pos.setY(i, y + fbm(noise, a * 1.5, h * 4, 2) * 2.2 * (1 - h * 0.5));
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x33201f, roughness: 0.95, metalness: 0.05, flatShading: true, side: THREE.DoubleSide });
  const cone = addMesh(group, geo, mat, 0, 0, 0, false, false);
  // crater glow
  const crater = addMesh(group, new THREE.CircleGeometry(5.4, 28), GLOW(0xff7a2f, 2.6), 0, 26.4, 0, false, false);
  crater.rotation.x = -Math.PI / 2;
  const craterCore = addMesh(group, new THREE.CircleGeometry(3.0, 22), GLOW(0xffe08a, 3.0), 0, 26.5, 0, false, false);
  craterCore.rotation.x = -Math.PI / 2;
  const glow = glowSprite(0xff6a2a, 110, 0.65);
  glow.position.set(0, 30, 0);
  group.add(glow);
  // lava streaks down the front slopes
  const streakMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a2f).multiplyScalar(2.0), toneMapped: false });
  const streakMat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd56a).multiplyScalar(2.3), toneMapped: false });
  const streakAngles = [1.25, 1.5, 1.78, 2.55];
  for (let s = 0; s < streakAngles.length; s++) {
    const a = streakAngles[s];
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const r = 5 + t * 30;
      const y = 26 - t * 49;
      pts.push(new THREE.Vector3(Math.cos(a + Math.sin(t * 7 + s) * 0.12) * r, y + 0.4, Math.sin(a + Math.sin(t * 5 + s) * 0.1) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = addMesh(group, new THREE.TubeGeometry(curve, 28, 0.34 - s * 0.03, 6, false), s % 2 ? streakMat2 : streakMat, 0, 0, 0, false, false);
    // second thinner branch
    const tube2 = addMesh(group, new THREE.TubeGeometry(curve, 28, 0.15, 5, false), streakMat2, 0.35, 0.3, 0.35, false, false);
  }
  // smoke plume
  const smoke = [];
  const rng = makeRng(551);
  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(0, 27, 0);
  group.add(smokeGroup);
  for (let i = 0; i < 12; i++) {
    const mat2 = new THREE.SpriteMaterial({ map: getCloudTexture(8 + (i % 3)), color: i % 3 === 0 ? '#8a4a3a' : '#3a2526', transparent: true, opacity: 0.32, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(mat2);
    const sc = 8 + rng() * 12;
    sp.scale.set(sc * 1.5, sc, 1);
    sp.position.set((rng() - 0.5) * 8, rng() * 44, (rng() - 0.5) * 8);
    sp.userData = { speed: 2.0 + rng() * 2.4, phase: rng() * 10, baseScale: sc, drift: 0.8 + rng() * 1.4 };
    smokeGroup.add(sp);
    smoke.push(sp);
  }
  updates.push((dt, t) => {
    craterCore.material.color.setRGB(2.5 + Math.sin(t * 3) * 0.5, 1.8 + Math.sin(t * 2.4) * 0.35, 0.6);
    glow.scale.setScalar(105 + Math.sin(t * 1.8) * 10);
    for (const sp of smoke) {
      const u = sp.userData;
      sp.position.y += u.speed * dt;
      sp.position.x += u.drift * dt;
      if (sp.position.y > 58) { sp.position.y = 0; sp.position.x = (Math.random() - 0.5) * 6; sp.position.z = (Math.random() - 0.5) * 6; }
      const grow = 0.7 + (sp.position.y / 58) * 1.8;
      sp.scale.set(u.baseScale * grow * 1.4, u.baseScale * grow, 1);
      sp.material.opacity = 0.36 * Math.sin(Math.min(1, sp.position.y / 58) * Math.PI) + 0.04;
    }
  });
}

function buildForge(root, updates) {
  const fx = 18, fz = -20;
  const fy = getTerrainHeight('ignis', fx, fz);
  const g = new THREE.Group();
  g.position.set(fx, fy, fz);
  root.add(g);
  const metal = M(0x34343e, { roughness: 0.45, metalness: 0.8 });
  const rust = M(0x743424, { roughness: 0.7, metalness: 0.5 });
  const hull = M(0x8a442f, { roughness: 0.55, metalness: 0.45 });
  const dark = M(0x1e1c22, { roughness: 0.6, metalness: 0.6 });
  const hot = GLOW(0xff7a2f, 2.3);
  const hotCore = GLOW(0xffdf8a, 2.6);

  // steel deck
  rounded(g, 12, 0.45, 9.5, 0.12, metal, 0, 0.22, 0);
  const hz = ringStrip(5.4, 6.4, getHazardTexture(), 22, 0.8);
  hz.position.y = 0.47; hz.scale.set(1.05, 1, 0.83);
  g.add(hz);

  // main furnace
  const furnace = new THREE.Group();
  furnace.position.set(-1.6, 0, -1.3);
  g.add(furnace);
  cyl(furnace, 2.5, 2.75, 4.6, dark, 0, 2.75, 0, 24);
  cyl(furnace, 2.72, 2.6, 0.9, hull, 0, 1.15, 0, 24);
  torus(furnace, 2.62, 0.14, metal, 0, 2.2, 0, 30).rotation.x = Math.PI / 2;
  torus(furnace, 2.62, 0.14, metal, 0, 3.6, 0, 30).rotation.x = Math.PI / 2;
  sphere(furnace, 2.55, hull, 0, 5.0, 0, 24).scale.set(1, 0.55, 1);
  // glowing furnace mouth
  rounded(furnace, 2.5, 1.8, 0.4, 0.35, dark, 0, 1.85, 2.55);
  rounded(furnace, 1.85, 1.25, 0.18, 0.3, hot, 0, 1.78, 2.74, false, false);
  for (let i = 0; i < 4; i++) box(furnace, 0.14, 1.35, 0.14, dark, -0.9 + i * 0.6, 1.8, 2.83);
  const fGlow = glowSprite(0xff8a3d, 7.5, 0.75);
  fGlow.position.set(0, 1.9, 2.8);
  furnace.add(fGlow);
  // molten spill
  const spill = addMesh(g, new THREE.CircleGeometry(2.0, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a2f).multiplyScalar(1.8), toneMapped: false }), 0.2, 0.49, 2.6, false, false);
  spill.rotation.x = -Math.PI / 2;
  spill.scale.set(1.6, 0.7, 1);

  // two tall chimneys
  for (const [x, z, h] of [[-4.4, -2.6, 9.5], [-3.0, -3.4, 7.0]]) {
    cyl(g, 0.68, 0.9, h, hull, x, 0.45 + h / 2, z, 16);
    torus(g, 0.75, 0.12, metal, x, 0.45 + h * 0.35, z, 18).rotation.x = Math.PI / 2;
    torus(g, 0.72, 0.12, metal, x, 0.45 + h * 0.7, z, 18).rotation.x = Math.PI / 2;
    torus(g, 0.82, 0.14, hot, x, 0.45 + h - 0.05, z, 18).rotation.x = Math.PI / 2;
    const cap = cyl(g, 0.78, 0.86, 0.45, dark, x, 0.45 + h + 0.15, z, 16);
  }
  // pipes from furnace to chimneys
  const pipeMat = M(0x4a4a56, { roughness: 0.35, metalness: 0.85 });
  const p1 = addMesh(g, new THREE.CylinderGeometry(0.26, 0.26, 3.0, 10), pipeMat, -3.2, 4.4, -2.2, true);
  p1.rotation.z = Math.PI / 2;
  p1.rotation.y = 0.25;
  const p2 = addMesh(g, new THREE.TorusGeometry(0.7, 0.22, 8, 16, Math.PI / 2), pipeMat, -0.5, 5.0, -2.0, true);
  p2.rotation.set(0, 0, Math.PI);
  // big gear wheel
  const gear = new THREE.Group();
  gear.position.set(3.3, 2.4, 2.0);
  gear.rotation.y = -0.35;
  g.add(gear);
  torus(gear, 1.55, 0.24, rust, 0, 0, 0, 28);
  torus(gear, 1.15, 0.12, metal, 0, 0, 0, 26);
  for (let i = 0; i < 8; i++) {
    const sp = box(gear, 2.6, 0.17, 0.17, metal, 0, 0, 0);
    sp.rotation.z = (i / 8) * Math.PI;
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = box(gear, 0.38, 0.42, 0.34, rust, Math.cos(a) * 1.78, Math.sin(a) * 1.78, 0);
    tooth.rotation.z = a + Math.PI / 2;
  }
  sphere(gear, 0.36, hot, 0, 0, 0.05, 12, false);
  cyl(g, 0.35, 0.45, 2.6, dark, 3.6, 1.5, 2.15, 12);
  // control console with holo sign
  rounded(g, 2.4, 1.5, 1.1, 0.14, hull, 4.0, 1.15, -0.4);
  const sign = holoSign('SCHMELZE 07', { width: 768, height: 220, bg: '#1b0b07', accent: '#ffb347', fg: '#ffe9c9', sub: 'KÜHLKREISLAUF KRITISCH' }, 2.6, 0.74);
  sign.position.set(4.0, 2.25, 0.2);
  sign.rotation.y = -0.5;
  g.add(sign);
  cyl(g, 0.05, 0.06, 1.1, metal, 4.0, 1.7, 0.05, 8);
  // anchor chain & scattered metal
  for (const [x, z, r] of [[-5.0, 2.0, 0.4], [1.3, 3.0, -0.3], [5.2, 3.2, 0.8]]) {
    const b = rounded(g, 1.2, 0.75, 0.9, 0.12, metal, x, 0.86, z);
    b.rotation.y = r;
  }
  // light + glow
  const light = new THREE.PointLight(0xff8a3d, 60, 26, 2);
  light.position.set(0, 3.2, 4.0);
  g.add(light);
  const topGlow = glowSprite(0xff8a3d, 10, 0.5);
  topGlow.position.set(-1.6, 5.8, -1.3);
  g.add(topGlow);

  updates.push((dt, t) => {
    gear.rotation.z += dt * 0.35;
    const pulse = 0.85 + Math.sin(t * 4.2) * 0.12 + Math.sin(t * 9.1) * 0.05;
    fGlow.scale.setScalar(7.5 * pulse);
    fGlow.material.opacity = 0.62 + Math.sin(t * 6) * 0.12;
    light.intensity = 55 + Math.sin(t * 5.3) * 10;
  });
}

function makeSmokePlume(root, updates, x, y, z, seed, color = '#3d2b2a', count = 8, spread = 3, riseTo = 22) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  root.add(group);
  const sprites = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({ map: getCloudTexture(4 + (i % 3)), color, transparent: true, opacity: 0.28, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(mat);
    const sc = 2.5 + rng() * 3.5;
    sp.scale.set(sc * 1.3, sc, 1);
    sp.position.set((rng() - 0.5) * spread, rng() * riseTo, (rng() - 0.5) * spread);
    sp.userData = { speed: 1.4 + rng() * 1.8, baseScale: sc, dx: 0.4 + rng() * 0.8 };
    group.add(sp);
    sprites.push(sp);
  }
  updates.push((dt, t) => {
    for (const sp of sprites) {
      const u = sp.userData;
      sp.position.y += u.speed * dt;
      sp.position.x += u.dx * dt;
      if (sp.position.y > riseTo) { sp.position.y = 0; sp.position.x = (Math.random() - 0.5) * spread; }
      const f = sp.position.y / riseTo;
      sp.scale.set(u.baseScale * (0.6 + f * 1.6) * 1.25, u.baseScale * (0.6 + f * 1.6), 1);
      sp.material.opacity = 0.24 * Math.sin(Math.min(1, f) * Math.PI) + 0.03;
    }
  });
}

export function buildIgnis(scene, renderer) {
  const W = buildPlanetBase({
    worldId: 'ignis', scene, renderer, palette: PALETTE,
    collectibleCoords: [[-46, 38], [42, 44], [48, 8], [-48, -26], [14, -64]],
    beaconCoords: [[-38, 30], [34, 6], [18, -28]],
    weaponPos: [-20.2, 24.2],
    paletteCss: '#ff7a2f',
    weatherSpecs: [
      {
        count: 260, colors: ['#ffb347', '#ff7a2f', '#ffe27a', '#ff5a1f'], area: 34, height: 28, yOffset: 0,
        size: 0.34, fall: 0.15, rise: 1.7, drift: [0.9, 0.3], sway: 1.4, swaySpeed: 0.9, additive: true, opacity: 0.95, seed: 31,
      },
      {
        count: 160, colors: ['#6a5a58', '#40373a', '#8a7a72'], area: 36, height: 28, yOffset: 0,
        size: 0.3, fall: 1.5, rise: 0.03, drift: [1.8, 0.5], sway: 1.6, swaySpeed: 0.6, additive: false, opacity: 0.5, seed: 32,
      },
    ],
    mistSpecs: [
      { count: 9, color: '#ff9a5a', opacity: 0.09, size: 16, seed: 9, height: [1.5, 8], area: 65, blending: THREE.AdditiveBlending },
      { count: 7, color: '#4a2a24', opacity: 0.16, size: 18, seed: 11, height: [3, 12], area: 74, blending: THREE.NormalBlending },
    ],
  });
  const root = W.root;
  const updates = W.updates;

  // ── Lava pools ────────────────────────────────────────────
  const pools = getLakeSurfaces('ignis');
  pools.forEach((p, i) => {
    const geo = new THREE.CircleGeometry(p.r * 0.98, 56);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSeed: { value: i * 3.7 + 1.3 },
        uHot: { value: new THREE.Color(0xffe08a).multiplyScalar(2.1) },
        uMid: { value: new THREE.Color(0xff5a1f).multiplyScalar(1.5) },
        uCrust: { value: new THREE.Color(0x2a0d08) },
      },
      vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG,
    });
    const mesh = addMesh(root, geo, mat, p.x, p.y + 0.05, p.z, false, false);
    mesh.renderOrder = 1;
    // glowing rim
    const rim = torus(root, p.r * 0.985, 0.12, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a2f).multiplyScalar(1.4), transparent: true, opacity: 0.55, toneMapped: false }), p.x, p.y + 0.12, p.z, 48);
    rim.rotation.x = Math.PI / 2;
    rim.rotation.z = 0;
    const light = new THREE.PointLight(0xff7a2f, 46, 26, 2);
    light.position.set(p.x, p.y + 3.0, p.z);
    root.add(light);
    // lava bubbles
    const bubbles = [];
    const bubMat = GLOW(0xffc45a, 2.4);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + i;
      const br = p.r * (0.15 + (b % 3) * 0.2);
      const s = sphere(root, 0.32 + (b % 2) * 0.18, bubMat, p.x + Math.cos(a) * br, p.y + 0.1, p.z + Math.sin(a) * br, 10, false);
      s.userData = { phase: b * 1.9 + i };
      bubbles.push(s);
    }
    updates.push((dt, t) => {
      mat.uniforms.uTime.value = t;
      light.intensity = 42 + Math.sin(t * 2.3 + i * 2) * 9;
      for (const b of bubbles) {
        const u = (t * 0.45 + b.userData.phase) % 3;
        b.position.y = p.y + 0.05 + Math.sin(u * Math.PI / 3) * 0.28;
        b.scale.setScalar(Math.max(0.05, Math.sin((u / 3) * Math.PI)));
      }
    });
  });

  // ── Distant volcano ───────────────────────────────────────
  createVolcano(root, updates);

  // ── Industrial forge ruin ─────────────────────────────────
  buildForge(root, updates);

  // ── Basalt columns ────────────────────────────────────────
  const rng = makeRng(1717);
  const colSpots = scatterPoints('ignis', {
    seed: 61, count: 15, minR: 18, maxR: 83, avoid: [
      ...LAVA_POOLS.map((p) => ({ x: p.x, z: p.z, r: p.r + 5 })),
      { x: 18, z: -20, r: 12 }, { x: -38, z: 30, r: 5 }, { x: 34, z: 6, r: 5 }, { x: 18, z: -28, r: 5 },
    ], minDist: 9,
  });
  const basalt = M(0x2b2226, { roughness: 0.88, metalness: 0.08, flatShading: true });
  const basaltTop = M(0x4a322d, { roughness: 0.85, metalness: 0.08, flatShading: true, emissive: 0x5a1a08, emissiveIntensity: 0.25 });
  for (const p of colSpots) {
    const cluster = new THREE.Group();
    cluster.position.set(p.x, p.y - 0.2, p.z);
    root.add(cluster);
    const n = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const ox = (rng() - 0.5) * 3.4, oz = (rng() - 0.5) * 3.4;
      const h = 2.6 + rng() * 5.5;
      const r = 0.65 + rng() * 0.65;
      cyl(cluster, r * (0.85 + rng() * 0.2), r, h, i === 0 ? basaltTop : basalt, ox, h / 2, oz, 6);
      torus(cluster, r * 0.92, 0.05, GLOW(0xff7a2f, 1.5), ox, h * (0.35 + rng() * 0.4), oz, 8).rotation.x = Math.PI / 2;
    }
  }

  // ── Rocks and obsidian shards ─────────────────────────────
  const commonAvoid = [
    ...LAVA_POOLS.map((p) => ({ x: p.x, z: p.z, r: p.r + 3.2 })),
    { x: 18, z: -20, r: 10 }, { ...OUTPOST_SITE.ignis, r: 9 }, { ...LANDING_SITE, r: 11 },
  ];
  addScatter(root, 'ignis', {
    geometry: 'rock', count: 85, seed: 33, minScale: 0.55, maxScale: 2.2, colorA: '#2b1c1b', colorB: '#59332a',
    minR: 8, maxR: 89, avoid: commonAvoid, roughness: 0.9, metalness: 0.06, minDist: 4.5, name: 'ignis-rocks',
  });
  addScatter(root, 'ignis', {
    geometry: 'shard', count: 65, seed: 35, minScale: 0.5, maxScale: 1.5, colorA: '#1b1822', colorB: '#3a2c40',
    minR: 12, maxR: 86, avoid: commonAvoid, roughness: 0.22, metalness: 0.35, minDist: 4.2,
    ySink: 0.15, scaleYFactor: 0.9, randomRotXZ: 0.35, castShadow: true, name: 'ignis-shards',
  });

  // ── Ember vents near lava pools ───────────────────────────
  const ventMat = GLOW(0xff9a3d, 1.8);
  for (const p of pools) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + p.x;
      const x = p.x + Math.cos(a) * (p.r + 1.6), z = p.z + Math.sin(a) * (p.r + 1.6);
      const y = getTerrainHeight('ignis', x, z);
      sphere(root, 0.16 + (i % 2) * 0.08, ventMat, x, y + 0.4, z, 8, false);
    }
  }

  return W;
}
