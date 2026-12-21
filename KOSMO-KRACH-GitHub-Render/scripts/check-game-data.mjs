#!/usr/bin/env node
// Static data + rule checks for KOSMO KRACH (run with `npm run check`).
import { readFileSync } from 'node:fs';
import {
  WORLDS, WORLD_LIST, WEAPONS, WEAPON_ORDER, envFactors, START_CREDITS, WORLD_IDS,
  SPACE_PLANETS, SPACE_ESCAPE_Y, SPACE_FIELD_RADIUS, SPACE_EXIT_RADIUS, SPACE_LANDING_MARGIN, SPACE_MAP_SCALE,
  SPACE_WRAP_Y, SPACE_CAMERA_FAR,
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

// ── Weltraum-Reise (freier Flug zwischen den Planeten) ───────────────────────
section('Weltraum-Reise');
{
  const sp = WORLDS.space;
  ok(!!sp, 'Weltraum-Konfiguration (WORLDS.space) fehlt');
  ok(!WORLD_IDS.includes('space'), 'Der Weltraum darf keine Oberflächenwelt in WORLD_IDS sein');
  ok(WORLD_LIST.length === 8 && !WORLD_LIST.some((w) => w.id === 'space'), 'Sternenkarte muss genau die 8 Welten zeigen');
  ok(sp && sp.gravity === 0 && sp.pressure === 0, 'Im Weltraum müssen Gravitation und Luftdruck 0 sein');
  ok(sp && sp.breathable === false, 'Im Weltraum ist die Atmosphäre nicht atembar (Helm aktiv)');
  ok(sp && Array.isArray(sp.missions) && sp.missions.length === 0, 'Im Weltraum gibt es keine Oberflächen-Missionen');
  ok(sp && sp.id === 'space' && sp.name && sp.typeLabel && sp.accent, 'Weltraum-Konfiguration unvollständig');
  ok(SPACE_PLANETS.length === WORLD_IDS.length, 'Im Weltraum müssen alle 8 Himmelskörper schweben');
  ok(SPACE_PLANETS.every((p, i) => p.id === WORLD_IDS[i]), 'Weltraum-Planeten müssen alle Welten aus WORLD_IDS abdecken');
  ok(SPACE_ESCAPE_Y > 70 && SPACE_ESCAPE_Y < 132, 'Abflughöhe muss über den Bergen und unter der alten Flughöhe liegen');
  ok(SPACE_LANDING_MARGIN >= 60 && SPACE_LANDING_MARGIN <= 160, 'Lande-Reichweite unplausibel');
  ok(SPACE_MAP_SCALE > 0, 'Weltraum-Maßstab fehlt');
  for (const p of SPACE_PLANETS) {
    ok([p.x, p.y, p.z, p.radius, p.landingRange].every(Number.isFinite), `${p.name}: Weltraum-Position ungültig`);
    ok(p.radius >= 20 && p.radius <= 40, `${p.name}: Weltraum-Radius unplausibel`);
    ok(p.landingRange === p.radius + SPACE_LANDING_MARGIN, `${p.name}: Lande-Reichweite falsch`);
    const dC = Math.hypot(p.x, p.z);
    ok(dC + p.radius < SPACE_FIELD_RADIUS, `${p.name}: liegt außerhalb des Flugfelds`);
    ok(dC > 20, `${p.name}: liegt zu nah an der Sektormitte`);
    ok(p.type && p.accent === WORLDS[p.id].accent, `${p.name}: Optik/Type fehlt`);
  }
  for (let i = 0; i < SPACE_PLANETS.length; i++) {
    for (let j = i + 1; j < SPACE_PLANETS.length; j++) {
      const a = SPACE_PLANETS[i], b = SPACE_PLANETS[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      ok(d > a.landingRange + b.landingRange, `${a.name} und ${b.name}: Landezonen überlappen sich (${d.toFixed(0)} m)`);
    }
  }
  const fSpace = envFactors(sp);
  for (const k of ['gravity', 'pressure', 'drag', 'jetAccel', 'jetDrain', 'shipSpeedFactor', 'climbFactor']) {
    ok(Number.isFinite(fSpace[k]), `Weltraum: Physikfaktor ${k} ungültig`);
  }
  // Realistische Flugzeit: der nächste Nachbarplanet muss in wenigen Sekunden erreichbar sein.
  const speeds = SHIP_PRESETS.map((preset) => computeStats({ palette: preset.palette, parts: preset.parts }, preset.mods).speed);
  const minSpeed = Math.min(...speeds);
  let shortest = Infinity;
  for (let i = 0; i < SPACE_PLANETS.length; i++) {
    for (let j = i + 1; j < SPACE_PLANETS.length; j++) {
      const a = SPACE_PLANETS[i], b = SPACE_PLANETS[j];
      shortest = Math.min(shortest, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - a.landingRange - b.landingRange);
    }
  }
  ok(shortest / minSpeed < 9, `Flug zwischen Nachbarplaneten dauert zu lange (${(shortest / minSpeed).toFixed(1)} s)`);
  // Keine Sektorgrenze: seitlicher Abflug über den Luftraum hinaus und Wrap (Antipode) statt Wand.
  ok(SPACE_EXIT_RADIUS.basis >= 80 && SPACE_EXIT_RADIUS.basis <= 124, 'Seitlicher Abflugradius der Basis unplausibel');
  ok(SPACE_EXIT_RADIUS.planet >= 110 && SPACE_EXIT_RADIUS.planet <= 124, 'Seitlicher Abflugradius der Planeten unplausibel');
  ok(SPACE_FIELD_RADIUS >= 1800 && SPACE_FIELD_RADIUS > SPACE_EXIT_RADIUS.planet * 8, 'Wrap-Radius im All unplausibel');
  const gameSrc = readFileSync(new URL('../src/game/game.js', import.meta.url), 'utf8');
  const spaceSrc = readFileSync(new URL('../src/game/worldSpace.js', import.meta.url), 'utf8');
  const skySrc = readFileSync(new URL('../src/game/sky.js', import.meta.url), 'utf8');
  ok(!gameSrc.includes('Sektorgrenze erreicht'), 'Das Schiff darf keine Sektorgrenze mehr melden');
  ok(gameSrc.includes('exitRadius') && gameSrc.includes('Sektor-Rundflug'), 'Seitlicher Abflug / Sektor-Rundflug fehlt in game.js');
  ok(SPACE_WRAP_Y === 750 && SPACE_CAMERA_FAR === 6500, 'Höhen-Wrap / Darstellungsweite im All unplausibel');
  ok(gameSrc.includes("camera.far = worldId === 'space' ? SPACE_CAMERA_FAR") && gameSrc.includes('SPACE_WRAP_Y'), 'Sichtweite/Wrap im Weltraum fehlt');
  ok(gameSrc.includes('samples: 4'), '4×-MSAA ist nicht aktiv');
  // Steuerung: Pfeiltasten wie WASD, Mausrad-Waffenwechsel, Klick holt die Maus-Sperre, Fallbacks für Touchpad/Touch.
  ok(gameSrc.includes('ArrowUp') && gameSrc.includes('ArrowRight'), 'Pfeiltasten-Steuerung fehlt');
  ok(gameSrc.includes("addEventListener('wheel'"), 'Mausrad-Steuerung fehlt');
  ok(gameSrc.includes("if (e.button === 2) { this._dragLook = true"), 'Rechtsklick-Ziehen als Umsehen-Fallback fehlt');
  ok(gameSrc.includes('if (e.button === 0) this.requestLock()'), 'Klick ins Spielfeld holt die Maus-Sperre nicht zurück');
  ok(gameSrc.includes('if (this.lockUnavailable && !locked)') && gameSrc.includes("addEventListener('touchstart'") && gameSrc.includes("addEventListener('touchmove'"), 'Touchpad-Wischen / Finger-Ziehen als Umsehen-Fallback fehlt');
  ok(gameSrc.includes('requestLock(force = false)') && gameSrc.includes("addEventListener('dblclick'") && gameSrc.includes('this.requestLock(true)'), 'Maus-Sperre lässt sich nicht per Doppelklick erneut versuchen');
  // Server: Koordinaten im All dürfen nicht auf Planeten-Maßstab (±400) gestaucht werden.
  const serverSrc = readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  ok(/me\.world === 'space'[\s\S]{0,260}-2600, 2600/.test(serverSrc), 'Server klemmt Weltraum-Koordinaten auf Planeten-Maßstab');
  // Himmel im All: tiefschwarz, ohne Dunst/Nebel, ohne Backdrop-Planeten.
  const spaceSky = (skySrc.match(/space: \{[\s\S]*?\n  \},/) || [''])[0];
  ok(spaceSky.length > 0, 'SKY_PRESETS.space fehlt');
  ok(/zenith: '#00000[0-9]'/.test(spaceSky) && /fogDensity: 0[,\s]/.test(spaceSky) && /backdrop: \[\]/.test(spaceSky), 'Weltraum-Himmel muss schwarz und nebelfrei sein');
  ok(skySrc.includes('Milchstraßen-Band') && /createStars\(rng, 760, isSpace\)/.test(skySrc), 'Dichter Sternenhimmel im All fehlt');
  // Planeten-Optik: eigene Shader, Wolken-/Auroraschalen, Atmosphärenrand, hohe Auflösung.
  ok(spaceSrc.includes('CLOUD_SHELL_FRAG') && spaceSrc.includes('AURORA_FRAG') && spaceSrc.includes('ATMO_FRAG'), 'Planeten-Shader (Wolken/Aurora/Atmosphäre) fehlen');
  for (const id of ['lumen', 'ignis', 'cryon', 'morvex', 'ferro', 'thalassa', 'nyx']) {
    ok(new RegExp(`\\b${id}: \\{[\\s\\S]*?style: \\d`).test(spaceSrc), `${id}: eigene Planeten-Optik fehlt`);
  }
  ok(spaceSrc.includes('SphereGeometry(def.radius, 72, 48)'), 'Planetenkugeln nicht hoch genug aufgelöst');
  ok(spaceSrc.includes('c.width = 1024; c.height = 256'), 'Namensschilder nicht hochauflösend');
  ok(spaceSrc.includes('L + V + vec3(1e-5)'), 'Glanzlicht im Planeten-Shader ohne NaN-Schutz');
  ok(spaceSrc.includes('!o.isSprite'), 'Sprite-Geometrie darf beim Aufräumen nicht entsorgt werden');
}

// ── Bloom-Schutz (NaN/Inf) ───────────────────────────────────────────────────
section('Bloom-Schutz');
{
  // Der UnrealBloomPass von three.js verschmiert NaN/Inf-Pixel zu großen schwarzen Rechtecken.
  // hardenBloomPass() muss alle Shader des Passes absichern (Muster müssen zur three-Version passen).
  const { hardenBloomPass } = await import('../src/game/bloomGuard.js');
  ok(typeof hardenBloomPass === 'function', 'bloomGuard.js muss hardenBloomPass exportieren');
  // Der Volltest braucht das installierte three-Paket (Shader-Muster der eingesetzten Version).
  // Ohne node_modules (z. B. frisch entpacktes ZIP vor `npm install`) wird er übersprungen.
  let UnrealBloomPass = null;
  try { ({ UnrealBloomPass } = await import('three/examples/jsm/postprocessing/UnrealBloomPass.js')); } catch { /* three nicht installiert */ }
  if (!UnrealBloomPass) {
    console.log('  ℹ three ist nicht installiert – Bloom-Shader-Test wird nach `npm install` ausgeführt.');
  } else {
    const warns = [];
    const pass = new UnrealBloomPass({ x: 1600, y: 1026 }, 0.46, 0.55, 0.78);
    hardenBloomPass(pass, (m) => warns.push(m));
    ok(warns.length === 0, `Bloom-Shader konnten nicht gehärtet werden: ${warns[0] || ''}`);
    const mats = [pass.materialHighPassFilter, ...pass.separableBlurMaterials, pass.compositeMaterial, pass.blendMaterial];
    ok(mats.length === 8, 'Bloom-Pass: 8 Shader-Materialien erwartet');
    for (const m of mats) ok(m.fragmentShader.includes('kkClean3') && m.fragmentShader.includes('gl_FragColor'), 'Bloom-Shader ohne NaN-Schutz');
    const before = mats.map((m) => m.fragmentShader).join('\n');
    hardenBloomPass(pass, (m) => warns.push(m));
    ok(mats.map((m) => m.fragmentShader).join('\n') === before && warns.length === 0, 'Bloom-Schutz muss idempotent sein und darf nicht doppelt patchen');
  }
}

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${failures === 0 ? '✅' : '❌'} ${checks - failures}/${checks} Prüfungen bestanden.`);
if (failures > 0) {
  console.error(`\n${failures} Prüfung(en) fehlgeschlagen.`);
  process.exit(1);
}
