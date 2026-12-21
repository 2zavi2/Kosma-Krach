import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getGlowTexture, getParticleTexture, getCloudTexture, getHazardTexture, getHoloGridTexture,
  getSignTexture, getFacadeTexture, getPadTexture,
} from './textures.js';
import { getTerrainHeight, scatterPoints, OUTPOST_SITE, LANDING_SITE } from './terrain.js';
import { createWeaponMesh } from './character.js';
import { isSharedShipMaterial, isSharedShipGeometry } from './shipMesh.js';
import { WEAPONS, WORLDS } from './config.js';
import { makeRng, randRange, clamp, smoothstep } from './utils.js';

export const M = (color, { metalness = 0.5, roughness = 0.5, emissive = 0x000000, emissiveIntensity = 0, ...rest } = {}) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity, ...rest });

export const GLOW = (color, intensity = 2.2) => {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
};

export function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

export function box(parent, w, h, d, mat, x, y, z, cast = true, receive = true) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, cast, receive);
}

export function rounded(parent, w, h, d, r, mat, x, y, z, cast = true, receive = true) {
  const rr = Math.min(r, w / 2.1, h / 2.1, d / 2.1);
  return addMesh(parent, new RoundedBoxGeometry(w, h, d, 3, rr), mat, x, y, z, cast, receive);
}

export function cyl(parent, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20, open = false) {
  return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat, x, y, z);
}

export function torus(parent, radius, tube, mat, x = 0, y = 0, z = 0, seg = 28, arc = Math.PI * 2) {
  return addMesh(parent, new THREE.TorusGeometry(radius, tube, 8, seg, arc), mat, x, y, z);
}

export function sphere(parent, radius, mat, x = 0, y = 0, z = 0, seg = 20, cast = true) {
  return addMesh(parent, new THREE.SphereGeometry(radius, seg, Math.max(8, Math.round(seg * 0.7))), mat, x, y, z, cast, true);
}

export function glowSprite(color, scale = 4, opacity = 0.7) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  sp.scale.setScalar(scale);
  return sp;
}

export function holoBeam(color, radius = 0.5, height = 5, opacity = 0.16) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(1.4), transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius, height, 16, 1, true), mat);
  m.position.y = height / 2;
  m.castShadow = false;
  return m;
}

export function holoSign(text, opts, width, height) {
  const tex = getSignTexture(text, opts);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide, transparent: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.castShadow = false;
  return mesh;
}

export function ringStrip(inner, outer, texture, repeat = 24, opacity = 1) {
  const geo = new THREE.RingGeometry(inner, outer, 128, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x) / (Math.PI * 2) + 0.5;
    uv.setXY(i, a * repeat, (r - inner) / (outer - inner));
  }
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}

export function faceYaw(x, z, tx = 0, tz = 36) {
  return Math.atan2(tx - x, tz - z);
}

