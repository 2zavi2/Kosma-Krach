import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BLOCKS, SHIP_PALETTES } from './shipData.js';

const matCache = new Map();
// Materialien/Geometrien, die im Cache liegen und von vielen Blöcken geteilt werden.
// Sie dürfen beim Entsorgen einzelner Blöcke nicht freigegeben werden (WeakSet, damit
// Kopien wie Ghost-Materialien nicht versehentlich als "geteilt" gelten).
const SHARED_MATS = new WeakSet();
const SHARED_GEOS = new WeakSet();

/** True, wenn das Material aus dem gemeinsamen Paletten-Cache stammt. */
export function isSharedShipMaterial(mat) {
  return !!mat && SHARED_MATS.has(mat);
}

/** True, wenn die Geometrie aus dem gemeinsamen Form-Cache (Flügel, Finne, Delta) stammt. */
export function isSharedShipGeometry(geo) {
  return !!geo && SHARED_GEOS.has(geo);
}

/**
 * Gibt alle nicht geteilten Geometrien und Materialien eines Block-/Schiff-Meshs frei.
 * Geteilte Paletten-Materialien und die gecachten Form-Geometrien bleiben erhalten.
 */
export function disposeBlockMesh(root) {
  if (!root) return;
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    // Sprites teilen sich in three.js EINE globale Geometrie – die darf nie freigegeben werden.
    if (o.isSprite) {
      const spMats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of spMats) if (m && !SHARED_MATS.has(m)) m.dispose?.();
      return;
    }
    if (o.geometry && !SHARED_GEOS.has(o.geometry)) o.geometry.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && !SHARED_MATS.has(m)) m.dispose?.();
  });
}

export function getPaletteMaterials(paletteId) {
  const id = SHIP_PALETTES[paletteId] ? paletteId : 'cyan';
  if (matCache.has(id)) return matCache.get(id);
  const pal = SHIP_PALETTES[id];
  const glow = new THREE.Color(pal.glow).multiplyScalar(2.4);
  const engine = new THREE.Color(pal.engine).multiplyScalar(2.6);
  const mats = {
    palette: pal,
    hull: new THREE.MeshStandardMaterial({ color: pal.hull, metalness: 0.55, roughness: 0.32 }),
    hullDark: new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.hull).multiplyScalar(0.62), metalness: 0.6, roughness: 0.4 }),
    accent: new THREE.MeshStandardMaterial({ color: pal.accent, metalness: 0.45, roughness: 0.35 }),
    trim: new THREE.MeshStandardMaterial({ color: pal.trim, metalness: 0.5, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: pal.dark, metalness: 0.75, roughness: 0.36 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x7f8da3, metalness: 0.9, roughness: 0.28 }),
    nozzle: new THREE.MeshStandardMaterial({ color: 0x2a3345, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9fe9ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42,
      clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide,
    }),
    glow: new THREE.MeshBasicMaterial({ color: glow, toneMapped: false }),
    accentGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.accent).multiplyScalar(1.8), toneMapped: false }),
    engineGlow: new THREE.MeshBasicMaterial({ color: engine, toneMapped: false }),
  };
  for (const m of Object.values(mats)) if (m && m.isMaterial) SHARED_MATS.add(m);
  matCache.set(id, mats);
  return mats;
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function rounded(w, h, d, r = 0.08) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
}

const SHARED = {};
function sharedGeo(key, build) {
  if (!SHARED[key]) { SHARED[key] = build(); SHARED_GEOS.add(SHARED[key]); }
  return SHARED[key];
}

function wingGeometry() {
  return sharedGeo('wing', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.47, -0.47);
    shape.lineTo(0.47, -0.3);
    shape.lineTo(0.47, 0.46);
    shape.lineTo(-0.47, 0.3);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.11, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0.08, 0);
    geo.computeVertexNormals();
    return geo;
  });
}

