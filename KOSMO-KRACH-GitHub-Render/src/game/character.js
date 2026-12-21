import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, damp, makeRng } from './utils.js';

export const ACCESSORY_NAMES = ['Sprossen-Helm', 'Quirl-Kappe', 'Alien-Fühler', 'Enten-Ring', 'Party-Hut', 'Heiligenschein', 'Pömpel-Helm', 'Kronkorken-Krone'];

const SKIN_TONES = [0xf6c9a0, 0xe8b184, 0xc98d62, 0x9a6947, 0xffd7b5, 0x7c5238];
const MUSTACHE_COLORS = [0x4a2f22, 0x2f2620, 0xb5652a, 0x7a4b2a, 0xd9d2c5];

function rb(w, h, d, r = 0.08) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ─────────────────────────────────────────────────────────────────────────────
// Weapons (held)
// ─────────────────────────────────────────────────────────────────────────────
function weaponMaterials(mainColor, glowColor) {
  return {
    body: new THREE.MeshStandardMaterial({ color: mainColor, metalness: 0.65, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x20283a, metalness: 0.75, roughness: 0.32 }),
    light: new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 0.4, roughness: 0.35 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xffb93d, metalness: 0.45, roughness: 0.35 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(glowColor).multiplyScalar(2.4), toneMapped: false }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa63d).multiplyScalar(2.2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a5a33, metalness: 0.1, roughness: 0.7 }),
    head: new THREE.MeshStandardMaterial({ color: 0x5a3ea8, metalness: 0.6, roughness: 0.3 }),
  };
}

