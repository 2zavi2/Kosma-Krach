import express from 'express';
import compression from 'compression';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import {
  ENEMY_DEFS,
  MAX_PLAYERS,
  SPAWN_POINTS,
  WORLD_IDS,
  WORLD_NAMES,
  publicEnemy,
} from '../shared/gameData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const COLORS = [
  '#35d6ff', '#ff8a3d', '#ff5fa2', '#9dff5a', '#ffd23f',
  '#b178ff', '#35f0b4', '#ff5566', '#5b8cff', '#f7a8ff',
];
const SHIP_TYPES = new Set(['kaefer', 'manta', 'phantom', 'titan', 'custom']);
const BLOCK_TYPES = new Set([
  'cockpit', 'hull', 'armor', 'wing', 'fin', 'thruster', 'boost', 'laser', 'shield', 'core',
  'frame', 'glass', 'delta', 'cannon', 'missile', 'wheel', 'hover', 'battery', 'repair', 'neon',
]);
const WEAPON_TYPES = new Set(['pulse', 'scatter', 'needle', 'torch', 'hammer', 'railgun', 'frost']);

const app = express();
app.use(compression());
app.disable('x-powered-by');

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: true, methods: ['GET', 'POST'] },
  pingInterval: 20000,
  pingTimeout: 25000,
  maxHttpBufferSize: 1e6,
});

// ── Helpers ──────────────────────────────────────────────────────────────────
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function enemyWire(e) {
  return {
    id: e.id, world: e.world, name: e.name, kind: e.kind, group: e.group,
    hp: e.hp, maxHp: e.maxHp, alive: e.alive, respawnAt: e.respawnAt || 0,
    x: e.x, y: e.y, z: e.z, scale: e.scale,
  };
}

