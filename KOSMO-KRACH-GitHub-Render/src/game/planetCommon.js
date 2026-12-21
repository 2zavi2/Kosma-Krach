import * as THREE from 'three';
import { buildTerrainMesh, getTerrainHeight } from './terrain.js';
import { WORLDS } from './config.js';
import {
  createWeather, createMist, createCollectible, createBeacon, createWeaponPod, createOutpost, disposeGroup,
} from './worldCommon.js';

/**
 * Shared assembly for all seven planets: terrain, outpost, collectibles, beacons,
 * weapon pod, weather and mist. Biome modules add their signature set pieces.
 */
export function buildPlanetBase({
  worldId, scene, renderer, palette, collectibleCoords, beaconCoords = [], weaponPos = null,
  weatherSpecs = [], mistSpecs = [], paletteCss,
}) {
  const root = new THREE.Group();
  root.name = `world-${worldId}`;
  scene.add(root);
  const updates = [];
  const animated = [];
  const interactables = [];
  const weathers = [];
  const mists = [];
  const config = WORLDS[worldId];

  const terrainMesh = buildTerrainMesh(worldId, renderer);
  root.add(terrainMesh);

  const outpost = createOutpost(worldId, palette);
  root.add(outpost.group);
  animated.push(outpost);

  // Collectibles
  const collectMission = config.missions.find((m) => m.type === 'collect');
  const collectibles = collectibleCoords.map(([x, z], index) => {
    const c = createCollectible(worldId, x, z, index);
    root.add(c.group);
    animated.push(c);
    return c;
  });

  // Beacons / valves / probes: den Sockel leicht in den tiefsten Punkt der Standfläche absenken,
  // damit die Geräte auf schrägem Gelände nicht einseitig in der Luft schweben (nicht komplett
  // versenken – sonst verschwindet z. B. das Ventil-Gehäuse auf Ignis im Boden).
  const actMission = config.missions.find((m) => m.type === 'activate');
  const beacons = beaconCoords.map(([x, z], index) => {
    const cy = getTerrainHeight(worldId, x, z);
    let low = cy;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      for (const r of [0.9, 1.6]) low = Math.min(low, getTerrainHeight(worldId, x + Math.cos(a) * r, z + Math.sin(a) * r));
    }
    const by = cy - Math.min(0.45, (cy - low) * 0.55);
    const b = createBeacon(worldId, x, z, index, actMission?.label || 'Terminal', paletteCss || config.accent, by);
    root.add(b.group);
    interactables.push(b);
    animated.push(b);
    return b;
  });

  // Weapon pod
  let weaponPod = null;
  if (weaponPos && config.weaponPickup) {
    const [wx, wz] = weaponPos;
    // Sockel (Radius ~1,1 m) auf den TIEFSTEN Punkt unter seiner Standfläche setzen: so schwebt er
    // auf schrägem Gelände nie einseitig in der Luft und gräbt sich höchstens auf der Bergseite ein.
    const baseRadius = 1.05;
    const samples = [[0, 0]];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; samples.push([Math.cos(a) * baseRadius, Math.sin(a) * baseRadius]); }
    const wy = Math.min(...samples.map(([dx, dz]) => getTerrainHeight(worldId, wx + dx, wz + dz))) + 0.03;
    weaponPod = createWeaponPod(config.weaponPickup.weapon, wx, wy, wz);
    root.add(weaponPod.group);
    animated.push(weaponPod);
  }

  // Weather particles
  for (const spec of weatherSpecs) {
    const w = createWeather(spec);
    root.add(w.points);
    weathers.push(w);
  }
  // Mist sprites
  for (const spec of mistSpecs) {
    const m = createMist(spec);
    root.add(m.group);
    mists.push(m);
  }

  updates.push((dt, t, center) => {
    for (const w of weathers) w.update(dt, t, center);
    for (const m of mists) m.update(dt, t);
  });

  return {
    id: worldId,
    config,
    root,
    terrainMesh,
    spawn: new THREE.Vector3(0, getTerrainHeight(worldId, 0, 36), 36),
    spawnYaw: 0,
    shipPad: null,
    shipArrival: null,
    collectibles,
    collectMission,
    interactables,
    beacons,
    weaponPod,
    outpost,
    weathers,
    mists,
    updates,
    animated,
    dispose() { disposeGroup(root); },
  };
}
