import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, damp, dampAngle, makeRng } from './utils.js';

const STYLES = {
  lumen: { dark: 0x29233e, armor: 0x3c315e, accent: 0x8cff6a, glow: 0xff4466 },
  ignis: { dark: 0x2b2326, armor: 0x4c322c, accent: 0xffa13d, glow: 0xff5533 },
  cryon: { dark: 0x1e2a44, armor: 0x35527a, accent: 0x8fe8ff, glow: 0xff4b70 },
  morvex: { dark: 0x1e1230, armor: 0x3a1f55, accent: 0xb45bff, glow: 0xff3d7a },
  ferro: { dark: 0x3a2a22, armor: 0x6b4630, accent: 0xffb347, glow: 0xff5a36 },
  thalassa: { dark: 0x123240, armor: 0x1f5666, accent: 0x3fe0ff, glow: 0xff6a8a },
  nyx: { dark: 0x121838, armor: 0x252f6b, accent: 0x8a6bff, glow: 0xff4b9e },
};

function rb(w, h, d, r = 0.15) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
}

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function makeMaterials(worldId) {
  const s = STYLES[worldId] || STYLES.morvex;
  return {
    style: s,
    dark: new THREE.MeshStandardMaterial({ color: s.dark, roughness: 0.4, metalness: 0.72 }),
    armor: new THREE.MeshStandardMaterial({ color: s.armor, roughness: 0.45, metalness: 0.58 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x70788a, roughness: 0.3, metalness: 0.88 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(s.glow).multiplyScalar(2.5), toneMapped: false }),
    accent: new THREE.MeshBasicMaterial({ color: new THREE.Color(s.accent).multiplyScalar(2.1), toneMapped: false }),
  };
}

function addEngineFlame(parent, x, y, z, color, length = 1.6, radius = 0.3) {
  const geo = new THREE.ConeGeometry(radius, length, 10, 1, true);
  geo.rotateX(-Math.PI / 2); // apex to +Z? rotateX(-90): cone apex +Y -> +Z? (0,1,0) -> (0,0,-1) => apex -Z. Flip below.
  geo.rotateX(Math.PI); // apex toward +Z
  geo.translate(0, 0, length / 2);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.0), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = false;
  parent.add(m);
  return m;
}

function createRaider(worldId) {
  const g = new THREE.Group();
  const m = makeMaterials(worldId);
  // central fuselage (forward = -Z)
  const nose = add(g, new THREE.ConeGeometry(0.82, 2.1, 8), m.armor, 0, 0, -1.7);
  nose.rotation.x = -Math.PI / 2;
  add(g, rb(1.55, 0.78, 2.6, 0.3), m.dark, 0, 0, 0.2);
  add(g, rb(1.1, 0.42, 1.5, 0.18), m.armor, 0, 0.48, -0.2);
  // cockpit slit
  const slit = add(g, rb(0.7, 0.16, 0.5, 0.06), m.glow, 0, 0.67, -0.55);
  // armored nose jaws
  for (const sx of [-1, 1]) {
    const jaw = add(g, new THREE.ConeGeometry(0.22, 1.5, 5), m.metal, sx * 0.56, -0.16, -2.2);
    jaw.rotation.x = -Math.PI / 2 - 0.12;
    jaw.rotation.z = sx * 0.12;
  }
  // swept wings
  for (const sx of [-1, 1]) {
    const wing = add(g, rb(2.3, 0.14, 1.5, 0.08), m.armor, sx * 1.72, -0.04, 0.65);
    wing.rotation.y = sx * -0.32;
    wing.rotation.z = sx * 0.1;
    const tip = add(g, rb(0.55, 0.25, 1.05, 0.08), m.dark, sx * 2.72, 0.02, 1.05);
    tip.rotation.y = sx * -0.32;
    const spike = add(g, new THREE.ConeGeometry(0.15, 1.25, 5), m.metal, sx * 2.85, 0.02, 0.1);
    spike.rotation.x = -Math.PI / 2;
    const strip = add(g, new THREE.BoxGeometry(1.3, 0.06, 0.14), m.glow, sx * 1.7, 0.06, 0.5);
    strip.rotation.y = sx * -0.32;
    // vertical tail fin
    const fin = add(g, new THREE.BoxGeometry(0.12, 1.15, 1.1), m.dark, sx * 0.72, 0.78, 1.45);
    fin.rotation.z = sx * -0.22;
    const finGlow = add(g, new THREE.BoxGeometry(0.14, 0.14, 0.9), m.accent, sx * 0.8, 1.26, 1.55);
    finGlow.rotation.z = sx * -0.22;
    // engine pod
    const eng = add(g, new THREE.CylinderGeometry(0.34, 0.42, 1.5, 12), m.dark, sx * 0.68, -0.06, 1.88);
    eng.rotation.x = Math.PI / 2;
    const engRing = add(g, new THREE.TorusGeometry(0.43, 0.075, 8, 16), m.metal, sx * 0.68, -0.06, 2.6);
    const engGlow = add(g, new THREE.CircleGeometry(0.34, 14), m.glow, sx * 0.68, -0.06, 2.67);
    addEngineFlame(g, sx * 0.68, -0.06, 2.64, m.style.glow, 1.9, 0.32).name = 'flame';
  }
  // dorsal spikes
  for (const z of [0.4, 1.0]) {
    const sp = add(g, new THREE.ConeGeometry(0.14, 0.65, 5), m.metal, 0, 0.82, z);
    sp.rotation.x = 0.35;
  }
  // belly cannon
  add(g, new THREE.CylinderGeometry(0.12, 0.16, 1.2, 8), m.metal, 0, -0.52, -0.9).rotation.x = Math.PI / 2;
  add(g, new THREE.SphereGeometry(0.13, 8, 8), m.glow, 0, -0.52, -1.52);
  // under-slung spikes
  for (const sx of [-1, 1]) {
    const s = add(g, new THREE.ConeGeometry(0.14, 0.8, 5), m.dark, sx * 1.0, -0.45, 0.4);
    s.rotation.x = 2.6;
    s.rotation.z = sx * -0.25;
  }
  g.userData.hitRadius = 2.45;
  g.userData.labelY = 1.8;
  g.userData.flames = g.children.filter((c) => c.name === 'flame');
  return g;
}