// ─────────────────────────────────────────────────────────────────────────────
// Weather particles + mist sprites
// ─────────────────────────────────────────────────────────────────────────────
export function createWeather({
  count = 300, colors = ['#ffffff', '#bfefff'], area = 34, height = 28, yOffset = 2,
  size = 0.35, fall = 1.4, rise = 0, drift = [0.4, 0.1], sway = 0.8, swaySpeed = 0.6,
  additive = true, opacity = 0.8, seed = 1,
} = {}) {
  const rng = makeRng(seed * 719 + 5);
  const positions = new Float32Array(count * 3);
  const colorArr = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  const parsed = colors.map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rng() * 2 - 1) * area;
    positions[i * 3 + 1] = rng() * height;
    positions[i * 3 + 2] = (rng() * 2 - 1) * area;
    const c = parsed[Math.floor(rng() * parsed.length)];
    colorArr[i * 3] = c.r; colorArr[i * 3 + 1] = c.g; colorArr[i * 3 + 2] = c.b;
    speeds[i] = 0.55 + rng() * 0.9;
    phases[i] = rng() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));
  const mat = new THREE.PointsMaterial({
    size, map: getParticleTexture(), vertexColors: true, transparent: true, opacity,
    depthWrite: false, sizeAttenuation: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false, fog: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  const spanY = height;
  return {
    points,
    update(dt, t, center) {
      const cx = center.x, cy = center.y + yOffset, cz = center.z;
      for (let i = 0; i < count; i++) {
        const sp = speeds[i];
        let x = positions[i * 3] + (drift[0] + Math.sin(t * swaySpeed + phases[i]) * sway) * dt * sp;
        let y = positions[i * 3 + 1] + (rise - fall) * dt * sp;
        let z = positions[i * 3 + 2] + (drift[1] + Math.cos(t * swaySpeed * 0.8 + phases[i]) * sway * 0.7) * dt * sp;
        x = ((x + area) % (area * 2) + area * 2) % (area * 2) - area;
        z = ((z + area) % (area * 2) + area * 2) % (area * 2) - area;
        y = ((y % spanY) + spanY) % spanY;
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
      points.position.set(cx, cy, cz);
    },
  };
}

export function createMist({
  count = 10, color = '#ffffff', opacity = 0.16, size = 14, seed = 3, height = [1, 6], area = 70,
  drift = [0.4, 0.1], blending = THREE.NormalBlending,
} = {}) {
  const rng = makeRng(seed * 131 + 9);
  const group = new THREE.Group();
  const sprites = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: getCloudTexture(seed + (i % 3)), color, transparent: true, opacity: opacity * (0.7 + rng() * 0.5),
      depthWrite: false, blending, rotation: rng() * Math.PI * 2, fog: true,
    });
    const sp = new THREE.Sprite(mat);
    const sc = size * (0.6 + rng() * 0.9);
    sp.scale.set(sc * 1.7, sc * 0.72, 1);
    sp.position.set((rng() * 2 - 1) * area, height[0] + rng() * (height[1] - height[0]), (rng() * 2 - 1) * area);
    sp.renderOrder = 2;
    group.add(sp);
    sprites.push({ sp, baseX: sp.position.x, baseZ: sp.position.z, baseY: sp.position.y, phase: rng() * 10, speed: 0.6 + rng() * 0.8, rot: sp.material.rotation, baseOp: sp.material.opacity });
  }
  return {
    group,
    update(dt, t) {
      for (const s of sprites) {
        s.sp.position.x = s.baseX + Math.sin(t * 0.05 * s.speed + s.phase) * 12;
        s.sp.position.z = s.baseZ + Math.cos(t * 0.04 * s.speed + s.phase * 1.3) * 9;
        s.sp.position.y = s.baseY + Math.sin(t * 0.22 * s.speed + s.phase) * 0.8;
        s.sp.material.rotation = s.rot + t * 0.012 * s.speed;
        s.sp.material.opacity = s.baseOp * (0.8 + 0.2 * Math.sin(t * 0.3 + s.phase));
      }
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Collectibles
// ─────────────────────────────────────────────────────────────────────────────
const COLLECT_STYLE = {
  lumen: { glow: 0xffd75a, accent: 0x74ffb0, label: 'Sporenkapsel' },
  ignis: { glow: 0xff8a3d, accent: 0xffd23f, label: 'Glutkern' },
  cryon: { glow: 0x8fe6ff, accent: 0xd6f6ff, label: 'Frostkristall' },
  morvex: { glow: 0xff4b9e, accent: 0xb56bff, label: 'Kraftkern' },
  ferro: { glow: 0xffb347, accent: 0xffe0a3, label: 'Schrottkern' },
  thalassa: { glow: 0x3fe0ff, accent: 0xb8f6ff, label: 'Perlkapsel' },
  nyx: { glow: 0x9a6bff, accent: 0xd8c4ff, label: 'Nachtkristall' },
};

export function createCollectible(worldId, x, z, index) {
  const style = COLLECT_STYLE[worldId] || COLLECT_STYLE.lumen;
  // Ring (Radius 0,95 m) auf den tiefsten Punkt der Standfläche setzen, damit er auf schrägem
  // Gelände nicht einseitig in der Luft schwebt.
  let y = getTerrainHeight(worldId, x, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    y = Math.min(y, getTerrainHeight(worldId, x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95));
  }
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const baseY = 1.15;
  const pos = new THREE.Vector3(x, y + baseY, z);

  // ground ring + beam
  const ring = torus(group, 0.95, 0.055, GLOW(style.glow, 1.8), 0, 0.12, 0);
  ring.rotation.x = Math.PI / 2;
  const ring2 = torus(group, 0.68, 0.03, GLOW(style.accent, 1.4), 0, 0.14, 0);
  ring2.rotation.x = Math.PI / 2;
  const beam = holoBeam(style.glow, 0.42, 5.0, 0.11);
  group.add(beam);
  const glow = glowSprite(style.glow, 3.6, 0.5);
  glow.position.y = baseY;
  group.add(glow);

  const spin = new THREE.Group();
  spin.position.y = baseY;
  group.add(spin);

  if (worldId === 'lumen') {
    // golden spore capsule with green cap
    const capsule = addMesh(spin, new THREE.CapsuleGeometry(0.24, 0.42, 8, 16), M(0xffd45a, { roughness: 0.35, metalness: 0.25, emissive: 0xff9d2e, emissiveIntensity: 0.7 }), 0, 0, 0);
    capsule.castShadow = true;
    const cap = addMesh(spin, new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x7dff9d, { roughness: 0.4, metalness: 0.2, emissive: 0x2ed47a, emissiveIntensity: 0.8 }), 0, 0.28, 0);
    cap.scale.set(1.1, 0.72, 1.1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      sphere(spin, 0.06, GLOW(0xfff2a8, 2.2), Math.cos(a) * 0.24, 0.42, Math.sin(a) * 0.24, 8, false);
    }
    torus(spin, 0.26, 0.035, GLOW(style.glow, 1.6), 0, -0.12, 0).rotation.x = Math.PI / 2;
  } else if (worldId === 'ignis') {
    const core = addMesh(spin, new THREE.OctahedronGeometry(0.42, 0), M(0xff7a2f, { roughness: 0.2, metalness: 0.4, emissive: 0xff5a1f, emissiveIntensity: 1.6 }), 0, 0, 0);
    core.scale.set(1, 1.25, 1);
    const cage = addMesh(spin, new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf4a).multiplyScalar(1.8), wireframe: true, toneMapped: false }), 0, 0, 0);
    cage.castShadow = false;
    torus(spin, 0.6, 0.045, GLOW(0xffb347, 1.8), 0, 0, 0).rotation.x = 1.2;
    torus(spin, 0.52, 0.035, GLOW(0xff6a2a, 1.6), 0, 0, 0).rotation.y = 1.1;
  } else if (worldId === 'cryon') {
    const crystal = addMesh(spin, new THREE.OctahedronGeometry(0.42, 0), M(0xaeeeff, { roughness: 0.08, metalness: 0.25, emissive: 0x4fc8ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.95 }), 0, 0, 0);
    crystal.scale.set(0.82, 1.65, 0.82);
    for (const [sx, sz, sc, ry] of [[-0.32, 0.12, 0.5, 0.2], [0.3, 0.18, 0.42, -0.3], [0.05, -0.3, 0.36, 0.4]]) {
      const shard = addMesh(spin, new THREE.OctahedronGeometry(0.34, 0), M(0xd6f6ff, { roughness: 0.06, metalness: 0.2, emissive: 0x8fe6ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.92 }), sx, -0.18, sz);
      shard.scale.set(0.6, 1.35 * sc + 0.4, 0.6);
      shard.rotation.z = ry;
    }
    torus(spin, 0.6, 0.032, GLOW(style.glow, 1.6), 0, 0, 0).rotation.x = 1.25;
  } else {
    // Morvex, Ferro-4, Thalassa & Nyx: leuchtender Kern im Drahtkäfig – Farben je Welt aus COLLECT_STYLE
    // (vorher hatten alle vier fälschlich die Magenta-/Violett-Farben von Morvex).
    const orb = addMesh(spin, new THREE.IcosahedronGeometry(0.32, 1), GLOW(style.glow, 2.2), 0, 0, 0, false, false);
    const cage = addMesh(spin, new THREE.BoxGeometry(0.68, 0.68, 0.68), new THREE.MeshBasicMaterial({ color: new THREE.Color(style.accent).multiplyScalar(1.6), wireframe: true, toneMapped: false }), 0, 0, 0, false, false);
    cage.rotation.set(0.5, 0.4, 0.2);
    torus(spin, 0.58, 0.045, GLOW(style.accent, 1.8), 0, 0, 0).rotation.x = 1.3;
    torus(spin, 0.5, 0.035, GLOW(style.glow, 1.8), 0, 0, 0).rotation.y = 1.2;
  }
  const light = new THREE.PointLight(style.glow, 10, 9, 2);
  light.position.y = baseY;
  group.add(light);

  return {
    group, pos, baseY, y, index, label: style.label, glow, baseGround: y, glowBase: 0.5,
    update(dt, t) {
      if (!group.visible) return;
      spin.rotation.y = t * 1.7 + index * 1.3;
      spin.position.y = baseY + Math.sin(t * 2.2 + index) * 0.16;
      glow.material.opacity = 0.42 + Math.sin(t * 3 + index) * 0.13;
      group.position.y = y + 0.02 + Math.sin(t * 1.4 + index) * 0.04;
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Interactive beacons / valves / probes
// ─────────────────────────────────────────────────────────────────────────────
export function createBeacon(worldId, x, z, index, label, accentHex, yOverride = null) {
  const y = yOverride ?? getTerrainHeight(worldId, x, z);
  const yaw = faceYaw(x, z, 0, 34);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  const pos = new THREE.Vector3(x, y + 1.4, z);
  const accent = new THREE.Color(accentHex || '#5cffd0');
  const inactive = new THREE.Color('#ffb347');
  const lightMat = new THREE.MeshBasicMaterial({ color: inactive.clone().multiplyScalar(1.8), toneMapped: false });
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x333c50, emissive: inactive.clone(), emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.35 });
  const ringMat = new THREE.MeshBasicMaterial({ color: inactive.clone().multiplyScalar(1.6), toneMapped: false });
  const beam = holoBeam(0xffb347, 0.36, 9, 0.08);
  beam.position.y = 1.7;
  group.add(beam);
  const glow = glowSprite(0xffb347, 3.4, 0.4);
  glow.position.y = 3.4;
  group.add(glow);
  let wheel = null, dish = null, active = false;

  if (worldId === 'lumen') {
    // Bio-Leuchtfeuer: organic totem with floating crystal
    const stone = M(0x3d5a55, { roughness: 0.85, metalness: 0.1 });
    const moss = M(0x2f8f62, { roughness: 0.8, metalness: 0.05, emissive: 0x1d9d72, emissiveIntensity: 0.25 });
    cyl(group, 1.5, 1.9, 0.45, stone, 0, 0.22, 0, 10);
    cyl(group, 1.15, 1.4, 0.5, moss, 0, 0.65, 0, 10);
    cyl(group, 0.62, 0.9, 1.7, stone, 0, 1.65, 0, 8);
    torus(group, 0.68, 0.1, moss, 0, 1.15, 0).rotation.x = Math.PI / 2;
    torus(group, 0.58, 0.08, ringMat, 0, 2.45, 0).rotation.x = Math.PI / 2;
    // three curved prongs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const prong = addMesh(group, new THREE.ConeGeometry(0.22, 1.7, 6), stone, Math.cos(a) * 0.72, 3.1, Math.sin(a) * 0.72);
      prong.rotation.z = -Math.cos(a) * 0.42;
      prong.rotation.x = Math.sin(a) * 0.42;
    }
    const orb = addMesh(group, new THREE.IcosahedronGeometry(0.52, 1), orbMat, 0, 3.45, 0);
    orb.castShadow = false;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const leaf = addMesh(group, new THREE.SphereGeometry(0.2, 8, 6), M(0x58d68a, { emissive: 0x2bb36a, emissiveIntensity: 0.5, roughness: 0.5 }), Math.cos(a) * 1.0, 1.0, Math.sin(a) * 1.0);
      leaf.scale.set(1.3, 0.35, 0.7);
      leaf.rotation.y = a;
    }
    const rune = ringStrip(2.1, 2.32, getHazardTexture(), 18, 0.5);
    // keep rune color custom instead of hazard
    rune.material = new THREE.MeshBasicMaterial({ color: inactive.clone().multiplyScalar(1.2), transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    rune.position.y = 0.06;
    group.add(rune);
  } else if (worldId === 'ignis') {
    // Kühlventil: furnace station with big valve wheel
    const metal = M(0x3a3c46, { roughness: 0.45, metalness: 0.8 });
    const rust = M(0x6b3324, { roughness: 0.7, metalness: 0.5 });
    const hot = M(0x4a2420, { roughness: 0.5, metalness: 0.6, emissive: 0xff5a1f, emissiveIntensity: 0.35 });
    rounded(group, 3.0, 0.45, 2.2, 0.1, metal, 0, 0.22, 0);
    box(group, 2.2, 0.55, 1.7, rust, 0, 0.68, -0.1);
    const tank = cyl(group, 0.72, 0.72, 2.3, hot, -0.72, 1.95, -0.45, 16);
    sphere(group, 0.72, rust, -0.72, 3.1, -0.45, 16).scale.set(1, 0.55, 1);
    cyl(group, 0.16, 0.16, 1.7, metal, 0.62, 1.75, -0.45, 12);
    const pipe = addMesh(group, new THREE.TorusGeometry(0.42, 0.13, 8, 16, Math.PI), metal, 0.62, 2.58, -0.45);
    pipe.rotation.y = Math.PI / 2;
    pipe.rotation.z = 0;
    // valve housing
    cyl(group, 0.62, 0.62, 0.5, metal, 0.56, 1.55, 0.38, 18).rotation.x = Math.PI / 2;
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.56, 1.55, 0.72);
    torus(wheelGroup, 0.62, 0.085, M(0xd94a35, { roughness: 0.4, metalness: 0.6 }), 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const spoke = box(wheelGroup, 1.15, 0.09, 0.09, M(0xd94a35, { roughness: 0.4, metalness: 0.6 }), 0, 0, 0);
      spoke.rotation.z = (i / 4) * Math.PI;
    }
    sphere(wheelGroup, 0.16, ringMat, 0, 0, 0.02, 10, false);
    group.add(wheelGroup);
    wheel = wheelGroup;
    // vents + light
    for (let i = 0; i < 3; i++) box(group, 0.9, 0.1, 0.12, lightMat, -0.72, 1.35 + i * 0.34, 0.18);
    const gauge = sphere(group, 0.22, lightMat, 0.56, 2.45, 0.1, 12, false);
    gauge.scale.set(1, 1, 0.4);
    box(group, 0.5, 0.8, 0.16, ringMat, 0.56, 2.45 + 0.09, -0.02);
  } else {
    // Cryon-7 Frostsonde sowie (Ferro-4, Thalassa, Nyx) Funkturm / Gezeiten-Sirene / Sternenuhr im
    // gleichen Sonden-Aufbau. Die Farben kommen aus der Welt-Palette, damit sich jede Welt abhebt
    // (vorher sahen alle vier exakt wie die eisblaue Cryon-Sonde aus).
    const themedHull = new THREE.Color(0xe4ecf5).lerp(accent, worldId === 'cryon' ? 0.12 : 0.42).getHex();
    const themedBase = new THREE.Color(0x1c3a5e).lerp(accent, worldId === 'cryon' ? 0.3 : 0.58).getHex();
    const white = M(themedHull, { roughness: 0.35, metalness: worldId === 'ferro' ? 0.55 : 0.35 });
    const blue = M(themedBase, { roughness: 0.4, metalness: 0.5 });
    const dark = M(worldId === 'ferro' ? 0x2e2622 : 0x1c2a3e, { roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const leg = addMesh(group, new THREE.CylinderGeometry(0.08, 0.11, 2.5, 8), dark, Math.cos(a) * 0.68, 1.05, Math.sin(a) * 0.68);
      leg.rotation.z = Math.cos(a) * 0.42;
      leg.rotation.x = -Math.sin(a) * 0.42;
      const foot = cyl(group, 0.28, 0.34, 0.16, blue, Math.cos(a) * 1.12, 0.08, Math.sin(a) * 1.12, 10);
    }
    rounded(group, 1.25, 1.35, 1.25, 0.18, white, 0, 2.2, 0);
    box(group, 1.3, 0.22, 1.3, blue, 0, 2.5, 0);
    box(group, 0.62, 0.34, 0.08, lightMat, 0, 2.32, 0.64, false, false);
    box(group, 0.36, 0.1, 0.1, ringMat, 0, 2.12, 0.65, false, false);
    // dish
    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 3.15, 0.1);
    const dishMesh = addMesh(dishGroup, new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), white, 0, 0.15, 0);
    dishMesh.rotation.x = Math.PI;
    dishMesh.material.side = THREE.DoubleSide;
    cyl(dishGroup, 0.035, 0.035, 0.65, dark, 0, 0.46, 0, 6);
    sphere(dishGroup, 0.1, ringMat, 0, 0.8, 0, 10, false);
    dishGroup.rotation.x = 0.45;
    group.add(dishGroup);
    dish = dishGroup;
    // glowing ice crystals at base
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.2;
      const cr = addMesh(group, new THREE.ConeGeometry(0.14, 0.7 + (i % 2) * 0.3, 5), M(accent.clone().lerp(new THREE.Color(0xffffff), 0.35).getHex(), { roughness: 0.1, metalness: 0.2, emissive: accent.clone().multiplyScalar(0.7).getHex(), emissiveIntensity: 0.8, transparent: true, opacity: 0.9 }), Math.cos(a) * 1.25, 0.36, Math.sin(a) * 1.25);
      cr.rotation.z = Math.cos(a) * 0.2;
    }
    // antenna
    cyl(group, 0.025, 0.025, 1.5, dark, 0.42, 3.7, -0.35, 6);
    sphere(group, 0.08, lightMat, 0.42, 4.45, -0.35, 8, false);
  }

  const interactable = {
    id: `beacon_${worldId}_${index}`, kind: 'beacon', worldId, index, label, pos, radius: 3.8, group,
    get active() { return active; },
    setActive(v) {
      active = !!v;
      const col = active ? accent : inactive;
      orbMat.emissive.copy(col);
      orbMat.emissiveIntensity = active ? 2.3 : 1.4;
      orbMat.color.set(active ? col : 0x333c50);
      ringMat.color.copy(col).multiplyScalar(active ? 2.4 : 1.6);
      lightMat.color.copy(col).multiplyScalar(active ? 2.5 : 1.8);
      beam.material.color.copy(col).multiplyScalar(1.5);
      beam.userData.active = active;
      beam.material.opacity = active ? 0.2 : 0.07;
      glow.material.color.set(col);
      glow.material.opacity = active ? 0.75 : 0.35;
    },
    update(dt, t) {
      if (worldId === 'lumen') {
        glow.position.y = 3.45 + Math.sin(t * 2 + index) * 0.08;
      } else if (worldId === 'ignis') {
        if (wheel && active) wheel.rotation.z += dt * 2.4;
      } else if (dish) {
        dish.rotation.y += dt * (active ? 1.2 : 0.25);
      }
      glow.scale.setScalar(3.4 + Math.sin(t * 3 + index) * 0.3 + (active ? 0.7 : 0));
    },
  };
  interactable.setActive(false);
  return interactable;
}

