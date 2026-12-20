import * as THREE from 'three';
import { WORLDS, WORLD_IDS } from './config.js';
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

/**
 * Builds everything needed for one world: sky, lighting, terrain, props, pickups.
 */
export function buildWorld(worldId, { scene, renderer }) {
  const env = createSky(worldId, scene);
  let world;
  switch (worldId) {
    case 'lumen': world = buildLumen(scene, renderer); break;
    case 'ignis': world = buildIgnis(scene, renderer); break;
    case 'cryon': world = buildCryon(scene, renderer); break;
    case 'morvex': world = buildMorvex(scene, renderer); break;
    case 'ferro': world = buildFerro(scene, renderer); break;
    case 'thalassa': world = buildThalassa(scene, renderer); break;
    case 'nyx': world = buildNyx(scene, renderer); break;
    case 'basis':
    default: world = buildBase(scene, renderer); break;
  }
  world.id = worldId;
  world.config = WORLDS[worldId];
  world.env = env;
  world.radius = worldId === 'basis' ? BASE_RADIUS : PLANET_RADIUS;
  world.getHeight = (x, z) => getTerrainHeight(worldId, x, z);
  world.surfaceAt = (x, z, y) => getSurfaceType(worldId, x, z, y);
  world.hazardAt = (x, z, y) => getHazardAt(worldId, x, z, y);
  world.clampPos = (vec) => clampToWorld(worldId, vec);
  world.shipArrival = worldId === 'basis' ? null : new THREE.Vector3(0, getTerrainHeight(worldId, 0, 30) + 13, 30);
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