function createDrone(worldId) {
  const g = new THREE.Group();
  const m = makeMaterials(worldId);
  // eyeball core
  const body = add(g, new THREE.SphereGeometry(0.95, 22, 16), m.dark, 0, 0, 0);
  body.scale.set(1, 0.95, 1.08);
  // eyelid armor ring
  const ring = add(g, new THREE.TorusGeometry(0.82, 0.2, 10, 26), m.armor, 0, 0, -0.42);
  ring.scale.set(1, 1, 1.2);
  // big red eye at front (-Z)
  const eyeSocket = add(g, new THREE.SphereGeometry(0.56, 18, 14), m.metal, 0, 0, -0.62);
  eyeSocket.scale.set(1, 1, 0.55);
  const eye = add(g, new THREE.SphereGeometry(0.44, 18, 14), m.glow, 0, 0, -0.78);
  eye.scale.set(1, 1, 0.5);
  const pupil = add(g, new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x150510, toneMapped: false }), 0, 0, -0.98);
  pupil.scale.set(1, 1, 0.4);
  add(g, new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), -0.11, 0.12, -1.06).scale.set(1, 1, 0.5);
  // horns / claws around body
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const around = i < 4;
    const hx = around ? Math.cos(a) * 1.0 : 0;
    const hy = around ? Math.sin(a) * 0.95 : (i === 4 ? 1.0 : -1.0);
    const claw = add(g, new THREE.ConeGeometry(0.18, 1.2, 5), m.metal, hx, hy, around ? 0.25 : 0.1);
    if (around) claw.rotation.z = -a + Math.PI / 2; else claw.rotation.x = i === 4 ? 0 : Math.PI;
    add(g, new THREE.SphereGeometry(0.13, 8, 8), m.accent, hx * 1.35, hy * 1.35, around ? 0.4 : 0.1);
  }
  // spiked crown collar
  const collar = add(g, new THREE.TorusGeometry(1.1, 0.11, 8, 28), m.armor, 0, 0, 0.15);
  collar.rotation.x = Math.PI / 2;
  // rear thruster
  const thr = add(g, new THREE.CylinderGeometry(0.32, 0.45, 0.7, 12), m.dark, 0, 0, 0.98);
  thr.rotation.x = Math.PI / 2;
  add(g, new THREE.CircleGeometry(0.32, 14), m.glow, 0, 0, 1.35);
  addEngineFlame(g, 0, 0, 1.3, m.style.glow, 1.7, 0.3).name = 'flame';
  for (const sx of [-1, 1]) {
    const pod = add(g, new THREE.CylinderGeometry(0.2, 0.25, 0.7, 10), m.armor, sx * 0.72, 0.05, 0.95);
    pod.rotation.x = Math.PI / 2;
    add(g, new THREE.SphereGeometry(0.18, 8, 8), m.accent, sx * 0.72, 0.05, 1.32);
  }
  g.userData.hitRadius = 1.75;
  g.userData.labelY = 1.45;
  g.userData.flames = [g.children.find((c) => c.name === 'flame')].filter(Boolean);
  return g;
}