function cleanName(raw) {
  if (typeof raw !== 'string') return 'Astronaut';
  const s = raw.replace(/[\u0000-\u001f\u007f<>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s || 'Astronaut';
}

function cleanChat(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 220);
}

function cleanShip(ship) {
  if (!ship || typeof ship !== 'object') return null;
  const type = SHIP_TYPES.has(ship.type) ? ship.type : 'kaefer';
  const palette = typeof ship.palette === 'string' ? ship.palette.slice(0, 16) : 'cyan';
  let bp = null;
  if (type === 'custom' && ship.bp && Array.isArray(ship.bp.b) && typeof ship.bp.p === 'string') {
    bp = {
      p: ship.bp.p.slice(0, 16),
      b: ship.bp.b.slice(0, 64).map((a) => {
        if (!Array.isArray(a)) return null;
        const t = BLOCK_TYPES.has(a[0]) ? a[0] : 'hull';
        return [t, clamp(Math.round(finite(a[1])), -8, 8), clamp(Math.round(finite(a[2])), -3, 5), clamp(Math.round(finite(a[3])), -8, 8), clamp(Math.round(finite(a[4])), 0, 3)];
      }).filter(Boolean),
    };
  }
  return { type, palette, bp, rover: !!ship.rover };
}

function makeState(p) {
  return {
    id: p.id, name: p.name, color: p.color, slot: p.slot, seed: p.seed,
    world: p.world, x: round(p.x), y: round(p.y), z: round(p.z),
    yaw: round(p.yaw, 3), pitch: round(p.pitch, 3), mode: p.mode, ship: p.ship,
    hp: p.hp, maxHp: p.maxHp, dead: p.dead, protectedUntil: p.protectedUntil,
    kills: p.kills, deaths: p.deaths, emote: p.emote || null, weapon: p.weapon || 'pulse',
  };
}

// ── State ────────────────────────────────────────────────────────────────────
/** @type {Map<string, any>} */
const players = new Map();
/** @type {Map<string, any>} */
const enemies = new Map();
const chatHistory = [];
const recentEvents = new Map(); // simple replay throttle for mission announcements

let enemySeq = 0;
for (const worldId of WORLD_IDS) {
  for (const def of ENEMY_DEFS[worldId] || []) {
    const e = { ...publicEnemy(def), ...def, world: worldId, uid: `e${++enemySeq}`, baseHp: def.hp };
    enemies.set(e.id, e);
  }
}

// Solo- und Kleingruppen-Balance: 1 Spieler = 62 % Gegner-HP, ab 6 Spielern 100 %.
function crewScale() {
  const n = Math.max(1, players.size);
  return clamp(0.62 + 0.08 * (n - 1), 0.62, 1);
}

// Die Welt steht nur, wenn alle Spieler pausiert sind (allein: der eine Spieler).
function worldFrozen() {
  return players.size > 0 && [...players.values()].every((p) => p.paused);
}

// Passt alle Gegner (inkl. Boss) an die aktuelle Crew-Größe an und erhält dabei das HP-Verhältnis.
function rescaleEnemies() {
  const scale = crewScale();
  for (const e of enemies.values()) {
    const base = e.baseHp || e.maxHp || e.hp || 100;
    const newMax = Math.max(20, Math.round(base * scale));
    if (e.alive) e.hp = clamp(Math.round((e.hp / Math.max(1, e.maxHp)) * newMax), 1, newMax);
    else e.hp = 0;
    e.maxHp = newMax;
  }
}

// ── Spielstände (serverseitig, nach Spielername) ─────────────────────────────
const SAVE_FILE = process.env.SAVE_FILE || path.join(ROOT, 'data', 'saves.json');
const PALETTE_TYPES = new Set(['cyan', 'magenta', 'solar', 'violet', 'lime', 'crimson', 'ice']);
const MAX_SAVE_PARTS = 64;
const MAX_SAVED_PLAYERS = 500;
/** @type {Map<string, { name: string, save: any, updatedAt: number }>} */
const saves = new Map();
let saveWriteTimer = null;

// Leerer Name ergibt keinen Schlüssel (sonst würde jeder leere Name auf „astronaut“ zeigen).
function saveKey(rawName) {
  const s = String(rawName ?? '').replace(/[\u0000-\u001f\u007f<>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s ? s.normalize('NFKC').toLowerCase() : '';
}

function sanitizeSavedBlueprint(rawBp, fallbackName) {
  if (!rawBp || typeof rawBp !== 'object' || !Array.isArray(rawBp.parts)) return null;
  const parts = rawBp.parts.slice(0, MAX_SAVE_PARTS).filter((p) => p && BLOCK_TYPES.has(p.t)).map((p) => ({
    t: p.t,
    x: clamp(Math.round(finite(p.x)), -8, 8),
    y: clamp(Math.round(finite(p.y)), -3, 5),
    z: clamp(Math.round(finite(p.z)), -8, 8),
    r: ((Math.round(finite(p.r)) % 4) + 4) % 4,
  }));
  if (!parts.length) return null;
  // cleanName() liefert bei leerem Namen „Astronaut“ – der Ersatzname soll aber nur greifen,
  // wenn wirklich kein Name gesetzt wurde.
  const rawNm = typeof rawBp.name === 'string' ? rawBp.name.replace(/[\u0000-\u001f\u007f<>`]/g, '').replace(/\s+/g, ' ').trim() : '';
  return {
    name: (rawNm ? cleanName(rawNm) : '').slice(0, 18) || fallbackName,
    palette: PALETTE_TYPES.has(rawBp.palette) ? rawBp.palette : 'lime',
    parts,
  };
}

function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let size = 0;
  try { size = JSON.stringify(raw).length; } catch { return null; }
  if (size > 96 * 1024) return null;
  const out = {};
  const name = cleanName(raw.name).slice(0, 16);
  if (name) out.name = name;
  out.credits = clamp(Math.round(finite(raw.credits, 0)), 0, 999999);
  const arsenal = Array.isArray(raw.arsenal) ? raw.arsenal.filter((w) => typeof w === 'string' && WEAPON_TYPES.has(w)) : [];
  out.arsenal = [...new Set(['pulse', ...arsenal])].slice(0, 5);
  const owned = Array.isArray(raw.ownedShips) ? raw.ownedShips.filter((s) => typeof s === 'string' && SHIP_TYPES.has(s) && s !== 'custom') : [];
  out.ownedShips = [...new Set(['kaefer', ...owned])];
  out.customBuilt = !!raw.customBuilt;
  if (out.customBuilt && !out.ownedShips.includes('custom')) out.ownedShips.push('custom');
  out.activeShip = typeof raw.activeShip === 'string' && SHIP_TYPES.has(raw.activeShip) ? raw.activeShip : 'kaefer';
  if (out.activeShip === 'custom' && !out.customBuilt) out.activeShip = 'kaefer';
  if (out.activeShip !== 'custom' && !out.ownedShips.includes(out.activeShip)) out.activeShip = 'kaefer';
  out.discovered = Array.isArray(raw.discovered) ? [...new Set(['basis', ...raw.discovered.filter((w) => WORLD_IDS.includes(w))])] : ['basis'];
  const shipBp = sanitizeSavedBlueprint(raw.customBlueprint, 'Mein Wunderwerk');
  if (shipBp) out.customBlueprint = shipBp;
  const roverBp = sanitizeSavedBlueprint(raw.customRover, 'Mein Flitzer');
  if (roverBp) out.customRover = roverBp;
  out.customRoverBuilt = !!raw.customRoverBuilt && !!roverBp;
  out.missions = {};
  for (const wid of WORLD_IDS) {
    const wm = raw.missions && typeof raw.missions === 'object' ? raw.missions[wid] : null;
    const cleanWm = {};
    if (wm && typeof wm === 'object') {
      let count = 0;
      for (const [mid, st] of Object.entries(wm)) {
        if (count >= 16) break;
        // „__proto__“ & Co. würden beim Zuweisen das Prototyp-Objekt verbiegen statt einen Eintrag anzulegen.
        if (!/^[a-z0-9_]{1,24}$/i.test(mid) || /^(__proto__|constructor|prototype)$/i.test(mid) || !st || typeof st !== 'object') continue;
        cleanWm[mid] = { progress: clamp(Math.round(finite(st.progress, 0)), 0, 9999), done: !!st.done };
        count++;
      }
    }
    out.missions[wid] = cleanWm;
  }
  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  out.stats = {
    deaths: clamp(Math.round(finite(stats.deaths, 0)), 0, 999999),
    kills: clamp(Math.round(finite(stats.kills, 0)), 0, 999999),
  };
  return out;
}

function getStoredSave(rawName) {
  const entry = saves.get(saveKey(rawName));
  return entry ? { ...entry.save } : null;
}

function loadSavesFromDisk() {
  try {
    if (!fs.existsSync(SAVE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8'));
    for (const [key, entry] of Object.entries(raw || {})) {
      const k = saveKey(key);
      const clean = sanitizeSave(entry?.save);
      if (!k || !clean) continue;
      saves.set(k, { name: cleanName(entry.name || key), save: clean, updatedAt: finite(entry.updatedAt, Date.now()) });
    }
    console.log(`[saves] ${saves.size} Spielstände geladen (${SAVE_FILE})`);
  } catch (err) {
    console.warn('[saves] Spielstände konnten nicht geladen werden:', err.message);
  }
}

function persistSaves() {
  try {
    fs.mkdirSync(path.dirname(SAVE_FILE), { recursive: true });
    const tmp = `${SAVE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(saves), null, 1));
    fs.renameSync(tmp, SAVE_FILE);
  } catch (err) {
    console.warn('[saves] Spielstände konnten nicht gespeichert werden:', err.message);
  }
}

function schedulePersistSaves() {
  if (saveWriteTimer) return;
  saveWriteTimer = setTimeout(() => { saveWriteTimer = null; persistSaves(); }, 400);
}

function flushPendingSave() {
  if (!saveWriteTimer) return;
  clearTimeout(saveWriteTimer);
  saveWriteTimer = null;
  persistSaves();
}

loadSavesFromDisk();

function publicPlayer(p) {
  return {
    id: p.id, name: p.name, color: p.color, slot: p.slot, seed: p.seed, world: p.world,
    x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, mode: p.mode, ship: p.ship,
    hp: p.hp, maxHp: p.maxHp, dead: p.dead, kills: p.kills, deaths: p.deaths, weapon: p.weapon || 'pulse',
  };
}

function systemChat(text) {
  const msg = { id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, system: true, text, ts: Date.now() };
  pushChat(msg);
  io.emit('event', { type: 'chat', message: msg });
}

function pushChat(msg) {
  chatHistory.push(msg);
  if (chatHistory.length > 30) chatHistory.shift();
}

function broadcastEvent(evt) {
  io.emit('event', evt);
}

// ── Socket.IO ────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  let me = null;

  socket.on('join', (payload, ack) => {
    // Auch der Aufruf ohne payload (socket.emit('join', callback)) soll eine Antwort bekommen.
    const respond = typeof ack === 'function' ? ack : (typeof payload === 'function' ? payload : () => {});
    if (typeof payload === 'function') payload = {};
    try {
      if (me) {
        respond({
          ok: true, id: me.id, color: me.color, slot: me.slot, seed: me.seed, maxPlayers: MAX_PLAYERS, solo: me.solo,
          save: getStoredSave(me.name),
          players: [...players.values()].map(publicPlayer),
          enemies: [...enemies.values()].map(enemyWire),
          history: chatHistory.slice(-20), serverTime: Date.now(),
        });
        return;
      }
      if (players.size >= MAX_PLAYERS) {
        respond({ ok: false, reason: 'full', message: 'Die Crew ist voll (10/10). Bitte versuche es gleich noch einmal.' });
        return;
      }
      const name = cleanName(payload?.name);
      const usedSlots = new Set([...players.values()].map((p) => p.slot));
      let slot = 0;
      while (usedSlots.has(slot) && slot < COLORS.length) slot++;
      if (slot >= COLORS.length) slot = players.size % COLORS.length;
      const spawn = SPAWN_POINTS.basis;
      const p = {
        id: socket.id, connected: true, name, color: COLORS[slot], slot,
        seed: Math.floor(Math.random() * 1e9),
        world: 'basis', x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw, pitch: 0,
        mode: 'foot', ship: null, hp: 100, maxHp: 100, dead: false,
        protectedUntil: Date.now() + 3000, kills: 0, deaths: 0,
        joinedAt: Date.now(), lastChatAt: 0, lastHitAt: 0, lastEnemyHitAt: 0, lastHealAt: 0,
        lastTravelAt: 0, lastEmoteAt: 0, lastMissionAt: 0, respawnTimer: null,
        lastDamageAt: 0, emote: null, weapon: 'pulse', lastHazardAt: 0, lastEnemyShotAt: 0,
        solo: !!payload?.solo, paused: false, lastSaveAt: 0,
      };
      me = p;
      players.set(p.id, p);
      rescaleEnemies();
      socket.join('crew');
      respond({
        ok: true,
        id: p.id,
        color: p.color,
        slot: p.slot,
        seed: p.seed,
        maxPlayers: MAX_PLAYERS,
        solo: p.solo,
        save: getStoredSave(name),
        players: [...players.values()].map(publicPlayer),
        enemies: [...enemies.values()].map(enemyWire),
        history: chatHistory.slice(-20),
        serverTime: Date.now(),
      });
      systemChat(p.solo
        ? `🧑‍🚀 ${p.name} startet solo durch. (${players.size}/${MAX_PLAYERS})`
        : `👋 ${p.name} ist der Crew beigetreten. (${players.size}/${MAX_PLAYERS})`);
      broadcastEvent({ type: 'playerJoined', player: publicPlayer(p) });
      console.log(`[join] ${p.name} (${p.id})${p.solo ? ' [solo]' : ''} – ${players.size}/${MAX_PLAYERS}`);
    } catch (err) {
      console.error('[join error]', err);
      respond({ ok: false, reason: 'error', message: 'Beitritt fehlgeschlagen. Bitte erneut versuchen.' });
    }
  });

  socket.on('state', (msg) => {
    if (!me || me.dead || !msg || typeof msg !== 'object') return;
    // Welten wechseln nur über 'travel' oder den Respawn – nie über Client-Positionsmeldungen.
    // Im All fliegt das Schiff bis zum Wrap-Radius (2400 m) und ±750 m Höhe – diese Werte nicht auf Planeten-Maßstab stauchen.
    if (me.world === 'space') {
      me.x = clamp(finite(msg.x, me.x), -2600, 2600);
      me.y = clamp(finite(msg.y, me.y), -800, 800);
      me.z = clamp(finite(msg.z, me.z), -2600, 2600);
    } else {
      me.x = clamp(finite(msg.x, me.x), -400, 400);
      me.y = clamp(finite(msg.y, me.y), -50, 220);
      me.z = clamp(finite(msg.z, me.z), -400, 400);
    }
    me.yaw = finite(msg.yaw, me.yaw);
    me.pitch = finite(msg.pitch, me.pitch);
    me.mode = msg.mode === 'ship' ? 'ship' : msg.mode === 'rover' ? 'rover' : 'foot';
    me.weapon = WEAPON_TYPES.has(msg.weapon) ? msg.weapon : 'pulse';
    if ((me.mode === 'ship' || me.mode === 'rover') && msg.ship) {
      const cleaned = cleanShip(msg.ship);
      if (cleaned) me.ship = cleaned;
    } else if (me.mode === 'foot') {
      me.ship = null;
    }
  });

  // Pause-Flag: Sind alle Spieler in einem Menü, friert der Server die Simulation ein (Solo-Pause).
  socket.on('pause', (payload) => {
    if (!me) return;
    me.paused = !!payload?.paused;
  });

  socket.on('chat', (payload) => {
    if (!me) return;
    const now = Date.now();
    if (now - me.lastChatAt < 400) return;
    const text = cleanChat(payload?.text);
    if (!text) return;
    me.lastChatAt = now;
    const message = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
      from: { id: me.id, name: me.name, color: me.color, world: me.world },
      text, ts: now,
    };
    pushChat(message);
    io.emit('event', { type: 'chat', message });
  });

  socket.on('hit', (payload) => {
    if (!me || me.dead) return;
    const now = Date.now();
    if (now - me.lastHitAt < 70) return;
    const target = players.get(payload?.targetId);
    if (!target || target.dead || target.id === me.id || target.world !== me.world) return;
    // Der Weltraum ist eine private Flugebene (Spieler sehen sich dort nicht) – kein PvP im All.
    if (me.world === 'space') return;
    // Schutz nur, solange die Welt wirklich steht – in einer aktiven Crew schützt Pause nicht vor Treffern.
    if (target.paused && worldFrozen()) { socket.emit('event', { type: 'hitBlocked', targetId: target.id, name: target.name }); return; }
    if (Math.hypot(target.x - me.x, target.y - me.y, target.z - me.z) > 190) return;
    // Untergrenze 0: fehlender/ungültiger Schaden (NaN, 0) darf nicht als 1 Treffer zählen.
    const amount = clamp(Math.round(finite(payload?.damage, 0)), 0, 60);
    if (amount <= 0) return;
    if (now < target.protectedUntil) {
      socket.emit('event', { type: 'hitBlocked', targetId: target.id, name: target.name });
      return;
    }
    me.lastHitAt = now;
    target.hp = Math.max(0, target.hp - amount);
    target.lastDamageAt = now;
    const weapon = typeof payload?.weapon === 'string' ? payload.weapon.slice(0, 16) : 'pulse';
    broadcastEvent({
      type: 'damage', targetId: target.id, by: me.id, byName: me.name, amount, hp: target.hp,
      weapon, x: target.x, y: target.y, z: target.z, world: target.world, killed: target.hp <= 0,
    });
    if (target.hp <= 0) {
      target.dead = true;
      target.deaths++;
      me.kills++;
      target.respawnAt = now + 2000;
      target.mode = 'foot';
      const deathPos = { x: target.x, y: target.y, z: target.z, world: target.world };
      broadcastEvent({
        type: 'playerDied', id: target.id, by: me.id, byName: me.name, name: target.name,
        respawnAt: target.respawnAt, ...deathPos,
      });
      if (target.respawnTimer) clearTimeout(target.respawnTimer);
      target.respawnTimer = setTimeout(() => respawnPlayer(target), 2000);
    }
  });

  socket.on('hazard', (payload) => {
    if (!me || me.dead) return;
    const now = Date.now();
    if (now - me.lastHazardAt < 500) return;
    me.lastHazardAt = now;
    const amount = clamp(Math.round(finite(payload?.amount, 10)), 1, 25);
    const label = payload?.kind === 'lava' ? 'Lava' : 'Umgebung';
    me.hp = Math.max(0, me.hp - amount);
    me.lastDamageAt = now;
    broadcastEvent({
      type: 'damage', targetId: me.id, by: 'environment', byName: label, amount, hp: me.hp,
      weapon: 'hazard', x: me.x, y: me.y, z: me.z, world: me.world, killed: me.hp <= 0,
    });
    if (me.hp <= 0) {
      me.dead = true;
      me.deaths++;
      me.mode = 'foot';
      me.respawnAt = now + 2000;
      broadcastEvent({
        type: 'playerDied', id: me.id, by: 'environment', byName: label, name: me.name,
        respawnAt: me.respawnAt, x: me.x, y: me.y, z: me.z, world: me.world,
      });
      if (me.respawnTimer) clearTimeout(me.respawnTimer);
      me.respawnTimer = setTimeout(() => respawnPlayer(me), 2000);
    }
  });

  socket.on('heal', (payload) => {
    if (!me || me.dead) return;
    const now = Date.now();
    if (now - me.lastHealAt < 120) return;
    const target = players.get(payload?.targetId);
    if (!target || target.dead || target.world !== me.world) return;
    if (Math.hypot(target.x - me.x, target.y - me.y, target.z - me.z) > 12) return;
    const amount = clamp(Math.round(finite(payload?.amount, 0)), 0, 25);
    if (amount <= 0) return;
    me.lastHealAt = now;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    if (target.hp !== before) {
      broadcastEvent({ type: 'heal', targetId: target.id, by: me.id, byName: me.name, amount: target.hp - before, hp: target.hp });
    }
  });

  socket.on('enemyHit', (payload) => {
    if (!me || me.dead) return;
    const now = Date.now();
    const enemy = enemies.get(payload?.id);
    if (!enemy || !enemy.alive || enemy.world !== me.world) return;
    if (Math.hypot(enemy.x - me.x, enemy.y - me.y, enemy.z - me.z) > 280) return;
    if (now - me.lastEnemyHitAt < 30) return;
    const amount = clamp(Math.round(finite(payload?.damage, 0)), 0, 60);
    if (amount <= 0) return;
    me.lastEnemyHitAt = now;
    enemy.hp = Math.max(0, enemy.hp - amount);
    if (enemy.hp <= 0) {
      enemy.alive = false;
      const isBoss = enemy.group === 'boss';
      enemy.respawnAt = now + Math.round((isBoss ? 45000 : 28000) * crewScale());
      enemy.hp = 0;
      broadcastEvent({
        type: 'enemyKilled', enemyId: enemy.id, world: enemy.world, group: enemy.group, kind: enemy.kind,
        boss: isBoss, by: me.id, byName: me.name, name: enemy.name, x: enemy.x, y: enemy.y, z: enemy.z,
      });
      if (isBoss) systemChat(`💥 ${me.name} hat Lord Krawalls Flaggschiff besiegt! Die Galaxie jubelt.`);
    } else {
      broadcastEvent({ type: 'enemyDamage', enemyId: enemy.id, by: me.id, hp: enemy.hp, amount, x: enemy.x, y: enemy.y, z: enemy.z });
    }
  });

  socket.on('travel', (payload) => {
    if (!me || me.dead) return;
    const now = Date.now();
    if (now - me.lastTravelAt < 800) return;
    const world = payload?.world;
    // 'space' ist die Weltraum-Ebene des Clients (kein Eintrag in WORLD_IDS, aber als Reiseziel erlaubt).
    if ((!WORLD_IDS.includes(world) && world !== 'space') || world === me.world) return;
    me.lastTravelAt = now;
    me.world = world;
    me.lastEnemyShotAt = now;
    systemChat(world === 'space' ? `🚀 ${me.name} hebt ins All ab.` : `🚀 ${me.name} reist nach ${WORLD_NAMES[world]}.`);
  });

  socket.on('missionDone', (payload) => {
    if (!me) return;
    const now = Date.now();
    if (now - me.lastMissionAt < 250) return;
    const title = cleanChat(payload?.title).slice(0, 60);
    if (!title) return;
    me.lastMissionAt = now;
    systemChat(`🎉 ${me.name} hat die Mission „${title}“ abgeschlossen!`);
  });

  socket.on('emote', (payload) => {
    if (!me) return;
    const now = Date.now();
    if (now - me.lastEmoteAt < 250) return;
    me.lastEmoteAt = now;
    const kind = ['dance', 'spin', 'flex'].includes(payload?.kind) ? payload.kind : 'dance';
    me.emote = { kind, at: now + 2500 };
    broadcastEvent({ type: 'emote', id: me.id, kind, ts: now });
  });

  // Spielstände nach Spielername sichern (Laden passiert beim Join über das Ack).
  socket.on('save:store', (payload, ack) => {
    const respond = typeof ack === 'function' ? ack : (typeof payload === 'function' ? payload : () => {});
    if (typeof payload === 'function') payload = {};
    if (!me) { respond({ ok: false, reason: 'not_joined', message: 'Bitte erst beitreten.' }); return; }
    const key = saveKey(payload?.name);
    if (!key || key !== saveKey(me.name)) { respond({ ok: false, reason: 'name', message: 'Spielstand passt nicht zum Spielernamen.' }); return; }
    const now = Date.now();
    if (now - (me.lastSaveAt || 0) < 250) { respond({ ok: false, reason: 'throttled' }); return; }
    const clean = sanitizeSave(payload?.save);
    if (!clean) { respond({ ok: false, reason: 'invalid', message: 'Spielstand konnte nicht gelesen werden.' }); return; }
    if (!saves.has(key) && saves.size >= MAX_SAVED_PLAYERS) {
      respond({ ok: false, reason: 'full', message: 'Der Spielstand-Speicher ist voll. Bitte später erneut versuchen.' });
      return;
    }
    clean.name = me.name;
    me.lastSaveAt = now;
    saves.set(key, { name: me.name, save: clean, updatedAt: now });
    schedulePersistSaves();
    respond({ ok: true, updatedAt: now });
  });

  socket.on('ping-me', (_p, ack) => { if (typeof ack === 'function') ack(Date.now()); });

  socket.on('disconnect', () => {
    if (!me) return;
    const p = me;
    p.connected = false;
    if (p.respawnTimer) clearTimeout(p.respawnTimer);
    players.delete(p.id);
    rescaleEnemies();
    console.log(`[leave] ${p.name} (${p.id}) – ${players.size}/${MAX_PLAYERS}`);
    systemChat(`👋 ${p.name} hat die Basis verlassen. (${players.size}/${MAX_PLAYERS})`);
    broadcastEvent({ type: 'playerLeft', id: p.id, name: p.name });
    me = null;
  });
});

