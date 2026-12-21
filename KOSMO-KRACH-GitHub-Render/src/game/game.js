import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { hardenBloomPass } from './bloomGuard.js';

import {
  WORLDS, WORLD_IDS, WEAPONS, WEAPON_ORDER, MAX_ARSENAL, SAVE_KEY, SAVE_SYNC_KEY, START_CREDITS, PLAYER_COLORS, envFactors,
  SPACE_ESCAPE_Y, SPACE_FIELD_RADIUS, SPACE_WRAP_Y, SPACE_CAMERA_FAR,
} from './config.js';
import {
  DEFAULT_CUSTOM_BLUEPRINT, DEFAULT_ROVER_BLUEPRINT, SHIP_PRESETS, SHIP_PALETTES, GRID_BOUNDS, BLOCKS, getPreset,
  validateBlueprint, resolveShipLoadout, resolveRoverLoadout, compactBlueprint, shipLoadoutFromNetwork,
} from './shipData.js';
import { Character, createWeaponMesh } from './character.js';
import { createShipMesh, updateShipFlames } from './shipMesh.js';
import { buildWorld, applyWorldProgress } from './worldBuilder.js';
import { EnemyManager } from './enemyRenderer.js';
import { Effects, BoltPool } from './effects.js';
import { AudioSys } from './audio.js';
import { ShipBuilder } from './builder.js';
import { HangarPreview } from './hangar.js';
import { Net } from '../net.js';
import { UI, escapeHtml, fmtInt } from '../ui/ui.js';
import { MapPanel, HangarPanel, ArmoryPanel } from '../ui/panels.js';
import { clamp, damp, dampAngle } from './utils.js';

const DEG = Math.PI / 180;
const nextFrame = (ms = 40) => new Promise((res) => setTimeout(res, ms));

const DEATH_QUIPS = [
  'Dein Anzug riecht jetzt leicht nach gegrilltem Astronauten.',
  'Die Schwerkraft hat dieses Duell gewonnen. Revanche?',
  'Autopilot an: Ein neuer Körper wird bereits gedruckt.',
  'Sauerstoff: knapp. Würde: angekratzt. Laune: ungebrochen.',
  'Das war kosmisch! Zumindest aus der Ferne.',
  'Im Weltraum hört dich niemand schimpfen. Praktisch, oder?',
  'Der Mond hat kurz gewinkt. Dann war es dunkel.',
  'Notiz an dich selbst: Ausweichen ist auch eine Strategie.',
];
const DEATH_TITLES = ['Aua! Das war kosmisch.', 'Puff! Weggebeamtes Häufchen Elend.', 'Autsch! Neustart gefällig?', 'Boing! Schwerkraft: 1, du: 0.'];
const EMOTES = [
  { kind: 'dance', label: 'Tanzen' },
  { kind: 'spin', label: 'Freudentanz' },
  { kind: 'flex', label: 'Muskelprotz' },
];
const FUN_NAMES = ['Käpt\'n Keks', 'Major Möhre', 'Astro Anton', 'Luna Lolli', 'Boris Blubber', 'Fritte Fux', 'Nudel Nova', 'Kosmo Karla', 'Sir Schnuffel', 'Comet Cilly'];

