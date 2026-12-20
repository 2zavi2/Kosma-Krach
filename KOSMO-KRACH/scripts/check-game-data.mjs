#!/usr/bin/env node
// Static data + rule checks for KOSMO KRACH (run with `npm run check`).
import {
  WORLDS, WORLD_LIST, WEAPONS, WEAPON_ORDER, envFactors, START_CREDITS, WORLD_IDS,
} from '../src/game/config.js';
import {
  SHIP_PRESETS, SHIP_PALETTES, PALETTE_ORDER, BLOCKS, BLOCK_ORDER, GRID_BOUNDS,
  DEFAULT_CUSTOM_BLUEPRINT, DEFAULT_ROVER_BLUEPRINT, READY_PRESETS, READY_SHIP_BLUEPRINT, READY_ROVER_BLUEPRINT,
  validateBlueprint, canPlacePart, canRemovePart,
  computeStats, computeRoverStats, resolveShipLoadout, resolveRoverLoadout, compactBlueprint, expandBlueprint, shipLoadoutFromNetwork,
} from '../src/game/shipData.js';
import { ENEMY_DEFS, MAX_PLAYERS } from '../shared/gameData.js';

let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) {
    failures++;
    console.error(`  ✗ ${msg}`);
  }
}
function section(name) { console.log(`\n▸ ${name}`); }

// ── Rules ────────────────────────────────────────────────────────────────────
section('Spielregeln');
ok(MAX_PLAYERS === 10, 'Max. Spieler muss 10 sein');
ok(START_CREDITS > 0 && START_CREDITS < SHIP_PRESETS.find((s) => s.id === 'manta').cost, 'Startguthaben soll kleiner als das erste Freischalten sein');
ok(WORLD_IDS.length === 8, 'Es müssen 8 Welten existieren');

// ── Blocks ───────────────────────────────────────────────────────────────────
section('Baublöcke');
ok(BLOCK_ORDER.length === 20, '20 Baublöcke erwartet');
for (const id of ['frame', 'glass', 'delta', 'cannon', 'missile', 'wheel', 'hover', 'battery', 'repair', 'neon']) {
  ok(BLOCKS[id], `Neuer Block ${id} fehlt`);
}
for (const id of BLOCK_ORDER) {
  const b = BLOCKS[id];
  ok(!!b, `Block ${id} fehlt`);
  if (!b) continue;
  ok(typeof b.name === 'string' && b.name.length > 1, `Block ${id} braucht einen Namen`);
  ok(typeof b.desc === 'string' && b.desc.length > 10, `Block ${id} braucht eine Beschreibung`);
  ok(b.stats && typeof b.stats === 'object', `Block ${id} braucht Statistiken`);
  ok(b.icon && b.icon.length > 0, `Block ${id} braucht ein Icon`);
}
ok(BLOCKS.cockpit.limit === 1, 'Cockpit-Limit muss 1 sein');
ok(BLOCKS.cockpit.required === true, 'Cockpit muss Pflicht sein');

// ── Blueprints ───────────────────────────────────────────────────────────────
section('Schiffs-Blueprints');
function checkBlueprint(name, bp, { needDrive = true } = {}) {
  const v = validateBlueprint(bp);
  ok(v.valid, `${name}: ungültig – ${v.error}`);
  const parts = bp.parts || [];
  ok(parts.length >= 5, `${name}: zu wenige Blöcke (${parts.length})`);
  ok(parts.some((p) => p.t === 'cockpit'), `${name}: kein Cockpit`);
  if (needDrive) ok(parts.some((p) => p.t === 'thruster' || p.t === 'boost'), `${name}: keine Düse`);
  ok(parts.some((p) => p.t === 'laser'), `${name}: keine Laserkanone`);
  for (const p of parts) {
    ok(BLOCKS[p.t], `${name}: unbekannter Block ${p.t}`);
    ok(Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.z), `${name}: Nicht-Rasterposition`);
    ok((p.r || 0) >= 0 && (p.r || 0) <= 3, `${name}: ungültige Rotation`);
  }
  const stats = computeStats(bp, {});
  ok(stats.maxHp >= 100, `${name}: Hülle zu niedrig (${stats.maxHp})`);
  ok(stats.speed >= 30 && stats.speed <= 94, `${name}: Tempo außerhalb des Bereichs (${stats.speed})`);
  ok(stats.handling >= 0.65 && stats.handling <= 1.8, `${name}: Wendigkeit außerhalb des Bereichs (${stats.handling})`);
  ok(stats.firepower >= 8 && stats.firepower <= 38, `${name}: Feuerkraft außerhalb des Bereichs (${stats.firepower})`);
  ok(stats.boltDamage >= 5, `${name}: Laserschaden zu niedrig`);
  ok(stats.cooldown >= 0.16, `${name}: Feuerrate zu hoch`);
  ok(stats.parts === parts.length, `${name}: Statistik-Partzahl falsch`);
}