function respawnPlayer(p) {
  if (!p || !p.connected || !players.has(p.id)) return;
  const spawn = SPAWN_POINTS.basis;
  p.dead = false;
  p.hp = 100;
  p.maxHp = 100;
  p.world = 'basis';
  p.mode = 'foot';
  p.ship = null;
  p.lastEnemyShotAt = 0;
  p.paused = false;
  p.x = spawn.x; p.y = spawn.y; p.z = spawn.z; p.yaw = spawn.yaw; p.pitch = 0;
  p.protectedUntil = Date.now() + 3200;
  p.emote = null;
  broadcastEvent({
    type: 'playerRespawned', id: p.id, world: 'basis',
    x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw, hp: 100, protectedUntil: p.protectedUntil,
  });
  socketSafeEmit(p.id, 'youRespawned', { world: 'basis', spawn, protectedUntil: p.protectedUntil });
}

function socketSafeEmit(id, event, data) {
  const s = io.sockets.sockets.get(id);
  if (s) s.emit(event, data);
}

// ── Simulation tick ──────────────────────────────────────────────────────────
function updateEnemies(now) {
  for (const e of enemies.values()) {
    if (!e.alive) {
      if (now >= e.respawnAt) {
        e.alive = true;
        e.hp = e.maxHp;
        broadcastEvent({ type: 'enemyRespawned', enemyId: e.id, world: e.world });
      }
      continue;
    }
    const t = now / 1000;
    const angle = e.phase + t * e.speed;
    const x = e.cx + Math.cos(angle) * e.r;
    const z = e.cz + Math.sin(angle) * e.r;
    const y = e.cy + Math.sin(angle * 2 + e.phase) * 1.8;
    e.x = x; e.y = y; e.z = z;
  }
}

