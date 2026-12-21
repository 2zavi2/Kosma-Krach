import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  M, GLOW, addMesh, box, rounded, cyl, torus, sphere, glowSprite, holoSign, ringStrip,
  createWeather, createMist, createWeaponPod, disposeGroup,
} from './worldCommon.js';
import {
  getDeckTexture, getPadTexture, getHazardTexture, getFacadeTexture,
} from './textures.js';
import { createShipMesh } from './shipMesh.js';
import { getPresetBlueprint } from './shipData.js';
import { createWeaponMesh } from './character.js';
import { WEAPONS, WEAPON_ORDER } from './config.js';
import { makeRng } from './utils.js';

export function buildBase(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'world-basis';
  scene.add(root);
  const updates = [];
  const animated = [];
  const interactables = [];
  const aniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  const R = 44.5;

  const metal = M(0x26344c, { roughness: 0.42, metalness: 0.72 });
  const metalDark = M(0x141d2e, { roughness: 0.5, metalness: 0.75 });
  const white = M(0xe8eef5, { roughness: 0.38, metalness: 0.35 });
  const blue = M(0x2e6f9e, { roughness: 0.42, metalness: 0.5 });
  const cyanGlow = GLOW(0x4fe3ff, 2.2);
  const amberGlow = GLOW(0xffc43d, 2.0);
  const warmGlow = GLOW(0xffd28a, 1.8);

  // ── Main deck ─────────────────────────────────────────────
  const deckMat = new THREE.MeshStandardMaterial({
    map: getDeckTexture(aniso), roughness: 0.58, metalness: 0.48, color: 0xd9e4f2,
  });
  const deck = addMesh(root, new THREE.CircleGeometry(R, 96), deckMat, 0, 0, 0, false, true);
  deck.rotation.x = -Math.PI / 2;

  // deck rim
  const rim = addMesh(root, new THREE.CylinderGeometry(R + 0.15, R + 0.25, 0.55, 96, 1, true), metal, 0, -0.28, 0);
  const side = addMesh(root, new THREE.CylinderGeometry(R, R - 2.4, 2.8, 96, 1, true), metalDark, 0, -1.95, 0);
  torus(root, R - 0.12, 0.09, cyanGlow, 0, -0.58, 0, 96).rotation.x = Math.PI / 2;
  torus(root, R - 0.5, 0.07, amberGlow, 0, -1.25, 0, 96).rotation.x = Math.PI / 2;

  // under-structure
  cyl(root, 25, 13, 8.5, metalDark, 0, -7.6, 0, 40);
  torus(root, 24.5, 0.4, cyanGlow, 0, -3.35, 0, 64).rotation.x = Math.PI / 2;
  torus(root, 18.8, 0.35, amberGlow, 0, -5.6, 0, 64).rotation.x = Math.PI / 2;
  const nozzleMat = M(0x1a2334, { roughness: 0.5, metalness: 0.8 });
  const engineGlow = GLOW(0x66eaff, 2.4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ex = Math.cos(a) * 14, ez = Math.sin(a) * 14;
    cyl(root, 2.4, 3.8, 4.4, nozzleMat, ex, -11.3, ez, 22);
    torus(root, 3.6, 0.24, cyanGlow, ex, -13.4, ez, 26).rotation.x = Math.PI / 2;
    const disc = addMesh(root, new THREE.CircleGeometry(3.2, 24), engineGlow, ex, -13.55, ez, false, false);
    disc.rotation.x = Math.PI / 2;
    cyl(root, 0.6, 0.6, 3.6, metal, ex, -8.6, ez, 10);
  }

  // ── Railing ───────────────────────────────────────────────
  const railR = 43.35;
  torus(root, railR, 0.065, metal, 0, 0.56, 0, 120).rotation.x = Math.PI / 2;
  torus(root, railR, 0.065, metal, 0, 1.02, 0, 120).rotation.x = Math.PI / 2;
  torus(root, railR, 0.035, white, 0, 1.33, 0, 120).rotation.x = Math.PI / 2;
  const postGeo = new THREE.CylinderGeometry(0.085, 0.11, 1.35, 8);
  const postMesh = new THREE.InstancedMesh(postGeo, white, 48);
  const tipMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 8), cyanGlow, 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * railR, 0.68, Math.sin(a) * railR);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    postMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 1.4;
    dummy.updateMatrix();
    tipMesh.setMatrixAt(i, dummy.matrix);
  }
  postMesh.castShadow = true;
  root.add(postMesh, tipMesh);

  // ── Central hologram plaza ────────────────────────────────
  const holoPos = new THREE.Vector3(0, 0, 1.8);
  const holo = new THREE.Group();
  holo.position.copy(holoPos);
  root.add(holo);
  cyl(holo, 2.5, 2.8, 0.34, metalDark, 0, 0.17, 0, 36);
  torus(holo, 2.45, 0.07, cyanGlow, 0, 0.36, 0, 40).rotation.x = Math.PI / 2;
  torus(holo, 1.85, 0.045, amberGlow, 0, 0.37, 0, 36).rotation.x = Math.PI / 2;
  cyl(holo, 0.55, 0.85, 0.55, metal, 0, 0.6, 0, 20);
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd8ff).multiplyScalar(1.2), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.0, 4.2, 28, 1, true), beamMat);
  beamMesh.position.y = 2.8; beamMesh.castShadow = false;
  holo.add(beamMesh);
  const holoPlanet = new THREE.Group();
  holoPlanet.position.y = 3.55;
  holo.add(holoPlanet);
  const wireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5fe8ff).multiplyScalar(2.0), wireframe: true, toneMapped: false });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x1d5d8f, emissive: 0x2fbce8, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 });
  const hp = addMesh(holoPlanet, new THREE.IcosahedronGeometry(1.02, 2), coreMat, 0, 0, 0, false, false);
  addMesh(holoPlanet, new THREE.SphereGeometry(1.12, 14, 10), wireMat, 0, 0, 0, false, false);
  const hRing = torus(holoPlanet, 1.65, 0.03, GLOW(0xffc43d, 1.8), 0, 0, 0, 48);
  hRing.rotation.x = 1.15; hRing.rotation.y = 0.2;
  const hRing2 = torus(holoPlanet, 1.42, 0.018, GLOW(0x8ff3ff, 1.6), 0, 0, 0, 42);
  hRing2.rotation.x = 1.9; hRing2.rotation.z = 0.5;
  const satellites = [];
  for (let i = 0; i < 3; i++) {
    const sat = sphere(holoPlanet, 0.105, GLOW(i === 1 ? 0xffc43d : 0x9ff5ff, 2.2), 0, 0, 0, 8, false);
    satellites.push(sat);
  }
  const hLight = new THREE.PointLight(0x4fd8ff, 34, 15, 2);
  hLight.position.set(0, 3.2, 0);
  holo.add(hLight);
  updates.push((dt, t) => {
    holoPlanet.rotation.y += dt * 0.35;
    hRing.rotation.z += dt * 0.22;
    hRing2.rotation.y -= dt * 0.18;
    hp.position.y = Math.sin(t * 1.1) * 0.06;
    for (let i = 0; i < satellites.length; i++) {
      const a = t * (0.55 + i * 0.16) + (i / 3) * Math.PI * 2;
      satellites[i].position.set(Math.cos(a) * 1.55, Math.sin(a * 1.4) * 0.35, Math.sin(a) * 1.55);
    }
    beamMat.opacity = 0.08 + Math.sin(t * 1.7) * 0.025;
  });

  // ── Command tower ─────────────────────────────────────────
  const cmd = new THREE.Group();
  cmd.position.set(-17, 0, -22);
  root.add(cmd);
  const facadeA = new THREE.MeshStandardMaterial({ map: getFacadeTexture(1, '#ffd27a'), roughness: 0.5, metalness: 0.45 });
  const facadeB = new THREE.MeshStandardMaterial({ map: getFacadeTexture(2, '#8fe8ff'), roughness: 0.5, metalness: 0.45 });
  const roofMat = M(0x1b2638, { roughness: 0.5, metalness: 0.7 });
  box(cmd, 11.4, 0.7, 9.4, metal, 0, 0.35, 0);
  addMesh(cmd, new THREE.BoxGeometry(10, 8, 8), [facadeA, facadeA, roofMat, metalDark, facadeA, facadeA], 0, 4.6, 0);
  box(cmd, 10.25, 0.35, 8.25, white, 0, 8.7, 0);
  box(cmd, 8.8, 0.2, 6.9, cyanGlow, 0, 8.95, 0, false, false);
  addMesh(cmd, new THREE.BoxGeometry(6.6, 3.2, 5.6), [facadeB, facadeB, roofMat, roofMat, facadeB, facadeB], 0, 10.6, -0.3);
  box(cmd, 7.4, 0.45, 6.4, white, 0, 12.4, -0.3);
  // corner pillars + trims
  for (const sx of [-1, 1]) {
    box(cmd, 0.4, 8.4, 0.4, white, sx * 5.0, 4.6, 4.0);
    box(cmd, 0.22, 7.8, 0.12, cyanGlow, sx * 5.0, 4.4, 4.22, false, false);
    box(cmd, 0.4, 8.4, 0.4, white, sx * 5.0, 4.6, -4.0);
  }
  // entrance
  rounded(cmd, 2.9, 3.7, 0.5, 0.4, metalDark, 0, 2.55, 4.05);
  rounded(cmd, 2.15, 3.2, 0.3, 0.35, M(0x203650, { roughness: 0.25, metalness: 0.55, emissive: 0x2f9fd0, emissiveIntensity: 0.55 }), 0, 2.42, 4.28);
  box(cmd, 0.16, 3.4, 0.2, cyanGlow, -1.42, 2.55, 4.3, false, false);
  box(cmd, 0.16, 3.4, 0.2, cyanGlow, 1.42, 2.55, 4.3, false, false);
  box(cmd, 3.1, 0.18, 0.2, cyanGlow, 0, 4.42, 4.3, false, false);
  box(cmd, 5.6, 0.2, 2.2, metal, 0, 0.3, 5.4);
  box(cmd, 5.6, 0.2, 2.2, metal, 0, 0.12, 7.2);
  // sign above entrance
  const sign1 = holoSign('AURORA BASIS', { width: 1024, height: 220, bg: '#06131f', accent: '#4fe3ff', fg: '#f2fbff', sub: 'KOMMANDO · SEKTOR 7 · CREW 10/10' }, 7.6, 1.63);
  sign1.position.set(0, 7.2, 4.12);
  cmd.add(sign1);
  // vents on side
  for (let i = 0; i < 4; i++) box(cmd, 1.1, 0.16, 0.1, metalDark, -4.3 + (i % 2) * 0.0, 2.2 + i * 0.55, 4.08);
  for (let i = 0; i < 4; i++) box(cmd, 0.1, 0.16, 1.1, metalDark, 5.06, 2.2 + i * 0.55, 1.8);
  // antenna mast + dish
  cyl(cmd, 0.16, 0.3, 9.2, white, -1.6, 17.1, -1.4, 12);
  torus(cmd, 0.45, 0.09, amberGlow, -1.6, 14.4, -1.4).rotation.x = Math.PI / 2;
  torus(cmd, 0.32, 0.07, cyanGlow, -1.6, 16.5, -1.4).rotation.x = Math.PI / 2;
  sphere(cmd, 0.24, GLOW(0xff5566, 2.4), -1.6, 21.85, -1.4, 12, false);
  const cmdDish = new THREE.Group();
  cmdDish.position.set(1.9, 14.0, -0.8);
  const dishMesh = addMesh(cmdDish, new THREE.SphereGeometry(1.35, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.5), white, 0, 0, 0);
  dishMesh.rotation.x = -1.1;
  dishMesh.material.side = THREE.DoubleSide;
  cyl(cmdDish, 0.05, 0.05, 1.4, metal, 0, 0.48, 0.58, 6).rotation.x = 0.8;
  sphere(cmdDish, 0.15, cyanGlow, 0, 1.05, 1.08, 8, false);
  cmd.add(cmdDish);
  cyl(cmdDish, 0.14, 0.2, 1.6, metal, 0, -1.0, 0, 10);
  const cmdLight = new THREE.PointLight(0xffd28a, 36, 22, 2);
  cmdLight.position.set(0, 5.2, 7.0);
  cmd.add(cmdLight);
  updates.push((dt) => { cmdDish.rotation.y += dt * 0.28; });

  // ── Workshop hangar ───────────────────────────────────────
  const shop = new THREE.Group();
  shop.position.set(18, 0, -22);
  root.add(shop);
  const shopHull = M(0x2d6d9c, { roughness: 0.45, metalness: 0.5 });
  const shopFacade = new THREE.MeshStandardMaterial({ map: getFacadeTexture(4, '#ffd79a'), roughness: 0.48, metalness: 0.45 });
  box(shop, 12.6, 0.55, 9.4, metal, 0, 0.28, 0);
  addMesh(shop, new THREE.BoxGeometry(11.6, 7.2, 8.6), [shopFacade, shopFacade, roofMat, metalDark, shopFacade, shopFacade], 0, 4.2, 0);
  box(shop, 11.9, 0.4, 8.9, shopHull, 0, 7.95, 0);
  box(shop, 10.4, 0.25, 7.4, white, 0, 8.22, -0.2);
  // large open bay
  rounded(shop, 8.1, 4.7, 0.7, 0.25, metalDark, 0, 2.95, 4.12);
  box(shop, 7.5, 4.2, 0.12, M(0x070d17, { roughness: 0.8, metalness: 0.2 }), 0, 2.92, 4.02, false, false);
  box(shop, 7.6, 0.16, 0.2, amberGlow, 0, 5.18, 4.46, false, false);
  box(shop, 0.16, 4.4, 0.2, amberGlow, -3.95, 2.95, 4.46, false, false);
  box(shop, 0.16, 4.4, 0.2, amberGlow, 3.95, 2.95, 4.46, false, false);
  // strip lights inside bay
  for (const x of [-2.6, 0, 2.6]) box(shop, 1.7, 0.09, 0.3, warmGlow, x, 4.95, 4.0, false, false);
  // half-built engine inside
  cyl(shop, 0.85, 1.05, 1.8, metal, -1.9, 1.6, 3.2, 20).rotation.x = Math.PI / 2;
  torus(shop, 0.86, 0.12, amberGlow, -1.9, 1.6, 4.12, 22);
  torus(shop, 0.88, 0.08, cyanGlow, -1.9, 1.6, 2.85, 22);
  box(shop, 0.7, 0.6, 2.0, metalDark, -1.9, 0.65, 3.2);
  // tool rack + workbench silhouette
  box(shop, 2.0, 1.05, 0.7, metal, 2.2, 0.95, 3.5);
  box(shop, 1.4, 0.7, 0.2, metalDark, 2.2, 2.0, 3.85);
  for (const x of [1.6, 2.05, 2.5, 2.95]) {
    cyl(shop, 0.04, 0.04, 0.6, white, x, 2.15, 3.86, 6).rotation.z = 0.15;
  }
  // awning over bay entrance
  box(shop, 9.6, 0.22, 2.4, shopHull, 0, 5.85, 5.05);
  box(shop, 9.64, 0.08, 0.3, amberGlow, 0, 5.72, 6.22, false, false);
  for (const sx of [-1, 1]) {
    cyl(shop, 0.09, 0.09, 0.9, metal, sx * 4.4, 5.3, 6.1, 8);
  }
  // facade sign
  const sign2 = holoSign('WERKSTATT', { width: 1024, height: 230, bg: '#160d05', accent: '#ffb93d', fg: '#fff4dd', sub: 'RAUMSCHIFF-BUILDER · [B] · SCHRAUBEN & STAUNEN' }, 7.6, 1.7);
  sign2.position.set(0, 6.9, 4.38);
  shop.add(sign2);
  // rooftop details: vents & crane
  for (const x of [-3.2, -1.7, 1.6]) {
    rounded(shop, 1.1, 0.9, 1.3, 0.15, metal, x, 8.75, -1.2);
    cyl(shop, 0.32, 0.32, 0.25, metalDark, x, 9.3, -1.2, 12);
    torus(shop, 0.33, 0.05, amberGlow, x, 9.43, -1.2).rotation.x = Math.PI / 2;
  }
  // crane arm
  cyl(shop, 0.16, 0.22, 6.4, shopHull, 5.0, 11.2, -2.6, 10);
  const arm = box(shop, 0.25, 0.25, 6.2, amberGlow, 5.0, 14.2, -0.2, false, false);
  arm.rotation.x = 0.28;
  cyl(shop, 0.03, 0.03, 3.0, metal, 5.0, 13.2, 2.5, 6);
  torus(shop, 0.24, 0.07, metal, 5.0, 11.65, 2.5, 14);
  // side tanks & pipes
  for (const z of [-1.6, 0.4]) {
    cyl(shop, 0.58, 0.58, 2.4, shopHull, -6.35, 1.35, z, 16);
    sphere(shop, 0.58, white, -6.35, 2.55, z, 16).scale.set(1, 0.55, 1);
    torus(shop, 0.6, 0.07, amberGlow, -6.35, 1.9, z).rotation.x = Math.PI / 2;
  }
  cyl(shop, 0.12, 0.12, 5.2, metal, -6.35, 4.2, -0.6, 8).rotation.x = Math.PI / 2;
  // puddle of soft blue light strip outside
  const shopLight = new THREE.PointLight(0xffb45e, 50, 24, 2);
  shopLight.position.set(0, 4.4, 6.0);
  shop.add(shopLight);

  // Workshop terminal (interactable)
  const term = new THREE.Group();
  term.position.set(18, 0, -16.15);
  root.add(term);
  cyl(term, 0.75, 0.95, 0.25, metalDark, 0, 0.125, 0, 18);
  cyl(term, 0.16, 0.22, 1.05, metal, 0, 0.75, 0, 12);
  const tScreen = rounded(term, 1.25, 0.8, 0.16, 0.08, metal, 0, 1.52, 0.08);
  tScreen.rotation.x = -0.55;
  const screen = holoSign('BUILDER', { width: 512, height: 256, bg: '#07131f', accent: '#ffb93d', fg: '#fff3d6', sub: 'TERMINAL · [E]' }, 1.12, 0.56);
  screen.position.set(0, 1.55, 0.19);
  screen.rotation.x = -0.55;
  term.add(screen);
  const termLight = new THREE.PointLight(0xffb93d, 8, 5, 2);
  termLight.position.set(0, 1.8, 0.8);
  term.add(termLight);
  interactables.push({
    id: 'basis_builder_terminal', kind: 'builder', label: 'Raumschiff-Builder öffnen', pos: new THREE.Vector3(18, 1.2, -15.7), radius: 3.4,
  });

  // ── Back-wall crates around the workshop ──────────────────
  const crateColors = [0xd9793a, 0x2e7f9e, 0xe9eef4, 0xffc43d, 0x5b4b8a];
  // yOff = Höhe der Unterkante über dem Deck (0 = steht auf dem Deck, yOff = Höhe des unteren
  // Kistendecks für die aufgestapelten Kisten). Die Kisten stehen alle VOR der Werkstatt-Plattform
  // (die Plattform reicht nur bis z ≈ −17,3), deshalb darf kein Plattform-Versatz dazu – sonst
  // schwebten die Kisten 0,28 m über dem Boden und die Stapel hätten eine Lücke.
  const crateSpots = [
    [10.2, -14.9, 1.1, 0, 0.25], [11.5, -13.4, 0.85, 1, -0.2], [10.4, -14.7, 0.8, 3, 0.5, 1.10],
    [25.6, -14.6, 1.15, 1, 0.2], [26.6, -13.0, 0.9, 2, -0.35], [25.7, -14.5, 0.8, 0, -0.3, 1.15],
    [28.2, -16.2, 1.2, 4, 0.1], [7.4, -17.2, 0.95, 2, 0.4],
  ];
  for (const [x, z, s, ci, rot, yOff = 0] of crateSpots) {
    const g = new THREE.Group();
    g.position.set(x, s * 0.5 + yOff, z);
    g.rotation.y = rot;
    const cm = M(crateColors[ci % crateColors.length], { roughness: 0.55, metalness: 0.3 });
    rounded(g, s, s, s, 0.09, cm, 0, 0, 0);
    box(g, s * 1.02, s * 0.16, s * 1.02, white, 0, s * 0.18, 0);
    box(g, s * 1.02, s * 0.1, s * 1.02, metalDark, 0, -s * 0.34, 0);
    box(g, s * 0.3, s * 0.06, s * 1.04, cyanGlow, 0, 0, 0, false, false);
    root.add(g);
  }
  // barrels near workshop (Höhe 1,05 → Mittelpunkt 0,525, damit die Fässer auf dem Deck stehen statt 0,3 m zu schweben)
  for (const [x, z, col] of [[8.4, -15.4, 0xff9b3d], [9.0, -14.5, 0x4fc3e8], [27.2, -14.8, 0xffc43d]]) {
    cyl(root, 0.42, 0.42, 1.05, M(0x2a3445, { roughness: 0.5, metalness: 0.6 }), x, 0.525, z, 14);
    torus(root, 0.43, 0.05, GLOW(col, 1.8), x, 1.05, z, 16).rotation.x = Math.PI / 2;
    torus(root, 0.43, 0.05, GLOW(col, 1.8), x, 0.6, z, 16).rotation.x = Math.PI / 2;
  }

  // ── Landing pads ──────────────────────────────────────────
  function makePad(x, z, label, accentHex, accentCss) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    root.add(g);
    cyl(g, 6.2, 6.45, 0.3, metalDark, 0, 0.15, 0, 56);
    const topMat = new THREE.MeshStandardMaterial({ map: getPadTexture(label, accentCss, aniso), roughness: 0.55, metalness: 0.42, color: 0xe6edf5 });
    const top = addMesh(g, new THREE.CircleGeometry(6.18, 64), topMat, 0, 0.305, 0, false, true);
    top.rotation.x = -Math.PI / 2;
    const r = torus(g, 6.2, 0.08, GLOW(accentHex, 2.0), 0, 0.3, 0, 64);
    r.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      cyl(g, 0.14, 0.18, 0.24, metal, Math.cos(a) * 6.65, 0.14, Math.sin(a) * 6.65, 8);
      sphere(g, 0.11, GLOW(i % 2 ? accentHex : 0xffc43d, 2.2), Math.cos(a) * 6.65, 0.32, Math.sin(a) * 6.65, 8, false);
    }
    const hz = ringStrip(6.68, 7.25, getHazardTexture(), 20, 0.75);
    hz.position.y = 0.035;
    g.add(hz);
    return g;
  }
  makePad(21, 12.5, 'PAD 01', 0x4fe3ff, '#4fe3ff');
  makePad(-21, 12.5, 'PAD 02', 0xffb93d, '#ffc43d');

  // Display ship on pad 02 (the Manta-X waiting to be unlocked)
  const mantaBp = getPresetBlueprint('manta');
  const displayShip = createShipMesh(mantaBp, { scale: 1.12, withFlames: false });
  displayShip.position.set(-21, 2.1, 12.5);
  displayShip.rotation.y = 0.38;
  root.add(displayShip);
  // holographic pedestal ring + spotlight
  const displayRing = torus(root, 4.5, 0.045, GLOW(0xffc43d, 1.6), -21, 0.55, 12.5, 44);
  displayRing.rotation.x = Math.PI / 2;
  const displayLight = new THREE.PointLight(0xffc98a, 22, 14, 2);
  displayLight.position.set(-21, 5.5, 12.5);
  root.add(displayLight);
  updates.push((dt, t) => { displayShip.position.y = 2.1 + Math.sin(t * 0.9) * 0.06; });
  interactables.push({
    id: 'basis_hangar_terminal', kind: 'hangar', label: 'Hangar-Terminal · Schiffe wählen', pos: new THREE.Vector3(-15.6, 1.0, 16.2), radius: 3.0,
  });
  // small hangar console by pad 02
  const hc = new THREE.Group();
  hc.position.set(-15.8, 0, 16.5);
  root.add(hc);
  cyl(hc, 0.55, 0.7, 0.2, metalDark, 0, 0.1, 0, 16);
  cyl(hc, 0.11, 0.15, 0.95, metal, 0, 0.65, 0, 10);
  const hcs = rounded(hc, 0.95, 0.58, 0.13, 0.06, metal, 0, 1.3, 0.05);
  hcs.rotation.x = -0.55;
  const holoHangar = holoSign('HANGAR', { width: 512, height: 256, bg: '#101405', accent: '#ffc43d', fg: '#fff6df', sub: 'SCHIFFE · [E]' }, 0.84, 0.42);
  holoHangar.position.set(0, 1.33, 0.15); holoHangar.rotation.x = -0.55;
  hc.add(holoHangar);

  // ── Biodome ───────────────────────────────────────────────
  const bio = new THREE.Group();
  bio.position.set(-26, 0, -6);
  root.add(bio);
  cyl(bio, 5.45, 5.7, 0.55, metal, 0, 0.275, 0, 40);
  cyl(bio, 5.0, 5.0, 0.12, M(0x204437, { roughness: 0.9, metalness: 0.05 }), 0, 0.58, 0, 36);
  torus(bio, 5.35, 0.16, white, 0, 0.62, 0, 48).rotation.x = Math.PI / 2;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6f2d4, roughness: 0.05, metalness: 0.08, transparent: true, opacity: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false,
  });
  const bioGlass = addMesh(bio, new THREE.SphereGeometry(5.3, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), glassMat, 0, 0.64, 0, false, false);
  bioGlass.renderOrder = 2;
  for (let i = 0; i < 4; i++) {
    const ribGeo = new THREE.TorusGeometry(5.3, 0.075, 8, 44, Math.PI);
    const rib = new THREE.Mesh(ribGeo, white);
    rib.position.y = 0.64;
    rib.rotation.y = (i / 4) * Math.PI;
    rib.castShadow = false;
    bio.add(rib);
  }
  sphere(bio, 0.34, cyanGlow, 0, 5.95, 0, 12, false);
  const bioLight = new THREE.PointLight(0xa6ffd8, 42, 18, 2);
  bioLight.position.set(0, 3.8, 0);
  bio.add(bioLight);
  // trees + plants inside
  const rngBio = makeRng(77);
  for (let i = 0; i < 7; i++) {
    const a = rngBio() * Math.PI * 2, rr = 1.3 + rngBio() * 2.5;
    const tx = Math.cos(a) * rr, tz = Math.sin(a) * rr;
    const h = 2.0 + rngBio() * 2.0;
    cyl(bio, 0.1, 0.17, h, M(0x5a3c28, { roughness: 0.85 }), tx, 0.62 + h / 2, tz, 8);
    const leafMat = M(i % 2 ? 0x2fa35f : 0x3fbf72, { roughness: 0.75 });
    sphere(bio, 0.55 + rngBio() * 0.35, leafMat, tx, 0.62 + h + 0.15, tz, 12).scale.set(1.1, 0.85, 1.1);
    sphere(bio, 0.4, leafMat, tx + 0.4, 0.62 + h - 0.15, tz + 0.15, 10);
  }
  for (let i = 0; i < 12; i++) {
    const a = rngBio() * Math.PI * 2, rr = 0.7 + rngBio() * 3.9;
    const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr;
    sphere(bio, 0.1 + rngBio() * 0.08, GLOW(i % 3 === 0 ? 0xffd34d : i % 3 === 1 ? 0x67f5ff : 0xff7ad9, 1.9), fx, 0.95 + rngBio() * 0.3, fz, 8, false);
  }
  // airlock on biodome facing toward spawn
  rounded(bio, 1.5, 2.2, 0.7, 0.16, white, 1.5, 1.4, 4.55);
  rounded(bio, 1.0, 1.75, 0.2, 0.12, M(0x203a56, { roughness: 0.3, metalness: 0.6, emissive: 0x2f8cff, emissiveIntensity: 0.4 }), 1.5, 1.3, 4.92);
  cylinderSign(bio);

  // ── Holo billboards ───────────────────────────────────────
  function makeBillboard(text, opts, x, z, yaw, w, h, y, accentHex) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    root.add(g);
    for (const sx of [-1, 1]) {
      cyl(g, 0.11, 0.16, y - 0.2, metal, sx * w * 0.36, (y - 0.2) / 2, 0, 10);
      box(g, 0.55, 0.16, 1.0, metalDark, sx * w * 0.36, 0.08, 0);
    }
    const board = holoSign(text, opts, w, h);
    board.position.set(0, y + h / 2 - 0.35, 0.08);
    g.add(board);
    box(g, w + 0.25, h + 0.22, 0.18, metalDark, 0, y + h / 2 - 0.35, -0.04);
    box(g, w + 0.3, 0.08, 0.24, GLOW(accentHex, 2.0), 0, y + h - 0.26, 0.0, false, false);
    box(g, w + 0.3, 0.08, 0.24, GLOW(accentHex, 2.0), 0, y - 0.24, 0.0, false, false);
    return g;
  }
  makeBillboard(
    'KOSMO KRACH', { width: 1024, height: 260, bg: '#081426', accent: '#5fe8ff', fg: '#f4fbff', sub: 'CREW GESUCHT · BIS ZU 10 HELDEN' },
    8.8, 16.0, -0.95, 5.4, 1.55, 2.5, 0x5fe8ff,
  );
  makeBillboard(
    'BAU DEIN SCHIFF', { width: 1024, height: 260, bg: '#160d05', accent: '#ffb93d', fg: '#fff5e0', sub: 'WERKSTATT AUFSUCHEN · [B] DRÜCKEN' },
    -9.2, 11.8, 0.78, 5.2, 1.5, 2.45, 0xffb93d,
  );

  // ── Planters, crates and benches around the plaza ─────────
  const rng = makeRng(2025);
  const planterAngles = [0.55, 2.05, 3.65, 5.15];
  for (const a of planterAngles) {
    const px = Math.cos(a) * 14.5, pz = Math.sin(a) * 14.5 + 2.0;
    cyl(root, 1.25, 1.45, 0.62, metalDark, px, 0.31, pz, 20);
    torus(root, 1.24, 0.07, white, px, 0.63, pz, 22).rotation.x = Math.PI / 2;
    cyl(root, 1.08, 1.08, 0.08, M(0x3a2c24, { roughness: 0.95 }), px, 0.62, pz, 18);
    for (let i = 0; i < 3; i++) {
      const ox = (rng() - 0.5) * 1.2, oz = (rng() - 0.5) * 1.2;
      const stemH = 0.8 + rng() * 1.0;
      cyl(root, 0.045, 0.07, stemH, M(0x3b8f57, { roughness: 0.7 }), px + ox, 0.63 + stemH / 2, pz + oz, 6);
      sphere(root, 0.24 + rng() * 0.12, GLOW(i === 0 ? 0x6ff5d4 : i === 1 ? 0xffd45a : 0xff8ad8, 1.7), px + ox, 0.68 + stemH, pz + oz, 10, false);
    }
  }
  // benches
  for (const a of [0.2, 1.75, 3.35, 4.85]) {
    const bx = Math.cos(a) * 10.5, bz = Math.sin(a) * 10.5 + 2.0;
    const g = new THREE.Group();
    g.position.set(bx, 0, bz); g.rotation.y = -a + Math.PI / 2;
    rounded(g, 2.6, 0.18, 0.7, 0.08, white, 0, 0.56, 0);
    box(g, 2.3, 0.5, 0.12, blue, 0, 0.3, 0);
    for (const sx of [-0.9, 0.9]) box(g, 0.2, 0.55, 0.6, metal, sx, 0.28, 0);
    root.add(g);
  }

  // ── Lamp posts (instanced poles + real lights on 2) ────────
  const lampMat = M(0x1b2638, { roughness: 0.45, metalness: 0.75 });
  const lampPositions = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    if (Math.abs(Math.cos(a) * 34 - 21) < 8 && Math.abs(Math.sin(a) * 34 - 12.5) < 8) continue;
    lampPositions.push([Math.cos(a) * 33.5, Math.sin(a) * 33.5]);
  }
  for (let i = 0; i < lampPositions.length; i++) {
    const [lx, lz] = lampPositions[i];
    cyl(root, 0.1, 0.16, 4.8, lampMat, lx, 2.4, lz, 10);
    box(root, 1.6, 0.12, 0.18, lampMat, lx, 4.75, lz);
    for (const sx of [-0.72, 0.72]) {
      sphere(root, 0.16, warmGlow, lx + sx, 4.62, lz, 10, false);
      box(root, 0.46, 0.1, 0.34, lampMat, lx + sx, 4.78, lz);
    }
    if (i % 3 === 0) {
      const pl = new THREE.PointLight(0xffe0aa, 26, 24, 2);
      pl.position.set(lx, 4.4, lz);
      root.add(pl);
    }
    cyl(root, 0.35, 0.45, 0.2, metal, lx, 0.1, lz, 12);
  }

  // ── Atmosphere dome (energy grid) ─────────────────────────
  const domeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x62e2ff) } },
    vertexShader: `
      varying vec3 vPos; varying vec3 vN; varying vec3 vWorld;
      void main() {
        vPos = position; vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vPos; varying vec3 vN; varying vec3 vWorld;
      uniform float uTime; uniform vec3 uColor;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        // NaN-Schutz: |dot| kann rundungsbedingt knapp über 1.0 liegen. pow(negativ, 2.6) ergibt
        // auf manchen GPUs NaN – der Bloom-Pass bläht das zu einem riesigen schwarzen Rechteck auf.
        float facing = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
        float fres = pow(max(1.0 - facing, 0.0), 2.6);
        float lat = smoothstep(0.985, 1.0, abs(sin(vPos.y * 0.28 + uTime * 0.05)));
        // atan(0,0) ist am Kupplungspol undefiniert (NaN) – kleiner Versatz verhindert das.
        float lon = smoothstep(0.982, 1.0, abs(sin(atan(vPos.z, vPos.x + 1e-6) * 26.0)));
        float grid = max(lat, lon) * 0.65 + lat * lon * 0.9;
        float horizon = smoothstep(0.0, 45.0, vPos.y);
        float alpha = (fres * 0.2 + grid * 0.085 + 0.018) * horizon;
        gl_FragColor = vec4(uColor * (0.75 + fres * 1.4 + grid * 0.6), alpha);
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false,
  });
  const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(118, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  domeMesh.position.y = -2.5;
  domeMesh.renderOrder = 1;
  domeMesh.frustumCulled = false;
  root.add(domeMesh);
  updates.push((dt, t) => { domeMat.uniforms.uTime.value = t; });

  // ── Floating service drones ───────────────────────────────
  const drones = [];
  for (let i = 0; i < 2; i++) {
    const d = new THREE.Group();
    sphere(d, 0.34, white, 0, 0, 0, 14);
    sphere(d, 0.18, GLOW(i === 0 ? 0x62e2ff : 0xffc43d, 2.2), 0, 0, -0.27, 12, false);
    torus(d, 0.48, 0.045, metal, 0, 0, 0, 22).rotation.x = Math.PI / 2;
    box(d, 0.95, 0.06, 0.16, metalDark, 0, 0.16, 0.1);
    const gl = glowSprite(i === 0 ? 0x62e2ff : 0xffc43d, 2.2, 0.5);
    gl.position.set(0, 0, -0.3);
    d.add(gl);
    root.add(d);
    drones.push({ d, radius: 10 + i * 6, height: 5.5 + i * 1.5, speed: 0.35 + i * 0.15, offset: i * 2.4 });
  }
  updates.push((dt, t) => {
    for (const dr of drones) {
      const a = t * dr.speed + dr.offset;
      dr.d.position.set(Math.cos(a) * dr.radius, dr.height + Math.sin(t * 1.2 + dr.offset) * 0.4, Math.sin(a) * dr.radius + 4);
      dr.d.rotation.y = -a;
    }
  });

  // ── Weapon pod: Schweißbrenner ─────────────────────────────
  const weaponPod = createWeaponPod('torch', 12.3, 0, -12.3);
  root.add(weaponPod.group);
  animated.push(weaponPod);

  // ── Base interactable: star map console near hologram ─────
  const mapConsole = new THREE.Group();
  mapConsole.position.set(2.9, 0, 4.3);
  root.add(mapConsole);
  cyl(mapConsole, 0.52, 0.65, 0.85, metalDark, 0, 0.43, 0, 16);
  const mcScreen = rounded(mapConsole, 0.95, 0.56, 0.12, 0.05, metal, 0, 1.02, 0, 0);
  mcScreen.rotation.x = -0.6;
  const mcHolo = holoSign('KARTE', { width: 512, height: 256, bg: '#071420', accent: '#5fe8ff', fg: '#eefcff', sub: 'STERNENKARTE · [E]' }, 0.8, 0.4);
  mcHolo.position.set(0, 1.06, 0.1); mcHolo.rotation.x = -0.6;
  mapConsole.add(mcHolo);
  interactables.push({
    id: 'basis_map_console', kind: 'map', label: 'Sternenkarte öffnen', pos: new THREE.Vector3(2.9, 1.1, 4.3), radius: 2.8,
  });

  // ── Waffenwand (Arsenal) neben dem Landepad ───────────────
  const armory = new THREE.Group();
  armory.position.set(-6, 0, 16.6);
  root.add(armory);
  // pedestal + cabinet
  box(armory, 6.2, 0.3, 1.3, metalDark, 0, 0.15, 0);
  rounded(armory, 5.6, 3.25, 0.62, 0.14, metal, 0, 1.95, 0);
  rounded(armory, 5.15, 2.85, 0.3, 0.1, M(0x081827, { roughness: 0.35, metalness: 0.55, emissive: 0x0d3550, emissiveIntensity: 0.55 }), 0, 1.95, 0.22, false, false);
  for (const sx of [-1, 1]) {
    box(armory, 0.16, 3.3, 0.7, white, sx * 2.78, 1.95, 0);
    box(armory, 0.07, 2.9, 0.06, cyanGlow, sx * 2.6, 1.95, 0.42, false, false);
  }
  box(armory, 5.9, 0.22, 0.74, blue, 0, 3.62, 0);
  box(armory, 4.9, 0.07, 0.06, amberGlow, 0, 3.5, 0.4, false, false);
  box(armory, 2.8, 0.62, 0.09, metalDark, 0, 4.1, 0.1);
  const armorySign = holoSign('WAFFENWAND', { width: 640, height: 190, bg: '#150f04', accent: '#ffc43d', fg: '#fff5db', sub: 'ARSENAL · 7 WAFFEN · [E]' }, 2.7, 0.8);
  armorySign.position.set(0, 4.14, 0.24);
  armory.add(armorySign);
  // rails + mounted weapon replicas
  const slots = [];
  for (const row of [2.55, 1.3]) {
    box(armory, 4.7, 0.07, 0.12, metalDark, 0, row - 0.55, 0.38);
    box(armory, 4.7, 0.035, 0.05, cyanGlow, 0, row - 0.52, 0.44, false, false);
  }
  WEAPON_ORDER.forEach((wid, i) => {
    const w = WEAPONS[wid];
    const row = i < 4 ? 0 : 1;
    const col = row === 0 ? i : i - 4;
    const x = row === 0 ? -1.8 + col * 1.2 : -1.2 + col * 1.2;
    const y = row === 0 ? 2.55 : 1.3;
    const holder = new THREE.Group();
    holder.position.set(x, y, 0.44);
    armory.add(holder);
    const model = createWeaponMesh(wid);
    model.scale.setScalar(1.3);
    model.rotation.set(0.12, Math.PI / 2 + 0.22, 0.1);
    holder.add(model);
    // color-coded plate under each weapon
    const plate = rounded(armory, 1.0, 0.16, 0.05, 0.03, GLOW(new THREE.Color(w.color).getHex(), 1.7), x, y - 0.68, 0.38, false, false);
    slots.push(plate);
  });
  const armoryLight = new THREE.PointLight(0xffc98a, 26, 12, 2);
  armoryLight.position.set(0, 3.4, 2.2);
  armory.add(armoryLight);
  const armoryLight2 = new THREE.PointLight(0x4fd8ff, 14, 9, 2);
  armoryLight2.position.set(0, 1.4, 1.8);
  armory.add(armoryLight2);
  updates.push((dt, t) => {
    armoryLight2.intensity = 12 + Math.sin(t * 2.4) * 5;
    armorySign.position.y = 4.14 + Math.sin(t * 1.3) * 0.03;
  });
  interactables.push({
    id: 'basis_armory', kind: 'armory', label: 'Waffenwand · Arsenal öffnen', pos: new THREE.Vector3(-6, 1.2, 17.3), radius: 4.0,
  });

  // ── Weather & atmosphere ──────────────────────────────────
  const motes = createWeather({
    count: 170, colors: ['#dff7ff', '#8eeeff', '#ffe6a8'], area: 34, height: 16, yOffset: 0.5,
    size: 0.2, fall: 0.06, drift: [0.3, 0.12], sway: 0.5, additive: true, opacity: 0.7, seed: 4,
  });
  root.add(motes.points);
  const clouds = createMist({
    count: 7, color: '#d9edff', opacity: 0.15, size: 24, seed: 2, height: [-16, -5], area: 95, blending: THREE.NormalBlending,
  });
  root.add(clouds.group);
  updates.push((dt, t, center) => {
    motes.update(dt, t, center);
    clouds.update(dt, t);
  });

  function cylinderSign(parent) {
    // tiny label plate on the biodome airlock
    const plate = holoSign('BIODOM', { width: 512, height: 180, bg: '#061a14', accent: '#8bffd0', fg: '#eefff8', sub: 'FRISCHLUFT · 1,00 ATM' }, 1.5, 0.52);
    plate.position.set(1.5, 2.85, 4.92);
    parent.add(plate);
  }

  return {
    id: 'basis',
    root,
    spawn: new THREE.Vector3(0, 0, 20.5),
    spawnYaw: 0,
    shipPad: { x: 21, y: 2.05, z: 12.5, yaw: 0, groundY: 0.3 },
    shipArrival: null,
    interactables,
    collectibles: [],
    weaponPod,
    weather: motes,
    updates,
    animated,
    boundaryR: 40.5,
    groundY: () => 0,
    dispose() { disposeGroup(root); },
  };
}