const seenIds = new Set();
for (const p of SHIP_PRESETS) {
  ok(!seenIds.has(p.id), `Doppelte Preset-ID ${p.id}`);
  seenIds.add(p.id);
  ok(SHIP_PALETTES[p.palette], `${p.name}: unbekannte Lackierung ${p.palette}`);
  ok(typeof p.className === 'string' && p.className.length > 0, `${p.name}: Klassenname fehlt`);
  ok(typeof p.desc === 'string' && p.desc.length > 20, `${p.name}: Beschreibung fehlt`);
  ok(Number.isFinite(p.cost) && p.cost >= 0, `${p.name}: ungültige Kosten`);
  checkBlueprint(p.name, { palette: p.palette, parts: p.parts });
  const resolved = resolveShipLoadout(p.id);
  ok(resolved.stats.maxHp === computeStats(resolved, p.mods).maxHp, `${p.name}: Mods werden nicht angewandt`);
  const round = expandBlueprint(compactBlueprint(resolved));
  ok(round && validateBlueprint(round).valid, `${p.name}: Netzwerk-Kompaktformat verliert Daten`);
}
ok(SHIP_PRESETS.find((p) => p.id === 'kaefer')?.cost === 0, 'Käfer-1 muss kostenlos sein');
ok(SHIP_PRESETS.filter((p) => p.cost > 0).length === 3, 'Genau 3 freischaltbare Schiffe erwartet');
const costs = SHIP_PRESETS.map((p) => p.cost).sort((a, b) => a - b);
ok(costs[1] < costs[2] && costs[2] < costs[3], 'Schiffskosten müssen aufsteigend sein');

// Rover / Fahrzeug-Blueprint
const roverCheck = validateBlueprint(DEFAULT_ROVER_BLUEPRINT, 'rover');
ok(roverCheck.valid, `Standard-Rover ungültig – ${roverCheck.error}`);
ok(DEFAULT_ROVER_BLUEPRINT.parts.filter((p) => p.t === 'wheel').length >= 2, 'Standard-Rover braucht mindestens 2 Räder');
const roverStats = computeRoverStats(DEFAULT_ROVER_BLUEPRINT, {});
ok(roverStats.maxHp >= 80, 'Rover-Hülle zu niedrig');
ok(roverStats.speed >= 16 && roverStats.speed <= 36, 'Rover-Tempo außerhalb des Bereichs');
ok(roverStats.wheels >= 2 && roverStats.grip > 0.5, 'Rover-Räder/Grip fehlerhaft');
const roverResolved = resolveRoverLoadout(DEFAULT_ROVER_BLUEPRINT);
ok(roverResolved.stats.wheels === roverStats.wheels, 'Rover-Auflösung fehlgeschlagen');
ok(!validateBlueprint({ parts: [{ t: 'cockpit', x: 0, y: 0, z: 0, r: 0 }, { t: 'hull', x: 1, y: 0, z: 0, r: 0 }] }, 'rover').valid, 'Fahrzeug ohne Räder muss ungültig sein');
ok(validateBlueprint(DEFAULT_ROVER_BLUEPRINT).valid, 'Rover-Rahmen sollte auch als Schiffs-Blueprint prüfbar sein');
const netRover = shipLoadoutFromNetwork('custom', compactBlueprint(roverResolved), true);
ok(netRover.kind === 'rover' && netRover.stats.wheels >= 2, 'shipLoadoutFromNetwork verliert den Rover');
ok(computeStats(DEFAULT_CUSTOM_BLUEPRINT, {}).maxBoost >= 40, 'Boost-Stat fehlt');
ok(computeStats({ parts: [{ t: 'cockpit', x: 0, y: 0, z: 0 }, { t: 'shield', x: 1, y: 0, z: 0 }, { t: 'repair', x: -1, y: 0, z: 0 }] }, {}).shield > 0, 'Schild-Stat fehlt');