// Gegner greifen Spieler in Raumschiffen und Rovern aktiv an (Laser + Hüllenschaden).
function enemyAttacks(now) {
  const scale = crewScale();
  const cooldown = 3000 + Math.round((1 - scale) * 2500); // solo: ~4 s zwischen den Salven
  for (const p of players.values()) {
    if (p.dead || (p.mode !== 'ship' && p.mode !== 'rover')) continue;
    if (now < p.protectedUntil) continue;
    if (now - p.lastEnemyShotAt < cooldown) continue;
    let best = null, bestD = Infinity;
    for (const e of enemies.values()) {
      if (!e.alive || e.world !== p.world) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z);
      if (d < 196 && d < bestD) { best = e; bestD = d; }
    }
    if (!best || bestD < 10 || bestD > 190) continue;
    p.lastEnemyShotAt = now;
    const base = best.group === 'boss' ? 16 : best.group === 'raider' ? 8 : 7;
    const amount = clamp(Math.round((base + Math.random() * 6) * (0.58 + 0.42 * scale)), 3, 24);
    const fx = round(best.x + (Math.random() - 0.5) * 5, 2);
    const fy = round(best.y + (Math.random() - 0.5) * 3, 2);
    const fz = round(best.z + (Math.random() - 0.5) * 5, 2);
    const tx = round(p.x + (Math.random() - 0.5) * 4, 2);
    const ty = round(p.y + 0.4 + Math.random() * 1.6, 2);
    const tz = round(p.z + (Math.random() - 0.5) * 4, 2);
    broadcastEvent({
      type: 'enemyLaser', world: p.world, targetId: p.id, from: best.name, group: best.group,
      fx, fy, fz, tx, ty, tz, color: best.group === 'boss' ? 0xff3d81 : 0xff6a5a,
    });
    socketSafeEmit(p.id, 'event', {
      type: 'shipHit', targetId: p.id, amount, from: best.name, group: best.group, world: p.world,
    });
  }
}