export function createWeaponMesh(id = 'pulse') {
  const g = new THREE.Group();
  g.userData.weaponId = id;
  const m = weaponMaterials(0x3a4a66, 0x59f3ff);
  const barrel = (r, len, x, y, z, mat = m.dark) => {
    const b = addMesh(g, new THREE.CylinderGeometry(r, r, len, 12), mat, x, y, z);
    b.rotation.x = Math.PI / 2;
    return b;
  };
  switch (id) {
    case 'scatter': {
      g.userData.color = 0xffd447;
      addMesh(g, rb(0.2, 0.2, 0.42, 0.06), m.accent, 0, 0.03, -0.18);
      addMesh(g, rb(0.12, 0.2, 0.24, 0.05), m.wood, 0, -0.12, 0.08);
      barrel(0.055, 0.56, -0.07, 0.05, -0.56, m.dark);
      barrel(0.055, 0.56, 0.07, 0.05, -0.56, m.dark);
      addMesh(g, rb(0.27, 0.1, 0.2, 0.04), m.wood, 0, -0.08, -0.36);
      addMesh(g, new THREE.TorusGeometry(0.065, 0.02, 6, 14), m.glow, -0.07, 0.05, -0.85).rotation.x = 0; // faces +Z
      addMesh(g, new THREE.TorusGeometry(0.065, 0.02, 6, 14), m.glow, 0.07, 0.05, -0.85);
      addMesh(g, new THREE.BoxGeometry(0.08, 0.05, 0.32), m.glow, 0, 0.14, -0.24);
      const a = new THREE.Object3D(); a.position.set(0, 0.05, -0.9); g.add(a); g.userData.muzzle = a;
      break;
    }
    case 'needle': {
      g.userData.color = 0xff6ee7;
      addMesh(g, rb(0.16, 0.2, 0.62, 0.05), m.dark, 0, 0, -0.26);
      addMesh(g, rb(0.1, 0.14, 0.2, 0.04), m.accent, 0, -0.12, 0.06);
      barrel(0.04, 0.5, 0, 0.03, -0.72, m.light);
      barrel(0.025, 0.3, -0.06, 0.05, -0.64, m.dark);
      barrel(0.025, 0.3, 0.06, 0.05, -0.64, m.dark);
      for (const z of [-0.38, -0.5, -0.62, -0.74]) {
        addMesh(g, new THREE.TorusGeometry(0.075, 0.022, 6, 14), m.glow, 0, 0.02, z);
      }
      addMesh(g, rb(0.08, 0.08, 0.26, 0.025), m.dark, 0, 0.15, -0.2);
      addMesh(g, new THREE.SphereGeometry(0.04, 8, 8), m.glow, 0, 0.15, -0.33);
      const a = new THREE.Object3D(); a.position.set(0, 0.03, -0.98); g.add(a); g.userData.muzzle = a;
      break;
    }
    case 'torch': {
      g.userData.color = 0xffb347;
      addMesh(g, rb(0.18, 0.2, 0.4, 0.06), m.accent, 0, 0, -0.16);
      barrel(0.09, 0.24, 0, 0.05, 0.05, m.dark);
      const nozzle = addMesh(g, new THREE.CylinderGeometry(0.05, 0.09, 0.34, 12, 1, true), m.light, 0, 0.03, -0.5);
      nozzle.rotation.x = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.075, 0.025, 6, 14), m.glow, 0, 0.03, -0.34);
      const fl = addMesh(g, new THREE.ConeGeometry(0.075, 0.42, 10, 1, true), m.flame, 0, 0.03, -0.84);
      fl.rotation.x = -Math.PI / 2;
      fl.castShadow = false;
      g.userData.flame = fl;
      addMesh(g, rb(0.1, 0.22, 0.2, 0.04), m.dark, 0, 0.2, -0.1);
      const a = new THREE.Object3D(); a.position.set(0, 0.03, -0.72); g.add(a); g.userData.muzzle = a;
      break;
    }
    case 'railgun': {
      g.userData.color = 0x9fc8ff;
      addMesh(g, rb(0.2, 0.22, 0.56, 0.06), m.light, 0, 0.02, -0.22);
      addMesh(g, rb(0.14, 0.18, 0.22, 0.05), m.dark, 0, -0.11, 0.06);
      addMesh(g, rb(0.24, 0.08, 0.36, 0.03), m.accent, 0, 0.15, -0.2);
      for (const x of [-0.055, 0.055]) {
        barrel(0.034, 1.0, x, 0.02, -0.86, m.dark);
        addMesh(g, new THREE.BoxGeometry(0.03, 0.1, 0.86), m.glow, x + (x < 0 ? -0.045 : 0.045), 0.02, -0.82);
      }
      for (const z of [-0.42, -0.68, -0.94, -1.24]) {
        addMesh(g, new THREE.BoxGeometry(0.24, 0.1, 0.055), m.accent, 0, 0.02, z);
      }
      const a = new THREE.Object3D(); a.position.set(0, 0.02, -1.4); g.add(a); g.userData.muzzle = a;
      break;
    }
    case 'frost': {
      g.userData.color = 0x8ff3ff;
      addMesh(g, rb(0.18, 0.2, 0.48, 0.06), m.body, 0, 0.02, -0.2);
      addMesh(g, rb(0.12, 0.16, 0.2, 0.05), m.light, 0, -0.1, 0.06);
      const tank = addMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.34, 12), m.light, 0, 0.16, -0.16);
      tank.rotation.x = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.075, 0.022, 6, 14), m.glow, 0, 0.16, -0.32);
      const nozzle = addMesh(g, new THREE.ConeGeometry(0.11, 0.34, 12, 1, true), m.light, 0, 0.02, -0.62);
      nozzle.rotation.x = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.13, 0.03, 8, 16), m.glow, 0, 0.02, -0.46);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const spike = addMesh(g, new THREE.ConeGeometry(0.035, 0.2, 6), m.glow, Math.cos(a) * 0.075, 0.02 + Math.sin(a) * 0.075, -0.68);
        spike.rotation.x = -Math.PI / 2;
      }
      const a = new THREE.Object3D(); a.position.set(0, 0.02, -0.84); g.add(a); g.userData.muzzle = a;
      break;
    }
    case 'hammer': {
      g.userData.color = 0xb388ff;
      const handle = addMesh(g, new THREE.CylinderGeometry(0.045, 0.055, 0.92, 10), m.dark, 0, 0, -0.46);
      handle.rotation.x = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.06, 0.022, 6, 14), m.accent, 0, 0, 0.0);
      addMesh(g, rb(0.1, 0.12, 0.18, 0.03), m.accent, 0, 0, -0.12);
      addMesh(g, rb(0.14, 0.14, 0.2, 0.04), m.light, 0, 0, -0.56);
      // massive head
      const head = addMesh(g, new THREE.CylinderGeometry(0.23, 0.23, 0.62, 16), m.head, 0, 0, -0.92);
      head.rotation.z = Math.PI / 2;
      addMesh(g, new THREE.CylinderGeometry(0.245, 0.245, 0.1, 16), m.glow, -0.24, 0, -0.92).rotation.z = Math.PI / 2;
      addMesh(g, new THREE.CylinderGeometry(0.245, 0.245, 0.1, 16), m.glow, 0.24, 0, -0.92).rotation.z = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.17, 0.035, 8, 18), m.accent, 0, 0, -0.72);
      addMesh(g, new THREE.TorusGeometry(0.17, 0.035, 8, 18), m.accent, 0, 0, -1.12);
      const a = new THREE.Object3D(); a.position.set(0, 0, -1.18); g.add(a); g.userData.muzzle = a;
      break;
    }
    default: {
      // Plasma-Puste
      g.userData.color = 0x59f3ff;
      addMesh(g, rb(0.2, 0.22, 0.46, 0.07), m.light, 0, 0.02, -0.18);
      addMesh(g, rb(0.14, 0.18, 0.22, 0.05), m.dark, 0, -0.11, 0.07);
      const coil = addMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.2, 14), m.body, 0, 0.02, -0.34);
      coil.rotation.x = Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(0.115, 0.03, 8, 16), m.glow, 0, 0.02, -0.25);
      addMesh(g, new THREE.TorusGeometry(0.115, 0.03, 8, 16), m.glow, 0, 0.02, -0.42);
      barrel(0.05, 0.34, 0, 0.02, -0.62, m.accent);
      addMesh(g, new THREE.TorusGeometry(0.07, 0.024, 6, 14), m.glow, 0, 0.02, -0.8);
      addMesh(g, rb(0.07, 0.07, 0.3, 0.025), m.accent, 0, 0.16, -0.16);
      addMesh(g, new THREE.SphereGeometry(0.045, 8, 8), m.glow, 0, 0.19, -0.3);
      const a = new THREE.Object3D(); a.position.set(0, 0.02, -0.86); g.add(a); g.userData.muzzle = a;
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== m.flame; });
  return g;
}