checkBlueprint('Standard-Eigenbau', DEFAULT_CUSTOM_BLUEPRINT);
ok(DEFAULT_CUSTOM_BLUEPRINT.name && DEFAULT_CUSTOM_BLUEPRINT.name.length <= 18, 'Eigenbau-Name ungültig');
const customResolved = resolveShipLoadout('custom', DEFAULT_CUSTOM_BLUEPRINT);
ok(customResolved.stats && customResolved.stats.parts === DEFAULT_CUSTOM_BLUEPRINT.parts.length, 'Eigenbau-Auflösung fehlgeschlagen');
const netCustom = shipLoadoutFromNetwork('custom', compactBlueprint(customResolved));
ok(netCustom.stats.parts === customResolved.stats.parts, 'shipLoadoutFromNetwork verliert den Eigenbau');

// Fertige Gefährte für den Builder-Schnellstart
ok(READY_PRESETS.length === 2, 'Genau 2 fertige Builder-Gefährte erwartet');
ok(READY_PRESETS.filter((p) => p.kind === 'ship').length === 1 && READY_PRESETS.some((p) => p.kind === 'rover'), 'Fertig-Presets: 1 Schiff + 1 Rover erwartet');
checkBlueprint('Fertigschiff Komet-1', READY_SHIP_BLUEPRINT);
const readyShipStats = computeStats(READY_SHIP_BLUEPRINT, {});
const readyWeapons = READY_SHIP_BLUEPRINT.parts.filter((p) => ['laser', 'cannon', 'missile'].includes(p.t));
ok(readyWeapons.length >= 4, `Fertigschiff braucht mehrere Waffen (${readyWeapons.length})`);
ok(readyWeapons.some((p) => p.t === 'laser') && readyWeapons.some((p) => p.t === 'cannon') && readyWeapons.some((p) => p.t === 'missile'), 'Fertigschiff sollte Laser, Kanonen und Raketen haben');
ok(readyShipStats.firepower >= 30, `Fertigschiff-Feuerkraft zu niedrig (${readyShipStats.firepower})`);
ok(readyShipStats.shield > 0, 'Fertigschiff braucht Schild');
ok(readyShipStats.repair > 0, 'Fertigschiff braucht Reparatur-Droide');
const readyShipResolved = resolveShipLoadout('custom', READY_SHIP_BLUEPRINT);
ok(readyShipResolved.stats.firepower === readyShipStats.firepower, 'Fertigschiff-Auflösung fehlgeschlagen');
ok(validateBlueprint(READY_ROVER_BLUEPRINT, 'rover').valid, 'Fertig-Rover ungültig');
ok(READY_ROVER_BLUEPRINT.parts.filter((p) => p.t === 'wheel').length >= 4, 'Fertig-Rover braucht 4 Räder');
ok(computeRoverStats(READY_ROVER_BLUEPRINT, {}).maxHp >= 100, 'Fertig-Rover-Hülle zu niedrig');
ok(READY_SHIP_BLUEPRINT.name.length <= 18 && READY_ROVER_BLUEPRINT.name.length <= 18, 'Fertig-Namen zu lang');
for (const pr of READY_PRESETS) ok(pr.icon && pr.title && pr.sub && pr.blueprint, 'Fertig-Preset unvollständig');