function regeneratePlayers(now) {
  for (const p of players.values()) {
    if (p.dead) continue;
    if (p.hp < p.maxHp && now - p.lastDamageAt > 6500) {
      p.hp = Math.min(p.maxHp, p.hp + 4); // +4 HP alle 500 ms ≈ 8 HP/s nach 6,5 s ohne Schaden
    }
  }
  // Abgelaufene Emotes aufräumen
  for (const p of players.values()) {
    if (p.emote && now > p.emote.at) p.emote = null;
  }
}

function broadcastSnapshot() {
  if (!players.size) return;
  const enemyList = [];
  for (const e of enemies.values()) {
    const w = enemyWire(e);
    w.x = round(w.x, 2); w.y = round(w.y, 2); w.z = round(w.z, 2);
    enemyList.push(w);
  }
  io.emit('snapshot', {
    t: Date.now(),
    players: [...players.values()].map(makeState),
    enemies: enemyList,
  });
}

let lastRegenAt = 0;
setInterval(() => {
  const now = Date.now();
  // Solo-Pause: Ist der einzige Spieler (oder die ganze Crew) in einem Menü, steht die Welt still.
  if (!worldFrozen()) {
    updateEnemies(now);
    enemyAttacks(now);
    if (now - lastRegenAt > 500) {
      regeneratePlayers(now);
      lastRegenAt = now;
    }
  }
  broadcastSnapshot();
}, 80);