// ─────────────────────────────────────────────────────────────────────────────
// Weapon pod (found weapons / tools)
// ─────────────────────────────────────────────────────────────────────────────
export function createWeaponPod(weaponId, x, y, z) {
  const w = WEAPONS[weaponId];
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const pos = new THREE.Vector3(x, y + 1.25, z);
  const dark = M(0x202b3f, { roughness: 0.4, metalness: 0.75 });
  const trim = M(0xdfe8f2, { roughness: 0.35, metalness: 0.45 });
  cyl(group, 1.05, 1.25, 0.32, dark, 0, 0.16, 0, 24);
  cyl(group, 0.86, 0.95, 0.12, trim, 0, 0.38, 0, 24);
  const ring = torus(group, 1.0, 0.07, GLOW(new THREE.Color(w.color).getHex(), 2.0), 0, 0.42, 0);
  ring.rotation.x = Math.PI / 2;
  const ring2 = torus(group, 0.82, 0.04, GLOW(0x66f6ff, 1.5), 0, 0.44, 0);
  ring2.rotation.x = Math.PI / 2;
  // glass tube
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xaeeaff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const tube = addMesh(group, new THREE.CylinderGeometry(0.9, 0.82, 2.1, 22, 1, true), glassMat, 0, 1.45, 0, false, false);
  tube.renderOrder = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    box(group, 0.1, 2.2, 0.1, dark, Math.cos(a) * 0.9, 1.45, Math.sin(a) * 0.9);
  }
  cyl(group, 0.98, 0.92, 0.16, trim, 0, 2.58, 0, 24);
  torus(group, 0.86, 0.06, GLOW(new THREE.Color(w.color).getHex(), 2.0), 0, 2.66, 0).rotation.x = Math.PI / 2;
  const beam = holoBeam(new THREE.Color(w.color).getHex(), 0.62, 6.0, 0.12);
  beam.position.y = 2.4;
  group.add(beam);
  const spin = new THREE.Group();
  spin.position.y = 1.5;
  const wm = createWeaponMesh(weaponId);
  wm.scale.setScalar(1.55);
  wm.rotation.x = 0.25;
  spin.add(wm);
  group.add(spin);
  const glow = glowSprite(new THREE.Color(w.color).getHex(), 4.4, 0.55);
  glow.position.y = 1.55;
  group.add(glow);
  const light = new THREE.PointLight(new THREE.Color(w.color).getHex(), 22, 12, 2);
  light.position.y = 2.0;
  group.add(light);
  const ring3 = torus(spin, 0.72, 0.028, GLOW(new THREE.Color(w.color).getHex(), 1.7), 0, 0, 0);
  ring3.rotation.x = 1.2;
  return {
    group, pos, weapon: weaponId, label: w.name, radius: 2.9,
    update(dt, t) {
      if (!group.visible) return;
      spin.rotation.y = t * 1.05;
      spin.position.y = 1.52 + Math.sin(t * 1.8) * 0.13;
      glow.material.opacity = 0.45 + Math.sin(t * 2.6) * 0.12;
      ring.rotation.z = t * 0.4;
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Outpost (per planet)
// ─────────────────────────────────────────────────────────────────────────────
export function createOutpost(worldId, palette) {
  const site = OUTPOST_SITE[worldId];
  const y = getTerrainHeight(worldId, site.x, site.z);
  const group = new THREE.Group();
  group.position.set(site.x, y, site.z);
  const yaw = faceYaw(site.x, site.z, 0, 38);
  group.rotation.y = yaw;
  const dark = M(0x263143, { roughness: 0.45, metalness: 0.7 });
  const hull = M(palette.hull, { roughness: 0.45, metalness: 0.5 });
  const white = M(0xe9eef4, { roughness: 0.4, metalness: 0.35 });
  const accent = M(palette.accent, { roughness: 0.4, metalness: 0.45 });
  const windowMat = GLOW(palette.glow, 1.9);
  const trim = M(0x8a97a8, { roughness: 0.35, metalness: 0.8 });

  // base platform
  cyl(group, 7.2, 7.6, 0.42, dark, 0, 0.21, 0, 36);
  torus(group, 7.05, 0.07, GLOW(palette.accent, 1.6), 0, 0.45, 0).rotation.x = Math.PI / 2;
  // hazard ring
  const hazard = ringStrip(6.1, 6.85, getHazardTexture(), 22, 0.85);
  hazard.position.y = 0.44;
  group.add(hazard);

  // main habitat dome
  cyl(group, 3.1, 3.3, 2.8, hull, 0, 1.82, -0.6, 28);
  torus(group, 3.12, 0.1, white, 0, 1.05, -0.6).rotation.x = Math.PI / 2;
  torus(group, 3.12, 0.1, trim, 0, 2.55, -0.6).rotation.x = Math.PI / 2;
  const dome = addMesh(group, new THREE.SphereGeometry(3.12, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 3.22, -0.6);
  dome.scale.set(1, 0.74, 1);
  // window band
  const winBand = cyl(group, 3.16, 3.16, 0.62, windowMat, 0, 2.0, -0.6, 28, true);
  winBand.material.side = THREE.DoubleSide;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const frame = box(group, 0.1, 0.7, 0.08, dark, Math.sin(a) * 3.18, 2.0, -0.6 + Math.cos(a) * 3.18);
    frame.rotation.y = a;
  }
  // airlock door
  rounded(group, 1.7, 2.3, 0.55, 0.16, dark, 0, 1.62, 2.62);
  rounded(group, 1.28, 1.95, 0.3, 0.12, accent, 0, 1.52, 2.85);
  cyl(group, 0.5, 0.5, 0.22, trim, 0, 1.72, 3.02, 18).rotation.x = Math.PI / 2;
  sphere(group, 0.18, windowMat, 0, 2.5, 3.04, 10, false);
  // ramp
  const ramp = box(group, 2.0, 0.16, 2.2, trim, 0, 0.42, 3.65);
  ramp.rotation.x = 0.1;

  // side lab module
  rounded(group, 3.3, 2.25, 2.5, 0.25, hull, 4.25, 1.55, -1.2);
  box(group, 2.1, 0.5, 0.08, windowMat, 4.25, 1.95, 0.06, false, false);
  box(group, 2.3, 0.12, 0.14, white, 4.25, 1.64, 0.08);
  rounded(group, 2.0, 0.3, 1.8, 0.08, trim, 4.25, 2.82, -1.2);
  // roof mast + dish
  cyl(group, 0.12, 0.17, 4.6, trim, 0, 5.2, -1.2, 10);
  const dish = new THREE.Group();
  dish.position.set(0, 6.2, -1.2);
  const dishMesh = addMesh(dish, new THREE.SphereGeometry(1.0, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), white, 0, 0, 0);
  dishMesh.rotation.x = -1.15;
  dishMesh.material.side = THREE.DoubleSide;
  cyl(dish, 0.04, 0.04, 1.1, trim, 0, 0.42, 0.42, 6).rotation.x = 0.85;
  sphere(dish, 0.13, windowMat, 0, 0.82, 0.82, 10, false);
  group.add(dish);
  sphere(group, 0.16, GLOW(palette.glow, 2.4), 0, 7.52, -1.2, 10, false);

  // solar panel wing
  cyl(group, 0.09, 0.12, 2.3, trim, -4.3, 1.55, -1.1, 8);
  const panel = rounded(group, 3.6, 0.12, 2.1, 0.05, M(0x17335e, { roughness: 0.25, metalness: 0.65 }), -4.3, 2.75, -1.1);
  panel.rotation.z = 0.22;
  for (let i = 0; i < 4; i++) box(group, 3.4, 0.04, 0.05, GLOW(0x5fa8ff, 1.1), -4.3, 2.84 + 0.25 * (i - 1.5) * 0.55, -2.0 + i * 0.58, false, false);
  torus(group, 0.3, 0.06, accent, -4.3, 2.55, -1.1).rotation.x = Math.PI / 2;

  // holo sign with planet name at the front right
  const signText = WORLDS[worldId].shortName.toUpperCase();
  const sign = holoSign(signText, { width: 768, height: 192, bg: '#071421', accent: palette.css, fg: '#f2fbff', sub: 'AUSSENPOSTEN · CREW WILLKOMMEN' }, 4.8, 1.2);
  sign.position.set(3.8, 4.2, 2.4);
  sign.rotation.y = -0.28;
  group.add(sign);
  cyl(group, 0.07, 0.1, 3.3, trim, 2.15, 2.0, 2.55, 8);
  cyl(group, 0.07, 0.1, 3.3, trim, 5.45, 2.0, 2.25, 8);

  // crates, tanks
  const crateMat = M(palette.crate || 0xd9793a, { roughness: 0.55, metalness: 0.3 });
  const crateMat2 = M(0x3a4a62, { roughness: 0.5, metalness: 0.5 });
  rounded(group, 1.05, 1.05, 1.05, 0.1, crateMat, -4.7, 0.96, 2.6);
  rounded(group, 0.9, 0.9, 0.9, 0.1, crateMat2, -3.6, 0.88, 3.0);
  rounded(group, 0.8, 0.8, 0.8, 0.09, crateMat, -4.45, 1.88, 2.68);
  box(group, 1.1, 0.12, 1.1, trim, -4.7, 1.2, 2.6, false);
  cyl(group, 0.52, 0.52, 1.5, hull, -5.6, 1.2, 0.1, 14);
  sphere(group, 0.52, trim, -5.6, 1.95, 0.1, 14).scale.set(1, 0.6, 1);
  torus(group, 0.54, 0.06, accent, -5.6, 1.5, 0.1).rotation.x = Math.PI / 2;
  // crates on the other side
  rounded(group, 0.95, 0.95, 0.95, 0.1, crateMat2, 5.15, 0.92, 2.9);
  rounded(group, 0.75, 0.75, 0.75, 0.09, crateMat, 4.15, 0.82, 3.35);

  // lights
  for (const [lx, lz] of [[-2.8, 2.9], [2.8, 2.9]]) {
    cyl(group, 0.07, 0.09, 2.4, dark, lx, 1.6, lz, 8);
    sphere(group, 0.17, windowMat, lx, 2.85, lz, 10, false);
  }
  const light = new THREE.PointLight(palette.glow, 40, 20, 2);
  light.position.set(0, 4.2, 2.8);
  group.add(light);

  return {
    group, y, x: site.x, z: site.z, dish,
    update(dt, t) {
      dish.rotation.y += dt * 0.35;
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Generic scatter (rocks, shards, crystals)
// ─────────────────────────────────────────────────────────────────────────────
export function addScatter(root, worldId, {
  geometry = 'rock', count = 70, seed = 1, minScale = 0.5, maxScale = 2.0, colorA = '#555555', colorB = '#999999',
  minR = 10, maxR = 87, avoid = [], minDist = 4, roughness = 0.9, metalness = 0.05, flatShading = true,
  emissive = 0x000000, emissiveIntensity = 0, castShadow = true, ySink = 0.25, geometryFactory = null,
  randomRotXZ = 0.5, scaleYFactor = 1.0, name = '',
} = {}) {
  const pts = scatterPoints(worldId, { seed, count, minR, maxR, avoid, minDist });
  let geo;
  if (geometryFactory) geo = geometryFactory();
  else if (geometry === 'crystal') geo = new THREE.OctahedronGeometry(1, 0);
  else if (geometry === 'shard') geo = new THREE.ConeGeometry(0.55, 2.2, 5);
  else if (geometry === 'spire') geo = new THREE.ConeGeometry(0.9, 3.2, 6);
  else if (geometry === 'column') geo = new THREE.CylinderGeometry(0.85, 1.0, 2.4, 6);
  else geo = new THREE.DodecahedronGeometry(1, 1);

  if (geometry === 'rock' && !geometryFactory) {
    // rough up vertices a little for organic silhouettes
    const pos = geo.attributes.position;
    const rng = makeRng(seed * 97 + 3);
    for (let i = 0; i < pos.count; i++) {
      const k = 0.82 + rng() * 0.36;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * (0.8 + rng() * 0.4), pos.getZ(i) * k);
    }
    geo.computeVertexNormals();
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness, metalness, flatShading, emissive, emissiveIntensity });
  const inst = new THREE.InstancedMesh(geo, mat, pts.length);
  const cA = new THREE.Color(colorA), cB = new THREE.Color(colorB);
  const dummy = new THREE.Object3D();
  const rng = makeRng(seed * 311 + 17);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const s = minScale + Math.pow(p.rng, 1.6) * (maxScale - minScale);
    dummy.position.set(p.x, p.y + s * 0.35 - ySink * s, p.z);
    dummy.rotation.set((rng() - 0.5) * randomRotXZ, rng() * Math.PI * 2, (rng() - 0.5) * randomRotXZ);
    dummy.scale.set(s * (0.75 + p.rng2 * 0.5), s * scaleYFactor * (0.8 + rng() * 0.4), s * (0.75 + rng() * 0.5));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, cA.clone().lerp(cB, rng()));
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = castShadow;
  inst.receiveShadow = true;
  inst.name = name || `scatter-${worldId}-${seed}`;
  root.add(inst);
  return inst;
}

/** Developmental helper to collect update callbacks for world objects. */
export class WorldRuntime {
  constructor() {
    this.updates = [];
    this.animated = [];
  }
  add(obj) { if (obj) this.animated.push(obj); }
  onUpdate(fn) { this.updates.push(fn); }
}

/** Disposes all GPU resources under a group (materials/geometries). */
export function disposeGroup(root) {
  root.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isSprite) {
      // Sprites teilen sich in three.js EINE globale BufferGeometry – die darf nicht disposed werden,
      // sonst verlieren Sonne, Effekte und Namensschilder in allen anderen Welten ihre Geometrie.
      // Schiffs-Blöcke (z. B. das Display-Schiff auf Pad 02) nutzen gecachte Paletten-Materialien und
      // Form-Geometrien, die auch eigene und fremde Schiffe in der Szene verwenden → nicht freigeben.
      if (!o.isSprite && !isSharedShipGeometry(o.geometry)) o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && !isSharedShipMaterial(m)) m.dispose?.();
    }
  });
  root.parent?.remove(root);
}