// Builder rules
const minimal = { parts: [{ t: 'cockpit', x: 0, y: 0, z: 0, r: 0 }, { t: 'hull', x: 1, y: 0, z: 0, r: 0 }, { t: 'hull', x: 2, y: 0, z: 0, r: 0 }] };
ok(!validateBlueprint({ parts: [] }).valid, 'Leeres Schiff muss ungültig sein');
ok(!validateBlueprint({ parts: [{ t: 'hull', x: 0, y: 0, z: 0 }] }).valid, 'Schiff ohne Cockpit muss ungültig sein');
ok(validateBlueprint(minimal).valid, 'Minimales Schiff sollte gültig sein');
ok(!canPlacePart(minimal, 3, 2, 3, 'hull').ok, 'Schwebender Block darf nicht platzierbar sein');
ok(canPlacePart(minimal, 3, 0, 0, 'wing').ok, 'Block an Nachbarposition muss platzierbar sein');
ok(!canPlacePart(minimal, 1, 0, 0, 'core').ok, 'Belegte Position darf nicht platzierbar sein');
ok(!canPlacePart(minimal, 3, 0, 0, 'cockpit').ok, 'Zweites Cockpit muss abgelehnt werden');
ok(!canRemovePart(minimal, 1, 0, 0).ok, 'Brückenblock darf nicht entfernbar sein (Verbindung)');
ok(canRemovePart(minimal, 2, 0, 0).ok, 'Endblock muss entfernbar sein');
ok(!canRemovePart(minimal, 0, 0, 0).ok, 'Cockpit darf nicht entfernbar sein');
ok(!canPlacePart(minimal, 99, 0, 0, 'hull').ok, 'Block außerhalb des Rasters muss abgelehnt werden');
for (const id of Object.keys(BLOCKS)) {
  ok(BLOCKS[id].stats != null, `Block ${id} ohne Stats`);
}
for (const pal of PALETTE_ORDER) ok(SHIP_PALETTES[pal], `Palette ${pal} fehlt`);

