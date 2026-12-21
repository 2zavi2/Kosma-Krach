import * as THREE from 'three';
import { WORLDS, WORLD_IDS, SPACE_FIELD_RADIUS, SPACE_EXIT_RADIUS } from './config.js';
import { createSky } from './sky.js';
import {
  BASE_RADIUS, PLANET_RADIUS, clampToWorld, getHazardAt, getSurfaceType, getTerrainHeight,
} from './terrain.js';
import { buildBase } from './worldBase.js';
import { buildLumen } from './worldLumen.js';
import { buildIgnis } from './worldIgnis.js';
import { buildCryon } from './worldCryon.js';
import { buildMorvex } from './worldMorvex.js';
import { buildFerro, buildThalassa, buildNyx } from './worldFrontier.js';
import { buildSpace } from './worldSpace.js';

/**
 * Builds everything needed for one world: sky, lighting, terrain, props, pickups.
 */
export function buildWorld(worldId, { scene, renderer }) {
  const env = createSky(worldId, scene);
  // Merken, was vor dem Aufbau in der Szene lag: wirft ein Welt-Builder mittendrin einen Fehler,
  // bleiben sonst halbfertige Wurzelgruppen (und der Himmel) in der Szene zurück und ein zweiter
  // Versuch (z. B. Respawn-Retry) erzeugt alles doppelt.
  const before = new Set(scene.children);
  let world;
  try {
    switch (worldId) {
      case 'lumen': world = buildLumen(scene, renderer); break;
      case 'ignis': world = buildIgnis(scene, renderer); break;
      case 'cryon': world = buildCryon(scene, renderer); break;
      case 'morvex': world = buildMorvex(scene, renderer); break;
      case 'ferro': world = buildFerro(scene, renderer); break;
      case 'thalassa': world = buildThalassa(scene, renderer); break;
      case 'nyx': world = buildNyx(scene, renderer); break;
      case 'space': world = buildSpace(scene, renderer); break;
      case 'basis':
      default: world = buildBase(scene, renderer); break;
    }
    if (!world || !world.root) throw new Error(`Welt ${worldId} konnte nicht aufgebaut werden`);
  } catch (err) {
    try { env.dispose(); } catch { /* ignore */ }
    for (const child of [...scene.children]) {
      if (before.has(child)) continue;
      try { child.traverse?.((o) => { if (o.isMesh || o.isPoints || o.isSprite) { o.geometry?.dispose?.(); } }); } catch { /* ignore */ }
      scene.remove(child);
    }
    throw err;
  }
  world.id = worldId;
  world.config = WORLDS[worldId];
  world.env = env;
  const isSpace = worldId === 'space';
  world.radius = isSpace ? SPACE_FIELD_RADIUS : worldId === 'basis' ? BASE_RADIUS : PLANET_RADIUS;
  world.getHeight = (x, z) => (isSpace ? -9999 : getTerrainHeight(worldId, x, z));
  world.surfaceAt = (x, z, y) => (isSpace ? null : getSurfaceType(worldId, x, z, y));
  world.hazardAt = (x, z, y) => (isSpace ? null : getHazardAt(worldId, x, z, y));
  // Im Weltraum gibt es keine Sektorgrenze – nur den weiten Wrap-Radius (Antipode statt Wand).
  world.clampPos = (vec) => (isSpace ? false : clampToWorld(worldId, vec));
  // Abflug ins All ohne Wand: hoch über der Welt ODER seitlich über ihren Luftraum hinaus (Basis 108 m, Planeten 124 m).
  world.exitRadius = isSpace ? 0 : worldId === 'basis' ? SPACE_EXIT_RADIUS.basis : SPACE_EXIT_RADIUS.planet;
  world.shipArrival = worldId === 'basis' || isSpace ? null : new THREE.Vector3(0, getTerrainHeight(worldId, 0, 30) + 13, 30);
  world.spawnYaw = worldId === 'basis' ? 0 : 0;
  const baseDispose = world.dispose.bind(world);
  world.dispose = () => {
    baseDispose();
    env.dispose();
  };
  return world;
}

/**
 * Refreshes visible pickups, beacons and weapon pods from the saved progress.
 */
export function applyWorldProgress(world, save) {
  const wm = save?.missions?.[world.id] || {};
  if (world.collectibles?.length) {
    const missionId = world.config.missions.find((m) => m.type === 'collect')?.id;
    const prog = wm[missionId] || { progress: 0, done: false };
    for (const c of world.collectibles) {
      c.group.visible = !prog.done && c.index >= prog.progress;
    }
  }
  if (world.beacons?.length) {
    const missionId = world.config.missions.find((m) => m.type === 'activate')?.id;
    const prog = wm[missionId] || { progress: 0, done: false };
    for (const b of world.beacons) {
      b.setActive(prog.done || b.index < prog.progress);
    }
  }
  if (world.weaponPod) {
    const w = world.config.weaponPickup?.weapon;
    world.weaponPod.group.visible = !(w && save?.arsenal?.includes(w));
  }
}

export { WORLD_IDS };