function createBoss(worldId) {
  const g = new THREE.Group();
  const m = makeMaterials('morvex');
  // main hull
  const core = add(g, rb(2.5, 1.45, 4.8, 0.5), m.dark, 0, 0, 0);
  const top = add(g, rb(2.0, 0.55, 3.6, 0.22), m.armor, 0, 0.9, 0.25);
  // armoured prow ram
  const prow = add(g, new THREE.ConeGeometry(1.2, 2.6, 6), m.armor, 0, -0.05, -3.2);
  prow.rotation.x = -Math.PI / 2;
  prow.scale.set(1.15, 1, 0.85);
  // maw / glowing core eye
  const eyeFrame = add(g, new THREE.TorusGeometry(0.72, 0.2, 10, 24), m.metal, 0, 0.05, -2.35);
  const eye = add(g, new THREE.SphereGeometry(0.62, 18, 14), m.glow, 0, 0.05, -2.42);
  eye.scale.set(1, 1, 0.5);
  add(g, new THREE.SphereGeometry(0.27, 12, 10), new THREE.MeshBasicMaterial({ color: 0x180510, toneMapped: false }), 0, 0.05, -2.72).scale.set(1, 1.4, 0.35);
  // jaws / mandibles
  for (const sx of [-1, 1]) {
    const mand = add(g, new THREE.ConeGeometry(0.3, 2.2, 5), m.metal, sx * 1.05, -0.25, -3.15);
    mand.rotation.x = -Math.PI / 2 - 0.06;
    mand.rotation.z = sx * 0.16;
    const mand2 = add(g, new THREE.ConeGeometry(0.24, 1.5, 5), m.dark, sx * 0.72, -0.55, -2.7);
    mand2.rotation.x = -Math.PI / 2 + 0.2;
  }
  // massive wings / side hulls
  for (const sx of [-1, 1]) {
    const wingRoot = add(g, rb(1.9, 0.55, 3.0, 0.2), m.armor, sx * 2.0, -0.05, 0.6);
    wingRoot.rotation.y = sx * -0.25;
    const wingTip = add(g, rb(1.8, 0.38, 1.8, 0.16), m.dark, sx * 3.35, 0.05, 1.35);
    wingTip.rotation.y = sx * -0.42;
    const strip = add(g, new THREE.BoxGeometry(2.2, 0.09, 0.2), m.glow, sx * 2.95, 0.26, 0.95);
    strip.rotation.y = sx * -0.38;
    const horn = add(g, new THREE.ConeGeometry(0.3, 2.1, 5), m.metal, sx * 4.0, 0.25, 0.55);
    horn.rotation.x = -Math.PI / 2;
    horn.rotation.z = sx * 0.22;
    // wing turrets
    for (const tz of [-0.1, 1.1]) {
      add(g, new THREE.CylinderGeometry(0.34, 0.42, 0.5, 10), m.metal, sx * 2.6, 0.36, tz);
      const barrel = add(g, new THREE.CylinderGeometry(0.1, 0.13, 1.2, 8), m.dark, sx * 2.6, 0.5, tz - 0.55);
      barrel.rotation.x = Math.PI / 2;
    }
    // big rear engine pods
    for (const ex of [0.95, 2.2]) {
      const eng = add(g, new THREE.CylinderGeometry(0.42, 0.55, 1.7, 14), m.dark, sx * ex, -0.08, 2.6);
      eng.rotation.x = Math.PI / 2;
      add(g, new THREE.TorusGeometry(0.55, 0.1, 8, 18), m.metal, sx * ex, -0.08, 3.44);
      add(g, new THREE.CircleGeometry(0.44, 14), m.glow, sx * ex, -0.08, 3.47);
      addEngineFlame(g, sx * ex, -0.08, 3.4, m.style.glow, 2.6, 0.42).name = 'flame';
    }
    // vertical fins
    const fin = add(g, rb(0.2, 1.5, 1.9, 0.08), m.dark, sx * 1.5, 1.35, 1.7);
    fin.rotation.z = sx * -0.25;
    add(g, new THREE.BoxGeometry(0.24, 0.2, 1.6), m.accent, sx * 1.67, 2.08, 1.75).rotation.z = sx * -0.25;
    // side armor shields
    const plate = add(g, rb(0.3, 1.1, 2.2, 0.1), m.armor, sx * 1.45, 0.05, -0.4);
  }
  // central heavy engine
  const mainEng = add(g, new THREE.CylinderGeometry(0.6, 0.75, 2.0, 16), m.dark, 0, 0.1, 2.85);
  mainEng.rotation.x = Math.PI / 2;
  add(g, new THREE.TorusGeometry(0.76, 0.12, 8, 20), m.metal, 0, 0.1, 3.82);
  add(g, new THREE.CircleGeometry(0.6, 16), m.glow, 0, 0.1, 3.86);
  addEngineFlame(g, 0, 0.1, 3.8, m.style.glow, 3.2, 0.58).name = 'flame';
  // dorsal tower + horns
  const tower = add(g, rb(1.1, 0.9, 1.8, 0.25), m.armor, 0, 1.35, 0.9);
  add(g, new THREE.SphereGeometry(0.28, 10, 8), m.accent, 0, 1.96, 0.4);
  for (const sx of [-1, 1]) {
    const horn = add(g, new THREE.ConeGeometry(0.26, 2.3, 6), m.metal, sx * 0.9, 1.75, -0.8);
    horn.rotation.z = sx * -0.38;
    horn.rotation.x = 0.25;
    add(g, new THREE.SphereGeometry(0.18, 8, 8), m.glow, sx * 1.36, 2.64, -1.08);
  }
  // belly spine spikes
  for (let i = 0; i < 3; i++) {
    const sp = add(g, new THREE.ConeGeometry(0.22, 1.4, 5), m.metal, 0, -1.0 - i * 0.1, -0.6 + i * 1.3);
    sp.rotation.x = Math.PI;
  }
  g.userData.hitRadius = 6.2;
  g.userData.labelY = 5.2;
  g.userData.flames = g.children.filter((c) => c.name === 'flame');
  return g;
}