// ── Worlds & Physik ──────────────────────────────────────────────────────────
section('Welten, Physik & Missionen');
ok(WORLD_LIST.length === WORLD_IDS.length, 'WORLD_LIST unvollständig');
const basis = WORLDS.basis;
ok(Math.abs(basis.gravity - 1) < 1e-9, 'Hauptbasis muss 1 G haben');
ok(Math.abs(basis.pressure - 1) < 1e-9, 'Hauptbasis muss Normaldruck (1 atm) haben');
ok(basis.breathable === true, 'Hauptbasis muss atembar sein');
const gravities = new Set(WORLD_LIST.map((w) => w.gravity.toFixed(3)));
const pressures = new Set(WORLD_LIST.map((w) => w.pressure.toFixed(3)));
ok(gravities.size === WORLD_LIST.length, 'Jede Welt braucht eine eigene Gravitation');
ok(pressures.size === WORLD_LIST.length, 'Jede Welt braucht einen eigenen Luftdruck');
const factorsBase = envFactors(basis);
for (const w of WORLD_LIST) {
  ok(typeof w.name === 'string' && w.name.length > 2, 'Weltname fehlt');
  ok(typeof w.description === 'string' && w.description.length > 60, `${w.name}: Beschreibung zu kurz`);
  ok(typeof w.atmosphere === 'string' && w.atmosphere.length > 8, `${w.name}: Atmosphärenbeschreibung fehlt`);
  ok(w.gravity > 0.2 && w.gravity < 2.5, `${w.name}: Gravitation unplausibel`);
  ok(w.pressure > 0.2 && w.pressure < 3, `${w.name}: Luftdruck unplausibel`);
  ok(Number.isFinite(w.temperature) && Number.isFinite(w.danger), `${w.name}: Temperatur/Gefahr fehlt`);
  ok(/^#[0-9a-f]{6}$/i.test(w.accent) && /^#[0-9a-f]{6}$/i.test(w.accent2), `${w.name}: Akzentfarben fehlen`);
  ok(Array.isArray(w.traits) && w.traits.length >= 3, `${w.name}: Eigenschaften fehlen`);
  ok(typeof w.tagline === 'string' && w.tagline.length > 8, `${w.name}: Tagline fehlt`);
  const f = envFactors(w);
  for (const k of ['gravity', 'pressure', 'drag', 'jetAccel', 'jetDrain', 'shipSpeedFactor', 'climbFactor']) {
    ok(Number.isFinite(f[k]) && f[k] > 0, `${w.name}: Physikfaktor ${k} ungültig`);
  }
  // Physics really change with gravity/pressure
  if (w.id !== 'basis') {
    const gravDiff = Math.abs(w.gravity - 1) > 0.01;
    const pressDiff = Math.abs(w.pressure - 1) > 0.01;
    ok(gravDiff, `${w.name}: Gravitation unterscheidet sich nicht von der Basis`);
    ok(pressDiff, `${w.name}: Luftdruck unterscheidet sich nicht von der Basis`);
  }
  // Missions
  ok(Array.isArray(w.missions) && w.missions.length === 3, `${w.name}: genau 3 Missionen erwartet`);
  const missionIds = new Set();
  let enemyMissionCount = 0;
  for (const m of w.missions) {
    ok(!missionIds.has(m.id), `${w.name}: doppelte Mission-ID ${m.id}`);
    missionIds.add(m.id);
    ok(typeof m.title === 'string' && m.title.length > 2, `${w.name}/${m.id}: Titel fehlt`);
    ok(typeof m.desc === 'string' && m.desc.length > 8, `${w.name}/${m.id}: Beschreibung fehlt`);
    ok(Number.isFinite(m.goal) && m.goal >= 1, `${w.name}/${m.id}: Ziel ungültig`);
    ok(Number.isFinite(m.reward) && m.reward >= 20, `${w.name}/${m.id}: Belohnung ungültig`);
    ok(['builder_open', 'builder_save', 'travel', 'collect', 'enemy', 'activate'].includes(m.type), `${w.name}/${m.id}: unbekannter Missionstyp ${m.type}`);
    if (m.type === 'collect') ok(m.goal >= 3 && m.goal <= 6, `${w.name}/${m.id}: Sammelziel unplausibel`);
    if (m.type === 'activate') ok(m.goal === 3, `${w.name}/${m.id}: 3 Geräte erwartet`);
    if (m.type === 'enemy') {
      enemyMissionCount++;
      ok(['raider', 'drone', 'boss'].includes(m.enemyGroup), `${w.name}/${m.id}: unbekannte Gegnergruppe`);
      const pool = (ENEMY_DEFS[w.id] || []).filter((e) => e.group === m.enemyGroup);
      ok(pool.length >= Math.min(m.goal, 1), `${w.name}/${m.id}: keine Gegner für Gruppe ${m.enemyGroup}`);
      if (m.enemyGroup !== 'boss') ok(pool.length >= m.goal, `${w.name}/${m.id}: zu wenige Gegner (${pool.length} < ${m.goal})`);
    }
  }
  if (w.id !== 'basis') {
    ok(w.missions.some((m) => m.type === 'collect'), `${w.name}: Sammelmission fehlt`);
    ok(enemyMissionCount >= 1, `${w.name}: Gegnermission fehlt`);
    const types = new Set(w.missions.map((m) => m.type));
    ok(types.size >= 2, `${w.name}: zu wenig unterschiedliche Missionstypen`);
    if (w.id !== 'morvex') ok(types.has('activate'), `${w.name}: Gerätemission fehlt`);
    for (const e of ENEMY_DEFS[w.id] || []) {
      ok(e.hp > 50 && e.scale > 0.5, `${w.name}/${e.id}: Gegnerwerte unplausibel`);
      ok(e.r > 10 && e.cy > 5, `${w.name}/${e.id}: Gegnerorbit unplausibel`);
    }
  }
}
ok(WORLDS.morvex.missions.some((m) => m.type === 'enemy' && m.enemyGroup === 'boss' && m.goal === 1), 'Morvex braucht eine Boss-Mission');
ok(WORLDS.basis.missions.some((m) => m.type === 'builder_open'), 'Basis-Mission builder_open fehlt');
ok(WORLDS.basis.missions.some((m) => m.type === 'builder_save'), 'Basis-Mission builder_save fehlt');
ok(WORLDS.basis.missions.some((m) => m.type === 'travel'), 'Basis-Mission travel fehlt');
ok(ENEMY_DEFS.morvex.some((e) => e.group === 'boss' && e.hp >= 800), 'Boss braucht ordentlich Hülle');
for (const wid of ['lumen', 'ignis', 'cryon', 'ferro', 'thalassa']) {
  ok(WORLDS[wid].weaponPickup && WEAPONS[WORLDS[wid].weaponPickup.weapon], `${wid}: Waffenfund fehlt`);
  ok(WORLDS[wid].missions.some((m) => m.type === 'enemy'), `${wid}: Piratenmission fehlt`);
}
for (const wid of WORLD_IDS) {
  const w = WORLDS[wid];
  ok(w.mapPos && Number.isFinite(w.mapPos.x) && Number.isFinite(w.mapPos.y), `${w.name}: Kartenposition fehlt`);
  if (w.weaponPickup) ok(WEAPONS[w.weaponPickup.weapon], `${w.name}: unbekannte Fundwaffe`);
}
ok(WORLDS.basis.weaponPickup?.weapon === 'torch', 'Basis sollte den Schweißbrenner bereitstellen');

// envFactors consequences
ok(envFactors(WORLDS.ignis).climbFactor < factorsBase.climbFactor, 'Hohe Gravitation muss die Steigrate senken');
ok(envFactors(WORLDS.cryon).climbFactor > factorsBase.climbFactor, 'Niedrige Gravitation muss die Steigrate erhöhen');
ok(envFactors(WORLDS.lumen).shipSpeedFactor < factorsBase.shipSpeedFactor, 'Hoher Luftdruck muss Schiffe bremsen');
ok(envFactors(WORLDS.lumen).jetDrain > factorsBase.jetDrain, 'Hoher Luftdruck muss Düsen mehr Treibstoff kosten lassen');
ok(envFactors(WORLDS.ignis).jetDrain < factorsBase.jetDrain, 'Dünne Luft muss Düsen effizienter machen');

// ── Weapons ──────────────────────────────────────────────────────────────────
section('Waffen & Werkzeuge');
ok(WEAPON_ORDER.length === 7, '7 Waffen erwartet');
const slots = new Set();
for (const id of WEAPON_ORDER) {
  const w = WEAPONS[id];
  ok(!!w, `Waffe ${id} fehlt`);
  if (!w) continue;
  ok(w.id === id, `Waffe ${id}: ID stimmt nicht überein`);
  ok(!slots.has(w.slot) && w.slot >= 1 && w.slot <= 7, `Waffe ${id}: Slot ungültig`);
  slots.add(w.slot);
  ok(typeof w.name === 'string' && w.name.length > 2, `Waffe ${id}: Name fehlt`);
  ok(typeof w.desc === 'string' && w.desc.length > 10, `Waffe ${id}: Beschreibung fehlt`);
  ok(typeof w.found === 'string' && w.found.length > 3, `Waffe ${id}: Fundort fehlt`);
  ok(Number.isFinite(w.cooldown) && w.cooldown >= 0.05, `Waffe ${id}: Abklingzeit ungültig`);
  ok(Number.isFinite(w.range) && w.range >= 5, `Waffe ${id}: Reichweite ungültig`);
  ok(/^#[0-9a-f]{6}$/i.test(w.color), `Waffe ${id}: Farbe ungültig`);
  if (w.type === 'tool') ok(w.heal > 0 && w.damage === 0, 'Schweißbrenner muss heilen und keinen Schaden machen');
  else ok(w.damage > 0 && (w.pellets || 1) >= 1, `Waffe ${id}: Schaden fehlt`);
}
ok(WEAPONS.scatter.pellets === 7, 'Donnerbüchse sollte 7 Schrote verschießen');
ok(WEAPONS.needle.cooldown < WEAPONS.pulse.cooldown, 'Nadel-Sturm muss schneller feuern als die Plasma-Puste');
ok(WEAPONS.hammer.damage > WEAPONS.pulse.damage, 'Grav-Hammer muss härter zuschlagen als die Plasma-Puste');
ok(WEAPONS.railgun.damage > WEAPONS.pulse.damage && WEAPONS.railgun.cooldown > WEAPONS.pulse.cooldown, 'Donnerlanze muss stärker, aber langsamer als die Plasma-Puste sein');
ok(WEAPONS.frost.cooldown < WEAPONS.pulse.cooldown, 'Gefrierstrahl muss schneller feuern als die Plasma-Puste');

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${failures === 0 ? '✅' : '❌'} ${checks - failures}/${checks} Prüfungen bestanden.`);
if (failures > 0) {
  console.error(`\n${failures} Prüfung(en) fehlgeschlagen.`);
  process.exit(1);
}