function finGeometry() {
  return sharedGeo('fin', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.44, -0.44);
    shape.lineTo(0.42, -0.44);
    shape.lineTo(0.47, 0.12);
    shape.lineTo(0.16, 0.5);
    shape.lineTo(-0.2, 0.42);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.11, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 2, curveSegments: 2,
    });
    geo.rotateY(Math.PI / 2);
    geo.translate(-0.055, 0, 0);
    geo.computeVertexNormals();
    return geo;
  });
}

function addThrusterFlames(block, mats, boost) {
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0, 0.5);
  const len = boost ? 1.7 : 1.25;
  const rad = boost ? 0.33 : 0.25;
  const outerGeo = new THREE.ConeGeometry(rad, len, 12, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, len / 2);
  const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({
    color: new THREE.Color(mats.palette.engine).multiplyScalar(1.9),
    transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  const innerGeo = new THREE.ConeGeometry(rad * 0.5, len * 0.7, 10, 1, true);
  innerGeo.rotateX(Math.PI / 2);
  innerGeo.translate(0, 0, (len * 0.7) / 2);
  const inner = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  flameGroup.add(outer, inner);
  flameGroup.visible = false;
  flameGroup.userData = { outer, inner, boost, len, rad };
  block.add(flameGroup);
  return flameGroup;
}

/**
 * Creates a single block for the ship builder or a complete ship.
 * Local forward is -Z, up is +Y.
 */
export function createBlockMesh(type, paletteId = 'cyan', rot = 0, { withFlames = false } = {}) {
  const mats = getPaletteMaterials(paletteId);
  const g = new THREE.Group();
  g.userData.blockType = type;
  const flameRefs = [];

  switch (type) {
    case 'cockpit': {
      g.add(mesh(rounded(0.88, 0.5, 0.98, 0.14), mats.hull, 0, -0.16, 0));
      g.add(mesh(rounded(0.74, 0.25, 0.86, 0.1), mats.dark, 0, -0.38, 0));
      // side accent stripes
      g.add(mesh(new THREE.BoxGeometry(0.04, 0.13, 0.62), mats.accent, -0.44, -0.16, 0.03));
      g.add(mesh(new THREE.BoxGeometry(0.04, 0.13, 0.62), mats.accent, 0.44, -0.16, 0.03));
      // canopy
      const canopy = mesh(new THREE.SphereGeometry(0.46, 22, 16), mats.glass, 0, 0.12, -0.04);
      canopy.scale.set(0.8, 0.78, 1.06);
      canopy.renderOrder = 3;
      g.add(canopy);
      // pilot seat + glowing console visible through glass
      g.add(mesh(rounded(0.3, 0.34, 0.36, 0.08), mats.dark, 0, 0.08, -0.08));
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.05, 0.14), mats.glow, 0, 0.07, -0.36));
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), mats.accent, 0, 0.27, 0.12));
      // roll bar arches
      for (const z of [-0.4, 0.3]) {
        const arch = mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 22, Math.PI), mats.trim, 0, 0.1, z);
        arch.scale.set(0.96, 1.25, 1);
        g.add(arch);
      }
      // side rails
      g.add(mesh(rounded(0.07, 0.07, 0.78, 0.03), mats.trim, -0.38, 0.12, -0.05));
      g.add(mesh(rounded(0.07, 0.07, 0.78, 0.03), mats.trim, 0.38, 0.12, -0.05));
      // nose sensor
      g.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), mats.glow, 0, -0.12, -0.49));
      g.add(mesh(rounded(0.3, 0.2, 0.1, 0.04), mats.trim, 0, 0.28, 0.35));
      break;
    }
    case 'hull': {
      g.add(mesh(rounded(0.92, 0.86, 0.92, 0.1), mats.hull));
      g.add(mesh(rounded(0.64, 0.07, 0.62, 0.025), mats.trim, 0, 0.435, 0));
      g.add(mesh(rounded(0.66, 0.2, 0.66, 0.06), mats.dark, 0, -0.39, 0));
      g.add(mesh(new THREE.BoxGeometry(0.035, 0.16, 0.64), mats.accent, -0.465, 0.02, 0));
      g.add(mesh(new THREE.BoxGeometry(0.035, 0.16, 0.64), mats.accent, 0.465, -0.05, 0));
      g.add(mesh(new THREE.BoxGeometry(0.46, 0.26, 0.035), mats.dark, 0, 0.02, -0.465));
      g.add(mesh(new THREE.BoxGeometry(0.3, 0.035, 0.05), mats.glow, 0, 0.06, -0.48));
      for (const [x, z] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) {
        const bolt = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8), mats.metal, x, 0.475, z);
        g.add(bolt);
      }
      break;
    }
    case 'armor': {
      g.add(mesh(rounded(0.96, 0.96, 0.96, 0.09), mats.dark));
      g.add(mesh(rounded(0.82, 0.12, 0.82, 0.035), mats.hull, 0, 0.455, 0));
      g.add(mesh(rounded(0.82, 0.12, 0.82, 0.035), mats.hullDark, 0, -0.455, 0));
      g.add(mesh(rounded(0.12, 0.72, 0.74, 0.035), mats.hull, -0.45, 0, 0));
      g.add(mesh(rounded(0.12, 0.72, 0.74, 0.035), mats.hull, 0.45, 0, 0));
      g.add(mesh(rounded(0.7, 0.66, 0.1, 0.035), mats.hullDark, 0, 0, -0.45));
      // hazard accent
      g.add(mesh(new THREE.BoxGeometry(0.6, 0.11, 0.035), mats.accent, 0, 0.05, -0.49));
      g.add(mesh(new THREE.BoxGeometry(0.34, 0.07, 0.035), mats.accent, 0, 0.46, 0.18));
      for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]]) {
        g.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 8), mats.metal, x, 0.53, z));
      }
      break;
    }
    case 'wing': {
      const w = mesh(wingGeometry(), mats.hull);
      g.add(w);
      // center spine + panel
      g.add(mesh(rounded(0.3, 0.1, 0.76, 0.04), mats.trim, 0, 0.075, 0));
      g.add(mesh(new THREE.BoxGeometry(0.11, 0.035, 0.6), mats.accent, 0, 0.135, 0));
      // edge glow strips
      g.add(mesh(new THREE.BoxGeometry(0.76, 0.05, 0.055), mats.glow, 0, 0.02, -0.37));
      g.add(mesh(new THREE.BoxGeometry(0.76, 0.05, 0.055), mats.glow, 0, 0.02, 0.39));
      // winglet tips
      g.add(mesh(rounded(0.08, 0.26, 0.42, 0.03), mats.dark, -0.43, 0.12, 0.06));
      g.add(mesh(rounded(0.08, 0.26, 0.42, 0.03), mats.dark, 0.43, 0.12, 0.06));
      g.add(mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.glow, -0.44, 0.24, 0.06));
      g.add(mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.accentGlow, 0.44, 0.24, 0.06));
      break;
    }
    case 'fin': {
      g.add(mesh(finGeometry(), mats.hull));
      // glowing leading edge
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.66, 0.075), mats.accent, 0, 0.05, 0.35));
      g.add(mesh(new THREE.BoxGeometry(0.045, 0.1, 0.82), mats.dark, 0, -0.43, 0));
      g.add(mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.glow, 0, 0.5, -0.17));
      // side panel discs
      for (const x of [-0.075, 0.075]) {
        g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), mats.trim, x, -0.02, -0.02)).rotation.z = Math.PI / 2;
      }
      break;
    }
    case 'thruster':
    case 'boost': {
      const boost = type === 'boost';
      const scale = boost ? 1.14 : 0.94;
      const body = mesh(new THREE.CylinderGeometry(0.33 * scale, 0.37 * scale, boost ? 0.74 : 0.64, 18, 1, false), mats.dark, 0, 0, 0);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      // intake ring at front (-Z)
      g.add(mesh(new THREE.TorusGeometry(0.3 * scale, 0.065, 10, 22), mats.trim, 0, 0, -0.34));
      // Ansaugöffnung zeigt nach vorn (-Z); die Kreisfläche muss dafür um 180° gedreht werden.
      const intake = mesh(new THREE.CircleGeometry(0.25 * scale, 20), mats.dark, 0, 0, -0.325);
      intake.rotation.y = Math.PI;
      g.add(intake);
      // hull-colored casing ring
      const casing = mesh(new THREE.CylinderGeometry(0.4 * scale, 0.4 * scale, 0.2, 18, 1, true), mats.hull, 0, 0, -0.1);
      casing.rotation.x = Math.PI / 2;
      g.add(casing);
      // coil rings
      for (const z of [-0.14, 0.04, 0.2]) {
        g.add(mesh(new THREE.TorusGeometry(0.385 * scale, 0.035, 8, 22), mats.accent, 0, 0, z));
      }
      // flared nozzle
      const nozzle = mesh(new THREE.CylinderGeometry(0.46 * scale, 0.3 * scale, 0.3, 20, 1, true), mats.nozzle, 0, 0, 0.43);
      nozzle.rotation.x = Math.PI / 2;
      g.add(nozzle);
      g.add(mesh(new THREE.TorusGeometry(0.45 * scale, 0.045, 8, 24), mats.metal, 0, 0, 0.58));
      const glowDisc = mesh(new THREE.CircleGeometry(0.32 * scale, 20), mats.engineGlow, 0, 0, 0.555);
      g.add(glowDisc);
      if (boost) {
        for (const x of [-0.34, 0.34]) {
          const pipe = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 10), mats.hullDark, x, 0.02, 0.06);
          pipe.rotation.x = Math.PI / 2;
          g.add(pipe);
          g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 10), mats.accent, x, 0.02, 0.37)).rotation.x = Math.PI / 2;
          g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.engineGlow, x, 0.02, 0.42)).scale.set(1, 0.3, 1);
        }
        g.add(mesh(rounded(0.56, 0.14, 0.22, 0.04), mats.hull, 0, 0.36, 0.05));
        g.add(mesh(rounded(0.56, 0.14, 0.22, 0.04), mats.hull, 0, 0, 0.05)).position.y = -0.36;
      } else {
        g.add(mesh(rounded(0.5, 0.12, 0.3, 0.04), mats.hullDark, 0, 0.34, 0.02));
        g.add(mesh(rounded(0.5, 0.12, 0.3, 0.04), mats.hullDark, 0, -0.34, 0.02));
      }
      if (withFlames) {
        const flame = addThrusterFlames(g, mats, boost);
        flameRefs.push({ group: flame, boost });
      }
      break;
    }
    case 'laser': {
      g.add(mesh(rounded(0.74, 0.36, 0.82, 0.1), mats.dark, 0, 0, 0.04));
      g.add(mesh(rounded(0.56, 0.24, 0.56, 0.07), mats.hull, 0, 0.17, 0.12));
      g.add(mesh(rounded(0.5, 0.2, 0.2, 0.05), mats.accent, 0, -0.02, 0.32));
      // twin barrels
      for (const x of [-0.18, 0.18]) {
        const barrel = mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.62, 12), mats.metal, x, -0.03, -0.3);
        barrel.rotation.x = Math.PI / 2;
        g.add(barrel);
        g.add(mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 14), mats.accent, x, -0.03, -0.2));
        g.add(mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 14), mats.glow, x, -0.03, -0.47));
        g.add(mesh(new THREE.SphereGeometry(0.062, 8, 8), mats.glow, x, -0.03, -0.43)).scale.set(1, 1, 2.2);
        const anchor = new THREE.Object3D();
        anchor.position.set(x, -0.03, -0.55);
        g.add(anchor);
        if (!g.userData.muzzles) g.userData.muzzles = [];
        g.userData.muzzles.push(anchor);
      }
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), mats.trim, 0, -0.03, 0.455));
      g.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.07), mats.glow, 0, 0.2, 0.44));
      break;
    }
    case 'shield': {
      g.add(mesh(new THREE.SphereGeometry(0.25, 16, 12), mats.glow, 0, 0, 0));
      g.add(mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshBasicMaterial({
        color: mats.palette.glow, wireframe: true, transparent: true, opacity: 0.65, toneMapped: false,
      })));
      const r1 = mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 26), mats.trim, 0, 0, 0);
      r1.rotation.x = Math.PI / 2;
      g.add(r1);
      const r2 = mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 26), mats.trim, 0, 0, 0);
      g.add(r2);
      for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        g.add(mesh(new THREE.CapsuleGeometry(0.055, 0.66, 4, 8), mats.dark, x, 0, z));
        g.add(mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.accentGlow, x, 0.41, z));
      }
      g.add(mesh(rounded(0.86, 0.09, 0.86, 0.03), mats.hull, 0, 0.42, 0));
      g.add(mesh(rounded(0.86, 0.09, 0.86, 0.03), mats.hullDark, 0, -0.42, 0));
      break;
    }
    case 'core': {
      g.add(mesh(new THREE.SphereGeometry(0.26, 20, 16), mats.engineGlow, 0, 0, 0));
      const cageMat = new THREE.MeshBasicMaterial({ color: mats.palette.accent, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false });
      g.add(mesh(new THREE.IcosahedronGeometry(0.37, 1), cageMat));
      const r1 = mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 26), mats.metal, 0, 0, 0);
      g.add(r1);
      const r2 = mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 26), mats.accent, 0, 0, 0);
      r2.rotation.x = Math.PI / 2;
      g.add(r2);
      g.add(mesh(rounded(0.8, 0.1, 0.8, 0.04), mats.dark, 0, 0.41, 0));
      g.add(mesh(rounded(0.8, 0.1, 0.8, 0.04), mats.dark, 0, -0.41, 0));
      for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
        g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 8), mats.trim, x, 0, z));
        g.add(mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), mats.glow, x, 0.46, z));
      }
      break;
    }
    case 'frame': {
      // light open truss frame
      const beam = new THREE.BoxGeometry(0.12, 0.12, 0.92);
      for (const [x, y] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        g.add(mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), mats.hull, x, 0, 0));
        g.add(mesh(beam, mats.hullDark, x, y, 0));
        g.add(mesh(beam, mats.hullDark, x, y, 0)).rotation.x = Math.PI / 2;
      }
      g.add(mesh(rounded(0.94, 0.1, 0.94, 0.03), mats.dark, 0, 0.41, 0));
      g.add(mesh(rounded(0.94, 0.1, 0.94, 0.03), mats.dark, 0, -0.41, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.98, 10), mats.accent, 0, 0, 0)).rotation.x = Math.PI / 2;
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.08, 0.2), mats.glow, 0, 0, 0));
      break;
    }
    case 'glass': {
      g.add(mesh(rounded(0.94, 0.16, 0.94, 0.05), mats.trim, 0, -0.4, 0));
      g.add(mesh(rounded(0.86, 0.12, 0.86, 0.04), mats.dark, 0, -0.34, 0));
      const dome = mesh(new THREE.SphereGeometry(0.44, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.glass, 0, -0.3, 0);
      dome.scale.set(1, 1.32, 1);
      dome.renderOrder = 3;
      g.add(dome);
      for (const a of [0, Math.PI / 2]) {
        const rib = mesh(new THREE.TorusGeometry(0.44, 0.028, 6, 22, Math.PI), mats.accent, 0, -0.3, 0);
        rib.scale.set(1, 1.32, 1);
        rib.rotation.y = a;
        g.add(rib);
      }
      g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), mats.glow, 0, 0.29, 0));
      g.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.34), mats.glow, 0, -0.309, 0)).position.y = -0.305;
      break;
    }
    case 'delta': {
      g.add(mesh(sharedGeo('delta', () => {
        const shape = new THREE.Shape();
        shape.moveTo(-0.45, 0.46);
        shape.lineTo(0.45, 0.46);
        shape.lineTo(0.14, -0.46);
        shape.lineTo(-0.14, -0.46);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 2 });
        geo.rotateX(Math.PI / 2);
        geo.translate(0, 0.1, 0);
        geo.computeVertexNormals();
        return geo;
      }), mats.hull));
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.06, 0.66), mats.trim, 0, 0.14, 0));
      g.add(mesh(new THREE.BoxGeometry(0.07, 0.09, 0.84), mats.accent, 0, 0.07, -0.01));
      for (const x of [-0.34, 0.34]) {
        g.add(mesh(new THREE.BoxGeometry(0.05, 0.045, 0.5), mats.glow, x, 0.055, 0.19));
        g.add(mesh(rounded(0.06, 0.2, 0.22, 0.02), mats.dark, x, 0.16, 0.33));
      }
      g.add(mesh(new THREE.SphereGeometry(0.05, 8, 8), mats.glow, 0, 0.06, -0.45));
      break;
    }
    case 'cannon': {
      g.add(mesh(rounded(0.8, 0.42, 0.8, 0.1), mats.dark, 0, -0.06, 0.06));
      g.add(mesh(rounded(0.56, 0.24, 0.5, 0.07), mats.hull, 0, 0.14, 0.14));
      g.add(mesh(rounded(0.58, 0.18, 0.22, 0.05), mats.accent, 0, -0.04, 0.34));
      const barrel = mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.9, 14), mats.metal, 0, -0.04, -0.28);
      barrel.rotation.x = Math.PI / 2;
      g.add(barrel);
      for (const z of [-0.05, -0.28, -0.5]) g.add(mesh(new THREE.TorusGeometry(0.175, 0.04, 8, 18), mats.accent, 0, -0.04, z));
      const brake = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.2, 14), mats.hullDark, 0, -0.04, -0.64);
      brake.rotation.x = Math.PI / 2;
      g.add(brake);
      g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.glow, 0, -0.04, -0.7)).scale.set(1, 1, 1.7);
      const anchor = new THREE.Object3D();
      anchor.position.set(0, -0.04, -0.8);
      g.add(anchor);
      g.userData.muzzles = [anchor];
      break;
    }
    case 'missile': {
      g.add(mesh(rounded(0.9, 0.62, 0.82, 0.1), mats.dark, 0, 0, 0.04));
      for (const [x, y] of [[-0.2, 0.16], [0.2, 0.16], [-0.2, -0.16], [0.2, -0.16]]) {
        const tube = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.62, 12, 1, true), mats.trim, x, y, -0.26);
        tube.rotation.x = Math.PI / 2;
        g.add(tube);
        g.add(mesh(new THREE.SphereGeometry(0.095, 10, 8), mats.glow, x, y, -0.56)).scale.set(1, 1, 1.4);
        g.add(mesh(new THREE.ConeGeometry(0.07, 0.2, 8), mats.accent, x, y, -0.64)).rotation.x = -Math.PI / 2;
      }
      g.add(mesh(new THREE.BoxGeometry(0.82, 0.08, 0.12), mats.accent, 0, 0.31, 0.24));
      g.add(mesh(new THREE.BoxGeometry(0.14, 0.46, 0.2), mats.hull, -0.46, 0, 0.12));
      g.add(mesh(new THREE.BoxGeometry(0.14, 0.46, 0.2), mats.hull, 0.46, 0, 0.12));
      break;
    }
    case 'wheel': {
      const spin = new THREE.Group();
      const tire = mesh(new THREE.TorusGeometry(0.34, 0.13, 12, 26), mats.dark);
      tire.rotation.y = Math.PI / 2;
      spin.add(tire);
      const tread = mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 26), mats.hullDark);
      tread.rotation.y = Math.PI / 2;
      spin.add(tread);
      const hub = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 16), mats.metal);
      hub.rotation.z = Math.PI / 2;
      spin.add(hub);
      const cap = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12), mats.accent);
      cap.rotation.z = Math.PI / 2;
      spin.add(cap);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const bolt = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), mats.trim, 0, Math.cos(a) * 0.27, Math.sin(a) * 0.27);
        bolt.rotation.z = Math.PI / 2;
        spin.add(bolt);
      }
      g.add(spin);
      g.userData.wheels = [spin];
      g.add(mesh(rounded(0.34, 0.34, 0.5, 0.06), mats.hullDark, 0, 0, 0));
      break;
    }
    case 'hover': {
      g.add(mesh(rounded(0.88, 0.3, 0.88, 0.1), mats.hull, 0, 0.06, 0));
      g.add(mesh(rounded(0.7, 0.14, 0.7, 0.05), mats.dark, 0, 0.24, 0));
      const duct = mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.26, 18, 1, true), mats.metal, 0, -0.2, 0);
      g.add(duct);
      g.add(mesh(new THREE.CircleGeometry(0.3, 18), mats.engineGlow, 0, -0.32, 0)).rotation.x = Math.PI / 2;
      g.add(mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 22), mats.accent, 0, -0.28, 0)).rotation.x = Math.PI / 2;
      for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 12), mats.dark, x, -0.14, z));
        g.add(mesh(new THREE.CircleGeometry(0.09, 12), mats.glow, x, -0.245, z)).rotation.x = Math.PI / 2;
      }
      break;
    }
    case 'battery': {
      g.add(mesh(rounded(0.78, 0.72, 0.78, 0.09), mats.dark, 0, 0, 0));
      g.add(mesh(rounded(0.66, 0.08, 0.66, 0.03), mats.trim, 0, 0.38, 0));
      for (const x of [-0.2, 0, 0.2]) {
        const cell = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.52, 12), mats.accentGlow, x, 0.04, 0.4);
        g.add(cell);
        g.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 12), mats.metal, x, 0.32, 0.4));
      }
      g.add(mesh(new THREE.BoxGeometry(0.08, 0.36, 0.04), mats.engineGlow, 0, 0.02, -0.4));
      g.add(mesh(new THREE.BoxGeometry(0.3, 0.08, 0.04), mats.engineGlow, 0, 0.08, -0.4));
      g.add(mesh(new THREE.BoxGeometry(0.04, 0.34, 0.56), mats.glow, -0.4, 0.02, 0));
      g.add(mesh(new THREE.BoxGeometry(0.04, 0.34, 0.56), mats.glow, 0.4, 0.02, 0));
      break;
    }
    case 'repair': {
      g.add(mesh(rounded(0.82, 0.7, 0.82, 0.12), mats.trim, 0, 0, 0));
      g.add(mesh(rounded(0.86, 0.14, 0.86, 0.06), mats.hull, 0, 0.36, 0));
      g.add(mesh(rounded(0.86, 0.12, 0.86, 0.06), mats.dark, 0, -0.35, 0));
      const crossMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x63ffb0).multiplyScalar(2.0), toneMapped: false });
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.42, 0.05), crossMat, 0, 0.02, 0.42));
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.16, 0.05), crossMat, 0, 0.02, 0.42));
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.42, 0.05), crossMat, 0, 0.02, -0.42));
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.16, 0.05), crossMat, 0, 0.02, -0.42));
      const rotor = mesh(new THREE.TorusGeometry(0.4, 0.04, 8, 24), mats.accent, 0, 0.04, 0);
      rotor.rotation.x = Math.PI / 2;
      g.add(rotor);
      const dish = mesh(new THREE.ConeGeometry(0.26, 0.14, 16, 1, true), mats.accentGlow, 0, 0.48, 0);
      g.add(dish);
      const anchor = new THREE.Object3D();
      anchor.position.set(0, 0.58, 0);
      g.add(anchor);
      g.userData.repairDish = dish;
      break;
    }
    case 'neon': {
      g.add(mesh(rounded(0.94, 0.24, 0.56, 0.07), mats.dark, 0, 0, 0));
      g.add(mesh(rounded(0.86, 0.12, 0.14, 0.04), mats.glow, 0, 0, 0.27));
      g.add(mesh(rounded(0.86, 0.12, 0.14, 0.04), mats.glow, 0, 0, -0.27));
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.14, 0.5), mats.accentGlow, -0.44, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.14, 0.5), mats.accentGlow, 0.44, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.06), mats.glow, 0, 0.13, 0));
      break;
    }
    default: {
      g.add(mesh(rounded(0.8, 0.8, 0.8, 0.08), mats.hull));
    }
  }

  g.rotation.y = (rot || 0) * Math.PI * 0.5;
  g.userData.flames = flameRefs;
  return g;
}