export class EnemyManager {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'enemies';
    scene.add(this.root);
    this.entities = new Map();
    this.activeWorld = 'basis';
  }

  _createMesh(data) {
    let mesh;
    if (data.kind === 'boss') mesh = createBoss(data.world);
    else if (data.kind === 'drone') mesh = createDrone(data.world);
    else mesh = createRaider(data.world);
    const scale = data.kind === 'boss' ? data.scale * 0.92 : data.scale;
    mesh.scale.setScalar(scale);
    const baseHit = mesh.userData.hitRadius * scale;
    return { mesh, baseHit, labelY: mesh.userData.labelY * scale };
  }

  applySnapshot(list) {
    if (!Array.isArray(list)) return;
    for (const e of list) {
      let ent = this.entities.get(e.id);
      if (!ent) {
        const built = this._createMesh(e);
        this.root.add(built.mesh);
        ent = {
          data: { ...e },
          mesh: built.mesh,
          hitRadius: built.baseHit,
          labelY: built.labelY,
          target: new THREE.Vector3(e.x, e.y, e.z),
          prev: new THREE.Vector3(e.x, e.y, e.z),
          yaw: Math.random() * 6, roll: 0, pitch: 0, flash: 0, phase: Math.random() * 6,
          flames: built.mesh.userData.flames || [],
        };
        ent.mesh.position.set(e.x, e.y, e.z);
        this.entities.set(e.id, ent);
        ent.mesh.visible = false;
      } else {
        const d = ent.data;
        const wasAlive = d.alive;
        if (e.alive && !wasAlive) {
          // Respawn/Teleport: Ziel mitsetzen, damit die Lerp-Bewegung unten keinen
          // Schein-Geschwindigkeitsvektor vom alten Todesort erbt (sonst dreht sich der Gegner).
          ent.prev.set(e.x, e.y, e.z);
          ent.target.set(e.x, e.y, e.z);
          ent.mesh.position.set(e.x, e.y, e.z);
        }
        d.hp = e.hp; d.maxHp = e.maxHp; d.alive = e.alive; d.respawnAt = e.respawnAt;
        d.name = e.name; d.group = e.group; d.kind = e.kind; d.world = e.world; d.scale = e.scale;
      }
      const ent2 = this.entities.get(e.id);
      ent2.prev.copy(ent2.target);
      ent2.target.set(e.x, e.y, e.z);
      if (ent2.mesh.position.distanceTo(ent2.target) > 25) ent2.mesh.position.copy(ent2.target);
    }
  }

  flash(id) {
    const ent = this.entities.get(id);
    if (ent) ent.flash = 1;
  }

  getAlive(worldId) {
    const out = [];
    for (const ent of this.entities.values()) {
      if (ent.data.alive && ent.data.world === worldId) out.push(ent);
    }
    return out;
  }

  /** Ray-sphere intersection against alive enemies in a world. */
  raycast(origin, dir, maxDist, worldId) {
    let best = null;
    const oc = new THREE.Vector3();
    for (const ent of this.entities.values()) {
      if (!ent.data.alive || ent.data.world !== worldId) continue;
      oc.copy(ent.mesh.position).sub(origin);
      const tca = oc.dot(dir);
      if (tca < 0 || tca > maxDist + ent.hitRadius) continue;
      const d2 = oc.lengthSq() - tca * tca;
      const r2 = ent.hitRadius * ent.hitRadius;
      if (d2 > r2) continue;
      const thc = Math.sqrt(r2 - d2);
      let t = tca - thc;
      if (t < 0) t = tca + thc;
      if (t < 0 || t > maxDist) continue;
      if (!best || t < best.dist) {
        const point = origin.clone().addScaledVector(dir, t);
        best = { ent, enemyId: ent.data.id, dist: t, point, kind: ent.data.kind, group: ent.data.group, name: ent.data.name };
      }
    }
    return best;
  }

  update(dt, t, worldId, camera) {
    this.activeWorld = worldId;
    for (const ent of this.entities.values()) {
      const d = ent.data;
      const active = d.world === worldId && d.alive;
      ent.mesh.visible = active;
      if (!active) continue;
      const lerp = 1 - Math.exp(-9 * dt);
      ent.mesh.position.lerp(ent.target, lerp);
      const vx = ent.target.x - ent.prev.x, vz = ent.target.z - ent.prev.z;
      const vy = ent.target.y - ent.prev.y;
      if (Math.hypot(vx, vz) > 0.004) {
        const targetYaw = Math.atan2(-vx, -vz);
        const prevYaw = ent.yaw;
        ent.yaw = dampAngle(ent.yaw, targetYaw, 4, dt);
        const turn = clamp((ent.yaw - prevYaw) / Math.max(dt, 0.001), -2, 2);
        ent.roll = damp(ent.roll, -turn * 0.35, 4, dt);
        ent.pitch = damp(ent.pitch, clamp(Math.atan2(vy, Math.hypot(vx, vz) + 0.001) * 1.2, -0.4, 0.4), 4, dt);
      }
      ent.mesh.rotation.set(ent.pitch, ent.yaw, ent.roll, 'YXZ');
      // gentle hover wobble
      ent.mesh.position.y += Math.sin(t * 1.7 + ent.phase) * 0.25 * dt;
      ent.mesh.rotation.z += Math.sin(t * 1.2 + ent.phase) * 0.02;
      // engine flicker
      for (let i = 0; i < ent.flames.length; i++) {
        const fl = ent.flames[i];
        if (!fl) continue;
        const k = 0.82 + Math.sin(t * 28 + i * 2 + ent.phase) * 0.16;
        fl.scale.set(1, 1, k);
        fl.material.opacity = 0.55 + Math.sin(t * 35 + i) * 0.15;
      }
      if (ent.flash > 0) {
        ent.flash = Math.max(0, ent.flash - dt * 4.5);
        ent.mesh.scale.setScalar((d.kind === 'boss' ? d.scale * 0.92 : d.scale) * (1 + ent.flash * 0.06));
      }
    }
  }

  /** Data for DOM name/health labels. */
  getLabels(worldId) {
    const out = [];
    for (const ent of this.entities.values()) {
      const d = ent.data;
      if (d.world !== worldId || !d.alive) continue;
      out.push({
        id: d.id, name: d.name, hp: d.hp, maxHp: d.maxHp, kind: d.kind,
        position: ent.mesh.position, labelY: ent.labelY, hitRadius: ent.hitRadius,
      });
    }
    return out;
  }

  clear() {
    for (const ent of this.entities.values()) {
      this.root.remove(ent.mesh);
      ent.mesh.traverse((o) => {
        if (o.isMesh) {
          o.geometry?.dispose?.();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) m?.dispose?.();
        }
      });
    }
    this.entities.clear();
  }
}