function cleanName(raw) {
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f<>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

// Gibt Geometrien und Materialien eines ausrangierten Objekts frei. Texturen bleiben unangetastet,
// weil sie meist aus gecachten Canvas-Texturen stammen und anderswo weiterbenutzt werden.
function disposeObject3D(obj) {
  if (!obj) return;
  const mats = new Set();
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose?.();
    if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) mats.add(m);
  });
  for (const m of mats) m.dispose?.();
}

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.audio = new AudioSys();
    this.ui = new UI();
    this.net = new Net();
    // UI-Layout merken (Fokus-Modus, eingeklappte Panels)
    this.uiPrefs = { focus: false, chatCollapsed: false, missionCollapsed: false };
    try {
      const prefs = JSON.parse(localStorage.getItem('kosmo-krach-ui-v1') || '{}') || {};
      this.uiPrefs.focus = prefs.focus === true;
      this.uiPrefs.chatCollapsed = prefs.chatCollapsed === true;
      this.uiPrefs.missionCollapsed = prefs.missionCollapsed === true;
    } catch { /* ignore */ }
    this.focusMode = !!this.uiPrefs.focus;
    this.ui.applyLayoutPrefs(this.uiPrefs);

    this.t = 0;
    this.lastFrame = performance.now();
    this.raf = 0;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.keys = new Set();
    this._jumpPressed = false;
    this.firing = false;
    this.aiming = false;
    this._dragLook = false;
    this._mouseDown = false;
    this.chatFocused = false;
    this.locked = false;
    this.lockUnavailable = false;
    this._lockAttempts = 0;
    this._lockTimer = null;

    this.joined = false;
    this.state = 'start';
    this.modal = null;
    this.warping = false;
    this.resumeVisible = false;
    this.mode = 'foot';
    this.thirdPerson = false;
    this.ownChar = null;
    this.builderKind = 'ship';
    this.solo = false;
    this._pausedSent = false;
    this.roverPos = new THREE.Vector3();
    this.roverVel = new THREE.Vector3();
    this.roverYaw = 0;
    this.roverVy = 0;
    this.roverHull = 0;
    this.roverHullMax = 1;
    this.roverClearance = 1.1;
    this.roverBoost = 100;
    this.roverLoadout = null;
    this.roverMesh = null;
    this._roverPitch = 0;
    this._roverRoll = 0;
    this._roverLastHitAt = -999;
    this._shipLastHitAt = -999;
    this._roverDust = 0;
    this.shipBoostMax = 100;

    this.myId = null;
    this.myColor = PLAYER_COLORS[0];
    this.mySeed = 1;
    this.myName = '';
    this._online = 0;

    this.save = this.loadSave();
    this._saveRev = 0;
    this._savePending = false;
    this._leaving = false;
    this.activeWeapon = this.save.arsenal.includes('pulse') ? 'pulse' : this.save.arsenal[0];

    this.worldId = null;
    this.world = null;
    this.factors = envFactors(WORLDS.basis);
    this.remotes = new Map();
    this.enemyLabels = new Map();

    this.player = {
      pos: new THREE.Vector3(0, 0, 20.5), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
      grounded: true, jetFuel: 100, hp: 100, maxHp: 100, dead: false, emote: null,
      protectedUntil: 0, respawnAt: 0, kills: 0, deaths: 0, jumpAt: -10,
    };
    this.shipPos = new THREE.Vector3(21, 2.3, 12.5);
    this.shipVel = new THREE.Vector3();
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.shipRoll = 0;
    this.shipThrottle = 0;
    this.shipBoost = 100;
    this.shipBoostActive = false;
    this.shipHull = 0;
    this.shipHullMax = 1;
    this.shipClearance = 2;
    this._muzzleIdx = 0;

    this.fireCooldown = 0;
    this.viewKick = 0;
    this.shake = 0;
    this.damageFlash = 0;
    this.healFlash = 0;
    this.bobPhase = 0;
    this._onIce = false;
    this._inLava = false;
    this._hazardTimer = 0;
    this._shipMoved = false;
    this._spaceTransit = false;
    this.nearInteract = null;
    this._lastStateEmit = -10;
    this._boundWarnAt = -10;
    this._nextLightning = 5;
    this._emoteIdx = 0;

    this._fwd = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
    this._v6 = new THREE.Vector3();
    this._v7 = new THREE.Vector3();
    this._v8 = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();

    this._previewLoadout = null;
    this.hangarPreview = null;
    this._healthBusy = false;
  }

  // ─────────────────────────────────────────────────────────────
  // Save data
  // ─────────────────────────────────────────────────────────────
  loadSave() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { raw = {}; }
    return this.normalizeSave(raw);
  }

  normalizeSave(raw) {
    if (!raw || typeof raw !== 'object') raw = {};
    const base = {
      name: '', credits: START_CREDITS, arsenal: ['pulse'], activeShip: 'kaefer', ownedShips: ['kaefer'],
      discovered: ['basis'], customBlueprint: deepClone(DEFAULT_CUSTOM_BLUEPRINT), customBuilt: false,
      customRover: deepClone(DEFAULT_ROVER_BLUEPRINT), customRoverBuilt: false,
      missions: {}, stats: { deaths: 0, kills: 0 },
    };
    if (raw.stats && typeof raw.stats === 'object') {
      base.stats.deaths = Math.max(0, Math.round(Number(raw.stats.deaths) || 0));
      base.stats.kills = Math.max(0, Math.round(Number(raw.stats.kills) || 0));
    }
    if (typeof raw.name === 'string') base.name = cleanName(raw.name);
    if (Number.isFinite(raw.credits)) base.credits = Math.max(0, Math.min(999999, Math.round(raw.credits)));
    if (Array.isArray(raw.arsenal)) base.arsenal = [...new Set(['pulse', ...raw.arsenal.filter((w) => WEAPON_ORDER.includes(w))])].slice(0, MAX_ARSENAL);
    const validShipIds = new Set([...SHIP_PRESETS.map((s) => s.id), 'custom']);
    if (Array.isArray(raw.ownedShips)) base.ownedShips = [...new Set(['kaefer', ...raw.ownedShips.filter((s) => SHIP_PRESETS.some((p) => p.id === s))])];
    if (raw.customBuilt && base.ownedShips.includes('custom') === false) base.ownedShips.push('custom');
    if (validShipIds.has(raw.activeShip)) {
      if (raw.activeShip === 'custom' && !raw.customBuilt) base.activeShip = 'kaefer';
      else if (raw.activeShip !== 'custom' && !base.ownedShips.includes(raw.activeShip)) base.activeShip = 'kaefer';
      else base.activeShip = raw.activeShip;
    }
    if (Array.isArray(raw.discovered)) base.discovered = [...new Set(['basis', ...raw.discovered.filter((w) => WORLD_IDS.includes(w))])];
    const cleanSavedBp = (rawBp, fallback, kind) => {
      if (!rawBp || !Array.isArray(rawBp.parts) || !rawBp.parts.length) return null;
      const bp = {
        name: (cleanName(rawBp.name) || fallback.name).slice(0, 18),
        palette: SHIP_PALETTES[rawBp.palette] ? rawBp.palette : fallback.palette,
        parts: rawBp.parts
          .filter((p) => p && typeof p.t === 'string' && BLOCKS[p.t])
          .slice(0, GRID_BOUNDS.maxParts)
          .map((p) => ({ t: p.t, x: p.x | 0, y: p.y | 0, z: p.z | 0, r: ((p.r | 0) % 4 + 4) % 4 })),
      };
      return validateBlueprint(bp, kind).valid ? bp : null;
    };
    if (raw.customBuilt) {
      const shipBp = cleanSavedBp(raw.customBlueprint, DEFAULT_CUSTOM_BLUEPRINT, 'ship');
      if (shipBp) { base.customBlueprint = shipBp; base.customBuilt = true; }
    }
    if (raw.customRoverBuilt) {
      const roverBp = cleanSavedBp(raw.customRover, DEFAULT_ROVER_BLUEPRINT, 'rover');
      if (roverBp) { base.customRover = roverBp; base.customRoverBuilt = true; }
    }
    for (const wid of WORLD_IDS) {
      const wm = raw.missions?.[wid] || {};
      base.missions[wid] = {};
      for (const m of WORLDS[wid].missions) {
        const st = wm[m.id] || {};
        const done = !!st.done;
        const progress = done ? m.goal : clamp(Math.round(Number(st.progress) || 0), 0, m.goal);
        base.missions[wid][m.id] = { progress, done };
      }
    }
    return base;
  }

  writeSave() {
    this._saveRev++;
    this._writeLocalSave();
    this._setSyncPending(true);
    this._scheduleServerSave();
  }

  _writeLocalSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* storage may be unavailable */ }
  }

  // Merkt sich lokal, ob der Stand noch nicht auf dem Server angekommen ist.
  // Dann gewinnt beim nächsten Beitritt der lokale Stand (z. B. nach Tab-Schluss vor dem Upload).
  _setSyncPending(pending, name = this.myName || this.save.name) {
    this._savePending = !!pending;
    try {
      if (pending) localStorage.setItem(SAVE_SYNC_KEY, JSON.stringify({ name: cleanName(name).toLowerCase(), pending: true }));
      else localStorage.removeItem(SAVE_SYNC_KEY);
    } catch { /* ignore */ }
  }

  _hasPendingLocalSave(name) {
    try {
      const meta = JSON.parse(localStorage.getItem(SAVE_SYNC_KEY) || 'null');
      return !!(meta && meta.pending && meta.name && meta.name === cleanName(name).toLowerCase());
    } catch { return false; }
  }

  // Spielstand zusätzlich unter dem Spielernamen auf dem Server sichern (entprellt).
  _scheduleServerSave() {
    if (!this.joined || !this.myName || !this.net.connected) return;
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => { this._saveTimer = null; this._pushServerSave(); }, 900);
  }

  async _pushServerSave({ retry = true } = {}) {
    if (!this.joined || !this.myName || !this.net.connected) return null;
    const rev = this._saveRev;
    let res = null;
    try { res = await this.net.storeSave(this.myName, this.save); } catch { res = null; }
    if (res?.reason === 'throttled' && retry) {
      await new Promise((r) => setTimeout(r, 320));
      if (this.joined && this.myName && this.net.connected) return this._pushServerSave({ retry: false });
      return res;
    }
    if (res?.ok && rev === this._saveRev) this._setSyncPending(false);
    return res;
  }

  // Beim Beitritt: Serverstand zum eingegebenen Namen laden oder lokalen Stand übernehmen.
  _applyJoinSave(name, serverSave) {
    const keyOf = (s) => cleanName(s).toLowerCase();
    const wanted = keyOf(name);
    const localMatch = !!wanted && keyOf(this.save.name) === wanted;
    const localPending = localMatch && this._hasPendingLocalSave(name);
    if (serverSave && typeof serverSave === 'object' && !localPending) {
      const loaded = this.normalizeSave(serverSave);
      loaded.name = name;
      this.save = loaded;
      this.activeWeapon = loaded.arsenal.includes('pulse') ? 'pulse' : loaded.arsenal[0];
      this._saveRev++;
      this._writeLocalSave();
      this._setSyncPending(false, name);
      return { loaded: true, seed: false };
    }
    if (localMatch) {
      // Lokaler Stand gehört zum Namen: übernehmen (auch gegen einen älteren Serverstand) und hochladen.
      this.save.name = name;
    } else {
      // Der lokale Stand gehört zu einem anderen Namen oder ist leer → für diesen Namen frisch starten.
      this.save = this.normalizeSave({ name });
      this.activeWeapon = this.save.arsenal.includes('pulse') ? 'pulse' : this.save.arsenal[0];
    }
    this._saveRev++;
    this._writeLocalSave();
    this._setSyncPending(true, name);
    return { loaded: false, seed: true };
  }

  currentShipName() {
    if (this.save.activeShip === 'custom') return this.save.customBlueprint?.name || 'Eigenbau';
    return getPreset(this.save.activeShip).name;
  }

  currentRoverName() {
    return this.save.customRover?.name || 'Eigenbau-Fahrzeug';
  }

  // ─────────────────────────────────────────────────────────────
  // Boot
  // ─────────────────────────────────────────────────────────────
  boot() {
    this._initThree();
    this._initBuilderAndPanels();
    this._bindNet();
    this._bindUi();
    this._bindInput();
    this._bindPointer();
    this._onResize();
    window.addEventListener('resize', () => this._onResize());
    // Beim Verlassen/Verbergen der Seite den letzten Stand sofort hochladen.
    const flushOnHide = () => {
      if (!this.joined || !this.myName) return;
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
      this._pushServerSave();
    };
    window.addEventListener('pagehide', flushOnHide);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushOnHide(); });

    const nameInput = document.getElementById('name-input');
    if (nameInput) {
      const remembered = this.save.name;
      nameInput.value = remembered || FUN_NAMES[Math.floor(Math.random() * FUN_NAMES.length)];
    }
    this.pollHealth();
    setInterval(() => this.pollHealth(), 5000);
  }

  async pollHealth() {
    if (this._healthBusy || this.joined) return;
    this._healthBusy = true;
    const el = document.getElementById('start-player-count');
    try {
      const r = await fetch('/health', { cache: 'no-store' });
      if (!r.ok) throw new Error('bad status');
      const d = await r.json();
      if (el) el.textContent = `${d.players}/${d.maxPlayers} online`;
      this._serverOk = true;
    } catch {
      if (el) el.textContent = 'Server nicht erreichbar';
      this._serverOk = false;
    } finally { this._healthBusy = false; }
  }

  _initThree() {
    const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    const pr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(pr);
    renderer.setSize(this.width, this.height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;
    this.pixelRatio = pr;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a14);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(72, this.width / this.height, 0.06, 1000);
    camera.rotation.order = 'YXZ';
    this.camera = camera;
    scene.add(camera);

    // First-person view model (visible only on foot)
    this.viewHolder = new THREE.Group();
    this.viewHolder.visible = false;
    camera.add(this.viewHolder);
    this._setViewModel(this.activeWeapon);

    // Post-processing mit 4×-MSAA-Renderziel: weiche, glatte Kanten an Planeten, Ringen und Schiff
    // (kein Treppenstufen-Flimmern aus der Entfernung).
    const msaaTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, msaaTarget);
    composer.setPixelRatio(pr);
    composer.setSize(this.width, this.height);
    composer.addPass(new RenderPass(scene, camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.46, 0.55, 0.78);
    // NaN-/Inf-Schutz: verhindert, dass ein fehlerhaftes Pixel im Bloom zu einem schwarzen Rechteck wird.
    hardenBloomPass(this.bloomPass);
    composer.addPass(this.bloomPass);
    composer.addPass(new OutputPass());
    this.composer = composer;

    this.effects = new Effects(scene);
    this.bolts = new BoltPool(scene);
    this.enemies = new EnemyManager(scene);

    // Own ship (persists across worlds)
    this.shipGroup = new THREE.Group();
    this.shipGroup.name = 'own-ship';
    this.shipGroup.visible = false;
    scene.add(this.shipGroup);
    this.shipMesh = null;
    this.shipLoadout = null;
    this.shipStats = null;
    this.rebuildOwnShip();

    // Own rover (visible once a vehicle blueprint has been built)
    this.roverGroup = new THREE.Group();
    this.roverGroup.name = 'own-rover';
    this.roverGroup.visible = false;
    scene.add(this.roverGroup);
    this.roverMesh = null;
    this.roverLoadout = null;
    this.roverHull = 0;
    this.roverHullMax = 1;
  }

  _setViewModel(id) {
    // Alte Viewmodel-Waffe freigeben: jeder Wechsel erzeugt neue Geometrien und Materialien.
    while (this.viewHolder.children.length) {
      const old = this.viewHolder.children[0];
      this.viewHolder.remove(old);
      disposeObject3D(old);
    }
    const mesh = createWeaponMesh(id);
    mesh.scale.setScalar(0.5);
    mesh.position.set(0.44, -0.4, -0.9);
    mesh.rotation.set(0.06, -0.12, 0.02);
    // Die Waffe in der Hand liegt im selben Licht wie die Welt. Damit sie nicht
    // im Bloom ausbrennt, werden ihre Materialien für das Viewmodel abgedunkelt.
    mesh.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      o.castShadow = false; o.frustumCulled = false;
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mat.color) {
          mat.color.multiplyScalar(0.55);
          if (!mat.isMeshBasicMaterial) {
            if (mat.roughness !== undefined) mat.roughness = Math.min(1, mat.roughness + 0.15);
            if (mat.envMapIntensity !== undefined) mat.envMapIntensity = 0.5;
          }
        }
        if (mat.emissive && mat.emissiveIntensity) mat.emissiveIntensity *= 0.5;
      }
    });
    this.viewHolder.add(mesh);
    this.viewModel = mesh;
  }

  _initBuilderAndPanels() {
    this.builder = new ShipBuilder({
      mount: document.getElementById('builder-body'),
      audio: this.audio,
      onSave: (bp, kind) => this.onBuilderSave(bp, kind),
    });
    this.mapPanel = new MapPanel({
      mount: document.getElementById('map-body'),
      getSave: () => this.save,
      getCurrentWorld: () => this.worldId,
      getMode: () => this.mode,
      getShipName: () => this.currentShipName(),
      onTravel: (worldId) => this.travelTo(worldId),
      onTeleport: (worldId) => this.teleportTo(worldId),
      audio: this.audio,
    });
    this.armoryPanel = new ArmoryPanel({
      mount: document.getElementById('armory-body'),
      getSave: () => this.save,
      getActive: () => this.activeWeapon,
      onSelect: (id) => { this.selectWeapon(id, true); },
      onToggle: (id) => this.toggleArsenalWeapon(id),
      audio: this.audio,
    });
    this.hangarPanel = new HangarPanel({
      mount: document.getElementById('hangar-body'),
      getSave: () => this.save,
      onSelect: (id) => this.equipShip(id),
      onBuy: (id) => this.buyShip(id),
      onOpenBuilder: () => { this.closeModal(true); this.openModal('builder'); },
      onClose: () => this.closeModal(),
      onPreview: (loadout) => {
        this._previewLoadout = loadout;
        if (this.hangarPreview) this.hangarPreview.setShip(loadout);
      },
      audio: this.audio,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // Networking
  // ─────────────────────────────────────────────────────────────
  _bindNet() {
    this.net.on('snapshot', (snap) => this._onSnapshot(snap));
    this.net.on('event', (evt) => this._onEvent(evt));
    this.net.on('youRespawned', (data) => this._onRespawn(data));
    this.net.on('connect', ({ reconnected }) => {
      if (reconnected && this.joined) this._rejoin();
    });
    this.net.on('disconnect', () => {
      if (this.joined) this.ui.toast('Verbindung zum Server verloren – versuche Neuverbindung …', 'warn', '📡');
    });
  }

  async _rejoin() {
    if (!this.joined) return;
    try {
      const res = await this.net.join(this.myName, { solo: this.solo });
      if (res?.ok) {
        this.myId = res.id;
        this._pausedSent = false;
        if (res.color) this.myColor = res.color;
        this.enemies.applySnapshot(res.enemies || []);
        this._scheduleServerSave();
        this.ui.toast('Verbindung wiederhergestellt!', 'success', '📡');
      }
    } catch { /* next reconnect will retry */ }
  }

  _onSnapshot(snap) {
    if (!this.joined || !snap) return;
    if (Array.isArray(snap.enemies)) this.enemies.applySnapshot(snap.enemies);
    const list = Array.isArray(snap.players) ? snap.players : [];
    this._syncRemotes(list);
    const online = list.length;
    if (online !== this._online) { this._online = online; this.ui.setOnline(online, 10); }
    const me = list.find((p) => p.id === this.myId);
    if (me && !this.player.dead) {
      this.player.hp = me.hp;
      this.player.maxHp = me.maxHp;
      if (me.protectedUntil) this.player.protectedUntil = me.protectedUntil;
      this.player.kills = me.kills || this.player.kills;
      this.player.deaths = me.deaths || 0;
    }
  }

  _emitState() {
    if (!this.joined || this.state !== 'playing' || !this.worldId) return;
    const inShip = this.mode === 'ship';
    const inRover = this.mode === 'rover';
    const pos = inRover ? this._v1.set(this.roverPos.x, this.roverPos.y + this.roverClearance, this.roverPos.z) : inShip ? this.shipPos : this.player.pos;
    const yaw = inRover ? this.roverYaw : inShip ? this.shipYaw : this.player.yaw;
    const pitch = inRover ? 0 : inShip ? this.shipPitch : this.player.pitch;
    const ship = inShip
      ? { type: this.save.activeShip === 'custom' ? 'custom' : this.save.activeShip, palette: this.shipLoadout?.palette, bp: compactBlueprint(this.shipLoadout) }
      : inRover
        ? { type: 'custom', palette: this.roverLoadout?.palette, bp: compactBlueprint(this.roverLoadout), rover: true }
        : null;
    this.net.emit('state', { world: this.worldId, x: pos.x, y: pos.y, z: pos.z, yaw, pitch, mode: this.mode, weapon: this.activeWeapon, ship });
  }

  _onEvent(evt) {
    if (!this.joined || !evt) return;
    switch (evt.type) {
      case 'chat': {
        const m = evt.message;
        this.ui.pushChat(m, this.myId);
        if (m && !m.system && m.from?.id !== this.myId) this.audio.chat();
        break;
      }
      case 'playerJoined': break;
      case 'playerLeft': this._removeRemote(evt.id); break;
      case 'emote': if (evt.id === this.myId) this.audio.emote(); break;
      case 'damage': {
        if (evt.targetId === this.myId) {
          this.player.hp = evt.hp;
          this.damageFlash = 1;
          this.shake = Math.min(1, this.shake + 0.4);
          this.audio.damage();
        } else if (evt.by === this.myId) {
          this.ui.hitmarker(evt.killed ? 'kill' : '');
        }
        break;
      }
      case 'hitBlocked':
        this.ui.toast(`<b>${escapeHtml(evt.name || 'Dein Ziel')}</b> ist gerade vom Basisschild geschützt.`, 'warn', '🛡');
        break;
      case 'heal': {
        if (evt.targetId === this.myId) {
          this.player.hp = evt.hp;
          this.healFlash = 1;
        }
        break;
      }
      case 'playerDied': this._onPlayerDied(evt); break;
      case 'playerRespawned': {
        const r = this.remotes.get(evt.id);
        if (r) {
          r.dead = false; r.world = 'basis'; r.mode = 'foot';
          r.target.set(evt.x, evt.y, evt.z); r.pos.set(evt.x, evt.y, evt.z);
        }
        break;
      }
      case 'enemyDamage': {
        this.enemies.flash(evt.enemyId);
        if (evt.by !== this.myId && evt.world === this.worldId && this.world) {
          this.effects.burst(new THREE.Vector3(evt.x, evt.y, evt.z), 0xffd27a, { count: 4, speed: 9, life: 0.3, size: 0.8 });
        }
        break;
      }
      case 'enemyKilled': this._onEnemyKilled(evt); break;
      case 'enemyRespawned': break;
      case 'enemyLaser': {
        if (evt.world !== this.worldId) break;
        const from = new THREE.Vector3(evt.fx, evt.fy, evt.fz);
        const to = new THREE.Vector3(evt.tx, evt.ty, evt.tz);
        const dir = to.clone().sub(from);
        const len = dir.length();
        if (len > 0.6) {
          dir.multiplyScalar(1 / len);
          this.bolts.spawn({ pos: from, dir, speed: 170, life: Math.min(1.3, Math.max(0.12, len / 170)), color: evt.color || 0xff6a5a, length: 2.8, thickness: 0.95, kind: 'enemy' });
          this.effects.flash(from, evt.color || 0xff7a6a, 1.8, 0.09);
        }
        break;
      }
      case 'shipHit': this._onShipHit(evt); break;
      default: break;
    }
  }

  _onShipHit(evt) {
    if (evt.targetId !== this.myId || (this.mode !== 'ship' && this.mode !== 'rover') || this.state !== 'playing') return;
    // Verspäteter Treffer aus der alten Welt: wer schon im All ist, wird dort nicht mehr beschossen.
    if (evt.world && evt.world !== this.worldId) return;
    const isRover = this.mode === 'rover';
    const stats = isRover ? this.roverLoadout?.stats : this.shipStats;
    if (!stats) return;
    let dmg = Math.max(1, Math.round(evt.amount || 6));
    let absorbed = false;
    const shield = stats.shield || 0;
    if (shield > 0 && Math.random() * 100 < shield) {
      dmg = Math.max(1, Math.round(dmg * 0.25));
      absorbed = true;
    }
    const pos = isRover ? this._v1.set(this.roverPos.x, this.roverPos.y + this.roverClearance, this.roverPos.z) : this._v1.copy(this.shipPos);
    this.shake = Math.min(1, this.shake + (absorbed ? 0.18 : 0.4));
    this.damageFlash = Math.max(this.damageFlash, absorbed ? 0.22 : 0.5);
    this.audio.ensure(); this.audio.damage();
    this.effects.burst(pos, absorbed ? 0x6fe8ff : 0xffb347, { count: absorbed ? 10 : 14, speed: 8, life: 0.5, size: 1.0 });
    if (absorbed) this.effects.ring(pos, 0x6fe8ff, 1.2, 5.5, 0.35);
    if (isRover) {
      this._roverLastHitAt = this.t;
      if (this.roverHull - dmg <= 1) {
        this.roverHull = Math.round(this.roverHullMax * 0.3);
        this.effects.explosion(pos, 0xff8a3d);
        this.ui.toast(`<b>${escapeHtml(evt.from || 'Gegner')}</b> hat deinen Rover schwer getroffen! Notfall-Reparatur auf 30 % – der Schweißbrenner hilft.`, 'warn', '🛞');
      } else {
        this.roverHull -= dmg;
        this.ui.toast(`${absorbed ? '🛡 Schild fängt ab! ' : ''}<b>${escapeHtml(evt.from || 'Gegner')}</b> beschießt deinen Rover · Hülle −${dmg}`, absorbed ? 'info' : 'warn', '💥');
      }
    } else {
      this._shipLastHitAt = this.t;
      if (this.shipHull - dmg <= 1) {
        this.shipHull = Math.max(1, Math.round(this.shipHullMax * 0.3));
        this.effects.explosion(pos, 0xff8a3d);
        this.ui.toast(`<b>${escapeHtml(evt.from || 'Gegner')}</b> hat dein Schiff schwer getroffen! Notfall-Schweißung auf 30 % – lande oder wehr dich!`, 'warn', '🛠');
      } else {
        this.shipHull -= dmg;
        this.ui.toast(`${absorbed ? '🛡 Schild fängt ab! ' : ''}<b>${escapeHtml(evt.from || 'Gegner')}</b> greift dein Schiff an · Hülle −${dmg}`, absorbed ? 'info' : 'warn', '💥');
      }
    }
  }

  _onPlayerDied(evt) {
    const target = this.remotes.get(evt.id);
    if (target) { target.dead = true; target.target.set(evt.x, evt.y, evt.z); target.pos.set(evt.x, evt.y, evt.z); }
    if (evt.by === this.myId) {
      this.ui.killfeed(`<span class="kf-ico">⚔</span><b>Du</b> hast <b>${escapeHtml(evt.name)}</b> ausgeschaltet`, 'self');
      this.player.kills++;
    } else if (evt.id === this.myId) {
      this.ui.killfeed(`<span class="kf-ico">💥</span><b>${escapeHtml(evt.byName || 'Jemand')}</b> hat dich erwischt`, 'self');
      this._enterDeath(evt);
    } else {
      this.ui.killfeed(`<span class="kf-ico">⚔</span><b>${escapeHtml(evt.byName || 'Jemand')}</b> ✦ <b>${escapeHtml(evt.name)}</b>`);
    }
  }

  _enterDeath(evt) {
    if (this.state === 'dead') return;
    this.state = 'dead';
    // Offene Menüs/Chat-Fokus schließen, damit Todesbildschirm und Respawn nicht dahinter hängen bleiben.
    if (this.modal) this.closeModal(true);
    if (this.resumeVisible) { this.resumeVisible = false; this.ui.setResume(false); }
    if (this.chatFocused) {
      this.chatFocused = false;
      document.getElementById('chat-input')?.blur();
      document.getElementById('chat-panel')?.classList.remove('focused');
    }
    const p = this.player;
    p.dead = true;
    p.hp = 0;
    p.vel.set(0, 0, 0);
    p.emote = null;
    p.respawnAt = Math.max(Date.now() + 200, evt.respawnAt || Date.now() + 2000);
    this.save.stats.deaths = (this.save.stats.deaths || 0) + 1;
    this.writeSave();
    this.firing = false; this.aiming = false; this.keys.clear();
    this._inLava = false; this._onIce = false;
    this.audio.setJet(false, 0);
    this.audio.death();
    this.ui.hideInteract();
    this.viewHolder.visible = false;
    const title = DEATH_TITLES[Math.floor(Math.random() * DEATH_TITLES.length)];
    const quip = DEATH_QUIPS[Math.floor(Math.random() * DEATH_QUIPS.length)];
    this.ui.showDeath(title, quip);
    this.ui.updateDeath(2, 1);
    this.damageFlash = 1;
  }

  async _onRespawn(data) {
    if (!this.joined) return;
    this.ui.hideDeath();
    // Falls beim Tod noch ein Menü, die Pause, der Chat oder ein Warp offen war: jetzt sauber aufräumen.
    if (this.modal) this.closeModal(true);
    if (this.warping) { this.warping = false; this.ui.setWarp(false); }
    if (this.resumeVisible) { this.resumeVisible = false; this.ui.setResume(false); }
    if (this.chatFocused) {
      this.chatFocused = false;
      document.getElementById('chat-input')?.blur();
      document.getElementById('chat-panel')?.classList.remove('focused');
    }
    const p = this.player;
    p.dead = false; p.hp = 100; p.maxHp = 100; p.jetFuel = 100; p.vel.set(0, 0, 0); p.emote = null;
    p.protectedUntil = data?.protectedUntil || Date.now() + 3000;
    this.mode = 'foot';
    this.shipBoost = 100; this.shipThrottle = 0; this.shipBoostActive = false;
    this._spaceTransit = false;
    this.damageFlash = 0; this.fireCooldown = 0;
    this.state = 'playing';
    try {
      await this.loadWorld('basis', { showLoading: false });
    } catch (err) {
      // Ein fehlgeschlagener Aufbau der Basis darf den Respawn nicht als unbehandelten Fehler abbrechen.
      console.error('[respawn]', err);
      try {
        await this.loadWorld('basis', { showLoading: false });
      } catch (err2) {
        console.error('[respawn]', err2);
        this.ui.toast('Respawn fehlgeschlagen – bitte versuche es erneut.', 'error', '⚠');
        this.showResume();
        return;
      }
    }
    this.ui.toast('Respawn in der Aurora-Hauptbasis – du bist kurz geschützt!', 'success', '🛡');
    if (!this.locked && !this.lockUnavailable) {
      if (this._lockAttempts > 0) this.showResume(); else this.requestLock();
    }
  }

  _onEnemyKilled(evt) {
    const pos = new THREE.Vector3(evt.x, evt.y, evt.z);
    if (evt.world === this.worldId) {
      this.enemies.flash(evt.enemyId);
      this.effects.explosion(pos, evt.boss ? 0xff3d81 : 0xffb347, { big: !!evt.boss });
      this.audio.explosion(!!evt.boss);
      this.shake = Math.min(1, this.shake + (evt.boss ? 0.8 : 0.25));
    }
    const mine = evt.by === this.myId;
    const who = mine ? '<b>Du</b>' : `<b>${escapeHtml(evt.byName || 'Jemand')}</b>`;
    this.ui.killfeed(`<span class="kf-ico">💥</span>${who} ${mine ? 'hast' : 'hat'} <b>${escapeHtml(evt.name)}</b> abgeschossen${evt.boss ? ' 👑' : ''}`, evt.boss ? 'boss' : mine ? 'self' : '');
    if (evt.by === this.myId) {
      this.player.kills++;
      const world = WORLDS[evt.world];
      for (const m of world?.missions || []) {
        if (m.type === 'enemy' && m.enemyGroup === evt.group) this.progressMission(evt.world, m.id, 1);
      }
      if (evt.boss) this.ui.toast('👑 <b>Lord Krawalls Flaggschiff</b> besiegt! Die Galaxie jubelt!', 'reward', '👑');
    }
  }

  // ── Remote players ────────────────────────────────────────
  _syncRemotes(list) {
    const seen = new Set();
    for (const s of list) {
      if (s.id === this.myId) continue;
      seen.add(s.id);
      let r = this.remotes.get(s.id);
      if (!r) r = this._createRemote(s);
      r.world = s.world; r.mode = s.mode; r.dead = !!s.dead;
      r.target.set(s.x, s.y, s.z);
      r.targetYaw = s.yaw || 0;
      r.targetPitch = s.pitch || 0;
      r.emote = s.emote || null;
      r.hp = s.hp; r.maxHp = s.maxHp;
      const weapon = WEAPONS[s.weapon] ? s.weapon : 'pulse';
      if (weapon !== r.weapon) { r.weapon = weapon; r.char.setWeapon(weapon); }
      if ((s.mode === 'ship' || s.mode === 'rover') && s.ship) {
        const key = s.ship.type === 'custom' ? `c:${s.ship.rover ? 'r' : 's'}:${s.ship.palette || ''}:${JSON.stringify(s.ship.bp)}` : `${s.ship.type}:${s.ship.palette}`;
        if (r.shipKey !== key) this._buildRemoteShip(r, s.ship, key);
      }
      r.lastSeen = performance.now();
    }
    for (const id of [...this.remotes.keys()]) {
      if (!seen.has(id)) this._removeRemote(id);
    }
  }

  _createRemote(s) {
    const char = new Character({ color: s.color || '#35d6ff', seed: s.seed || 1, name: s.name || 'Astronaut', showTag: true, weapon: WEAPONS[s.weapon] ? s.weapon : 'pulse' });
    char.root.position.set(s.x, s.y, s.z);
    char.root.visible = false;
    this.scene.add(char.root);
    const r = {
      id: s.id, name: s.name || 'Astronaut', char, shipMesh: null, shipKey: null,
      pos: new THREE.Vector3(s.x, s.y, s.z), target: new THREE.Vector3(s.x, s.y, s.z), prevPos: new THREE.Vector3(s.x, s.y, s.z),
      yaw: s.yaw || 0, targetYaw: s.yaw || 0, pitch: 0, targetPitch: 0, world: s.world, mode: s.mode, dead: !!s.dead,
      weapon: WEAPONS[s.weapon] ? s.weapon : 'pulse', emote: null, hp: s.hp, maxHp: s.maxHp, lastSeen: performance.now(), phase: Math.random() * 10,
    };
    this.remotes.set(s.id, r);
    return r;
  }

  _buildRemoteShip(r, shipData, key) {
    if (r.shipMesh) { this.scene.remove(r.shipMesh); r.shipMesh.visible = false; r.shipMesh = null; }
    r.shipKey = key;
    try {
      const loadout = shipLoadoutFromNetwork(shipData.type, shipData.bp, !!shipData.rover);
      const mesh = createShipMesh(loadout, { scale: 1.25, withFlames: true });
      mesh.visible = false;
      this.scene.add(mesh);
      r.shipMesh = mesh;
    } catch (err) {
      console.warn('[remote ship]', err);
    }
  }

  _removeRemote(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.scene.remove(r.char.root);
    r.char.dispose?.();
    if (r.shipMesh) this.scene.remove(r.shipMesh);
    this.remotes.delete(id);
  }

  _clearRemotes() {
    for (const id of [...this.remotes.keys()]) this._removeRemote(id);
  }

  _updateRemotes(dt) {
    const isWorld = (id) => id === this.worldId;
    for (const r of this.remotes.values()) {
      const active = this.worldId !== 'space' && r.world === this.worldId && !r.dead;
      if (!active || !isWorld(r.world)) {
        r.char.setVisible(false);
        if (r.shipMesh) r.shipMesh.visible = false;
        continue;
      }
      r.prevPos.copy(r.pos);
      r.pos.lerp(r.target, 1 - Math.exp(-12 * dt));
      if (r.pos.distanceTo(r.target) > 30) r.pos.copy(r.target);
      r.yaw = dampAngle(r.yaw, r.targetYaw, 11, dt);
      r.pitch = damp(r.pitch, r.targetPitch, 8, dt);
      if ((r.mode === 'ship' || r.mode === 'rover') && r.shipMesh) {
        r.char.setVisible(false);
        r.shipMesh.visible = true;
        r.shipMesh.position.copy(r.pos);
        r.shipMesh.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
        const sp = r.pos.distanceTo(r.prevPos) / Math.max(dt, 0.001);
        const isRover = r.mode === 'rover';
        updateShipFlames(r.shipMesh, isRover ? 0 : clamp(sp / 40, 0.18, 1.05), !isRover, this.t + r.phase);
        if (isRover) {
          r.wheelAcc = (r.wheelAcc || 0) + r.pos.distanceTo(r.prevPos) / 0.5;
          for (const w of r.shipMesh.userData.wheels || []) w.rotation.x = -r.wheelAcc;
        }
      } else {
        if (r.shipMesh) r.shipMesh.visible = false;
        r.char.setVisible(true);
        r.char.setPosition(r.pos.x, r.pos.y, r.pos.z);
        r.char.root.rotation.y = r.yaw;
        const sp = Math.hypot(r.pos.x - r.prevPos.x, r.pos.z - r.prevPos.z) / Math.max(dt, 0.001);
        let emote = null;
        let emoteElapsed = 0;
        if (r.emote && r.emote.kind && r.emote.at > Date.now()) {
          emote = r.emote.kind;
          emoteElapsed = Math.max(0, (Date.now() - (r.emote.at - 2500)) / 1000);
        }
        const gy = this._groundYFor(r.world, r.pos.x, r.pos.z);
        r.char.update(dt, { speed: sp, grounded: Math.abs(r.pos.y - gy) < 0.8, jetpack: false, emote, emoteElapsed, aim: false, aimPitch: 0 });
      }
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Join / leave
  // ─────────────────────────────────────────────────────────────
  setJoinBusy(busy) {
    const btn = document.getElementById('join-btn');
    const soloBtn = document.getElementById('solo-btn');
    const input = document.getElementById('name-input');
    if (!btn) return;
    if (busy) {
      if (!btn.dataset.original) btn.dataset.original = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="join-ico">⏳</span> Verbinde …';
      if (soloBtn) soloBtn.disabled = true;
      if (input) input.disabled = true;
    } else {
      btn.disabled = false;
      if (soloBtn) soloBtn.disabled = false;
      if (btn.dataset.original) btn.innerHTML = btn.dataset.original;
      if (input) input.disabled = false;
    }
  }

  async join(rawName, opts = {}) {
    const wantSolo = !!opts.solo;
    const errEl = document.getElementById('start-error');
    if (errEl) errEl.textContent = '';
    const name = cleanName(rawName);
    if (name.length < 2) {
      if (errEl) errEl.textContent = 'Bitte gib einen Namen mit mindestens 2 Zeichen ein.';
      this.audio.ensure(); this.audio.deny();
      return { ok: false, message: 'Name zu kurz' };
    }
    this.audio.ensure();
    this.setJoinBusy(true);
    try {
      try { await this.net.connect(); }
      catch {
        const msg = 'Server nicht erreichbar. Bitte prüfe die Verbindung und versuche es gleich noch einmal.';
        if (errEl) errEl.textContent = msg;
        return { ok: false, message: msg };
      }
      const res = await this.net.join(name, { solo: wantSolo });
      if (!res?.ok) {
        const msg = res?.message || 'Beitritt fehlgeschlagen. Bitte erneut versuchen.';
        if (errEl) errEl.textContent = msg;
        this.audio.deny();
        return { ok: false, message: msg };
      }
      this.myId = res.id;
      this.myColor = res.color || PLAYER_COLORS[0];
      this.mySlot = res.slot ?? 0;
      this.mySeed = res.seed || 1;
      this.solo = !!res.solo;
      const meP = res.players?.find((p) => p.id === res.id);
      this.myName = meP?.name || name;
      const saveState = this._applyJoinSave(this.myName, res.save);
      // Own third-person avatar (googly eyes, mustache and all)
      if (this.ownChar) { this.scene.remove(this.ownChar.root); this.ownChar.dispose?.(); }
      this.ownChar = new Character({ color: this.myColor, seed: this.mySeed, name: this.myName, showTag: false, weapon: this.activeWeapon });
      this.ownChar.root.visible = false;
      this.scene.add(this.ownChar.root);
      this.lockUnavailable = false; this._lockAttempts = 0;
      this.enemies.applySnapshot(res.enemies || []);
      this.ui.setLoading(true, 'KOSMOS WIRD AUFGEWÄRMT …', `${WORLDS.basis.name} wird aufgebaut`);
      await nextFrame(60);
      this.joined = true;
      if (saveState.seed) this._scheduleServerSave();
      await this.loadWorld('basis', { showLoading: true });
      document.getElementById('start-screen').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      this.ui.setLoading(false);
      this.ui.setProfile({ name: this.myName, color: this.myColor, credits: this.save.credits, status: WORLDS.basis.name });
      this._online = res.players?.length || 1;
      this._pausedSent = false;
      this.ui.setOnline(this._online, res.maxPlayers || 10);
      this.ui.chatHistory(res.history || [], this.myId);
      this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'foot');
      this.state = 'playing';
      this.lastFrame = performance.now();
      this.audio.open();
      this.audio.setAmbient('basis');
      if (!this.raf) { this._tickBound = this._tick.bind(this); this.raf = requestAnimationFrame(this._tickBound); }
      this.ui.toast(`Willkommen an Bord, <b>${escapeHtml(this.myName)}</b>! Dein Schiff wartet auf <b>Pad 01</b> (rechts hinten).`, 'success', '🚀');
      if (saveState.loaded) {
        this.ui.toast(`Spielstand für <b>${escapeHtml(this.myName)}</b> geladen: ${fmtInt(this.save.credits)} ✦, ${this.save.arsenal.length} Waffen, ${this.save.discovered.length} Welten.`, 'info', '💾');
      }
      if (this._online <= 1) {
        setTimeout(() => {
          if (this.joined && this._online <= 1) this.ui.toast('<b>Solo-Modus:</b> Gegner & Boss sind auf einen Spieler angepasst. Die Welt friert ein, solange ein Menü offen ist. <b>[F2]</b> verkleinert das HUD.', 'info', '🧑‍🚀');
        }, 2200);
      }
      setTimeout(() => {
        if (this.joined && this.state === 'playing') this.ui.toast('Tipp: <b>[B]</b> öffnet den Builder, <b>[M]</b> die Sternenkarte, <b>[Enter]</b> den Crew-Funk.', 'info', '💡');
      }, 5600);
      this.requestLock();
      return { ok: true };
    } catch (err) {
      console.error('[join]', err);
      this.joined = false;
      this.state = 'start';
      this.ui.setLoading(false);
      if (errEl) errEl.textContent = 'Beim Betreten der Basis ist etwas schiefgelaufen. Bitte versuche es erneut.';
      return { ok: false, message: 'join error' };
    } finally {
      this.setJoinBusy(false);
    }
  }

  leaveGame() {
    if (!this.joined || this._leaving) return;
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
    this._writeLocalSave();
    // Letzten Stand sichern, bevor die Verbindung getrennt wird (kurz auf das Ack warten, max. 700 ms).
    this._leaving = true;
    this.joined = false;
    const name = this.myName;
    const rev = this._saveRev;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      this._leaving = false;
      this._finishLeave();
    };
    const timer = setTimeout(finish, 700);
    Promise.resolve()
      .then(() => (this.net.connected && name ? this.net.storeSave(name, this.save) : null))
      .then((res) => { if (res?.ok && rev === this._saveRev) this._setSyncPending(false, name); })
      .catch(() => {})
      .then(finish);
  }

  _finishLeave() {
    this.state = 'start';
    this.resumeVisible = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.net.disconnect();
    try { document.exitPointerLock?.(); } catch { /* ignore */ }
    this.locked = false;
    this.ui.setResume(false);
    this.ui.hideDeath();
    this.ui.setWarp(false);
    this.ui.hideInteract();
    this.ui.clearEnemyLabels();
    this.ui.setLoading(false);
    if (this.modal) this.closeModal(true);
    this.builder.close?.();
    this.hangarPreview?.stop();
    this._clearRemotes();
    this.enemies.clear();
    this.effects.clear();
    this.bolts.clear();
    this._disposeWorld();
    this.shipGroup.visible = false;
    if (this.roverGroup) this.roverGroup.visible = false;
    this.thirdPerson = false;
    this.ownChar?.setVisible(false);
    this.viewHolder.visible = false;
    this.audio.setJet(false, 0);
    this.audio.close();
    const hud = document.getElementById('hud');
    if (hud) hud.classList.add('hidden');
    const start = document.getElementById('start-screen');
    if (start) start.classList.remove('hidden');
    const log = document.getElementById('chat-log');
    if (log) log.innerHTML = '';
    this.myId = null;
    this.modal = null;
    this.warping = false;
    this._spaceTransit = false;
    this.solo = false;
    this._online = 0;
    this._pausedSent = false;
    this.keys.clear();
    this.firing = false; this.aiming = false; this._mouseDown = false; this._dragLook = false;
    this.chatFocused = false; this._jumpPressed = false;
    this.player.dead = false; this.player.hp = this.player.maxHp;
    document.getElementById('chat-panel')?.classList.remove('focused');
    const nameInput = document.getElementById('name-input');
    if (nameInput && this.save.name) nameInput.value = this.save.name;
    this.pollHealth();
  }

  // ─────────────────────────────────────────────────────────────
  // World loading
  // ─────────────────────────────────────────────────────────────
  _disposeWorld() {
    if (this.world) {
      try {
        this.scene.remove(this.world.root);
        this.world.dispose();
      } catch (err) { console.warn('[dispose world]', err); }
      this.world = null;
    }
    this.worldId = null;
  }

  _groundYFor(worldId, x, z) {
    if (worldId === 'basis') {
      if (Math.hypot(x - 21, z - 12.5) < 6.05 || Math.hypot(x + 21, z - 12.5) < 6.05) return 0.31;
      return 0;
    }
    if (this.world && this.worldId === worldId) return this.world.getHeight(x, z);
    return 0;
  }
  _groundYAt(x, z) { return this._groundYFor(this.worldId, x, z); }

  rebuildOwnShip() {
    const loadout = resolveShipLoadout(this.save.activeShip || 'kaefer', this.save.customBlueprint);
    this.shipLoadout = loadout;
    this.shipStats = loadout.stats;
    if (this.shipMesh) {
      this.shipGroup.remove(this.shipMesh);
      this.shipMesh = null;
    }
    this.shipMesh = createShipMesh(loadout, { scale: 1.25, withFlames: true });
    this.shipGroup.add(this.shipMesh);
    const minY = Math.min(0, ...loadout.parts.map((p) => p.y));
    this.shipClearance = (0.55 - minY) * 1.25;
    this.shipHullMax = loadout.stats.maxHp;
    this.shipBoostMax = loadout.stats.maxBoost || 100;
    if (!Number.isFinite(this.shipHull) || this.shipHull <= 0) this.shipHull = this.shipHullMax;
    this.shipHull = Math.min(this.shipHull, this.shipHullMax);
    this.shipBoost = Math.min(this.shipBoost, this.shipBoostMax);
    this._applyShipPose();
  }

  // ── Eigenes Fahrzeug (Rover) ────────────────────────────────
  rebuildOwnRover() {
    if (!this.roverGroup) return;
    if (!this.save.customRoverBuilt) {
      if (this.roverMesh) { this.roverGroup.remove(this.roverMesh); this.roverMesh = null; }
      this.roverLoadout = null;
      this.roverGroup.visible = false;
      return;
    }
    const loadout = resolveRoverLoadout(this.save.customRover);
    this.roverLoadout = loadout;
    if (this.roverMesh) this.roverGroup.remove(this.roverMesh);
    this.roverMesh = createShipMesh(loadout, { scale: 1.2, withFlames: false });
    this.roverMesh.visible = true;
    this.roverGroup.add(this.roverMesh);
    const minY = Math.min(0, ...loadout.parts.map((p) => p.y));
    this.roverClearance = (0.55 - minY) * 1.2 + 0.05;
    this.roverHullMax = loadout.stats.maxHp;
    this.roverHull = this.roverHullMax;
    this.roverBoost = loadout.stats.maxBoost || 100;
    this._roverPitch = 0; this._roverRoll = 0; this.roverVy = 0;
    this.roverGroup.visible = true;
    this._parkRover();
  }

  _parkRover() {
    if (!this.roverGroup || !this.save.customRoverBuilt || !this.worldId) { if (this.roverGroup) this.roverGroup.visible = false; return; }
    // Always park the rover right next to the player's spawn point so [F] works immediately.
    const sp = this.world?.spawn || (this.worldId === 'basis' ? { x: 0, z: 20.5 } : { x: 0, z: 36 });
    let x = 2.9, z = 2.3, yaw = 0.7;
    if (this.worldId !== 'basis') { x = -2.6; z = -2.3; yaw = -0.6; }
    x += sp.x; z += sp.z;
    const v = new THREE.Vector3(x, 0, z);
    this.world?.clampPos(v);
    this.roverPos.set(v.x, this._groundYAt(v.x, v.z), v.z);
    this.roverYaw = yaw;
    this.roverVel.set(0, 0, 0);
    this.roverVy = 0;
    this._roverPitch = 0; this._roverRoll = 0;
    this._applyRoverPose(1);
  }

  _applyRoverPose(dt = 0.016) {
    if (!this.roverGroup) return;
    const x = this.roverPos.x, z = this.roverPos.z, yaw = this.roverYaw;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const hF = this._groundYAt(x - sy * 1.3, z - cy * 1.3);
    const hB = this._groundYAt(x + sy * 1.3, z + cy * 1.3);
    const hR = this._groundYAt(x + cy * 0.95, z - sy * 0.95);
    const hL = this._groundYAt(x - cy * 0.95, z + sy * 0.95);
    const targetPitch = clamp(Math.atan2(hF - hB, 2.6), -0.5, 0.5);
    const targetRoll = clamp(Math.atan2(hR - hL, 1.9), -0.45, 0.45);
    const k = dt >= 1 ? 1 : 1 - Math.exp(-9 * dt);
    this._roverPitch += (targetPitch - this._roverPitch) * k;
    this._roverRoll += (targetRoll - this._roverRoll) * k;
    this.roverGroup.position.set(x, this.roverPos.y + this.roverClearance, z);
    this.roverGroup.rotation.set(this._roverPitch, yaw, this._roverRoll, 'YXZ');
  }

  _applyShipPose() {
    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
  }

  parkOwnShipAtPad() {
    const pad = this.world?.shipPad;
    if (pad) {
      const gY = this._groundYAt(pad.x, pad.z);
      this.shipPos.set(pad.x, gY + 0.02 + this.shipClearance, pad.z);
      this.shipYaw = pad.yaw || 0;
    } else {
      const gY = this.world ? this.world.getHeight(this.shipPos.x, this.shipPos.z) : 0;
      this.shipPos.y = gY + this.shipClearance + 0.08;
      this.shipYaw = 0;
    }
    this.shipPitch = 0; this.shipRoll = 0; this.shipThrottle = 0; this.shipBoostActive = false;
    this.shipVel.set(0, 0, 0);
    this._shipMoved = false;
    this._applyShipPose();
    if (this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
  }

  _parkShipHere() {
    const gY = this._groundYAt(this.shipPos.x, this.shipPos.z);
    this.shipPos.y = gY + this.shipClearance + 0.06;
    this.shipPitch = 0; this.shipRoll = 0; this.shipThrottle = 0; this.shipBoostActive = false;
    this.shipVel.set(0, 0, 0);
    this._applyShipPose();
    if (this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
  }

  _snapShipCamera() {
    const sy = Math.sin(this.shipYaw), cy = Math.cos(this.shipYaw), cp = Math.cos(this.shipPitch), sp = Math.sin(this.shipPitch);
    const f = this._fwd.set(-sy * cp, sp, -cy * cp);
    const dist = 11.2;
    this.camera.position.set(this.shipPos.x - f.x * dist, this.shipPos.y - f.y * dist + 3.1, this.shipPos.z - f.z * dist);
    this._lookTarget.set(this.shipPos.x + f.x * 9, this.shipPos.y + f.y * 9 + 1.25, this.shipPos.z + f.z * 9);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._lookTarget);
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
  }

  async loadWorld(worldId, { showLoading = true, arrival = null, from = null } = {}) {
    this.ownChar?.setVisible(false);
    this._disposeWorld();
    if (showLoading) {
      this.ui.setLoading(true, 'KOSMOS WIRD AUFGEWÄRMT …', `${WORLDS[worldId].name} wird aufgebaut`);
      await nextFrame(50);
    }
    const world = buildWorld(worldId, { scene: this.scene, renderer: this.renderer });
    this.world = world;
    this.worldId = worldId;
    this.factors = envFactors(WORLDS[worldId]);
    // Im All liegt der Wrap-Radius bei 2400 m: die Kamera muss bis zu Sonne und fernsten Planeten sehen können.
    this.camera.far = worldId === 'space' ? SPACE_CAMERA_FAR : 1000;
    this.camera.updateProjectionMatrix();
    if (worldId !== 'space') applyWorldProgress(world, this.save);

    this.ui.clearEnemyLabels();
    this.ui.updateEnvironment(worldId);
    this.ui.renderMissions(worldId, this.save);
    this.ui.setProfile({ status: WORLDS[worldId].name, credits: this.save.credits });
    this.effects.clear();
    this.bolts.clear();
    this._hazardTimer = 0; this._inLava = false; this._onIce = false;
    this.damageFlash = 0; this.fireCooldown = 0;
    this.audio.setAmbient(worldId);
    this._lastStateEmit = -10;
    this._nextLightning = this.t + 4;

    const p = this.player;
    this.shipGroup.visible = true;
    this._roverPitch = 0; this._roverRoll = 0; this.roverVy = 0;
    if (worldId === 'space') {
      // Weltraum-Ebene: Das Schiff erscheint über dem Planeten, von dem du abgeflogen bist,
      // mit Blick zur Sektormitte. Kein Rover, kein Boden – nur freier Flug.
      if (this.roverGroup) this.roverGroup.visible = false;
      this.mode = 'ship';
      this.player.dead = false;
      const entry = world.makeEntry(from || 'basis');
      this.shipPos.copy(entry.pos);
      this.shipYaw = entry.yaw; this.shipPitch = entry.pitch; this.shipRoll = 0;
      this.shipVel.copy(entry.vel); this.shipThrottle = 0; this.shipBoostActive = false;
      this._shipMoved = true;
      this._applyShipPose();
      if (this.shipMesh) updateShipFlames(this.shipMesh, 0.2, true, this.t);
      this._snapShipCamera();
      this.viewHolder.visible = false;
      this.ownChar?.setVisible(false);
      this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'ship', this.shipStats);
      this.nearInteract = null;
      if (showLoading) this.ui.setLoading(false);
      return world;
    }
    this.rebuildOwnRover();
    if (arrival === 'ship') {
      this.mode = 'ship';
      this.player.dead = false;
      if (worldId === 'basis') {
        this.parkOwnShipAtPad();
      } else {
        const a = world.shipArrival;
        this.shipPos.copy(a);
        this.shipYaw = 0; this.shipPitch = -0.06; this.shipRoll = 0;
        this.shipVel.set(0, 0, 0); this.shipThrottle = 0; this.shipBoostActive = false;
        this._shipMoved = true;
        this._applyShipPose();
        if (this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
      }
      this._snapShipCamera();
      this.viewHolder.visible = false;
      this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'ship', this.shipStats);
    } else {
      this.mode = 'foot';
      if (worldId === 'basis') {
        p.pos.copy(world.spawn);
        p.pos.y = this._groundYAt(p.pos.x, p.pos.z);
        p.yaw = world.spawnYaw || 0; p.pitch = 0;
        p.vel.set(0, 0, 0); p.grounded = true;
        this.parkOwnShipAtPad();
      } else {
        p.pos.copy(world.spawn);
        p.yaw = 0; p.pitch = 0; p.vel.set(0, 0, 0); p.grounded = true;
        this.shipPos.set(p.pos.x + 8, this._groundYAt(p.pos.x + 8, p.pos.z + 6) + this.shipClearance + 0.08, p.pos.z + 6);
        this.shipYaw = 0; this.shipPitch = 0; this.shipRoll = 0; this.shipVel.set(0, 0, 0);
        this._applyShipPose();
        if (this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
      }
      this.camera.position.set(p.pos.x, p.pos.y + 1.58, p.pos.z);
      this.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      this.camera.fov = 72;
      this.camera.updateProjectionMatrix();
      this.viewHolder.visible = !this.thirdPerson;
      this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'foot');
    }
    this.nearInteract = null;
    if (showLoading) this.ui.setLoading(false);
    return world;
  }

  // ─────────────────────────────────────────────────────────────
  // Missionen, Credits, Inventar
  // ─────────────────────────────────────────────────────────────
  missionState(worldId, missionId) {
    const wm = (this.save.missions[worldId] ||= {});
    return (wm[missionId] ||= { progress: 0, done: false });
  }

  progressMission(worldId, missionId, delta = 1, opts = {}) {
    const world = WORLDS[worldId];
    const m = world?.missions.find((x) => x.id === missionId);
    if (!m) return;
    const st = this.missionState(worldId, missionId);
    if (st.done) return;
    st.progress = clamp(st.progress + delta, 0, m.goal);
    let completed = false;
    if (st.progress >= m.goal) {
      st.done = true;
      st.progress = m.goal;
      completed = true;
      this.save.credits += m.reward;
      this.audio.mission();
      this.ui.toast(`Mission erfüllt: <b>${escapeHtml(m.title)}</b> · +${m.reward} Credits`, 'reward', '🏆');
      this.ui.pickupCard('Mission erfüllt', `${m.title} · +${m.reward} ✦`, '🏆', '#ffe27a', '#ff9d3d');
      this.ui.killfeed(`<span class="kf-ico" style="color:var(--amber)">🏆</span><b>${escapeHtml(this.myName || 'Du')}</b> erledigt „${escapeHtml(m.title)}“`, 'self');
      this.net.emit('missionDone', { title: m.title });
      this.ui.setProfile({ credits: this.save.credits });
      if (this.worldId === worldId && this.world) applyWorldProgress(this.world, this.save);
    }
    if (this.worldId === worldId) this.ui.renderMissions(worldId, this.save);
    this.writeSave();
    return completed;
  }

  _collectWeapon(pod) {
    const id = pod.weapon;
    const w = WEAPONS[id];
    if (!w || this.save.arsenal.includes(id)) { pod.group.visible = false; return; }
    const inv = this.save.arsenal;
    let replaced = null;
    if (inv.length >= MAX_ARSENAL) replaced = this._swapIntoArsenal(id);
    else inv.push(id);
    this.activeWeapon = id;
    this._setViewModel(id);
    this.ownChar?.setWeapon(id);
    const slot = this.save.arsenal.indexOf(id) + 1;
    this._refreshHotbar();
    const glyph = w.type === 'tool' ? '🔥' : w.id === 'hammer' ? '🔨' : '✦';
    this.ui.pickupCard(replaced ? 'Waffe getauscht' : 'Neue Ausrüstung', w.name, glyph, w.color, '#ffb23d');
    if (replaced) {
      this.ui.toast(`Inventar voll (5/5): <b>${escapeHtml(w.name)}</b> ersetzt <b>${escapeHtml(WEAPONS[replaced].name)}</b> · Platz <b>[${slot}]</b> · alte Waffe liegt an der Waffenwand [X]`, 'reward', '🎁');
    } else {
      this.ui.toast(`<b>${escapeHtml(w.name)}</b> gefunden! Platz <b>[${slot}]</b> in deinem Inventar · ${escapeHtml(w.tooltip)}`, 'reward', '🎁');
    }
    this.audio.pickup();
    this.audio.unlock();
    const col = new THREE.Color(w.color).getHex();
    this.effects.burst(pod.pos, col, { count: 24, speed: 10, life: 0.8, size: 1.1 });
    this.effects.ring(pod.pos, col, 0.8, 7, 0.5);
    pod.group.visible = false;
    this.writeSave();
  }

  toggleArsenalWeapon(id) {
    const w = WEAPONS[id];
    if (!w) return;
    this.audio.ensure();
    const inv = this.save.arsenal.filter((x) => WEAPONS[x]);
    if (inv.includes(id)) {
      if (inv.length <= 1) {
        this.audio.deny();
        this.ui.toast('Mindestens eine Waffe muss im Inventar bleiben!', 'warn', '🎒');
        return;
      }
      this.save.arsenal = inv.filter((x) => x !== id);
      if (this.activeWeapon === id) {
        this.activeWeapon = this.save.arsenal[0];
        this._setViewModel(this.activeWeapon);
        this.ownChar?.setWeapon(this.activeWeapon);
      }
      this.writeSave();
      this.audio.close();
      this.ui.toast(`<b>${escapeHtml(w.name)}</b> aus dem Inventar entfernt.`, 'info', '🎒');
      this._refreshHotbar();
      if (this.modal === 'armory') this.armoryPanel.render();
      return;
    }
    if (inv.length >= MAX_ARSENAL) {
      const replaced = this._swapIntoArsenal(id);
      this.activeWeapon = id;
      this._setViewModel(id);
      this.ownChar?.setWeapon(id);
      this.writeSave();
      this.audio.unlock();
      this.ui.toast(`Inventar voll: <b>${escapeHtml(w.name)}</b> ersetzt <b>${escapeHtml(WEAPONS[replaced].name)}</b> und ist sofort ausgerüstet!`, 'reward', '🎁');
    } else {
      this.save.arsenal = [...inv, id];
      this.writeSave();
      this.audio.unlock();
      this.ui.toast(`<b>${escapeHtml(w.name)}</b> ins Inventar eingebaut · Platz [${this.save.arsenal.length}] · [${this.save.arsenal.length}] zum Ausrüsten drücken.`, 'success', '🔫');
    }
    this._refreshHotbar();
    if (this.modal === 'armory') this.armoryPanel.render();
  }

  // Tauscht eine neue Waffe gegen die aktive (oder erste Nicht-Pulse-)Waffe und liefert die ersetzte ID.
  _swapIntoArsenal(id) {
    const inv = this.save.arsenal.filter((x) => WEAPONS[x]);
    const replaced = inv.includes(this.activeWeapon) && this.activeWeapon !== 'pulse'
      ? this.activeWeapon
      : inv.find((x) => x !== 'pulse') || inv[0];
    this.save.arsenal = inv.map((x) => (x === replaced ? id : x));
    return replaced;
  }

  // Einzige Quelle für Hotbar-Inhalt: Modus und passende Stats (Fuß / Schiff / Rover).
  _refreshHotbar() {
    if (!this.world) return;
    const stats = this.mode === 'rover' ? this.roverLoadout?.stats : this.mode === 'ship' ? this.shipStats : null;
    this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, this.mode, stats);
  }

  _collectCollectible(c) {
    const world = this.world;
    if (!world) return;
    c.group.visible = false;
    const cfg = world.config;
    const col = new THREE.Color(cfg.accent).getHex();
    this.effects.burst(c.pos, col, { count: 22, speed: 9, life: 0.8, size: 1.15, up: 0.8 });
    this.effects.ring(c.pos, col, 0.6, 6.5, 0.5);
    this.audio.pickup();
    this.ui.pickupCard('Gefunden', c.label, '✦', cfg.accent, cfg.accent2);
    const m = cfg.missions.find((x) => x.type === 'collect');
    if (m) this.progressMission(this.worldId, m.id, 1, { silent: true });
  }

  _updatePickups() {
    const world = this.world;
    if (!world) return;
    const p = this.player;
    const pod = world.weaponPod;
    if (pod && pod.group.visible) {
      const dx = pod.pos.x - p.pos.x, dy = pod.pos.y - (p.pos.y + 1.0), dz = pod.pos.z - p.pos.z;
      if (dx * dx + dy * dy + dz * dz < 3.1 * 3.1) this._collectWeapon(pod);
    }
    if (world.collectibles?.length) {
      for (const c of world.collectibles) {
        if (!c.group.visible) continue;
        const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z;
        if (dx * dx + dz * dz < 2.7 * 2.7 && Math.abs(c.pos.y - (p.pos.y + 1.0)) < 3.4) { this._collectCollectible(c); break; }
      }
    }
  }

  _activateBeacon(b) {
    const world = this.world;
    const m = world?.config.missions.find((x) => x.type === 'activate');
    if (!m) return;
    const st = this.missionState(this.worldId, m.id);
    if (st.done || b.active) return;
    b.setActive(true);
    const col = new THREE.Color(world.config.accent).getHex();
    this.effects.burst(b.pos.clone().setY(b.pos.y + 1.4), col, { count: 26, speed: 11, life: 0.9, size: 1.2, up: 0.6 });
    this.effects.ring(b.pos, col, 0.8, 7.5, 0.55);
    this.audio.unlock();
    this.audio.beep(true);
    this.ui.pickupCard(m.label || 'Gerät', `${b.label} aktiviert`, '⚡', '#9ff5ff', '#3aa8f0');
    this.progressMission(this.worldId, m.id, 1, { silent: true });
    this.writeSave();
  }

  activateInteractable(it) {
    if (!it || this.mode !== 'foot' || !this.canControl()) return;
    this.audio.ensure();
    if (it.kind === 'builder') { this.audio.click(); this.openModal('builder'); }
    else if (it.kind === 'hangar') { this.audio.click(); this.openModal('hangar'); }
    else if (it.kind === 'map') { this.audio.click(); this.openModal('map'); }
    else if (it.kind === 'armory') { this.audio.click(); this.openModal('armory'); }
    else if (it.kind === 'beacon') this._activateBeacon(it);
  }

  // ─────────────────────────────────────────────────────────────
  // Ship ownership / builder callbacks
  // ─────────────────────────────────────────────────────────────
  // Nach dem Speichern im Builder direkt weiterspielen statt ins Pause-Overlay zu fallen: Der Klick
  // auf „Speichern/Spawnen“ ist eine Nutzer-Geste, mit der die Maus-Sperre sofort wieder angefragt
  // werden darf. Klappt das nicht, zeigt _handleLockFailure wie gewohnt das Pause-Overlay.
  _resumeAfterBuilderSave() {
    this.closeModal(true);
    this.lastFrame = performance.now();
    this.requestLock();
  }

  onBuilderSave(bp, kind = 'ship') {
    const isRover = kind === 'rover';
    const check = validateBlueprint(bp, isRover ? 'rover' : 'ship');
    if (!check.valid) { this.ui.toast(check.error || 'Das Gefährt ist noch nicht gültig.', 'error'); this.audio.deny(); return; }
    const clean = {
      name: (cleanName(bp.name) || (isRover ? 'Mein Flitzer' : 'Mein Wunderwerk')).slice(0, 18),
      palette: SHIP_PALETTES[bp.palette] ? bp.palette : 'lime',
      parts: bp.parts.map((p) => ({ t: p.t, x: p.x, y: p.y, z: p.z, r: ((p.r || 0) % 4 + 4) % 4 })),
    };
    if (isRover) {
      const wheels = clean.parts.filter((p) => p.t === 'wheel').length;
      if (wheels < 2) { this.ui.toast('Ein Fahrzeug braucht mindestens 2 Räder (Allrad-Reifen)!', 'error'); this.audio.deny(); return; }
      this.save.customRover = clean;
      this.save.customRoverBuilt = true;
      this.builderKind = 'rover';
      this.writeSave();
      this.rebuildOwnRover();
      this.audio.unlock();
      this.ui.toast(`Fahrzeug „<b>${escapeHtml(clean.name)}</b>“ gebaut! Es wartet neben dem Landeplatz – steig mit <b>[F]</b> ein.`, 'success', '🛞');
      this.progressMission('basis', 'basis_save', 1, { silent: true });
      this._lastStateEmit = -10;
      this._resumeAfterBuilderSave();
      return;
    }
    const drives = bp.parts.filter((p) => p.t === 'thruster' || p.t === 'boost' || p.t === 'hover').length;
    if (drives === 0) { this.ui.toast('Dein Schiff braucht mindestens eine Düse!', 'error'); this.audio.deny(); return; }
    this.builderKind = 'ship';
    this.save.customBlueprint = clean;
    this.save.customBuilt = true;
    this.save.activeShip = 'custom';
    if (!this.save.ownedShips.includes('custom')) this.save.ownedShips.push('custom');
    this.writeSave();
    const wasShip = this.mode === 'ship';
    this.rebuildOwnShip();
    this.shipHull = this.shipHullMax;
    if (wasShip) {
      this._snapShipCamera();
      this._refreshHotbar();
    } else if (this.world) {
      if (this.worldId === 'basis' && !this._shipMoved) this.parkOwnShipAtPad();
      else {
        const gY = this._groundYAt(this.shipPos.x, this.shipPos.z);
        this.shipPos.y = Math.max(this.shipPos.y, gY + this.shipClearance + 0.08);
        this._applyShipPose();
      }
    }
    this.audio.unlock();
    this.ui.toast(`Eigenbau „<b>${escapeHtml(clean.name)}</b>“ gespeichert und als aktives Schiff übernommen!`, 'success', '🛠');
    this.progressMission('basis', 'basis_save', 1, { silent: true });
    this._lastStateEmit = -10;
    this._resumeAfterBuilderSave();
  }

  equipShip(id) {
    const owned = id === 'custom' ? this.save.customBuilt : this.save.ownedShips.includes(id) || id === 'kaefer';
    if (!owned) { this.audio.deny(); return; }
    if (this.save.activeShip === id) return;
    this.save.activeShip = id;
    this.writeSave();
    this.rebuildOwnShip();
    this.shipHull = this.shipHullMax;
    if (this.mode === 'ship') {
      this._snapShipCamera();
      this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'ship', this.shipStats);
    } else if (this.world) {
      if (this.worldId === 'basis' && !this._shipMoved) this.parkOwnShipAtPad();
      else {
        const gY = this._groundYAt(this.shipPos.x, this.shipPos.z);
        this.shipPos.y = Math.max(this.shipPos.y, gY + this.shipClearance + 0.08);
        this._applyShipPose();
      }
    }
    this.audio.click();
    this.ui.toast(`Aktives Schiff: <b>${escapeHtml(this.currentShipName())}</b>`, 'success', '🚀');
    this.hangarPanel.render();
    this._lastStateEmit = -10;
  }

  buyShip(id) {
    const preset = SHIP_PRESETS.find((p) => p.id === id);
    if (!preset || this.save.ownedShips.includes(id) || id === 'kaefer') return;
    if (this.save.credits < preset.cost) {
      this.audio.deny();
      this.ui.toast(`Zu wenig Credits – es fehlen ${fmtInt(preset.cost - this.save.credits)} ✦. Erledige Missionen!`, 'warn', '✦');
      return;
    }
    this.save.credits -= preset.cost;
    this.save.ownedShips.push(id);
    this.writeSave();
    this.ui.setCredits(this.save.credits);
    this.audio.unlock();
    this.ui.toast(`<b>${escapeHtml(preset.name)}</b> für ${fmtInt(preset.cost)} ✦ freigeschaltet!`, 'reward', '🎉');
    this.hangarPanel.render();
  }

  // ─────────────────────────────────────────────────────────────
  // Travel
  // ─────────────────────────────────────────────────────────────
  async travelTo(worldId) {
    if (!this.joined || this.state !== 'playing' || this.modal !== 'map') return;
    if (!WORLD_IDS.includes(worldId) || worldId === this.worldId) return;
    if (this.mode !== 'ship') { this.audio.deny(); this.ui.toast('Steig zuerst in dein Raumschiff [F]!', 'warn'); return; }
    if (this.warping) return;
    const target = WORLDS[worldId];
    this.closeModal(true);
    this.warping = true;
    this.keys.clear(); this.firing = false; this.aiming = false;
    this.resumeVisible = false; this.ui.setResume(false);
    this.ui.hideInteract();
    this.audio.setJet(false, 0);
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    this.ui.setWarp(true, `KURS AUF ${target.name.toUpperCase()}`, `Hyperraum-Sprung · ${target.distance} von Aurora · ${target.type}`);
    this.audio.warp();
    this.effects.ring(this.shipPos.clone(), new THREE.Color(target.accent).getHex(), 1.5, 30, 0.9);
    await nextFrame(1850);
    if (!this.joined) { this.warping = false; this.ui.setWarp(false); return; }
    // Während des Sprungs gestorben? Dann bricht der Warp ab, der Respawn übernimmt.
    if (this.state !== 'playing') { this.warping = false; this.ui.setWarp(false); return; }
    try {
      await this.loadWorld(worldId, { showLoading: false, arrival: 'ship' });
    } catch (err) {
      console.error('[travel]', err);
      this.warping = false; this.ui.setWarp(false);
      this.showResume();
      this.ui.toast('Der Sprung ist fehlgeschlagen. Bitte versuche es erneut.', 'error');
      return;
    }
    this.net.emit('travel', { world: worldId });
    if (!this.save.discovered.includes(worldId)) this.save.discovered.push(worldId);
    this.writeSave();
    this.progressMission('basis', 'basis_travel', 1, { silent: true });
    this.warping = false;
    this.ui.setWarp(false);
    this.ui.toast(`Willkommen auf <b>${escapeHtml(target.name)}</b> · ${target.gravity.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} G · ${target.pressure.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} atm`, 'success', '🪐');
    this.ui.toast(`Missionen auf ${escapeHtml(target.shortName)}: <b>[M]</b> zeigt Kurs & Ziele. Viel Spaß, Crew!`, 'info', '🧭');
    this._lastStateEmit = -10;
    this.requestLock();
  }

  async teleportTo(worldId) {
    if (!this.joined || this.state !== 'playing' || this.modal !== 'map') return;
    if (!WORLD_IDS.includes(worldId) || worldId === this.worldId || this.warping) return;
    const target = WORLDS[worldId];
    this.closeModal(true);
    this.warping = true;
    this.keys.clear(); this.firing = false; this.aiming = false; this._jumpPressed = false;
    this.resumeVisible = false; this.ui.setResume(false);
    this.ui.hideInteract();
    this.audio.setJet(false, 0);
    if (this.mode === 'ship' && this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    this.ui.setWarp(true, `TELEPORT NACH ${target.name.toUpperCase()}`, `Materie-Warp · ${target.typeLabel}`);
    this.audio.warp();
    const ringPos = this.mode === 'rover'
      ? this._v1.set(this.roverPos.x, this.roverPos.y + 1, this.roverPos.z).clone()
      : this.mode === 'ship' ? this.shipPos.clone() : this.player.pos.clone().setY(this.player.pos.y + 1);
    this.effects.ring(ringPos, new THREE.Color(target.accent).getHex(), 1.2, 24, 0.9);
    this.effects.burst(ringPos, new THREE.Color(target.accent2).getHex(), { count: 26, speed: 12, life: 0.9, size: 1.2 });
    await nextFrame(1250);
    if (!this.joined) { this.warping = false; this.ui.setWarp(false); return; }
    // Während des Teleports gestorben? Dann bricht der Teleport ab, der Respawn übernimmt.
    if (this.state !== 'playing') { this.warping = false; this.ui.setWarp(false); return; }
    try {
      await this.loadWorld(worldId, { showLoading: false, arrival: 'teleport' });
    } catch (err) {
      console.error('[teleport]', err);
      this.ui.setWarp(false);
      this.warping = false;
      this.showResume();
      this.ui.toast('Der Teleport ist fehlgeschlagen. Bitte versuche es erneut.', 'error');
      return;
    }
    this.net.emit('travel', { world: worldId });
    if (!this.save.discovered.includes(worldId)) this.save.discovered.push(worldId);
    this.writeSave();
    this.warping = false;
    this.ui.setWarp(false);
    this.ui.toast(`Teleportiert nach <b>${escapeHtml(target.name)}</b> · ${target.gravity.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} G · ${target.pressure.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} atm`, 'success', '🌀');
    if (this.save.customRoverBuilt) this.ui.toast(`Dein Fahrzeug <b>${escapeHtml(this.currentRoverName())}</b> steht neben dem Landeplatz · <b>[F]</b> zum Einsteigen.`, 'info', '🛞');
    else this.ui.toast('Tipp: Baue im Builder <b>[B]</b> ein Fahrzeug mit Rädern und erkunde die Oberfläche per Rover!', 'info', '🛞');
    this._lastStateEmit = -10;
    this.requestLock();
  }

  // ─────────────────────────────────────────────────────────────
  // Weltraum-Reise: Abflug ins All, freier Flug, Landung auf einem Planeten
  // ─────────────────────────────────────────────────────────────
  async _enterSpace() {
    if (!this.joined || this.state !== 'playing' || this.warping || this._spaceTransit) return;
    if (this.worldId === 'space' || this.mode !== 'ship') return;
    const from = this.worldId;
    this._spaceTransit = true;
    this.warping = true;
    this.keys.clear(); this.firing = false; this.aiming = false;
    this.resumeVisible = false; this.ui.setResume(false);
    this.ui.hideInteract();
    this.audio.setJet(false, 0);
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    this.effects.ring(this.shipPos.clone(), 0x7fe9ff, 1.6, 34, 0.9);
    this.ui.setWarp(true, 'ABFLUG INS ALL', `Kurs auf Sektor 7 · ${WORLDS[from]?.shortName || 'Aurora'} wird verlassen`);
    this.audio.warp();
    await nextFrame(1300);
    if (!this.joined || this.state !== 'playing') { this._spaceTransit = false; this.warping = false; this.ui.setWarp(false); return; }
    try {
      await this.loadWorld('space', { showLoading: false, arrival: 'space', from });
    } catch (err) {
      console.error('[enter space]', err);
      this._spaceTransit = false;
      this.warping = false;
      this.ui.setWarp(false);
      this._spaceRetryAt = this.t + 4; // verhindert eine Endlosschleife aus Fehlversuchen pro Frame
      this.showResume();
      this.ui.toast('Der Abflug ins All ist fehlgeschlagen. Bitte versuche es erneut.', 'error');
      return;
    }
    this.net.emit('travel', { world: 'space' });
    this._spaceTransit = false;
    this.warping = false;
    this.ui.setWarp(false);
    this.ui.toast('Willkommen im <b>Weltraum</b> · Flieg zu einem Planeten und lande mit <b>[F]</b>', 'success', '🌌');
    this.ui.toast('Tipp: <b>[Leertaste]</b> steigt, <b>[C]</b> sinkt, <b>[Shift]</b> Nachbrenner, <b>[M]</b> Sternenkarte.', 'info', '🧭');
    this._lastStateEmit = -10;
    this.requestLock();
  }

  async _landOnPlanet(worldId) {
    if (!this.joined || this.state !== 'playing' || this.worldId !== 'space' || this.warping) return;
    if (!WORLD_IDS.includes(worldId)) return;
    const target = WORLDS[worldId];
    this.warping = true;
    this.keys.clear(); this.firing = false; this.aiming = false;
    this.resumeVisible = false; this.ui.setResume(false);
    this.ui.hideInteract();
    this.audio.setJet(false, 0);
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    this.effects.ring(this.shipPos.clone(), new THREE.Color(target.accent).getHex(), 1.4, 26, 0.8);
    this.ui.setWarp(true, `LANDUNG AUF ${target.name.toUpperCase()}`, `Atmosphäreneintritt · ${target.typeLabel}`);
    this.audio.warp();
    await nextFrame(1300);
    if (!this.joined) { this.warping = false; this.ui.setWarp(false); return; }
    if (this.state !== 'playing') { this.warping = false; this.ui.setWarp(false); return; }
    try {
      await this.loadWorld(worldId, { showLoading: false, arrival: 'ship' });
    } catch (err) {
      console.error('[landing]', err);
      this.ui.setWarp(false);
      this.warping = false;
      this.showResume();
      this.ui.toast('Die Landung ist fehlgeschlagen. Bitte versuche es erneut.', 'error');
      return;
    }
    this.net.emit('travel', { world: worldId });
    if (!this.save.discovered.includes(worldId)) this.save.discovered.push(worldId);
    this.writeSave();
    this.progressMission('basis', 'basis_travel', 1, { silent: true });
    this.warping = false;
    this.ui.setWarp(false);
    this.ui.toast(`Willkommen auf <b>${escapeHtml(target.name)}</b> · ${target.gravity.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} G · ${target.pressure.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} atm`, 'success', '🪐');
    this.ui.toast(`Missionen auf ${escapeHtml(target.shortName)}: <b>[M]</b> zeigt Kurs &amp; Ziele. Viel Spaß, Crew!`, 'info', '🧭');
    this._lastStateEmit = -10;
    this.requestLock();
  }

  // ─────────────────────────────────────────────────────────────
  // Modals / pause / pointer lock
  // ─────────────────────────────────────────────────────────────
  canControl() {
    return this.joined && this.state === 'playing' && !this.modal && !this.warping && !this.resumeVisible && !this.chatFocused && !this.player.dead;
  }

  showResume() {
    if (!this.joined || this.modal || this.warping || this.state === 'dead') return;
    this.keys.clear();
    this.firing = false; this.aiming = false; this._dragLook = false; this._mouseDown = false;
    this.audio.setJet(false, 0);
    this.viewHolder.visible = false;
    this.resumeVisible = true;
    this.ui.hideInteract();
    this.ui.setResume(true, { worldName: `${WORLDS[this.worldId]?.name || ''} · ${this.currentShipName()}`, shipName: this.currentShipName() });
  }

  requestLock(force = false) {
    if (!this.joined || this.modal || this.warping || this.state !== 'playing') return;
    if (document.pointerLockElement === this.canvas) return;
    this.audio.ensure();
    if (this.lockUnavailable && !force) { this.resumeVisible = false; this.ui.setResume(false); return; }
    // force = neuer Versuch nach Fallback (Doppelklick): schlägt er fehl, bleibt der Fallback aktiv statt Pause zu zeigen.
    if (force) { this.lockUnavailable = false; this._lockAttempts = 1; }
    this._lockAttempts++;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => this._handleLockFailure());
    } catch { this._handleLockFailure(); }
    clearTimeout(this._lockTimer);
    this._lockTimer = setTimeout(() => {
      if (!this.joined || this.modal || this.warping || this.state !== 'playing') return;
      if (document.pointerLockElement !== this.canvas && !this.locked) this._handleLockFailure();
    }, 600);
  }

  _handleLockFailure() {
    if (this.locked || this.lockUnavailable || !this.joined || this.modal || this.warping || this.state === 'dead') return;
    if (this._lockAttempts >= 2) {
      this.lockUnavailable = true;
      this.resumeVisible = false;
      this.ui.setResume(false);
      this.ui.toast('Maus-Sperre nicht verfügbar – umsehen mit <b>Zwei-Finger-Wischen</b> (Touchpad), <b>Rechtsklick + Ziehen</b> oder <b>Finger-Ziehen</b> (Touchscreen); <b>Linksklick/Tippen</b> feuert. <b>Doppelklick</b> versucht die Sperre erneut.', 'info', '🖱');
    } else {
      this.showResume();
    }
  }

  _bindPointer() {
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      const was = this.locked;
      this.locked = locked;
      if (locked) {
        this.lockUnavailable = false;
        this._lockAttempts = 0;
        clearTimeout(this._lockTimer);
        this.resumeVisible = false;
        this.ui.setResume(false);
      } else if (was && this.joined && !this.modal && !this.warping && this.state === 'playing' && !this.lockUnavailable) {
        this.showResume();
      }
    });
    document.addEventListener('pointerlockerror', () => this._handleLockFailure());
  }

  resumeGame() {
    if (!this.joined || this.modal || this.warping || this.state !== 'playing') return;
    this.audio.ensure();
    this.resumeVisible = false;
    this.ui.setResume(false);
    this.lastFrame = performance.now();
    this.requestLock(true);
  }

  openModal(name) {
    if (!this.joined || this.warping || this.state === 'dead') return;
    if (!['map', 'hangar', 'builder', 'help', 'armory'].includes(name)) return;
    if (this.modal === name) return;
    if (this.modal) this.closeModal(true);
    this.audio.ensure();
    this.modal = name;
    this.keys.clear();
    this.firing = false; this.aiming = false; this._dragLook = false; this._mouseDown = false;
    this.audio.setJet(false, 0);
    this.ui.hideInteract();
    this.resumeVisible = false;
    this.ui.setResume(false);
    if (this.mode === 'ship' && this.shipMesh) updateShipFlames(this.shipMesh, 0, false, this.t);
    this.viewHolder.visible = false;
    this.ownChar?.setVisible(false);
    if (document.pointerLockElement === this.canvas) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    const root = document.getElementById('modal-root');
    root.classList.remove('hidden');
    for (const id of ['map', 'hangar', 'builder', 'help', 'armory']) {
      document.getElementById(`modal-${id}`)?.classList.toggle('hidden', id !== name);
    }
    this.audio.open();
    if (name === 'map') {
      this.mapPanel.open();
    } else if (name === 'hangar') {
      this.hangarPanel.open();
      const canvas = document.getElementById('hangar-canvas');
      if (canvas) {
        if (!this.hangarPreview) this.hangarPreview = new HangarPreview(canvas);
        if (this._previewLoadout) this.hangarPreview.setShip(this._previewLoadout);
        this.hangarPreview.start();
      }
    } else if (name === 'builder') {
      this.builder.open({ ship: this.save.customBlueprint, rover: this.save.customRover }, this.builderKind || 'ship');
      this.progressMission('basis', 'basis_builder', 1, { silent: true });
    } else if (name === 'armory') {
      this.armoryPanel.open();
    }
  }

  closeModal(silent = false) {
    if (!this.modal) return;
    const was = this.modal;
    if (was === 'builder') this.builder.close();
    if (was === 'hangar') this.hangarPreview?.stop();
    this.modal = null;
    document.getElementById('modal-root')?.classList.add('hidden');
    for (const id of ['map', 'hangar', 'builder', 'help', 'armory']) document.getElementById(`modal-${id}`)?.classList.add('hidden');
    this.audio.close();
    this.lastFrame = performance.now();
    if (was === 'armory') this._refreshHotbar();
    if (!silent && this.joined && this.state === 'playing' && !this.warping) this.showResume();
  }

  // ─────────────────────────────────────────────────────────────
  // Input bindings
  // ─────────────────────────────────────────────────────────────
  _bindUi() {
    const joinForm = document.getElementById('join-form');
    joinForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.joined) return;
      const input = document.getElementById('name-input');
      await this.join(input?.value || '', { solo: false });
    });
    document.getElementById('solo-btn')?.addEventListener('click', async () => {
      if (this.joined) return;
      const input = document.getElementById('name-input');
      await this.join(input?.value || '', { solo: true });
    });

    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatPanel = document.getElementById('chat-panel');
    chatForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (chatInput?.value || '').trim().slice(0, 200);
      if (chatInput) { chatInput.value = ''; chatInput.blur(); }
      this.chatFocused = false;
      chatPanel?.classList.remove('focused');
      if (text && this.joined) {
        this.net.emit('chat', { text });
        this.audio.ensure(); this.audio.chat();
      }
      if (this.joined && this.state === 'playing' && !this.locked && !this.lockUnavailable && document.pointerLockElement !== this.canvas) this.showResume();
    });
    chatInput?.addEventListener('focus', () => {
      this.chatFocused = true;
      chatPanel?.classList.add('focused');
      this.keys.clear();
      this.firing = false; this.aiming = false; this._mouseDown = false;
    });
    chatInput?.addEventListener('blur', () => {
      this.chatFocused = false;
      chatPanel?.classList.remove('focused');
      if (this.joined && this.state === 'playing' && !this.modal && !this.warping && !this.resumeVisible && !this.locked && !this.lockUnavailable) this.showResume();
    });

    // Resume overlay
    document.getElementById('resume-btn')?.addEventListener('click', () => this.resumeGame());
    document.getElementById('leave-btn')?.addEventListener('click', () => this.leaveGame());
    document.getElementById('resume-overlay')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.resumeGame();
    });
    document.querySelectorAll('#resume-overlay [data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        if (['map', 'hangar', 'builder', 'help', 'armory'].includes(action)) {
          this.audio.ensure(); this.audio.click();
          this.openModal(action);
        }
      });
    });

    // Quick dock
    const dockMap = { 'dock-map': 'map', 'dock-hangar': 'hangar', 'dock-builder': 'builder', 'dock-armory': 'armory', 'dock-help': 'help' };
    for (const [id, action] of Object.entries(dockMap)) {
      document.getElementById(id)?.addEventListener('click', () => {
        if (!this.joined) return;
        this.audio.ensure(); this.audio.click();
        this.openModal(action);
      });
    }
    document.getElementById('dock-sound')?.addEventListener('click', () => this.toggleSound());
    document.getElementById('dock-focus')?.addEventListener('click', () => { if (this.joined) this.toggleFocusMode(); });
    document.getElementById('focus-exit')?.addEventListener('click', () => this.toggleFocusMode(false));
    document.getElementById('resume-focus-btn')?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleFocusMode(); });
    document.getElementById('chat-toggle')?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleChatCollapsed(); });
    document.getElementById('mission-toggle')?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleMissionCollapsed(); });

    // Modal closing
    const modalRoot = document.getElementById('modal-root');
    modalRoot?.addEventListener('mousedown', (e) => { if (e.target === modalRoot) this.closeModal(); });
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeModal());
    });

    // Maus-, Touchpad- und Touch-Steuerung:
    // · Mit Maus-Sperre: Bewegen = Umsehen, Links = Feuern, Rechts = Zielen, Rad = Waffe wechseln.
    // · Ohne Sperre (Touchpad, Browser ohne Pointer Lock): Klick aufs Spielfeld versucht die Sperre erneut;
    //   klappt sie nicht, umschauen mit Zwei-Finger-Wischen (Touchpad), Rechtsklick + Ziehen oder
    //   Finger-Ziehen (Touchscreen); Linksklick/Tippen feuert, Doppelklick versucht die Sperre erneut.
    document.addEventListener('mousemove', (e) => {
      if (!this.joined || !this.canControl()) return;
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && !(this.lockUnavailable && this._dragLook)) return;
      const dx = e.movementX || 0, dy = e.movementY || 0;
      if (Math.abs(dx) > 600 || Math.abs(dy) > 600) return;
      this._applyLook(dx, dy);
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.joined || !this.canControl()) return;
      const locked = document.pointerLockElement === this.canvas;
      if (!locked) {
        if (e.target !== this.canvas) return;
        if (!this.lockUnavailable) {
          // Ein Klick ins Spielfeld fragt die Maus-Sperre erneut an (z. B. nach Escape oder Modal).
          if (e.button === 0) this.requestLock();
          return;
        }
        if (e.button === 2) { this._dragLook = true; this.audio.ensure(); return; }
        if (e.button === 0) { this.firing = true; this._mouseDown = true; this.audio.ensure(); }
        return;
      }
      if (e.button === 0) { this.firing = true; this._mouseDown = true; this.audio.ensure(); }
      else if (e.button === 2) { this.aiming = true; }
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.firing = false; this._mouseDown = false; }
      else if (e.button === 2) { this.aiming = false; this._dragLook = false; }
    });
    // Mausrad / Zwei-Finger-Wischen:
    // · Mit Maus-Sperre: Waffe durchwechseln (zu Fuß).
    // · Ohne Sperre (Fallback): Zwei-Finger-Wischen schaut um – das ist die Geste, die Touchpads
    //   tatsächlich senden (sie erzeugen Rad-Ereignisse, kein Rechtsklick-Ziehen).
    window.addEventListener('wheel', (e) => {
      if (!this.joined || !this.canControl() || e.target !== this.canvas) return;
      const locked = document.pointerLockElement === this.canvas;
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = (e.deltaX || 0) * unit, dy = (e.deltaY || 0) * unit;
      if (this.lockUnavailable && !locked) {
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        e.preventDefault();
        this._applyLook(clamp(dx * 0.9, -150, 150), clamp(dy * 0.9, -150, 150));
        return;
      }
      if (this.mode !== 'foot' || Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      if (this.t - (this._wheelAt ?? -10) < 0.16) return;
      this._wheelAt = this.t;
      this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    // Touchscreen (Tablet/Handy): Finger-Ziehen = Umsehen, kurzes Tippen = Feuerstoß.
    // Greift nur, solange keine Maus-Sperre aktiv ist – mit Maus bleibt alles wie gewohnt.
    let touchId = null, touchX = 0, touchY = 0, touchMoved = 0, touchAt = 0;
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.joined || !this.canControl() || document.pointerLockElement === this.canvas) return;
      const t = e.changedTouches[0];
      if (touchId !== null || !t) return;
      touchId = t.identifier; touchX = t.clientX; touchY = t.clientY;
      touchMoved = 0; touchAt = performance.now();
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      if (touchId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== touchId) continue;
        const dx = t.clientX - touchX, dy = t.clientY - touchY;
        touchX = t.clientX; touchY = t.clientY;
        touchMoved += Math.abs(dx) + Math.abs(dy);
        if (this.joined && this.canControl()) this._applyLook(dx * 1.35, dy * 1.35);
      }
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchend', (e) => {
      if (touchId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== touchId) continue;
        const tap = touchMoved < 14 && performance.now() - touchAt < 300;
        touchId = null;
        if (tap && this.joined && this.canControl()) {
          this.audio.ensure();
          this.firing = true;
          clearTimeout(this._tapFireTimer);
          this._tapFireTimer = setTimeout(() => { this.firing = false; }, 170);
        }
      }
    }, { passive: true });
    this.canvas.addEventListener('touchcancel', () => { touchId = null; }, { passive: true });
    // Doppelklick ins Spielfeld: Maus-Sperre erneut versuchen (z. B. wenn sie anfangs nicht erlaubt war).
    this.canvas.addEventListener('dblclick', () => {
      if (!this.joined || !this.canControl() || document.pointerLockElement === this.canvas) return;
      if (this.lockUnavailable) this.requestLock(true);
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      this.keys.clear(); this.firing = false; this.aiming = false; this._mouseDown = false; this._dragLook = false;
      if (this.joined) this.audio.setJet(false, 0);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.keys.clear(); this.firing = false; this.aiming = false; }
    });
  }

  _applyLook(dx, dy) {
    if (this.mode === 'ship') {
      const sens = 0.0019 * (this.shipStats?.handling || 1);
      this.shipYaw -= dx * sens;
      const maxPitch = this.worldId === 'space' ? 1.5 : 1.02;
      this.shipPitch = clamp(this.shipPitch - dy * sens, -maxPitch, maxPitch);
    } else {
      const sens = this.aiming ? 0.0013 : 0.0022;
      this.player.yaw -= dx * sens;
      this.player.pitch = clamp(this.player.pitch - dy * sens, -1.45, 1.45);
    }
  }

  toggleSound() {
    this.audio.ensure();
    const muted = this.audio.toggleMute();
    this.ui.setSoundMuted(muted);
    this.ui.toast(muted ? 'Ton ausgeschaltet' : 'Ton eingeschaltet', 'info', muted ? '🔇' : '🔊');
  }

  // ── HUD-Layout: Fokus-Modus & einklappbare Panels ───────────
  _saveUiPrefs() {
    try { localStorage.setItem('kosmo-krach-ui-v1', JSON.stringify(this.uiPrefs)); } catch { /* ignore */ }
  }

  toggleFocusMode(force) {
    if (typeof force === 'boolean' && force === this.focusMode) return;
    this.focusMode = typeof force === 'boolean' ? force : !this.focusMode;
    this.uiPrefs.focus = this.focusMode;
    this.ui.setFocusMode(this.focusMode);
    this._saveUiPrefs();
    if (this.joined && this.state === 'playing' && !this.modal && !this.resumeVisible) {
      this.audio.ensure(); this.audio.click();
      this.ui.toast(this.focusMode
        ? 'Fokus-Modus: nur noch das Wichtigste im HUD · <b>[F2]</b> blendet alles zurück'
        : 'Vollständiges HUD wieder eingeblendet', 'info', this.focusMode ? '👁' : '🖥');
    }
  }

  toggleChatCollapsed(force) {
    const next = typeof force === 'boolean' ? force : !this.uiPrefs.chatCollapsed;
    this.uiPrefs.chatCollapsed = next;
    this.ui.setChatCollapsed(next);
    this._saveUiPrefs();
    if (next) { this.chatFocused = false; document.getElementById('chat-input')?.blur(); }
  }

  toggleMissionCollapsed(force) {
    const next = typeof force === 'boolean' ? force : !this.uiPrefs.missionCollapsed;
    this.uiPrefs.missionCollapsed = next;
    this.ui.setMissionCollapsed(next);
    this._saveUiPrefs();
  }

  focusChat() {
    if (!this.joined || this.state !== 'playing' || this.modal || this.warping) return;
    const input = document.getElementById('chat-input');
    if (!input) return;
    if (this.uiPrefs.chatCollapsed) this.toggleChatCollapsed(false);
    input.focus();
    this.chatFocused = true;
    document.getElementById('chat-panel')?.classList.add('focused');
    this.keys.clear(); this.firing = false; this.aiming = false;
  }

  _bindInput() {
    // Pfeiltasten wirken genau wie WASD – so lässt sich auch im Pfeiltasten-Block oder einhändig fliegen und laufen.
    const ARROW_ALIAS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
    window.addEventListener('keydown', (e) => {
      if (!this.joined) return;
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
      const alias = ARROW_ALIAS[e.code];
      if (alias) {
        if (!typing && !this.modal && !this.resumeVisible) {
          e.preventDefault();
          if (this.state === 'playing' && !e.repeat) this.keys.add(alias);
        }
        return;
      }
      if (e.code === 'Escape') {
        if (typing) { t.blur(); return; }
        if (this.modal) { e.preventDefault(); this.closeModal(); return; }
        return;
      }
      if (typing) return;
      if (e.code === 'F2') { e.preventDefault(); this.toggleFocusMode(); return; }
      if (this.modal) return;

      const key = e.key;
      const helpKey = key === '?' || e.code === 'Slash' || e.code === 'F1';

      if (this.resumeVisible) {
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.resumeGame(); return; }
        if (e.code === 'KeyM') { this.openModal('map'); return; }
        if (e.code === 'KeyH') { this.openModal('hangar'); return; }
        if (e.code === 'KeyB') { this.openModal('builder'); return; }
        if (e.code === 'KeyX') { this.openModal('armory'); return; }
        if (helpKey) { e.preventDefault(); this.openModal('help'); return; }
        if (e.code === 'KeyT') { this.toggleSound(); return; }
        return;
      }
      if (e.code === 'Enter') { e.preventDefault(); this.focusChat(); return; }
      if (e.code === 'Tab' || e.code === 'F1') e.preventDefault();
      if (this.state !== 'playing') return;

      if (e.code === 'KeyM') { this.openModal('map'); return; }
      if (e.code === 'KeyH') { this.openModal('hangar'); return; }
      if (e.code === 'KeyB') { this.openModal('builder'); return; }
      if (e.code === 'KeyX') { this.openModal('armory'); return; }
      if (helpKey) { e.preventDefault(); this.openModal('help'); return; }
      if (e.code === 'KeyT') { this.toggleSound(); return; }

      switch (e.code) {
        case 'KeyE':
          if (this.mode === 'foot' && this.nearInteract) this.activateInteractable(this.nearInteract);
          break;
        case 'KeyF':
          if (this.mode === 'foot') {
            const nearRover = this._isNearOwnRover();
            const nearShip = this._isNearOwnShip();
            if (nearRover && (!nearShip || this._roverDist() <= this._shipDist())) this.enterRover();
            else if (nearShip) this.enterShip();
          } else if (this.mode === 'rover') this.tryExitRover();
          else this.tryExitShip();
          break;
        case 'KeyG': this.triggerEmote(); break;
        case 'KeyQ': if (this.mode === 'foot') this.cycleWeapon(1); break;
        case 'KeyV': this.toggleView(); break;
        case 'Space': if (!e.repeat && this.mode === 'foot') this._jumpPressed = true; break;
        default: break;
      }
      if (/^Digit[1-5]$/.test(e.code) && this.mode === 'foot') {
        this.selectWeapon(this.save.arsenal[Number(e.code.slice(5)) - 1]);
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC'].includes(e.code)) {
        if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
        this.keys.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(ARROW_ALIAS[e.code] || e.code); });
  }

  // ─────────────────────────────────────────────────────────────
  // Weapons & actions
  // ─────────────────────────────────────────────────────────────
  selectWeapon(id, quiet = false) {
    const w = WEAPONS[id];
    if (!w) return;
    if (!this.save.arsenal.includes(id)) {
      if (!quiet) {
        this.audio.deny();
        this.ui.toast(`<b>${escapeHtml(w.name)}</b> ist nicht im Inventar · an der Waffenwand <b>[X]</b> einbauen oder finden: ${escapeHtml(w.found)}`, 'warn', '🔒');
      }
      return;
    }
    if (this.activeWeapon === id) return;
    this.activeWeapon = id;
    this._setViewModel(id);
    this.ownChar?.setWeapon(id);
    this.audio.click();
    this._refreshHotbar();
    this.fireCooldown = Math.min(this.fireCooldown, 0.1);
    if (!quiet) this.ui.toast(`Ausgerüstet: <b>${escapeHtml(w.name)}</b> · Inventarplatz [${this.save.arsenal.indexOf(id) + 1}] · ${escapeHtml(w.tooltip)}`, 'info', '🎯');
  }

  cycleWeapon(dir = 1) {
    const inv = this.save.arsenal.filter((id) => WEAPONS[id]);
    if (inv.length < 2) return;
    const idx = inv.indexOf(this.activeWeapon);
    const next = inv[(idx + dir + inv.length) % inv.length];
    this.selectWeapon(next);
  }

  toggleView() {
    if (this.mode !== 'foot' || !this.canControl()) return;
    this.thirdPerson = !this.thirdPerson;
    this.viewHolder.visible = !this.thirdPerson;
    if (!this.thirdPerson) this.ownChar?.setVisible(false);
    this.audio.click();
    this.ui.toast(`Kamera: <b>${this.thirdPerson ? '3. Person' : '1. Person'}</b> · mit <b>[V]</b> umschalten`, 'info', '🎥');
  }

  triggerEmote() {
    if (!this.canControl() || this.mode !== 'foot') return;
    const em = EMOTES[this._emoteIdx % EMOTES.length];
    this._emoteIdx++;
    this.player.emote = { kind: em.kind, start: performance.now() };
    this.net.emit('emote', { kind: em.kind });
    this.audio.emote();
    this.ui.toast(`Emote: <b>${em.label}</b> – deine Crew sieht dich tanzen!`, 'info', '🕺');
  }

  _raycastPlayers(origin, dir, maxDist) {
    let best = null;
    for (const r of this.remotes.values()) {
      if (r.world !== this.worldId || r.dead || r.mode === 'ship') continue;
      const cx = r.pos.x - origin.x, cy = r.pos.y + 1.05 - origin.y, cz = r.pos.z - origin.z;
      const tca = cx * dir.x + cy * dir.y + cz * dir.z;
      if (tca < 0 || tca > maxDist + 0.85) continue;
      const d2 = cx * cx + cy * cy + cz * cz - tca * tca;
      const r2 = 0.85 * 0.85;
      if (d2 > r2) continue;
      let t = tca - Math.sqrt(r2 - d2);
      if (t < 0) t = tca + Math.sqrt(r2 - d2);
      if (t < 0 || t > maxDist) continue;
      if (!best || t < best.t) {
        best = { id: r.id, t, point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t) };
      }
    }
    return best;
  }

  _tryFire() {
    const w = WEAPONS[this.activeWeapon];
    if (!w || this.fireCooldown > 0) return;
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this._fwd);
    if (w.type === 'tool') { this._useTorch(w); return; }
    this.fireCooldown = w.cooldown;
    this.audio.ensure();
    this.audio.weaponShot(w.id);
    this.viewKick = Math.min(1.4, this.viewKick + (w.type === 'melee' ? 0.95 : 0.55));
    this.shake = Math.min(1, this.shake + (w.type === 'shotgun' || w.type === 'melee' ? 0.2 : 0.07));
    // In Third-Person starten Schüsse am Astronauten (Auge), nicht an der Verfolgerkamera.
    const origin = this._v1.copy(this.camera.position);
    const fwd = this._v2.copy(this._fwd);
    if (this.thirdPerson) {
      origin.set(this.player.pos.x, this.player.pos.y + 1.5, this.player.pos.z);
      const ox = origin.x - this.camera.position.x, oy = origin.y - this.camera.position.y, oz = origin.z - this.camera.position.z;
      fwd.set(this._fwd.x * 60 - ox, this._fwd.y * 60 - oy, this._fwd.z * 60 - oz).normalize();
    }
    const right = this._v3.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = this._v4.setFromMatrixColumn(this.camera.matrixWorld, 1);
    const muzzle = this._v5.copy(origin).addScaledVector(fwd, 1.15).addScaledVector(right, 0.3).addScaledVector(up, -0.26).clone();
    this.effects.flash(muzzle, w.glow, 1.1, 0.07);
    const pellets = w.pellets || 1;
    let hitAny = false, hitPlayer = false;
    for (let i = 0; i < pellets; i++) {
      const dir = this._v6.copy(fwd);
      if (w.spread > 0) {
        dir.addScaledVector(right, (Math.random() - 0.5) * 2 * w.spread).addScaledVector(up, (Math.random() - 0.5) * 2 * w.spread).normalize();
      }
      let endT = w.range;
      let hit = null;
      const eh = this.enemies.raycast(origin, dir, w.range, this.worldId);
      if (eh) { endT = eh.dist; hit = { type: 'enemy', eh }; }
      const ph = this._raycastPlayers(origin, dir, endT);
      if (ph && ph.t < endT) { endT = ph.t; hit = { type: 'player', ph }; }
      const end = this._v7.copy(origin).addScaledVector(dir, endT);
      if (hit?.type === 'enemy') {
        const e = hit.eh;
        this.net.emit('enemyHit', { id: e.enemyId, damage: w.damage });
        this.enemies.flash(e.enemyId);
        this.effects.burst(e.point, w.glow, { count: w.type === 'shotgun' ? 3 : 6, speed: 9, life: 0.35, size: 0.8 });
        hitAny = true;
      } else if (hit?.type === 'player') {
        const h = hit.ph;
        this.net.emit('hit', { targetId: h.id, damage: w.damage, weapon: w.id });
        this.effects.burst(h.point, 0xffd0d8, { count: 5, speed: 8, life: 0.3, size: 0.75 });
        hitAny = true; hitPlayer = true;
      }
      const bdir = this._v8.copy(end).sub(muzzle);
      const blen = bdir.length();
      if (blen > 0.1) bdir.multiplyScalar(1 / blen);
      const speed = w.type === 'melee' ? 75 : w.type === 'shotgun' ? 130 : 180;
      const life = w.type === 'melee' ? 0.07 : Math.min(0.55, Math.max(0.04, (blen * 0.55) / speed));
      this.bolts.spawn({
        pos: muzzle.clone(), dir: bdir.clone(), speed, life, color: w.glow,
        length: w.type === 'melee' ? 1.7 : w.type === 'shotgun' ? 0.65 : 1.15,
        thickness: w.type === 'shotgun' ? 0.65 : 0.9, kind: 'player',
      });
    }
    if (w.type === 'melee') {
      const p = origin.clone().addScaledVector(fwd, 2.2);
      this.effects.ring(p, w.glow, 0.5, 5.2, 0.35);
      this.effects.burst(p, w.glow, { count: 14, speed: 10, life: 0.45, size: 1.0 });
    }
    if (hitAny) this.ui.hitmarker(hitPlayer ? '' : 'gold');
  }

  _useTorch(w) {
    this.camera.updateMatrixWorld();
    const origin = this.thirdPerson ? this._v1.set(this.player.pos.x, this.player.pos.y + 1.5, this.player.pos.z) : this.camera.position;
    const camDir = this.camera.getWorldDirection(this._fwd);
    let fwd = camDir;
    if (this.thirdPerson) {
      const ox = origin.x - this.camera.position.x, oy = origin.y - this.camera.position.y, oz = origin.z - this.camera.position.z;
      fwd = this._v2.set(camDir.x * 60 - ox, camDir.y * 60 - oy, camDir.z * 60 - oz).normalize();
    }
    let best = null, bestD = Infinity;
    for (const r of this.remotes.values()) {
      if (r.world !== this.worldId || r.dead || r.mode === 'ship') continue;
      const dx = r.pos.x - origin.x, dy = r.pos.y + 1.1 - origin.y, dz = r.pos.z - origin.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > w.range || d < 0.1) continue;
      const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d;
      if (dot < 0.86) continue;
      if (d < bestD) { bestD = d; best = r; }
    }
    this.fireCooldown = w.cooldown;
    this.viewKick = Math.min(1.2, this.viewKick + 0.25);
    const right = this._v3.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = this._v4.setFromMatrixColumn(this.camera.matrixWorld, 1);
    const flameStart = this._v5.copy(origin).addScaledVector(fwd, 0.85).addScaledVector(right, 0.24).addScaledVector(up, -0.24).clone();
    this.effects.burst(flameStart, 0xffb347, { count: 2, speed: 5, life: 0.22, size: 0.6, up: 0.2 });
    this.effects.flash(flameStart, 0xffb347, 1.2, 0.08);
    if (best) {
      const center = new THREE.Vector3(best.pos.x, best.pos.y + 1.1, best.pos.z);
      this.net.emit('heal', { targetId: best.id, amount: w.heal });
      this.effects.burst(center, 0x7dffc8, { count: 8, speed: 5, life: 0.5, size: 0.9 });
      this.ui.hitmarker('gold');
      this.audio.ensure(); this.audio.weaponShot('torch');
      return;
    }
    const toShip = this._v6.copy(this.shipPos).sub(origin);
    const ds = toShip.length();
    const dotShip = ds > 0.1 ? toShip.dot(fwd) / ds : 0;
    if (this.shipGroup.visible && ds < 13 && dotShip > 0.5 && this.shipHull < this.shipHullMax) {
      this.shipHull = Math.min(this.shipHullMax, this.shipHull + w.heal);
      this.effects.burst(this.shipPos, 0xffd27a, { count: 9, speed: 6, life: 0.5, size: 1.0 });
      this.audio.ensure(); this.audio.weaponShot('torch');
      return;
    }
    if (this.roverGroup.visible && this.roverHull < this.roverHullMax) {
      const rpos = this._v7.set(this.roverPos.x, this.roverPos.y + this.roverClearance, this.roverPos.z);
      const toRover = rpos.sub(origin);
      const dr = toRover.length();
      const dotRover = dr > 0.1 ? toRover.dot(fwd) / dr : 0;
      if (dr < 10 && dotRover > 0.5) {
        this.roverHull = Math.min(this.roverHullMax, this.roverHull + w.heal * 1.6);
        this.effects.burst(rpos, 0xffd27a, { count: 9, speed: 6, life: 0.5, size: 1.0 });
        this.audio.ensure(); this.audio.weaponShot('torch');
        this.ui.toast(`Rover repariert · Hülle ${Math.ceil(this.roverHull)}/${this.roverHullMax}`, 'info', '🔥');
        return;
      }
    }
    if (this.player.hp < this.player.maxHp - 0.5) {
      this.net.emit('heal', { targetId: this.myId, amount: w.heal });
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + w.heal);
      const fpos = new THREE.Vector3(origin.x + fwd.x * 1.6, this.player.pos.y + 1.0, origin.z + fwd.z * 1.6);
      this.effects.burst(fpos, 0xffd27a, { count: 6, speed: 4, life: 0.45, size: 0.75 });
      this.audio.ensure(); this.audio.weaponShot('torch');
    }
  }

  _nearOwnShip() {
    if (!this.shipGroup.visible) return false;
    const dx = this.shipPos.x - this.player.pos.x, dz = this.shipPos.z - this.player.pos.z;
    const dy = (this.shipPos.y - this.shipClearance) - this.player.pos.y;
    return Math.hypot(dx, dz) < 7.4 && Math.abs(dy) < 9;
  }
  _isNearOwnShip() { return this.mode === 'foot' && !this.player.dead && this._nearOwnShip(); }

  enterShip() {
    if (this.mode !== 'foot' || !this._nearOwnShip()) return;
    this.mode = 'ship';
    this.player.vel.set(0, 0, 0);
    this.player.emote = null;
    this.shipThrottle = 0; this.shipBoostActive = false; this.fireCooldown = 0;
    this._shipMoved = true;
    this._snapShipCamera();
    this.viewHolder.visible = false;
    this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'ship', this.shipStats);
    this.ui.hideInteract();
    this.audio.ensure(); this.audio.open();
    this.ui.toast(`<b>${escapeHtml(this.currentShipName())}</b> startklar · <b>[W]</b> Schub · <b>[M]</b> Sternenkarte · <b>[F]</b> aussteigen`, 'info', '🚀');
    this._lastStateEmit = -10;
  }

  tryExitShip() {
    if (this.mode !== 'ship') return;
    if (this.worldId === 'space') {
      // Im All bedeutet [F]: auf dem nächsten Planeten landen (wenn du nah genug bist).
      const near = this.world?.nearestPlanet?.(this.shipPos, this.world.landingMargin);
      if (near) this._landOnPlanet(near.planet.id);
      else { this.audio.deny(); this.ui.toast('Flieg näher an einen Planeten heran, um dort zu landen.', 'info', '🪐'); }
      return;
    }
    const gY = this._groundYAt(this.shipPos.x, this.shipPos.z);
    const above = this.shipPos.y - this.shipClearance - gY;
    if (above > 6.5) { this.audio.deny(); this.ui.toast('Zu hoch zum Aussteigen – sinke mit <b>[C]</b> und lande sanft.', 'warn', '🪂'); return; }
    if (this.shipVel.length() > 36) { this.audio.deny(); this.ui.toast('Zu schnell – nimm erst Schub weg <b>[S]</b> und lande.', 'warn', '🛑'); return; }
    this._parkShipHere();
    const p = this.player;
    const rx = Math.cos(this.shipYaw), rz = -Math.sin(this.shipYaw);
    p.pos.set(this.shipPos.x + rx * 3.0, 0, this.shipPos.z + rz * 3.0);
    this.world?.clampPos(p.pos);
    p.pos.y = this._groundYAt(p.pos.x, p.pos.z);
    p.vel.set(0, 0, 0); p.grounded = true; p.yaw = this.shipYaw; p.pitch = 0; p.emote = null;
    this.mode = 'foot';
    this.camera.position.set(p.pos.x, p.pos.y + 1.58, p.pos.z);
    this.camera.rotation.set(0, p.yaw, 0, 'YXZ');
    this.camera.fov = 72; this.camera.updateProjectionMatrix();
    this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'foot');
    this.audio.land();
    this._lastStateEmit = -10;
  }

  // ─────────────────────────────────────────────────────────────
  // Eigener Rover
  // ─────────────────────────────────────────────────────────────
  _roverDist() {
    return Math.hypot(this.roverPos.x - this.player.pos.x, this.roverPos.z - this.player.pos.z);
  }
  _shipDist() {
    return Math.hypot(this.shipPos.x - this.player.pos.x, this.shipPos.z - this.player.pos.z);
  }
  _nearOwnRover() {
    if (!this.save.customRoverBuilt || !this.roverGroup?.visible) return false;
    const dy = this.roverPos.y - this.player.pos.y;
    return this._roverDist() < 4.8 && Math.abs(dy) < 3.4;
  }
  _isNearOwnRover() { return this.mode === 'foot' && !this.player.dead && this._nearOwnRover(); }

  _snapRoverCamera() {
    const sy = Math.sin(this.roverYaw), cy = Math.cos(this.roverYaw);
    const gy = this.roverPos.y + this.roverClearance;
    this.camera.position.set(this.roverPos.x + sy * 8.4, gy + 3.6, this.roverPos.z + cy * 8.4);
    this._lookTarget.set(this.roverPos.x - sy * 5, gy + 1.3, this.roverPos.z - cy * 5);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._lookTarget);
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
  }

  enterRover() {
    if (this.mode !== 'foot' || !this._nearOwnRover() || !this.roverLoadout) return;
    this.mode = 'rover';
    this.player.vel.set(0, 0, 0);
    this.player.emote = null;
    this.roverVel.set(0, 0, 0);
    this.fireCooldown = 0;
    this._snapRoverCamera();
    this.viewHolder.visible = false;
    this.ownChar?.setVisible(false);
    this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'rover', this.roverLoadout.stats);
    this.ui.hideInteract();
    this.audio.ensure(); this.audio.open();
    this.ui.toast(`<b>${escapeHtml(this.currentRoverName())}</b> fahrbereit · <b>[W]</b> Gas · <b>[S]</b> Bremse · <b>[A]/[D]</b> Lenken · <b>[Leertaste]</b> Handbremse · <b>[Shift]</b> Boost · <b>[F]</b> aussteigen`, 'info', '🛞');
    this._lastStateEmit = -10;
  }

  tryExitRover() {
    if (this.mode !== 'rover') return;
    if (this.roverVel.length() > 14) { this.audio.deny(); this.ui.toast('Zu schnell zum Aussteigen – bremse mit <b>[S]</b> oder der Handbremse <b>[Leertaste]</b>.', 'warn', '🛑'); return; }
    const p = this.player;
    const rx = Math.cos(this.roverYaw), rz = -Math.sin(this.roverYaw);
    p.pos.set(this.roverPos.x + rx * 3.0, 0, this.roverPos.z + rz * 3.0);
    this.world?.clampPos(p.pos);
    p.pos.y = this._groundYAt(p.pos.x, p.pos.z);
    p.vel.set(0, 0, 0); p.grounded = true; p.yaw = this.roverYaw; p.pitch = 0; p.emote = null;
    this.roverVel.set(0, 0, 0);
    this.mode = 'foot';
    this.camera.position.set(p.pos.x, p.pos.y + 1.58, p.pos.z);
    this.camera.rotation.set(0, p.yaw, 0, 'YXZ');
    this.camera.fov = 72; this.camera.updateProjectionMatrix();
    this.ui.renderHotbar(this.save.arsenal, this.activeWeapon, 'foot');
    this.audio.land();
    this._lastStateEmit = -10;
  }

  _updateRover(dt) {
    const stats = this.roverLoadout?.stats;
    const world = this.world;
    if (!stats || !world) return;
    const f = this.factors;
    const keys = this.keys;
    const throttleIn = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const steerIn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const handbrake = keys.has('Space');
    const wantBoost = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && throttleIn > 0 && this.roverBoost > 1;
    const sy = Math.sin(this.roverYaw), cy = Math.cos(this.roverYaw);
    const fwd = this._fwd.set(-sy, 0, -cy);
    const right = this._v1.set(cy, 0, -sy);
    let vF = this.roverVel.x * fwd.x + this.roverVel.z * fwd.z;
    let vR = this.roverVel.x * right.x + this.roverVel.z * right.z;
    const envGrip = clamp(1 - (f.gravity - 1) * 0.22, 0.78, 1.18) * clamp(1.06 - (f.pressure - 1) * 0.1, 0.9, 1.08);
    const maxSpeed = stats.speed * clamp(f.shipSpeedFactor, 0.9, 1.06) * (wantBoost ? 1.32 : 1);
    const accel = stats.accel * (wantBoost ? 1.55 : 1) * envGrip;

    // Steering gets quicker with speed; reversing flips the steering like a real car.
    const speedNow = Math.hypot(vF, vR);
    const steerScale = (0.55 + Math.min(1, speedNow / 9) * 1.15) * (vF < -0.6 ? -1 : 1);
    if (!handbrake || speedNow > 2) this.roverYaw += steerIn * stats.handling * envGrip * steerScale * dt;

    if (throttleIn > 0) vF += accel * dt;
    else if (throttleIn < 0) vF -= accel * 0.8 * dt;
    else vF = damp(vF, 0, 1.5, dt);
    if (handbrake) vF = damp(vF, 0, 3.6, dt);
    vF = clamp(vF, -maxSpeed * (handbrake ? 0.4 : 0.45), maxSpeed);

    // Gravity pulls the rover downhill along the slope.
    const hF = this._groundYAt(this.roverPos.x + fwd.x * 1.3, this.roverPos.z + fwd.z * 1.3);
    const hB = this._groundYAt(this.roverPos.x - fwd.x * 1.3, this.roverPos.z - fwd.z * 1.3);
    const slopeF = (hF - hB) / 2.6;
    vF -= 9.81 * f.gravity * slopeF * dt * 0.5;
    if (Math.abs(vF) > maxSpeed) vF = damp(vF, Math.sign(vF) * maxSpeed, 4, dt);

    // Lateral grip keeps the rover from sliding sideways (handbrake loosens it).
    vR = damp(vR, 0, stats.grip * (handbrake ? 1.3 : 9.5) * envGrip, dt);
    this.roverVel.set(fwd.x * vF + right.x * vR, 0, fwd.z * vF + right.z * vR);

    this.roverPos.x += this.roverVel.x * dt;
    this.roverPos.z += this.roverVel.z * dt;
    const clamped = world.clampPos(this.roverPos);
    if (clamped) this.roverVel.multiplyScalar(0.2);

    // Follow the terrain, stay glued to the ground (with a tiny fall for drops).
    const gY = this._groundYAt(this.roverPos.x, this.roverPos.z);
    if (gY >= this.roverPos.y - 0.55) { this.roverPos.y = gY; this.roverVy = 0; }
    else {
      this.roverVy -= 9.81 * f.gravity * dt;
      this.roverPos.y += this.roverVy * dt;
      if (this.roverPos.y <= gY) { this.roverPos.y = gY; this.roverVy = 0; this.audio.land(); }
    }

    // Boost tank
    if (wantBoost) this.roverBoost = Math.max(0, this.roverBoost - 28 * dt);
    else this.roverBoost = Math.min(stats.maxBoost || 100, this.roverBoost + 15 * dt);

    // Repair drone slowly patches the hull up after a few calm seconds.
    if (stats.repair > 0 && this.t - this._roverLastHitAt > 4) this.roverHull = Math.min(this.roverHullMax, this.roverHull + stats.repair * dt);

    // Lava burns the rover too.
    const hz = world.hazardAt ? world.hazardAt(this.roverPos.x, this.roverPos.z, this.roverPos.y + 0.5) : null;
    if (hz) {
      this._hazardTimer += dt;
      if (this._hazardTimer >= 0.8) {
        this._hazardTimer = 0;
        this._roverLastHitAt = this.t;
        this.roverHull = Math.max(1, this.roverHull - 10);
        this.shake = Math.min(1, this.shake + 0.25);
        this.effects.burst(this._v2.set(this.roverPos.x, this.roverPos.y + 0.5, this.roverPos.z), 0xff7a2f, { count: 10, speed: 6, life: 0.5, size: 0.95, up: 0.9 });
        this.ui.toast('Heiß! Der Rover steht in Lava · Hülle −10', 'warn', '🌋');
      }
    } else this._hazardTimer = 0;

    // Sync the pilot position with the rover so pickups, missions and world updates just work.
    const p = this.player;
    p.pos.set(this.roverPos.x, this.roverPos.y, this.roverPos.z);
    p.vel.set(this.roverVel.x, 0, this.roverVel.z);
    p.grounded = true;
    p.pitch = 0;

    this._applyRoverPose(dt);
    const wheelSpeed = (vF / 0.42) * dt;
    for (const w of this.roverMesh?.userData?.wheels || []) w.rotation.x -= wheelSpeed;

    // Dust kick-up behind the wheels
    if (this.roverPos.y > gY - 0.3 && speedNow > 4) {
      this._roverDust -= dt;
      if (this._roverDust <= 0) {
        this._roverDust = 0.07;
        const dustCol = this.worldId === 'cryon' ? 0xdff6ff : this.worldId === 'ignis' ? 0xff8a4a : this.worldId === 'thalassa' ? 0xbff4ff : 0xd9b98a;
        this.effects.burst(this._v2.set(this.roverPos.x - fwd.x * 1.4, this.roverPos.y + 0.25, this.roverPos.z - fwd.z * 1.4), dustCol, { count: 2, speed: 2.4, life: 0.45, size: 0.7, up: 0.4 });
      }
    }

    // Chase camera
    const gy = this.roverPos.y + this.roverClearance;
    const camDist = 8.4 + Math.min(2.6, speedNow * 0.07) + (wantBoost ? 1.0 : 0);
    this._camTarget.set(this.roverPos.x - fwd.x * camDist, gy + 3.5, this.roverPos.z - fwd.z * camDist);
    const cg = this._groundYAt(this._camTarget.x, this._camTarget.z) + 0.9;
    if (this._camTarget.y < cg) this._camTarget.y = cg;
    const lam = 5.5;
    this.camera.position.x = damp(this.camera.position.x, this._camTarget.x, lam, dt);
    this.camera.position.y = damp(this.camera.position.y, this._camTarget.y, lam, dt);
    this.camera.position.z = damp(this.camera.position.z, this._camTarget.z, lam, dt);
    this._lookTarget.set(this.roverPos.x + fwd.x * 5, gy + 1.3, this.roverPos.z + fwd.z * 5);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._lookTarget);
    if (this.shake > 0.005) {
      this.camera.rotation.x += (Math.random() - 0.5) * 0.016 * this.shake;
      this.camera.rotation.y += (Math.random() - 0.5) * 0.016 * this.shake;
    }
    const tFov = 72 + (wantBoost ? 7 : 0) + Math.min(5, speedNow * 0.12);
    if (Math.abs(this.camera.fov - tFov) > 0.08) { this.camera.fov = damp(this.camera.fov, tFov, 5, dt); this.camera.updateProjectionMatrix(); }
    this.viewHolder.visible = false;
    this.ownChar?.setVisible(false);
    this.audio.setJet(true, 0.12 + Math.abs(vF) / maxSpeed * 0.2 + (wantBoost ? 0.3 : 0));
  }

  // ─────────────────────────────────────────────────────────────
  // Per-frame simulation
  // ─────────────────────────────────────────────────────────────
  _updateFoot(dt) {
    const p = this.player;
    const world = this.world;
    if (!world) return;
    const f = this.factors;
    const keys = this.keys;
    const fwdIn = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const strIn = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && fwdIn > 0 && !this.aiming;
    const moving = fwdIn !== 0 || strIn !== 0;
    if (moving && p.emote) p.emote = null;
    if (p.emote && performance.now() - p.emote.start > 3200) p.emote = null;

    const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
    let wishX = -sinY * fwdIn + cosY * strIn;
    let wishZ = -cosY * fwdIn - sinY * strIn;
    const wl = Math.hypot(wishX, wishZ);
    if (wl > 1) { wishX /= wl; wishZ /= wl; }
    // Luftdruck und Gravitation wirken auf das Lauftempo (dichter Druck bremst, dünne Luft macht flink).
    const envFoot = clamp(f.shipSpeedFactor, 0.86, 1.05);
    let maxSpeed = 5.5 * envFoot;
    if (sprint) maxSpeed = 8.6 * envFoot;
    if (this.aiming) maxSpeed *= 0.62;

    const surface = world.surfaceAt ? world.surfaceAt(p.pos.x, p.pos.z, p.pos.y) : 'ground';
    const ice = surface === 'ice' && p.grounded;
    this._onIce = ice;

    if (p.grounded) {
      if (moving) {
        const lam = ice ? 2.0 : 13;
        p.vel.x = damp(p.vel.x, wishX * maxSpeed, lam, dt);
        p.vel.z = damp(p.vel.z, wishZ * maxSpeed, lam, dt);
      } else {
        const lam = ice ? 0.35 : 11;
        p.vel.x = damp(p.vel.x, 0, lam, dt);
        p.vel.z = damp(p.vel.z, 0, lam, dt);
      }
    } else if (moving) {
      p.vel.x = damp(p.vel.x, wishX * maxSpeed, 3.0, dt);
      p.vel.z = damp(p.vel.z, wishZ * maxSpeed, 3.0, dt);
    } else {
      p.vel.x = damp(p.vel.x, 0, 0.15, dt);
      p.vel.z = damp(p.vel.z, 0, 0.15, dt);
    }

    // Jump – same initial jump speed everywhere, gravity scales the arc
    if (this._jumpPressed && p.grounded) {
      p.vel.y = 7.5;
      p.grounded = false;
      p.jumpAt = this.t;
      this.audio.jump();
      if (ice) { p.vel.x *= 1.25; p.vel.z *= 1.25; }
    }
    this._jumpPressed = false;

    // Jetpack – thrust & drain depend on atmospheric pressure
    const spaceHeld = keys.has('Space');
    let jetActive = false;
    if (!p.grounded && spaceHeld && p.jetFuel > 0.5 && (this.t - p.jumpAt) > 0.12) {
      p.vel.y += f.jetAccel * dt;
      const cap = 6.8 + (1 - Math.min(1, f.gravity)) * 1.6;
      p.vel.y = Math.min(p.vel.y, cap);
      p.jetFuel = Math.max(0, p.jetFuel - f.jetDrain * dt);
      jetActive = true;
    }
    if (!jetActive) p.jetFuel = Math.min(100, p.jetFuel + (p.grounded ? 30 : 10) * dt);
    this.audio.setJet(jetActive, 0.85);
    if (jetActive) {
      this._jetFx = (this._jetFx || 0) - dt;
      if (this._jetFx <= 0) {
        this._jetFx = 0.045;
        this.effects.burst(this._v1.set(p.pos.x, p.pos.y + 0.45, p.pos.z), 0x66e6ff, { count: 2, speed: 4.5, life: 0.3, size: 0.75 });
      }
    }

    // Integrate horizontal movement
    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;
    if (world.clampPos(p.pos)) { p.vel.x *= 0.1; p.vel.z *= 0.1; }

    // Ground handling
    const gY = this._groundYAt(p.pos.x, p.pos.z);
    if (p.grounded) {
      if (p.pos.y - gY > 0.9) p.grounded = false; // walked off a ledge
      else { p.pos.y = gY; p.vel.y = 0; }
    }
    if (!p.grounded) {
      p.vel.y -= 9.81 * f.gravity * dt;
      if (p.vel.y < -62) p.vel.y = -62;
      p.pos.y += p.vel.y * dt;
      if (p.pos.y <= gY) {
        const impact = -p.vel.y;
        p.pos.y = gY; p.vel.y = 0; p.grounded = true;
        if (impact > 5) {
          this.audio.land();
          this.effects.ring(this._v1.set(p.pos.x, gY + 0.08, p.pos.z), 0xcfe9ff, 0.4, 2.6, 0.3);
        }
      }
    }
    if (p.pos.y < gY) p.pos.y = gY;

    // Lava hazard
    this._inLava = false;
    if (world.hazardAt) {
      const hz = world.hazardAt(p.pos.x, p.pos.z, p.pos.y);
      if (hz) {
        this._inLava = true;
        this._hazardTimer += dt;
        if (this._hazardTimer >= 0.8) {
          this._hazardTimer = 0;
          this.net.emit('hazard', { amount: hz.amount, kind: hz.type });
          this.audio.ensure(); this.audio.damage();
          this.effects.burst(this._v1.set(p.pos.x, p.pos.y + 0.3, p.pos.z), 0xff7a2f, { count: 12, speed: 6, life: 0.6, size: 1.0, up: 1.1 });
        }
      } else this._hazardTimer = 0;
    }

    // Weapon fire
    if (this.firing) this._tryFire();

    // Camera + head bob
    const hSpeed = Math.hypot(p.vel.x, p.vel.z);
    const movingGround = p.grounded && hSpeed > 0.4;
    if (movingGround) this.bobPhase += dt * (5.2 + hSpeed * 1.15); else this.bobPhase += dt * 1.2;
    const bobAmt = Math.min(1, hSpeed / 5);
    const bobY = movingGround ? Math.sin(this.bobPhase * 2) * 0.032 * bobAmt : 0;
    const bobX = movingGround ? Math.cos(this.bobPhase) * 0.022 * bobAmt : 0;
    const emoteActive = !!p.emote;
    const tp = this.thirdPerson;
    const eyeY = p.pos.y + 1.58 + bobY + (this._inLava ? Math.sin(this.t * 28) * 0.012 : 0);
    if (tp) {
      // Third-person chase camera behind the astronaut
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      const dist = this.aiming ? 3.9 : 5.4;
      const camX = p.pos.x + sinY * cp * dist;
      const camY = eyeY + 0.75 - sp * dist;
      const camZ = p.pos.z + cosY * cp * dist;
      const groundAtCam = this._groundYAt(camX, camZ) + 0.5;
      this.camera.position.set(camX, Math.max(camY, groundAtCam), camZ);
      this._lookTarget.set(p.pos.x - sinY * cp * 7, eyeY - 0.16 + sp * 7, p.pos.z - cosY * cp * 7);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this._lookTarget);
      if (emoteActive) this.camera.rotation.y += Math.sin(this.t * 9) * 0.03;
      if (this.shake > 0.005) {
        this.camera.rotation.x += (Math.random() - 0.5) * 0.02 * this.shake;
        this.camera.rotation.y += (Math.random() - 0.5) * 0.02 * this.shake;
      }
      const targetFov = this.aiming ? 56 : 68;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) { this.camera.fov = damp(this.camera.fov, targetFov, 10, dt); this.camera.updateProjectionMatrix(); }
    } else {
      this.camera.position.set(p.pos.x, eyeY, p.pos.z);
      this.camera.rotation.set(p.pitch + (emoteActive ? Math.sin(this.t * 8.5) * 0.025 : 0), p.yaw + (emoteActive ? Math.sin(this.t * 9) * 0.05 : 0), 0, 'YXZ');
      if (this.shake > 0.005) {
        this.camera.rotation.x += (Math.random() - 0.5) * 0.02 * this.shake;
        this.camera.rotation.y += (Math.random() - 0.5) * 0.02 * this.shake;
      }
      const targetFov = this.aiming ? 59 : 72;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) { this.camera.fov = damp(this.camera.fov, targetFov, 10, dt); this.camera.updateProjectionMatrix(); }
    }

    // Own funny astronaut in third-person
    if (this.ownChar) {
      const showOwn = tp && !p.dead;
      this.ownChar.setVisible(showOwn);
      if (showOwn) {
        this.ownChar.setPosition(p.pos.x, p.pos.y, p.pos.z);
        this.ownChar.root.rotation.y = p.yaw;
        this.ownChar.update(dt, {
          speed: hSpeed, grounded: p.grounded, jetpack: !!jetActive, jetLevel: 0.9,
          emote: emoteActive ? p.emote.kind : null,
          emoteElapsed: emoteActive ? Math.max(0, (performance.now() - p.emote.start) / 1000) : 0,
          aim: this.aiming || this.firing, aimPitch: p.pitch,
        });
      }
    }

    // First-person view model
    this.viewHolder.visible = !tp && !p.dead;
    if (!tp) {
      this.viewHolder.position.set(bobX * 0.55, -bobY * 0.65 + Math.sin(this.t * 1.6) * 0.004, 0);
      this.viewHolder.rotation.set(this.viewKick * 0.11, 0, 0);
      if (this.viewModel) {
        this.viewModel.position.z = -0.9 + this.viewKick * 0.085;
        this.viewModel.position.y = -0.4 - this.viewKick * 0.02;
      }
    }
  }

  _updateShip(dt) {
    const f = this.factors;
    const stats = this.shipStats;
    const keys = this.keys;
    const world = this.world;
    if (!world || !stats) return;
    const inSpace = this.worldId === 'space';
    const yawIn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const thrIn = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const climbIn = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') ? 1 : 0);

    // Schwere Welten machen das Schiff träge, leichte Welten wendig.
    const envHandling = clamp((1 / Math.sqrt(f.gravity)) * clamp(1.05 - 0.05 * f.pressure, 0.92, 1.02), 0.82, 1.22);
    this.shipYaw += yawIn * 1.25 * stats.handling * envHandling * dt;
    this.shipThrottle = damp(this.shipThrottle, thrIn > 0 ? 1 : thrIn < 0 ? -0.45 : 0, 2.4, dt);
    const wantBoost = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && thrIn > 0 && this.shipBoost > 1;
    this.shipBoostActive = wantBoost;
    if (wantBoost) this.shipBoost = Math.max(0, this.shipBoost - 23 * dt);
    else this.shipBoost = Math.min(this.shipBoostMax || 100, this.shipBoost + 13 * dt);
    // Repair drone patches the hull after a few calm seconds (if built in)
    if (stats.repair > 0 && this.t - this._shipLastHitAt > 4) this.shipHull = Math.min(this.shipHullMax, this.shipHull + stats.repair * dt);

    const sy = Math.sin(this.shipYaw), cy = Math.cos(this.shipYaw), cp = Math.cos(this.shipPitch), sp = Math.sin(this.shipPitch);
    const fwd = this._fwd.set(-sy * cp, sp, -cy * cp);
    const maxSpeed = stats.speed * f.shipSpeedFactor * (wantBoost ? 1.5 : 1);
    const targetFwdSpeed = this.shipThrottle >= 0 ? this.shipThrottle * maxSpeed : this.shipThrottle * maxSpeed * 0.5;
    // Im All gleitet das Schiff träger (Drift-Gefühl), in Atmosphären reagiert es direkter.
    const driftK = inSpace ? 0.6 : 1;
    this.shipVel.x = damp(this.shipVel.x, fwd.x * targetFwdSpeed, 1.15 * driftK, dt);
    this.shipVel.z = damp(this.shipVel.z, fwd.z * targetFwdSpeed, 1.2 * driftK, dt);
    this.shipVel.y = damp(this.shipVel.y, fwd.y * targetFwdSpeed, 1.35 * driftK, dt);
    if (climbIn !== 0) this.shipVel.y += climbIn * 16.5 * (inSpace ? 1 : f.climbFactor) * dt;
    if (!inSpace) this.shipVel.y -= (f.gravity - 1) * 5.5 * dt; // high gravity pulls the ship down, low gravity lets it float

    const maxSp = stats.speed * f.shipSpeedFactor * 1.78;
    const spNow = this.shipVel.length();
    if (spNow > maxSp) this.shipVel.multiplyScalar(maxSp / spNow);
    this.shipPos.addScaledVector(this.shipVel, dt);

    if (inSpace) {
      // Freier Flug im Sektor – ohne Grenze und ohne Wand: Wer über den Rand hinausfliegt,
      // taucht auf der Gegenseite (Antipode) wieder in den Sektor ein.
      const dC = Math.hypot(this.shipPos.x, this.shipPos.z);
      if (dC > SPACE_FIELD_RADIUS) {
        const s = SPACE_FIELD_RADIUS / dC;
        this.shipPos.x = -this.shipPos.x * s;
        this.shipPos.z = -this.shipPos.z * s;
        this.shipVel.x *= 0.3; this.shipVel.z *= 0.3;
        this._snapShipCamera();
        this.effects.ring(this.shipPos.clone(), 0x7fe9ff, 2.2, 30, 0.8);
        if (this.t - this._boundWarnAt > 3) {
          this._boundWarnAt = this.t;
          this.ui.toast('Sektor-Rundflug: Du tauchst auf der Gegenseite wieder in Sektor 7 ein.', 'info', '🌌');
        }
      }
      if (this.shipPos.y > SPACE_WRAP_Y) { this.shipPos.y = -SPACE_WRAP_Y; this._snapShipCamera(); }
      else if (this.shipPos.y < -SPACE_WRAP_Y) { this.shipPos.y = SPACE_WRAP_Y; this._snapShipCamera(); }
      const hit = world.collide?.(this.shipPos, this.shipVel);
      if (hit && this.t - this._boundWarnAt > 4) {
        this._boundWarnAt = this.t;
        this.ui.toast(`<b>${escapeHtml(hit.name)}</b> voraus – flieg näher heran und lande mit <b>[F]</b>.`, 'info', '🪐');
      }
    } else {
      // Abflug ins All: hoch über der Welt (SPACE_ESCAPE_Y) ODER seitlich über ihren Luftraum hinaus.
      // Es gibt keine Wand und keine Sektorgrenze – das Schiff fliegt einfach weiter ins All.
      const exitR = world.exitRadius || 124;
      const out = this.shipPos.y >= SPACE_ESCAPE_Y || Math.hypot(this.shipPos.x, this.shipPos.z) >= exitR;
      if (out) {
        if (this.t >= (this._spaceRetryAt || 0)) {
          this._enterSpace();
          return;
        }
        // Während eines kurzen Wiederholungs-Stopps nach Fehlversuch nicht weiter ins Nichts fliegen.
        if (this.shipPos.y > SPACE_ESCAPE_Y) this.shipPos.y = SPACE_ESCAPE_Y;
      }
    }
    const gY = inSpace ? -9999 : this._groundYAt(this.shipPos.x, this.shipPos.z);
    const minY = gY + this.shipClearance;
    if (!inSpace && this.shipPos.y < minY) {
      if (this.shipVel.y < -16) {
        const impact = -this.shipVel.y;
        this.shake = Math.min(1, this.shake + 0.5);
        this.damageFlash = Math.max(this.damageFlash, 0.25);
        this.audio.ensure(); this.audio.land();
        this.effects.ring(this._v1.set(this.shipPos.x, gY + 0.4, this.shipPos.z), 0xffcf7a, 1, 7, 0.4);
        if (this.shipHull > 1) {
          const dmg = Math.min(30, Math.max(1, Math.round((impact - 14) * 1.4)));
          this.shipHull = Math.max(1, this.shipHull - dmg);
          this.ui.toast(`Rumms! Unsanfte Landung · Hülle −${dmg} · Der Schweißbrenner repariert dein Schiff.`, 'warn', '🛠');
          this.effects.burst(this._v1.set(this.shipPos.x, gY + 0.6, this.shipPos.z), 0xffb347, { count: 14, speed: 8, life: 0.6, size: 0.9, up: 0.6 });
        }
      }
      this.shipPos.y = minY;
      if (this.shipVel.y < 0) this.shipVel.y = 0;
      this.shipVel.x *= Math.exp(-0.8 * dt);
      this.shipVel.z *= Math.exp(-0.8 * dt);
    }
    if (!inSpace && this.shipPos.y > 132) { this.shipPos.y = 132; if (this.shipVel.y > 0) this.shipVel.y = 0; }

    this.shipRoll = damp(this.shipRoll, yawIn * 0.42 * Math.min(1.3, stats.handling), 3.5, dt);
    this._applyShipPose();
    if (this.shipMesh) updateShipFlames(this.shipMesh, Math.max(0.16, this.shipThrottle > 0 ? this.shipThrottle + (wantBoost ? 0.55 : 0) : 0.18), true, this.t);
    this.audio.setJet(true, 0.35 + Math.max(0, this.shipThrottle) * 0.35 + (wantBoost ? 0.45 : 0));

    // Third-person chase camera
    const camDist = 10.6 + Math.min(4.5, spNow * 0.055) + (wantBoost ? 1.2 : 0);
    this._camTarget.set(this.shipPos.x - fwd.x * camDist, this.shipPos.y - fwd.y * camDist + 3.1, this.shipPos.z - fwd.z * camDist);
    if (this._camTarget.y < gY + 0.7) this._camTarget.y = gY + 0.7;
    const lam = 5.0;
    this.camera.position.x = damp(this.camera.position.x, this._camTarget.x, lam, dt);
    this.camera.position.y = damp(this.camera.position.y, this._camTarget.y, lam, dt);
    this.camera.position.z = damp(this.camera.position.z, this._camTarget.z, lam, dt);
    this._lookTarget.set(this.shipPos.x + fwd.x * 9, this.shipPos.y + fwd.y * 9 + 1.25, this.shipPos.z + fwd.z * 9);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._lookTarget);
    if (this.shake > 0.005) {
      this.camera.rotation.x += (Math.random() - 0.5) * 0.018 * this.shake;
      this.camera.rotation.y += (Math.random() - 0.5) * 0.018 * this.shake;
    }
    const tFov = 72 + (wantBoost ? 8 : 0) + Math.min(6, spNow * 0.045);
    if (Math.abs(this.camera.fov - tFov) > 0.08) { this.camera.fov = damp(this.camera.fov, tFov, 5, dt); this.camera.updateProjectionMatrix(); }
    this.viewHolder.visible = false;
    this.ownChar?.setVisible(false);

    if (this.firing) this._fireShipLaser();
  }

  _fireShipLaser() {
    if (this.fireCooldown > 0 || !this.shipMesh) return;
    const stats = this.shipStats;
    this.fireCooldown = stats.cooldown;
    this.audio.ensure(); this.audio.shipLaser();
    this.shake = Math.min(1, this.shake + 0.12);
    this.camera.updateMatrixWorld();
    const camPos = this._v1.copy(this.camera.position);
    this.camera.getWorldDirection(this._fwd);
    const aimDir = this._fwd.clone();
    const pal = SHIP_PALETTES[this.shipLoadout?.palette] || SHIP_PALETTES.cyan;
    const glowColor = pal.glow;
    const muzzles = this.shipMesh.userData.muzzles || [];
    const right = this._v2.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = this._v3.setFromMatrixColumn(this.camera.matrixWorld, 1);
    let anyHit = false;
    for (let i = 0; i < 2; i++) {
      const dir = aimDir.clone().addScaledVector(right, (Math.random() - 0.5) * 0.01).addScaledVector(up, (Math.random() - 0.5) * 0.01).normalize();
      let endPoint;
      let boltLife;
      const eh = this.enemies.raycast(camPos, dir, 195, this.worldId);
      if (eh) {
        endPoint = eh.point.clone();
        boltLife = clamp(eh.dist / 240, 0.1, 1.15);
        this.net.emit('enemyHit', { id: eh.enemyId, damage: stats.boltDamage });
        this.enemies.flash(eh.enemyId);
        this.effects.burst(endPoint, glowColor, { count: 7, speed: 10, life: 0.35, size: 0.9 });
        this.ui.hitmarker('gold');
        anyHit = true;
      } else {
        endPoint = camPos.clone().addScaledVector(dir, 185);
        boltLife = 1.0;
      }
      let mpos;
      if (muzzles.length) {
        this._muzzleIdx = (this._muzzleIdx + 1) % muzzles.length;
        this.shipMesh.updateMatrixWorld(true);
        mpos = muzzles[this._muzzleIdx].getWorldPosition(new THREE.Vector3());
      } else {
        mpos = this.shipPos.clone().addScaledVector(aimDir, 2.2).addScaledVector(up, -0.3);
      }
      const bdir = endPoint.clone().sub(mpos);
      const dist = bdir.length();
      if (dist > 0.5) bdir.multiplyScalar(1 / dist); else bdir.copy(dir);
      this.bolts.spawn({ pos: mpos, dir: bdir, speed: 240, life: boltLife, color: glowColor, length: 3.1, thickness: 0.85, kind: 'ship' });
      this.effects.flash(mpos, glowColor, 2.2, 0.07);
    }
    void anyHit;
  }

  _updateLightning() {
    if (this.t < this._nextLightning) return;
    this._nextLightning = this.t + 4 + Math.random() * 5;
    this.world?.env?.triggerLightning?.(0.75 + Math.random() * 0.35);
  }

  _updateInteractionPrompt() {
    if (!this.joined || this.state !== 'playing' || this.modal || this.warping || this.resumeVisible || this.chatFocused) {
      this.ui.hideInteract();
      this.nearInteract = null;
      return;
    }
    if (this.mode === 'ship') {
      this.nearInteract = null;
      if (this.worldId === 'space') {
        const near = this.world?.nearestPlanet?.(this.shipPos, this.world.landingMargin);
        if (near) this.ui.showInteract(`Auf ${near.planet.name} landen`, 'F');
        else this.ui.hideInteract();
        return;
      }
      const gY = this._groundYAt(this.shipPos.x, this.shipPos.z);
      const above = this.shipPos.y - this.shipClearance - gY;
      if (above < 6.5 && this.shipVel.length() < 36) this.ui.showInteract('Sanft landen & aussteigen', 'F');
      else this.ui.hideInteract();
      return;
    }
    if (this.mode === 'rover') {
      this.nearInteract = null;
      if (this.roverVel.length() > 14) this.ui.showInteract('Zum Aussteigen bremsen', 'F');
      else this.ui.showInteract('Aussteigen & Rover abstellen', 'F');
      return;
    }
    let best = null, bestD = Infinity;
    if (this.world?.interactables) {
      for (const it of this.world.interactables) {
        if (it.kind === 'beacon' && it.active) continue;
        const dx = it.pos.x - this.player.pos.x, dz = it.pos.z - this.player.pos.z;
        const d = Math.hypot(dx, dz);
        if (d <= it.radius && d < bestD) { best = it; bestD = d; }
      }
    }
    this.nearInteract = best;
    if (best) { this.ui.showInteract(best.label, 'E'); return; }
    const nearRover = this._isNearOwnRover();
    const nearShip = this._isNearOwnShip();
    if (nearRover && (!nearShip || this._roverDist() <= this._shipDist())) { this.ui.showInteract(`In ${this.currentRoverName()} einsteigen (Rover)`, 'F'); return; }
    if (nearShip) { this.ui.showInteract(`In ${this.currentShipName()} einsteigen`, 'F'); return; }
    this.ui.hideInteract();
  }

  _updateHud(dt) {
    const world = this.world;
    if (!world) return;
    const inShip = this.mode === 'ship';
    const inRover = this.mode === 'rover';
    const inVehicle = inShip || inRover;
    const vel = inRover ? this.roverVel : inShip ? this.shipVel : this.player.vel;
    const speed = vel.length();
    const roverStats = this.roverLoadout?.stats;
    const boostActive = inRover ? (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && speed > 1 : this.shipBoostActive;
    let sub;
    if (inRover) {
      sub = `Im Fahrzeug · ${this.currentRoverName()}`;
      if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) sub += ' · Boost!';
      if (this.roverHull < this.roverHullMax * 0.35) sub += ' · Hülle schwach!';
    } else if (inShip) {
      sub = `Im Schiff · ${this.currentShipName()}`;
      if (this.worldId === 'space' && this.world) {
        const inRange = this.world.nearestPlanet?.(this.shipPos, this.world.landingMargin);
        if (inRange) sub = `Im Schiff · Landung auf ${inRange.planet.name} · [F]`;
        else {
          const near = this.world.nearestPlanet?.(this.shipPos);
          if (near) sub = `Im Schiff · Kurs: ${near.planet.name} · ${Math.max(1, Math.round(near.dist))} m`;
        }
      }
      if (this.shipBoostActive) sub += ' · Nachbrenner!';
    } else if (!this.player.grounded && this.keys.has('Space')) {
      sub = `Jetpack · ${world.config.shortName}`;
    } else {
      sub = `Zu Fuß · ${world.config.shortName}`;
      if (this._onIce) sub += ' · Eisfläche – rutschig!';
    }
    this.ui.updateSpeed(speed, sub);
    this.ui.updateCompass(inRover ? this.roverYaw : inShip ? this.shipYaw : this.player.yaw);
    const hp = this.player.hp;
    const activeStats = inRover ? roverStats : this.shipStats;
    this.ui.updateVitals({
      mode: this.mode, hp, maxHp: this.player.maxHp, jet: this.player.jetFuel,
      hull: inRover ? this.roverHull : this.shipHull,
      maxHull: inRover ? this.roverHullMax : this.shipHullMax,
      boost: inRover ? this.roverBoost : this.shipBoost,
      boostMax: inRover ? (roverStats?.maxBoost || 100) : (this.shipBoostMax || 100),
      boostActive,
      shield: activeStats?.shield || 0,
      repair: activeStats?.repair || 0,
      dead: this.state === 'dead', hazard: this._inLava,
    });
    const low = (!inVehicle && this.state === 'playing' && hp < 40) ? (1 - hp / 40) * 0.85 : 0;
    const speedVig = inRover
      ? (boostActive ? 0.8 : Math.max(0, Math.min(0.45, (speed / Math.max(1, roverStats?.speed || 20) - 0.82) * 1.1)))
      : inShip ? (this.shipBoostActive ? 0.85 : Math.max(0, Math.min(0.5, (speed / Math.max(1, this.shipStats.speed) - 0.85) * 1.4))) : 0;
    this.ui.updateVignettes(low, Math.max(this.damageFlash, this._inLava ? 0.4 : 0), speedVig);
    this.ui.setCrosshair(this.mode, this.aiming && this.mode === 'foot');
  }

  _onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    if (!this.renderer) return;
    const pr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (pr !== this.pixelRatio) {
      this.pixelRatio = pr;
      this.renderer.setPixelRatio(pr);
      this.composer.setPixelRatio(pr);
    }
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  _tick(now) {
    if (!this.joined) { this.raf = 0; return; }
    this.raf = requestAnimationFrame(this._tickBound);
    const dt = Math.min(0.05, Math.max(0.0005, (now - this.lastFrame) / 1000 || 0.016));
    this.lastFrame = now;
    this.t += dt;

    const control = this.canControl();
    if (control) {
      if (this.mode === 'foot') this._updateFoot(dt);
      else if (this.mode === 'rover') this._updateRover(dt);
      else this._updateShip(dt);
    } else {
      this.audio.setJet(false, 0);
      if (this.state === 'playing' && this.mode === 'foot' && this.world) {
        // keep camera at eye height while menus pause the simulation
        this.viewHolder.visible = false;
        this.ownChar?.setVisible(false);
      } else if (this.state === 'playing' && this.mode === 'ship' && this.world) {
        this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      } else if (this.state === 'playing' && this.mode === 'rover' && this.world) {
        this.fireCooldown = Math.max(0, this.fireCooldown - dt);
        this.viewHolder.visible = false;
        this.ownChar?.setVisible(false);
      }
      if (this.state === 'dead' && this.world) {
        const remain = Math.max(0, (this.player.respawnAt - Date.now()) / 1000);
        this.ui.updateDeath(remain, remain / 2);
      }
    }
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.healFlash = Math.max(0, this.healFlash - dt * 2.5);
    this.viewKick = damp(this.viewKick, 0, 11, dt);

    if (this.world) {
      const center = this.mode === 'ship' ? this.shipPos : this.mode === 'rover' ? this.roverPos : this.player.pos;
      for (const u of this.world.updates || []) { try { u(dt, this.t, center); } catch (err) { console.warn('[world update]', err); } }
      for (const a of this.world.animated || []) { try { a.update?.(dt, this.t); } catch { /* keep the frame alive */ } }
      this.world.env?.update(dt, this.t, this.camera, center);
      if (this.worldId === 'morvex') this._updateLightning();
      if (control && (this.mode === 'foot' || this.mode === 'rover')) this._updatePickups();
    }

    this._updateRemotes(dt);
    this.enemies.update(dt, this.t, this.worldId, this.camera);
    this.effects.update(dt);
    this.bolts.update(dt);
    this._updateInteractionPrompt();

    // Solo-Pause: Menü/Pause offen → Server friert die Welt ein, solange alle Spieler pausiert sind.
    const wantPaused = this.state === 'playing' && (!!this.modal || this.resumeVisible);
    if (wantPaused !== this._pausedSent) { this._pausedSent = wantPaused; this.net.emit('pause', { paused: wantPaused }); }

    if (this.t - this._lastStateEmit > 0.095) { this._lastStateEmit = this.t; this._emitState(); }

    if (this.world) {
      this._updateHud(dt);
      this.camera.updateMatrixWorld();
      this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
      const labels = this.enemies.getLabels(this.worldId);
      this.ui.updateEnemyLabels(labels, this.camera, this.width, this.height, this.camera.position);
      this.composer.render();
    }
  }
}