/**
 * Assembles a complete spaceship from a blueprint. Returns a THREE.Group with
 * userData.flames and userData.muzzles.
 */
export function createShipMesh(blueprint, { scale = 1.25, withFlames = true } = {}) {
  const root = new THREE.Group();
  root.name = 'ship';
  const paletteId = blueprint?.palette || 'cyan';
  const flames = [];
  const muzzles = [];
  const wheels = [];
  let minX = 0, maxX = 0, minY = 0, maxY = 0, minZ = 0, maxZ = 0;

  for (const p of blueprint?.parts || []) {
    if (!BLOCKS[p.t]) continue;
    const block = createBlockMesh(p.t, paletteId, p.r || 0, { withFlames });
    block.position.set(p.x, p.y, p.z);
    root.add(block);
    for (const f of block.userData.flames || []) flames.push(f);
    for (const a of block.userData.muzzles || []) muzzles.push(a);
    for (const w of block.userData.wheels || []) wheels.push(w);
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }

  // Fallback gun anchors if the ship has no laser blocks.
  if (!muzzles.length) {
    for (const x of [-0.62, 0.62]) {
      const a = new THREE.Object3D();
      a.position.set(x, -0.05, -0.62);
      root.add(a);
      muzzles.push(a);
    }
  }

  const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 2) + 1;
  root.userData = {
    blueprints: blueprint,
    flames,
    muzzles,
    wheels,
    radius: extent * 0.55 * scale,
    length: (maxZ - minZ + 1) * scale,
    width: (maxX - minX + 1) * scale,
    height: (maxY - minY + 1) * scale,
    palette: paletteId,
  };
  root.scale.setScalar(scale);
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.material.transparent;
      o.receiveShadow = false;
    }
  });
  return root;
}

/** Animate thruster flames. throttle: -0.4..1.6; active toggles flames on/off. */
export function updateShipFlames(shipMesh, throttle, active, t = 0) {
  const flames = shipMesh?.userData?.flames || [];
  for (let i = 0; i < flames.length; i++) {
    const f = flames[i];
    const grp = f.group;
    const level = Math.max(0, throttle);
    grp.visible = active && level > 0.02;
    if (!grp.visible) continue;
    const flicker = 0.9 + Math.sin(t * 42 + i * 2.3) * 0.08 + Math.sin(t * 67 + i) * 0.05;
    const lenScale = (0.35 + level * (f.boost ? 1.15 : 1.0)) * flicker;
    const widthScale = (0.82 + level * 0.22) * (0.95 + Math.sin(t * 55 + i) * 0.05);
    grp.scale.set(widthScale, widthScale, lenScale);
    const ud = grp.userData;
    if (ud.outer) ud.outer.material.opacity = 0.55 + level * 0.25;
  }
}