// ─────────────────────────────────────────────────────────────────────────────
// Name tag sprite
// ─────────────────────────────────────────────────────────────────────────────
export class NameTag {
  constructor(name, color) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512; this.canvas.height = 160;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, depthTest: true });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.scale.set(3.4, 1.06, 1);
    this.sprite.position.set(0, 2.62, 0);
    this.sprite.renderOrder = 20;
    this.name = '';
    this.color = '';
    this.hp = -1;
    this.maxHp = 100;
    this.update(name, color, 100, 100);
  }

  update(name, color, hp, maxHp = 100) {
    hp = Math.round(hp);
    if (name === this.name && color === this.color && hp === this.hp && maxHp === this.maxHp) return;
    this.name = name; this.color = color; this.hp = hp; this.maxHp = maxHp;
    const g = this.ctx;
    const W = 512, H = 160;
    g.clearRect(0, 0, W, H);
    // pill
    g.fillStyle = 'rgba(6, 13, 26, 0.78)';
    this.roundRect(g, 26, 14, 460, 132, 34); g.fill();
    g.strokeStyle = 'rgba(140, 200, 255, 0.28)'; g.lineWidth = 3;
    this.roundRect(g, 26, 14, 460, 132, 34); g.stroke();
    // color badge
    g.fillStyle = color;
    g.beginPath(); g.arc(74, 62, 19, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(68, 56, 6, 0, Math.PI * 2); g.fill();
    // name
    g.fillStyle = '#f0f7ff';
    g.font = '800 42px Outfit, Arial, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    let display = name;
    if (g.measureText(display).width > 360) {
      while (display.length > 3 && g.measureText(display + '…').width > 360) display = display.slice(0, -1);
      display += '…';
    }
    g.fillText(display, 106, 58);
    // hp bar
    const pct = clamp(hp / Math.max(1, maxHp), 0, 1);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    this.roundRect(g, 42, 98, 428, 24, 12); g.fill();
    const grad = g.createLinearGradient(42, 0, 470, 0);
    if (pct > 0.5) { grad.addColorStop(0, '#2df0a5'); grad.addColorStop(1, '#7fffd0'); }
    else if (pct > 0.25) { grad.addColorStop(0, '#ffc83d'); grad.addColorStop(1, '#ffe17d'); }
    else { grad.addColorStop(0, '#ff4d6d'); grad.addColorStop(1, '#ff8a8a'); }
    g.fillStyle = grad;
    if (pct > 0) { this.roundRect(g, 42, 98, Math.max(22, 428 * pct), 24, 12); g.fill(); }
    this.texture.needsUpdate = true;
  }

  roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Character
// ─────────────────────────────────────────────────────────────────────────────
export class Character {
  constructor({ color = '#35d6ff', seed = 1, name = 'Astronaut', showTag = false, weapon = 'pulse' } = {}) {
    this.colorHex = color;
    this.seed = seed;
    this.name = name;
    const rng = makeRng(seed + 17);
    this.accessoryIndex = seed % ACCESSORY_NAMES.length;
    this.skin = SKIN_TONES[Math.abs(seed >> 3) % SKIN_TONES.length];
    this.mustacheColor = MUSTACHE_COLORS[Math.abs(seed >> 7) % MUSTACHE_COLORS.length];
    this.walkPhase = rng() * 6;
    this.pupilBase = [0.02 + (rng() - 0.5) * 0.07, 0.025 + (rng() - 0.5) * 0.05];
    this.derpPhase = rng() * 6.28;
    this.t = 0;
    this.aimBlend = 0;
    this.emotePrev = null;
    this.autoBlink = 0;
    this._build();
    if (showTag) {
      this.tag = new NameTag(name, color);
      this.root.add(this.tag.sprite);
    }
    this.setWeapon(weapon);
  }

  _build() {
    const suit = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.colorHex), roughness: 0.42, metalness: 0.18 });
    const suitDark = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.colorHex).multiplyScalar(0.55), roughness: 0.5, metalness: 0.2 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.35, metalness: 0.25 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2538, roughness: 0.45, metalness: 0.45 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xffc43d, roughness: 0.35, metalness: 0.4 });
    const skin = new THREE.MeshStandardMaterial({ color: this.skin, roughness: 0.65, metalness: 0.02 });
    const skinDark = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.skin).multiplyScalar(0.82), roughness: 0.65 });
    const blush = new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.8, transparent: true, opacity: 0.65 });
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const black = new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.25 });
    const mustache = new THREE.MeshStandardMaterial({ color: this.mustacheColor, roughness: 0.8 });
    const glowCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x55eaff).multiplyScalar(2.3), toneMapped: false });
    const glowGold = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc43d).multiplyScalar(2.1), toneMapped: false });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xa9ecff, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.2,
      clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide,
    });
    const engineGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x63eaff).multiplyScalar(2.6), toneMapped: false });
    const flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x55dcff).multiplyScalar(2.0), transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const flameInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    this.mats = { suit, suitDark, white, dark, accent, glowCyan, glowGold, glass };

    this.root = new THREE.Group();
    this.root.name = 'character';
    const body = new THREE.Group();
    body.position.y = 0;
    this.root.add(body);
    this.body = body;

    // ── Legs ─────────────────────────────────────────────
    const makeLeg = (side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.2, 0.68, 0);
      addMesh(leg, new THREE.CapsuleGeometry(0.16, 0.24, 6, 12), suit, 0, -0.22, 0);
      addMesh(leg, new THREE.TorusGeometry(0.165, 0.04, 6, 14), white, 0, -0.3, 0).rotation.x = Math.PI / 2;
      addMesh(leg, new THREE.CapsuleGeometry(0.13, 0.12, 6, 12), suitDark, 0, -0.45, 0);
      // boot
      addMesh(leg, rb(0.28, 0.2, 0.42, 0.09), white, 0, -0.57, -0.06);
      addMesh(leg, rb(0.3, 0.07, 0.45, 0.03), dark, 0, -0.665, -0.06);
      addMesh(leg, rb(0.24, 0.08, 0.12, 0.03), accent, 0, -0.56, -0.27);
      body.add(leg);
      return leg;
    };
    this.legL = makeLeg(-1);
    this.legR = makeLeg(1);

    // ── Torso ────────────────────────────────────────────
    const torso = addMesh(body, new THREE.CapsuleGeometry(0.39, 0.28, 10, 20), suit, 0, 1.06, 0);
    torso.scale.set(1.06, 1, 0.92);
    // white belly patch
    const belly = addMesh(body, new THREE.SphereGeometry(0.3, 18, 12), white, 0, 0.95, -0.18);
    belly.scale.set(1.08, 0.86, 0.5);
    // belt
    addMesh(body, new THREE.TorusGeometry(0.405, 0.062, 8, 26), dark, 0, 0.84, 0).rotation.x = Math.PI / 2;
    addMesh(body, rb(0.22, 0.16, 0.1, 0.04), accent, 0, 0.84, -0.38);
    addMesh(body, new THREE.SphereGeometry(0.035, 8, 8), dark, 0, 0.84, -0.44);
    // chest control box
    addMesh(body, rb(0.34, 0.25, 0.11, 0.05), dark, 0, 1.17, -0.35);
    addMesh(body, rb(0.2, 0.08, 0.03, 0.015), glowCyan, -0.03, 1.21, -0.412);
    addMesh(body, new THREE.SphereGeometry(0.035, 8, 8), glowGold, -0.09, 1.11, -0.41);
    addMesh(body, new THREE.SphereGeometry(0.03, 8, 8), glowCyan, 0.0, 1.11, -0.415);
    addMesh(body, new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5566, toneMapped: false }), 0.085, 1.11, -0.41);
    // shoulder straps
    for (const side of [-1, 1]) {
      const strap = addMesh(body, rb(0.1, 0.34, 0.5, 0.04), suitDark, side * 0.26, 1.28, -0.02);
      strap.rotation.z = side * -0.22;
    }
    // collar
    addMesh(body, new THREE.TorusGeometry(0.33, 0.075, 10, 24), white, 0, 1.44, 0).rotation.x = Math.PI / 2;
    addMesh(body, new THREE.TorusGeometry(0.35, 0.035, 8, 26), accent, 0, 1.47, 0).rotation.x = Math.PI / 2;

    // ── Backpack / Jetpack ──────────────────────────────
    const pack = new THREE.Group();
    pack.position.set(0, 1.16, 0);
    body.add(pack);
    this.pack = pack;
    addMesh(pack, rb(0.64, 0.64, 0.3, 0.12), white, 0, 0.02, 0.42);
    addMesh(pack, rb(0.5, 0.2, 0.18, 0.06), dark, 0, 0.02, 0.58);
    addMesh(pack, rb(0.66, 0.07, 0.32, 0.025), accent, 0, 0.27, 0.43);
    // top air tank
    const tank = addMesh(pack, new THREE.CylinderGeometry(0.115, 0.115, 0.46, 14), white, 0, 0.38, 0.42);
    tank.rotation.z = Math.PI / 2;
    addMesh(pack, new THREE.SphereGeometry(0.117, 12, 10), accent, -0.22, 0.38, 0.42).scale.set(0.5, 1, 1);
    const tank2 = addMesh(pack, new THREE.CylinderGeometry(0.115, 0.115, 0.46, 14), white, 0, 0.38, 0.42);
    tank2.rotation.z = Math.PI / 2;
    addMesh(pack, new THREE.SphereGeometry(0.117, 12, 10), accent, 0.22, 0.38, 0.42).scale.set(0.5, 1, 1);
    // small gauges on pack sides
    for (const side of [-1, 1]) {
      // thruster body
      addMesh(pack, new THREE.CylinderGeometry(0.115, 0.13, 0.5, 14), dark, side * 0.21, -0.19, 0.54);
      addMesh(pack, new THREE.TorusGeometry(0.13, 0.035, 6, 16), accent, side * 0.21, 0.03, 0.54).rotation.x = Math.PI / 2;
      const nozzle = addMesh(pack, new THREE.CylinderGeometry(0.135, 0.18, 0.17, 14, 1, true), dark, side * 0.21, -0.53, 0.54);
      nozzle.material.side = THREE.DoubleSide;
      addMesh(pack, new THREE.CircleGeometry(0.115, 14), engineGlow, side * 0.21, -0.6, 0.54).rotation.x = Math.PI / 2;
      // little winglet
      const fin = addMesh(pack, rb(0.08, 0.34, 0.2, 0.03), suitDark, side * 0.4, 0.08, 0.45);
      fin.rotation.z = side * -0.25;
      addMesh(pack, new THREE.SphereGeometry(0.045, 8, 8), glowCyan, side * 0.45, 0.24, 0.45);
    }
    // jet flames
    const flameGeo = new THREE.ConeGeometry(0.135, 1.0, 12, 1, true);
    flameGeo.rotateX(Math.PI);
    flameGeo.translate(0, -0.5, 0);
    const innerGeo = new THREE.ConeGeometry(0.07, 0.68, 10, 1, true);
    innerGeo.rotateX(Math.PI);
    innerGeo.translate(0, -0.34, 0);
    this.flames = [];
    for (const side of [-1, 1]) {
      const holder = new THREE.Group();
      holder.position.set(side * 0.21, -0.6, 0.54);
      const f1 = new THREE.Mesh(flameGeo, flameMat);
      const f2 = new THREE.Mesh(innerGeo, flameInnerMat);
      f1.castShadow = false; f2.castShadow = false;
      holder.add(f1, f2);
      holder.visible = false;
      pack.add(holder);
      this.flames.push(holder);
    }

    // ── Arms ─────────────────────────────────────────────
    const makeArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.55, 1.27, 0);
      arm.rotation.z = side * 0.28;
      addMesh(arm, new THREE.SphereGeometry(0.2, 14, 12), white, 0, 0.0, 0);
      addMesh(arm, new THREE.TorusGeometry(0.16, 0.035, 6, 14), accent, 0, -0.08, 0).rotation.x = Math.PI / 2;
      addMesh(arm, new THREE.CapsuleGeometry(0.135, 0.26, 6, 12), suit, 0, -0.25, 0);
      addMesh(arm, new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14), white, 0, -0.41, 0);
      addMesh(arm, new THREE.SphereGeometry(0.17, 14, 12), white, 0, -0.5, 0);
      body.add(arm);
      return arm;
    };
    this.armL = makeArm(-1);
    this.armR = makeArm(1);

    // ── Head & Helmet ────────────────────────────────────
    const head = new THREE.Group();
    head.position.set(0, 1.72, 0);
    body.add(head);
    this.head = head;
    // inner head
    const skull = addMesh(head, new THREE.SphereGeometry(0.335, 24, 18), skin, 0, 0, -0.01);
    skull.scale.set(1, 0.98, 0.94);
    // ears (hidden by headset mostly)
    // eyes (googly!)
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.128, 0.06, -0.275);
      const w = addMesh(eye, new THREE.SphereGeometry(0.114, 16, 12), eyeWhite, 0, 0, 0);
      w.scale.set(1, 1.12, 0.58);
      const pupil = addMesh(eye, new THREE.SphereGeometry(0.06, 12, 10), black, this.pupilBase[0] * side, this.pupilBase[1], -0.056);
      pupil.scale.set(1, 1.05, 0.5);
      addMesh(pupil, new THREE.SphereGeometry(0.016, 6, 6), eyeWhite, -0.016, 0.02, -0.032);
      eye.userData.pupil = pupil;
      head.add(eye);
      this.eyes.push(eye);
      // eyebrow
      const brow = addMesh(head, rb(0.145, 0.036, 0.045, 0.016), mustache, side * 0.13, 0.19, -0.29);
      brow.rotation.z = side * 0.22;
      // rosy cheek
      const cheek = addMesh(head, new THREE.SphereGeometry(0.062, 10, 8), blush, side * 0.225, -0.045, -0.245);
      cheek.scale.set(1, 0.7, 0.3);
    }
    // nose
    const nose = addMesh(head, new THREE.SphereGeometry(0.083, 14, 12), skinDark, 0, 0.0, -0.345);
    nose.scale.set(0.95, 1.08, 1.2);
    // mustache (two chunky curls)
    for (const side of [-1, 1]) {
      const curl = addMesh(head, new THREE.CapsuleGeometry(0.043, 0.11, 6, 10), mustache, side * 0.095, -0.095, -0.325);
      curl.rotation.z = side * 1.25;
      curl.rotation.y = side * 0.2;
      const tip = addMesh(head, new THREE.SphereGeometry(0.055, 10, 8), mustache, side * 0.175, -0.055, -0.305);
      tip.scale.set(1, 0.85, 0.7);
    }
    // smile
    const smile = addMesh(head, new THREE.TorusGeometry(0.062, 0.02, 6, 14, Math.PI), dark, 0, -0.185, -0.295);
    smile.rotation.z = Math.PI;
    // buck teeth – the goofy trademark
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xfffdf2, roughness: 0.3 });
    addMesh(head, rb(0.058, 0.095, 0.03, 0.012), toothMat, -0.034, -0.205, -0.332);
    addMesh(head, rb(0.058, 0.095, 0.03, 0.012), toothMat, 0.034, -0.205, -0.332);
    // tongue lolling out of the corner of the mouth
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff6f8f, roughness: 0.55 });
    this.tongue = addMesh(head, rb(0.085, 0.12, 0.045, 0.03), tongueMat, 0.085, -0.262, -0.325);
    this.tongue.rotation.z = 0.35;
    // freckles
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        addMesh(head, new THREE.SphereGeometry(0.016, 6, 6), skinDark, side * (0.15 + i * 0.035), -0.02 - i * 0.018 + i * i * 0.012, -0.313 + i * 0.012);
      }
    }
    // helmet glass
    const glassMesh = addMesh(head, new THREE.SphereGeometry(0.445, 30, 22), glass, 0, 0, 0);
    glassMesh.castShadow = false;
    glassMesh.renderOrder = 2;
    // helmet rim
    addMesh(head, new THREE.TorusGeometry(0.345, 0.085, 10, 28), white, 0, -0.35, 0).rotation.x = Math.PI / 2;
    addMesh(head, new THREE.TorusGeometry(0.36, 0.038, 8, 28), accent, 0, -0.31, 0).rotation.x = Math.PI / 2;
    // headset pods
    for (const side of [-1, 1]) {
      const pod = addMesh(head, new THREE.CylinderGeometry(0.105, 0.105, 0.09, 14), dark, side * 0.43, -0.02, 0.02);
      pod.rotation.z = Math.PI / 2;
      const ring = addMesh(head, new THREE.TorusGeometry(0.085, 0.025, 6, 16), accent, side * 0.48, -0.02, 0.02);
      ring.rotation.y = Math.PI / 2;
      addMesh(head, new THREE.SphereGeometry(0.04, 8, 8), glowCyan, side * 0.485, -0.02, 0.02);
    }
    // top antenna + glow
    addMesh(head, rb(0.09, 0.13, 0.28, 0.035), accent, 0.0, 0.435, 0.08);
    const mast = addMesh(head, new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), white, -0.22, 0.56, 0.06);
    mast.rotation.z = 0.22;
    this.antennaTip = addMesh(head, new THREE.SphereGeometry(0.055, 10, 8), glowGold, -0.255, 0.71, 0.06);

    // ── Accessories ─────────────────────────────────────
    this.propeller = null;
    this.halo = null;
    const acc = this.accessoryIndex;
    if (acc === 0) {
      // sprout
      const stem = addMesh(head, new THREE.CylinderGeometry(0.035, 0.05, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0x4ecb62, roughness: 0.6 }), 0.12, 0.58, 0);
      stem.rotation.z = -0.15;
      for (const side of [-1, 1]) {
        const leaf = addMesh(head, new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6fe36b, roughness: 0.55 }), 0.12 + side * 0.12, 0.72, 0);
        leaf.scale.set(1.3, 0.28, 0.62);
        leaf.rotation.z = side * 0.55;
      }
    } else if (acc === 1) {
      // propeller beanie
      const capMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.colorHex).offsetHSL(0.5, 0.1, 0.05), roughness: 0.5 });
      const cap = addMesh(head, new THREE.SphereGeometry(0.3, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat, 0, 0.38, 0.02);
      cap.scale.set(1.05, 0.7, 1.05);
      addMesh(head, new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), white, 0, 0.6, 0.02);
      const prop = new THREE.Group();
      prop.position.set(0, 0.66, 0.02);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xff5f8a, roughness: 0.4 });
      const b1 = addMesh(prop, rb(0.52, 0.025, 0.09, 0.015), bladeMat, 0, 0, 0);
      b1.rotation.y = 0.25;
      const b2 = addMesh(prop, rb(0.52, 0.025, 0.09, 0.015), bladeMat, 0, 0, 0);
      b2.rotation.y = -0.25;
      prop.rotation.x = 0.12;
      head.add(prop);
      this.propeller = prop;
      addMesh(prop, new THREE.SphereGeometry(0.055, 10, 8), glowGold, 0, 0.02, 0);
    } else if (acc === 2) {
      // alien antennae
      for (const side of [-1, 1]) {
        const stalk = addMesh(head, new THREE.CylinderGeometry(0.022, 0.03, 0.42, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color(this.colorHex), roughness: 0.4, metalness: 0.3 }), side * 0.14, 0.62, 0.02);
        stalk.rotation.z = side * -0.35;
        addMesh(head, new THREE.SphereGeometry(0.085, 12, 10), glowCyan, side * 0.255, 0.82, 0.02);
        addMesh(head, new THREE.TorusGeometry(0.07, 0.02, 6, 14), accent, side * 0.2, 0.72, 0.02).rotation.z = side * 1.2;
      }
    } else if (acc === 3) {
      // duck floatie ring
      const duck = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45, metalness: 0.05 });
      const ring = addMesh(body, new THREE.TorusGeometry(0.5, 0.135, 12, 28), duck, 0, 0.94, 0);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(1.04, 1.04, 0.9);
      // duck head at front-right
      const dh = addMesh(body, new THREE.SphereGeometry(0.18, 14, 12), duck, 0.36, 1.06, -0.42);
      dh.scale.set(1, 1, 1);
      addMesh(dh, new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.4 }), 0, -0.02, -0.18).scale.set(1.1, 0.5, 1.3);
      addMesh(dh, new THREE.SphereGeometry(0.035, 8, 8), black, -0.09, 0.06, -0.12);
      addMesh(dh, new THREE.SphereGeometry(0.035, 8, 8), black, 0.09, 0.06, -0.12);
    } else if (acc === 4) {
      // party hat
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xff4f9a, roughness: 0.5, metalness: 0.1 });
      const hat = addMesh(head, new THREE.ConeGeometry(0.21, 0.52, 18), hatMat, 0.08, 0.72, 0.02);
      hat.rotation.z = -0.15;
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4 });
      addMesh(head, new THREE.TorusGeometry(0.17, 0.032, 6, 18), stripeMat, 0.045, 0.63, 0.02).rotation.x = Math.PI / 2;
      addMesh(head, new THREE.TorusGeometry(0.115, 0.028, 6, 18), stripeMat, 0.075, 0.74, 0.02).rotation.x = Math.PI / 2;
      addMesh(head, new THREE.SphereGeometry(0.08, 12, 10), stripeMat, 0.04, 1.0, 0.02);
    } else if (acc === 5) {
      // halo
      const halo = new THREE.Group();
      halo.position.set(0, 0.68, 0.02);
      const ring = addMesh(halo, new THREE.TorusGeometry(0.22, 0.04, 10, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd85a).multiplyScalar(2.2), toneMapped: false }), 0, 0, 0);
      ring.rotation.x = Math.PI / 2;
      head.add(halo);
      this.halo = halo;
    } else if (acc === 6) {
      // toilet plunger helmet – peak astronaut engineering
      const wood = new THREE.MeshStandardMaterial({ color: 0xb07a42, roughness: 0.75 });
      const rubber = new THREE.MeshStandardMaterial({ color: 0xe8413a, roughness: 0.45 });
      const stick = addMesh(head, new THREE.CylinderGeometry(0.035, 0.04, 0.46, 8), wood, 0, 0.62, 0.02);
      stick.rotation.z = 0.12;
      const cup = addMesh(head, new THREE.CylinderGeometry(0.24, 0.17, 0.26, 16, 1, true), rubber, 0.045, 0.92, 0.02);
      cup.material.side = THREE.DoubleSide;
      cup.rotation.z = 0.12;
      addMesh(head, new THREE.TorusGeometry(0.24, 0.035, 8, 18), rubber, 0.075, 1.05, 0.02).rotation.z = 0.12;
    } else if (acc === 7) {
      // shiny bottle-cap crown
      const gold = new THREE.MeshStandardMaterial({ color: 0xffcf4a, roughness: 0.25, metalness: 0.85 });
      const band = addMesh(head, new THREE.CylinderGeometry(0.24, 0.25, 0.16, 18, 1, true), gold, 0, 0.56, 0.02);
      band.material.side = THREE.DoubleSide;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addMesh(head, new THREE.ConeGeometry(0.075, 0.22, 6), gold, Math.cos(a) * 0.21, 0.73, 0.02 + Math.sin(a) * 0.21);
        if (i % 2 === 0) addMesh(head, new THREE.SphereGeometry(0.04, 8, 8), glowCyan, Math.cos(a) * 0.25, 0.56, 0.02 + Math.sin(a) * 0.25);
      }
    }

    // ── Weapon anchor ───────────────────────────────────
    this.weaponAnchor = new THREE.Group();
    body.add(this.weaponAnchor);
    this.weaponAnchor.position.set(0.58, 0.74, -0.05);
    this.weapon = null;
  }

  setWeapon(id) {
    if (this.weapon) {
      this.weaponAnchor.remove(this.weapon);
      // Alte Waffen-Meshes samt eigener Materialien freigeben (werden pro Aufruf neu erzeugt).
      this.weapon.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry?.dispose?.();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m?.dispose?.();
      });
    }
    this.weaponId = id;
    this.weapon = createWeaponMesh(id);
    this.weaponAnchor.add(this.weapon);
  }

  getMuzzleWorld(target = new THREE.Vector3()) {
    if (this.weapon?.userData?.muzzle) {
      this.root.updateMatrixWorld(true);
      return this.weapon.userData.muzzle.getWorldPosition(target);
    }
    return this.root.getWorldPosition(target).add(new THREE.Vector3(0, 1.22, 0));
  }

  /**
   * @param {number} dt
   * @param {{speed?:number, grounded?:boolean, jetpack?:boolean, jetLevel?:number, emote?:string|null, emoteElapsed?:number, aim?:boolean, aimPitch?:number}} s
   */
  update(dt, s = {}) {
    this.t += dt;
    const t = this.t;
    const speed = s.speed ?? 0;
    const grounded = s.grounded ?? true;
    const moving = clamp(speed / 4.5, 0, 1);
    const jetpack = !!s.jetpack;
    const aim = s.aim ?? false;
    const emote = s.emote ?? null;
    const emoteElapsed = s.emoteElapsed ?? 0;

    // Walk cycle
    if (grounded && moving > 0.05) {
      this.walkPhase += dt * (4.5 + speed * 1.35);
    } else if (grounded) {
      this.walkPhase += dt * 1.2;
    }
    const swing = Math.sin(this.walkPhase);
    const stride = grounded ? moving : 0;
    this.legL.rotation.x = stride * swing * 0.78;
    this.legR.rotation.x = -stride * swing * 0.78;

    // idle / airborne legs
    if (!grounded && !jetpack) {
      const k = 1 - Math.exp(-10 * dt);
      this.legL.rotation.x += (0.32 - this.legL.rotation.x) * k;
      this.legR.rotation.x += (-0.38 - this.legR.rotation.x) * k;
    }

    // Arms and weapon aim
    this.aimBlend = damp(this.aimBlend, aim ? 1 : 0, 14, dt);
    const ab = this.aimBlend;
    const armSwing = grounded ? stride * -swing * 0.62 : 0;
    // left arm
    let targetLx = armSwing;
    let targetLz = -0.28;
    if (!grounded && !jetpack) { targetLx = -0.7; targetLz = -0.95; }
    if (jetpack) { targetLx = -0.15; targetLz = -1.15; }
    if (ab > 0.01) { targetLx = 0.75; targetLz = -0.26; }
    if (emote) {
      if (emote === 'dance') { targetLx = -1.6 + Math.sin(t * 11) * 0.6; targetLz = -0.7 - Math.sin(t * 11) * 0.5; }
      else if (emote === 'flex') { targetLx = 0.2; targetLz = -1.65; }
      else { targetLx = -0.5; targetLz = -1.1; }
    }
    this.armL.rotation.x = damp(this.armL.rotation.x, targetLx, 12, dt);
    this.armL.rotation.z = damp(this.armL.rotation.z, targetLz, 12, dt);

    let targetRx = -armSwing;
    let targetRz = 0.28;
    if (!grounded && !jetpack) { targetRx = -0.7; targetRz = 0.95; }
    if (jetpack) { targetRx = -0.15; targetRz = 1.15; }
    if (ab > 0.01) { targetRx = 1.32; targetRz = 0.16; }
    if (emote) {
      if (emote === 'dance') { targetRx = -1.5 + Math.cos(t * 11) * 0.55; targetRz = 0.7 + Math.cos(t * 11) * 0.5; }
      else if (emote === 'flex') { targetRx = 0.25; targetRz = 1.6; }
      else { targetRx = -0.4; targetRz = 1.0; }
    }
    this.armR.rotation.x = damp(this.armR.rotation.x, targetRx, 12, dt);
    this.armR.rotation.z = damp(this.armR.rotation.z, targetRz, 12, dt);

    // weapon anchor follows the right hand: relaxed at hip vs. shouldered
    const aimPos = s.aimHandPos || new THREE.Vector3(0.4, 1.2, -0.52);
    const restPos = new THREE.Vector3(0.62, 0.7, -0.05);
    this.weaponAnchor.position.lerp(restPos.lerp(aimPos, ab), 1 - Math.exp(-16 * dt));
    const targetGunPitch = (s.aimPitch ?? 0) * ab;
    this.weaponAnchor.rotation.x = damp(this.weaponAnchor.rotation.x, targetGunPitch, 16, dt);
    if (this.weaponId === 'torch' && this.weapon?.userData?.flame) {
      const fl = this.weapon.userData.flame;
      const sc = 0.85 + Math.sin(t * 30) * 0.15;
      fl.scale.set(sc, sc + Math.random() * 0.18, sc);
    }

    // Jetpack flames
    const jetLevel = s.jetLevel ?? (jetpack ? 1 : 0);
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      f.visible = jetpack;
      if (jetpack) {
        const flick = 0.86 + Math.sin(t * 48 + i * 1.9) * 0.1 + Math.sin(t * 71 + i) * 0.05;
        f.scale.set(0.9 + jetLevel * 0.2, (0.55 + jetLevel * 1.25) * flick, 0.9 + jetLevel * 0.2);
      }
    }

    // Body bob, lean and emote motion
    let bob = 0, lean = 0, roll = 0, spin = 0, hop = 0;
    if (grounded) {
      bob = Math.abs(Math.sin(this.walkPhase)) * 0.065 * moving + Math.sin(t * 2.1) * 0.022 * (1 - moving);
      lean = -0.08 * moving;
      roll = stride * Math.sin(this.walkPhase * 2) * 0.075; // comedic waddle
    } else if (jetpack) {
      lean = -0.24;
      bob = Math.sin(t * 17) * 0.018;
    } else {
      lean = -0.05;
      roll = Math.sin(t * 2.6) * 0.03;
    }
    if (emote) {
      if (emote === 'dance') {
        spin = Math.sin(emoteElapsed * 9) * 0.9;
        hop = Math.abs(Math.sin(emoteElapsed * 8.5)) * 0.32;
        bob = 0;
      } else if (emote === 'spin') {
        spin = emoteElapsed * 12;
        hop = 0.15 + Math.abs(Math.sin(emoteElapsed * 5)) * 0.15;
      } else if (emote === 'flex') {
        roll = Math.sin(emoteElapsed * 6) * 0.14;
        hop = Math.abs(Math.sin(emoteElapsed * 7)) * 0.2;
        bob = 0;
      }
    } else if (this._spinning) {
      // leave body rotation near zero
    }
    this.body.position.y = damp(this.body.position.y, bob + hop, 18, dt);
    this.body.rotation.x = damp(this.body.rotation.x, lean, 10, dt);
    this.body.rotation.z = damp(this.body.rotation.z, roll, 12, dt);
    if (emote === 'spin') {
      this.body.rotation.y = spin;
      this._spinning = true;
    } else if (emote === 'dance') {
      this.body.rotation.y = spin;
    } else {
      this.body.rotation.y = damp(this.body.rotation.y, Math.sin(emoteElapsed * 20) * 0.2, 10, dt);
    }
    if (!emote && Math.abs(this.body.rotation.y) > 0.01) {
      this.body.rotation.y = damp(this.body.rotation.y, 0, 12, dt);
    }
    if (!emote) this._spinning = false;

    // Head look / bob
    this.head.rotation.x = Math.sin(t * 1.7) * 0.025 - (s.aimPitch ?? 0) * 0.25 * ab;
    this.head.rotation.z = grounded ? Math.sin(t * 1.3) * 0.025 : Math.sin(t * 3) * 0.04;

    // Googly eyes wobble, blink
    this.autoBlink -= dt;
    const blink = this.autoBlink < 0 && this.autoBlink > -0.12;
    if (this.autoBlink < -0.14) this.autoBlink = 1.8 + Math.random() * 3.2;
    for (let i = 0; i < this.eyes.length; i++) {
      const e = this.eyes[i];
      e.scale.y = damp(e.scale.y, blink ? 0.12 : 1, 30, dt);
      const pupil = e.userData.pupil;
      pupil.position.x = this.pupilBase[0] * (i === 0 ? -1 : 1) + Math.sin(t * 1.9 + i * 1.3) * 0.014 + Math.sin(t * 5.2 + i * 2.1 + this.derpPhase) * 0.008;
      pupil.position.y = this.pupilBase[1] + Math.cos(t * 2.3 + i) * 0.012 + Math.cos(t * 4.4 + i * 1.7 + this.derpPhase) * 0.007;
    }
    if (this.tongue) {
      this.tongue.position.x = 0.085 + Math.sin(t * 7.5) * 0.018;
      this.tongue.rotation.z = 0.35 + Math.sin(t * 6.1) * 0.16;
      this.tongue.scale.y = 1 + Math.sin(t * 9.3) * 0.12;
    }
    if (this.propeller) this.propeller.rotation.y += dt * (8 + moving * 16);
    if (this.halo) {
      this.halo.rotation.y += dt * 1.2;
      this.halo.position.y = 0.68 + Math.sin(t * 2.2) * 0.035;
    }
    this.antennaTip.scale.setScalar(1 + Math.sin(t * 4) * 0.15);
  }

  setVisible(v) { this.root.visible = v; }
  setPosition(x, y, z) { this.root.position.set(x, y, z); }
  dispose() {
    this.root.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        // Auch das Helmglas ist eine eigene Material-Instanz dieses Charakters und wird freigegeben.
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m?.dispose?.();
      }
    });
    if (this.tag) { this.tag.texture.dispose(); this.tag.material.dispose(); }
  }
}