// ── HTTP ─────────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'kosmo-krach',
    players: players.size,
    maxPlayers: MAX_PLAYERS,
    enemies: enemies.size,
    uptime: Math.round(process.uptime()),
    time: Date.now(),
  });
});

app.get('/api/status', (_req, res) => {
  res.json({
    ok: true, players: players.size, maxPlayers: MAX_PLAYERS,
    names: [...players.values()].map((p) => p.name),
  });
});

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path.startsWith('/api/') || req.path === '/health') return next();
    // Fehlende Dateien (Assets, Bilder usw.) als 404 beantworten statt mit index.html.
    if (req.path.startsWith('/assets/') || /\.[a-zA-Z0-9]{1,8}$/.test(req.path)) {
      res.status(404).type('text/plain').send('Nicht gefunden');
      return;
    }
    res.sendFile(path.join(DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).send('KOSMO KRACH Server läuft. Für die Produktion bitte zuerst "npm run build" ausführen.');
  });
}

server.listen(PORT, HOST, () => {
  console.log(`\n🚀 KOSMO KRACH Server läuft auf http://${HOST}:${PORT}`);
  console.log(`   Max. Spieler: ${MAX_PLAYERS} · Welten: ${WORLD_IDS.length} · Gegner: ${enemies.size}`);
  if (!fs.existsSync(DIST)) console.log('   Hinweis: dist/ fehlt noch – im Dev-Modus Vite auf Port 5173 nutzen.');
});

function shutdown(signal) {
  console.log(`${signal} empfangen, Server wird beendet.`);
  flushPendingSave();
  io.close(() => server.close(() => process.exit(0)));
  setTimeout(() => process.exit(0), 2500);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
