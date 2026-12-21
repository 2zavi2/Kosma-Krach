import * as THREE from 'three';
import {
  BLOCKS, BLOCK_ORDER, BLOCK_CATEGORIES, GRID_BOUNDS, SHIP_PALETTES, PALETTE_ORDER,
  DEFAULT_CUSTOM_BLUEPRINT, DEFAULT_ROVER_BLUEPRINT, READY_PRESETS, SHIP_DRIVE_BLOCKS, cellKey, inBounds,
  validateBlueprint, canPlacePart, canRemovePart, computeStats, computeRoverStats, blueprintToMap, disconnectedParts,
} from './shipData.js';
import { createBlockMesh, disposeBlockMesh, isSharedShipMaterial } from './shipMesh.js';
import { getGlowTexture } from './textures.js';
import { clamp, damp } from './utils.js';

const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const clone = (o) => JSON.parse(JSON.stringify(o));
const CELL_HALF = 0.47;

function rayAabb(ray, cx, cy, cz, h) {
  let tmin = -Infinity, tmax = Infinity;
  const o = ray.origin, d = ray.direction;
  for (const [oc, dc, c] of [[o.x, d.x, cx], [o.y, d.y, cy], [o.z, d.z, cz]]) {
    if (Math.abs(dc) < 1e-7) {
      if (oc < c - h || oc > c + h) return null;
    } else {
      let t1 = (c - h - oc) / dc;
      let t2 = (c + h - oc) / dc;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : 0;
}

export class ShipBuilder {
  constructor({ mount, audio, onSave }) {
    this.mount = mount;
    this.audio = audio;
    this.onSave = onSave;
    this.isOpen = false;
    this.kind = 'ship';
    this.blueprints = { ship: clone(DEFAULT_CUSTOM_BLUEPRINT), rover: clone(DEFAULT_ROVER_BLUEPRINT) };
    this.blueprint = this.blueprints.ship;
    this.selectedType = 'hull';
    this.pendingRot = 0;
    this.history = [];
    this.hover = null;
    this.cameraState = { yaw: 0.72, pitch: 0.46, dist: 12.5, target: new THREE.Vector3(0, 0.2, 0) };
    this.stats = computeStats(this.blueprint, {});
    this.valid = { valid: true };
    this._domBuilt = false;
    this._raf = 0;
    this._lastT = 0;
    this._toastTimer = null;
    this._spawnAnims = [];
    this._buildUi();
    this._initThree();
  }

  _defaultBp(kind) {
    return clone(kind === 'rover' ? DEFAULT_ROVER_BLUEPRINT : DEFAULT_CUSTOM_BLUEPRINT);
  }

  // ── UI ─────────────────────────────────────────────────────
  _buildUi() {
    const readyHtml = READY_PRESETS.map((pr) => `
            <div class="ready-row">
              <button type="button" class="ready-card" data-ready="${pr.kind}" title="${pr.title} in den Builder laden"><span class="ready-ico">${pr.icon}</span><span class="ready-txt"><b>${pr.title}</b><small>${pr.sub}</small></span></button>
              <button type="button" class="ready-spawn" data-ready-spawn="${pr.kind}" title="${pr.title} sofort spawnen">⚡ Spawnen</button>
            </div>`).join('');
    this.mount.innerHTML = `
      <div class="builder-shell">
        <aside class="builder-panel builder-left">
          <div class="builder-panel-head">
            <span class="eyebrow">Bauteile</span>
            <span class="builder-count" id="builder-count">0/64</span>
          </div>
          <div class="builder-cats" id="builder-cats"></div>
          <div class="builder-palette" id="builder-palette"></div>
          <div class="builder-block-info" id="builder-block-info"></div>
        </aside>
        <div class="builder-stage" id="builder-stage">
          <canvas id="builder-canvas"></canvas>
          <div class="builder-hints">
            <span><b>Linksklick</b> Block setzen</span>
            <span><b>Rechtsklick</b> entfernen</span>
            <span><b>Ziehen</b> Kamera</span>
            <span><b>R</b> drehen</span>
            <span><b>Mausrad</b> zoomen</span>
            <span><b>Strg+Z</b> zurück</span>
          </div>
          <div class="builder-toast" id="builder-toast"></div>
          <div class="builder-stage-top">
            <span class="chip chip-cyan" id="builder-mode-chip">Raster-Modus · Blöcke docken nur an Nachbarn an</span>
          </div>
          <div class="builder-status" id="builder-status"></div>
          <div class="builder-zoom">
            <button type="button" class="icon-btn" id="builder-zoom-in" title="Hineinzoomen">+</button>
            <button type="button" class="icon-btn" id="builder-zoom-out" title="Herauszoomen">−</button>
            <button type="button" class="icon-btn" id="builder-reset-view" title="Ansicht zurücksetzen">⟲</button>
          </div>
        </div>
        <aside class="builder-panel builder-right">
          <div class="builder-panel-head">
            <span class="eyebrow" id="builder-data-label">Schiffsdaten</span>
            <span class="builder-class" id="builder-class">Eigenbau</span>
          </div>
          <div class="builder-kind" id="builder-kind" role="tablist" aria-label="Gefährtentyp">
            <button type="button" class="kind-btn active" data-kind="ship" role="tab">🚀 Raumschiff</button>
            <button type="button" class="kind-btn" data-kind="rover" role="tab">🛞 Fahrzeug</button>
          </div>
          <div class="builder-ready" id="builder-ready">
            <div class="tip-title">Schnellstart · fertige Gefährte</div>${readyHtml}
          </div>
          <label class="field-label" for="builder-name" id="builder-name-label">Schiffsname</label>
          <input id="builder-name" class="text-input builder-name" maxlength="18" autocomplete="off" spellcheck="false" />
          <div class="builder-paint" id="builder-paint"></div>
          <div class="builder-stats" id="builder-stats"></div>
          <div class="builder-actions">
            <button type="button" class="btn btn-primary btn-wide" id="builder-save">Speichern &amp; Übernehmen</button>
            <div class="builder-actions-row">
              <button type="button" class="btn btn-ghost btn-sm" id="builder-undo">↶ Zurück</button>
              <button type="button" class="btn btn-ghost btn-sm" id="builder-template">Vorlage</button>
              <button type="button" class="btn btn-ghost btn-sm" id="builder-clear">Leeren</button>
            </div>
          </div>
          <div class="builder-tips">
            <div class="tip-title">So baust du</div>
            <ol>
              <li>Wähle links einen Block.</li>
              <li>Klicke auf einen <b>leuchtenden Rasterplatz</b> neben deinem Schiff.</li>
              <li>Mit <b>R</b> drehst du Düsen und Flügel vor dem Setzen.</li>
              <li>Rechtsklick entfernt Blöcke, solange alles verbunden bleibt.</li>
              <li>Schiff: mindestens eine Düse. Fahrzeug: mindestens 2 Räder.</li>
              <li><b>Faule</b> drücken oben bei <b>Komet-1</b> oder <b>Wüstenfloh</b> einfach <b>⚡ Spawnen</b>.</li>
            </ol>
          </div>
        </aside>
      </div>`;
    this.el = {
      count: this.mount.querySelector('#builder-count'),
      cats: this.mount.querySelector('#builder-cats'),
      palette: this.mount.querySelector('#builder-palette'),
      info: this.mount.querySelector('#builder-block-info'),
      stage: this.mount.querySelector('#builder-stage'),
      canvas: this.mount.querySelector('#builder-canvas'),
      toast: this.mount.querySelector('#builder-toast'),
      status: this.mount.querySelector('#builder-status'),
      name: this.mount.querySelector('#builder-name'),
      paint: this.mount.querySelector('#builder-paint'),
      stats: this.mount.querySelector('#builder-stats'),
      save: this.mount.querySelector('#builder-save'),
      undo: this.mount.querySelector('#builder-undo'),
      template: this.mount.querySelector('#builder-template'),
      clear: this.mount.querySelector('#builder-clear'),
      zoomIn: this.mount.querySelector('#builder-zoom-in'),
      zoomOut: this.mount.querySelector('#builder-zoom-out'),
      resetView: this.mount.querySelector('#builder-reset-view'),
      classChip: this.mount.querySelector('#builder-class'),
      kind: this.mount.querySelector('#builder-kind'),
      dataLabel: this.mount.querySelector('#builder-data-label'),
      nameLabel: this.mount.querySelector('#builder-name-label'),
      modeChip: this.mount.querySelector('#builder-mode-chip'),
      ready: this.mount.querySelector('#builder-ready'),
    };
    this.activeCat = 'Alle';
    this._renderCats();
    this._renderPaint();
    this._bindUi();
  }

  _renderCats() {
    const cats = ['Alle', ...BLOCK_CATEGORIES];
    this.el.cats.innerHTML = cats.map((c) => `<button type="button" class="builder-cat ${c === this.activeCat ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('');
  }

  _renderPalette() {
    const hasCockpit = this.blueprint.parts.some((p) => p.t === 'cockpit');
    const list = BLOCK_ORDER.filter((id) => this.activeCat === 'Alle' || BLOCKS[id].cat === this.activeCat);
    this.el.palette.innerHTML = list.map((id) => {
      const b = BLOCKS[id];
      const locked = id === 'cockpit' && hasCockpit;
      return `<button type="button" class="block-card ${id === this.selectedType ? 'active' : ''} ${locked ? 'locked' : ''}" data-block="${id}" ${locked ? 'title="Das Cockpit ist schon vorhanden"' : ''}>
        <span class="block-glyph">${b.icon}</span>
        <span class="block-meta"><span class="block-name">${b.name}</span><span class="block-cat">${b.cat}</span></span>
        ${locked ? '<span class="block-lock">1×</span>' : ''}
      </button>`;
    }).join('');
    const b = BLOCKS[this.selectedType] || BLOCKS.hull;
    const statBits = [];
    if (b.stats.hull) statBits.push(`+${b.stats.hull} Hülle`);
    if (b.stats.speed) statBits.push(`+${b.stats.speed} Tempo`);
    if (b.stats.handling) statBits.push(`${b.stats.handling > 0 ? '+' : ''}${b.stats.handling} Wendigkeit`);
    if (b.stats.fire) statBits.push(`+${b.stats.fire} Angriff`);
    if (b.stats.thrust) statBits.push(`+${b.stats.thrust} Schub`);
    if (b.stats.shield) statBits.push(`+${Math.round(b.stats.shield * 1.25)} % Schild`);
    if (b.stats.repair) statBits.push(`+${(b.stats.repair * 0.6).toFixed(1)} Hülle/s`);
    if (b.stats.boost) statBits.push(`+${b.stats.boost} Boost`);
    if (b.stats.neon) statBits.push('Leuchtet');
    this.el.info.innerHTML = `<div class="block-info-title"><span>${b.icon}</span>${b.name}</div><p>${b.desc}</p><div class="block-info-stats">${statBits.map((s) => `<span>${s}</span>`).join('')}</div>`;
    this.el.palette.querySelectorAll('.block-card').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.block;
        if (id === 'cockpit' && this.blueprint.parts.some((p) => p.t === 'cockpit')) {
          this._toast('Es kann nur ein Cockpit geben.', 'warn');
          this.audio?.deny?.();
          return;
        }
        this.selectedType = id;
        this.audio?.click?.();
        this._renderPalette();
        this._refreshGhost();
        this._refreshHover();
      });
    });
  }

  _renderPaint() {
    this.el.paint.innerHTML = `<div class="field-label">Lackierung</div><div class="paint-row">` + PALETTE_ORDER.map((id) => {
      const p = SHIP_PALETTES[id];
      return `<button type="button" class="paint-swatch ${this.blueprint.palette === id ? 'active' : ''}" data-palette="${id}" title="${p.name}" style="--sw1:${p.css};--sw2:${p.css2}"></button>`;
    }).join('') + `</div><div class="paint-name">${SHIP_PALETTES[this.blueprint.palette]?.name || ''}</div>`;
    this.el.paint.querySelectorAll('.paint-swatch').forEach((el) => {
      el.addEventListener('click', () => {
        this._pushHistory();
        this.blueprint.palette = el.dataset.palette;
        this.audio?.click?.();
        this._rebuildParts();
        this._renderPaint();
      });
    });
  }

  _bindUi() {
    this.el.cats.addEventListener('click', (e) => {
      const btn = e.target.closest('.builder-cat');
      if (!btn) return;
      this.activeCat = btn.dataset.cat;
      this.audio?.click?.();
      this._renderCats();
      this._renderPalette();
    });
    this.el.kind.addEventListener('click', (e) => {
      const btn = e.target.closest('.kind-btn');
      if (!btn) return;
      this._switchKind(btn.dataset.kind);
    });
    this.el.ready.addEventListener('click', (e) => {
      const spawn = e.target.closest('[data-ready-spawn]');
      if (spawn) { this._spawnReady(spawn.dataset.readySpawn); return; }
      const card = e.target.closest('[data-ready]');
      if (card) this._applyReady(card.dataset.ready);
    });
    this.el.name.addEventListener('input', () => {
      this.blueprint.name = this.el.name.value.slice(0, 18);
    });
    this.el.save.addEventListener('click', () => this._save());
    this.el.undo.addEventListener('click', () => this._undo());
    this.el.template.addEventListener('click', () => {
      this._pushHistory();
      const keepName = this.blueprint.name;
      const template = this._defaultBp(this.kind);
      template.name = keepName || template.name;
      this.blueprint = template;
      this.blueprints[this.kind] = this.blueprint;
      this.pendingRot = 0;
      this.audio?.open?.();
      this._rebuildParts(true);
    });
    this.el.clear.addEventListener('click', () => {
      const cockpit = this.blueprint.parts.find((p) => p.t === 'cockpit') || { t: 'cockpit', x: 0, y: 0, z: 0, r: 0 };
      this._pushHistory();
      this.blueprint.parts = [clone(cockpit)];
      this.audio?.close?.();
      this._rebuildParts(true);
    });
    this.el.zoomIn.addEventListener('click', () => { this.cameraState.dist = clamp(this.cameraState.dist - 1.6, 5.5, 23); });
    this.el.zoomOut.addEventListener('click', () => { this.cameraState.dist = clamp(this.cameraState.dist + 1.6, 5.5, 23); });
    this.el.resetView.addEventListener('click', () => this._resetCamera());

    const c = this.el.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    c.addEventListener('pointermove', (e) => this._onPointerMove(e));
    c.addEventListener('pointerup', (e) => this._onPointerUp(e));
    c.addEventListener('pointercancel', () => { this.drag = null; });
    c.addEventListener('pointerleave', () => { if (!this.drag) { this.pointerInside = false; this.hover = null; this._refreshHover(); } });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cameraState.dist = clamp(this.cameraState.dist * (1 + Math.sign(e.deltaY) * 0.09), 5.5, 23);
    }, { passive: false });
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    if (window.ResizeObserver) {
      this._resizeObs = new ResizeObserver(() => { if (this.isOpen) this._resize(); });
      this._resizeObs.observe(this.el.stage);
    }
  }

  _switchKind(kind, { silent = false } = {}) {
    const next = kind === 'rover' ? 'rover' : 'ship';
    if (next === this.kind) return;
    this.blueprints[this.kind] = this.blueprint;
    this.kind = next;
    this.blueprint = this.blueprints[next];
    this.history = [];
    this.pendingRot = 0;
    this.selectedType = 'hull';
    if (!silent) this.audio?.click?.();
    this._updateKindUi();
    this.el.name.value = this.blueprint.name || '';
    this._renderPaint();
    this._rebuildParts(true);
    if (!silent) this._toast(next === 'rover' ? 'Fahrzeug-Modus: baue einen Rover mit mindestens 2 Rädern.' : 'Raumschiff-Modus: baue ein Schiff mit mindestens einer Düse.', 'info');
  }

  _updateKindUi() {
    const isRover = this.kind === 'rover';
    this.el.kind.querySelectorAll('.kind-btn').forEach((b) => b.classList.toggle('active', b.dataset.kind === this.kind));
    if (this.el.dataLabel) this.el.dataLabel.textContent = isRover ? 'Fahrzeugdaten' : 'Schiffsdaten';
    if (this.el.nameLabel) this.el.nameLabel.textContent = isRover ? 'Fahrzeugname' : 'Schiffsname';
    if (this.el.modeChip) this.el.modeChip.textContent = isRover ? 'Fahrzeug-Modus · Rover für Planetenexpeditionen' : 'Raster-Modus · Blöcke docken nur an Nachbarn an';
  }

  // ── Fertige Gefährte (Schnellstart) ────────────────────────
  _applyReady(kind, { toast = true } = {}) {
    const preset = READY_PRESETS.find((p) => p.kind === kind) || READY_PRESETS[0];
    const targetKind = preset.kind;
    if (this.kind !== targetKind) {
      this._switchKind(targetKind, { silent: true });
      this.history = [];
    } else {
      this._pushHistory();
    }
    const bp = clone(preset.blueprint);
    this.blueprint = { name: bp.name, palette: bp.palette, parts: bp.parts };
    this.blueprints[targetKind] = this.blueprint;
    this.pendingRot = 0;
    this.selectedType = bp.parts.some((p) => p.t === 'laser') ? 'laser' : bp.parts.some((p) => p.t === 'cannon') ? 'cannon' : 'hull';
    this.audio?.open?.();
    this._resetCamera();
    this._rebuildParts(true);
    if (toast) this._toast(`${preset.title} geladen – „Speichern & Übernehmen“ oder „⚡ Spawnen“ drücken.`, 'info');
    return preset;
  }

  _spawnReady(kind) {
    const preset = this._applyReady(kind, { toast: false });
    this._save();
    return preset;
  }

  // ── Three.js scene ─────────────────────────────────────────
  _initThree() {
    const canvas = this.el.canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d19);
    scene.fog = new THREE.FogExp2(0x060d19, 0.018);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);

    scene.add(new THREE.HemisphereLight(0xb8e6ff, 0x17233b, 1.15));
    scene.add(new THREE.AmbientLight(0x8fb4e8, 0.35));
    const key = new THREE.DirectionalLight(0xfff4e0, 2.6);
    key.position.set(8, 13, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -10; key.shadow.camera.right = 10;
    key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
    key.shadow.camera.near = 1; key.shadow.camera.far = 40;
    key.shadow.bias = -0.0006;
    scene.add(key);
    const rimCyan = new THREE.PointLight(0x44d8ff, 190, 34, 2);
    rimCyan.position.set(-8, 4.5, -7);
    scene.add(rimCyan);
    const rimWarm = new THREE.PointLight(0xffa64d, 150, 30, 2);
    rimWarm.position.set(7, 2.5, -8);
    scene.add(rimWarm);
    const fill = new THREE.PointLight(0x6fa8ff, 60, 26, 2);
    fill.position.set(0, 8, 9);
    scene.add(fill);

    // Hangar / showcase environment
    const envGroup = new THREE.Group();
    scene.add(envGroup);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0d1729, roughness: 0.42, metalness: 0.7 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(11, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.72;
    floor.receiveShadow = true;
    envGroup.add(floor);
    const grid = new THREE.PolarGridHelper(10.4, 12, 7, 64, 0x2a6d98, 0x17344e);
    grid.position.y = -2.7;
    grid.material.transparent = true; grid.material.opacity = 0.55;
    envGroup.add(grid);
    // glowing trim rings
    for (const [r, tube, col] of [[9.8, 0.08, 0x38d8ff], [6.9, 0.045, 0xffb347]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 90), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.7), transparent: true, opacity: 0.55, toneMapped: false }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -2.68;
      envGroup.add(ring);
    }
    // faint holo beam under the build volume
    this.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd8ff).multiplyScalar(1.1), transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.7, 48, 1, true), this.beamMat);
    beam.position.y = -2.34;
    envGroup.add(beam);
    // hangar gantry arches
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x1a2a44, roughness: 0.5, metalness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(12 + i * 2.4, 0.22 + i * 0.08, 8, 64, Math.PI), gantryMat);
      arch.position.set(0, -2.7, -8 - i * 3);
      envGroup.add(arch);
    }
    const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd8ff).multiplyScalar(1.8), toneMapped: false });
    for (const x of [-9, 9]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 11, 0.16), stripMat);
      bar.position.set(x, 2.4, -6);
      envGroup.add(bar);
    }
    // floating dust motes
    const N = 110;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = -2 + Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22 - 4;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x8fe6ff, size: 0.08, transparent: true, opacity: 0.6, map: getGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    envGroup.add(this.dust);

    this.partsGroup = new THREE.Group();
    scene.add(this.partsGroup);
    this.slotsGroup = new THREE.Group();
    scene.add(this.slotsGroup);
    this.ghostGroup = new THREE.Group();
    scene.add(this.ghostGroup);
    this.removeGroup = new THREE.Group();
    scene.add(this.removeGroup);

    // Ghost overlay (green/red frame) + removal highlight
    this.ghostFrameMat = new THREE.LineBasicMaterial({ color: 0x5dffa8, transparent: true, opacity: 0.95 });
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.98, 0.98, 0.98));
    this.ghostFrame = new THREE.LineSegments(frameGeo, this.ghostFrameMat);
    this.ghostGroup.add(this.ghostFrame);
    this.ghostBlockHolder = new THREE.Group();
    this.ghostGroup.add(this.ghostBlockHolder);
    this.removeFrame = new THREE.LineSegments(frameGeo.clone(), new THREE.LineBasicMaterial({ color: 0xff5566, transparent: true, opacity: 0.95 }));
    this.removeGroup.add(this.removeFrame);
    this.removeGroup.visible = false;
    this.ghostGroup.visible = false;

    this.raycaster = new THREE.Raycaster();

    // Cached geometry for slot lines
    this.slotMat = new THREE.LineBasicMaterial({ color: 0x54dcff, transparent: true, opacity: 0.42, depthWrite: false });
    this._buildSlotLines();
    this._updateCamera();
  }

  _resetCamera() {
    this.cameraState.yaw = 0.72;
    this.cameraState.pitch = 0.46;
    this.cameraState.dist = 12.5;
    this.cameraState.target.set(0, 0.2, 0);
    this._updateCamera();
  }

  _updateCamera() {
    const c = this.cameraState;
    const cp = Math.cos(c.pitch);
    this.camera.position.set(
      c.target.x + Math.sin(c.yaw) * cp * c.dist,
      c.target.y + Math.sin(c.pitch) * c.dist,
      c.target.z + Math.cos(c.yaw) * cp * c.dist,
    );
    this.camera.lookAt(c.target);
    this.camera.updateMatrixWorld();
  }

  _resize() {
    const w = this.el.stage.clientWidth, h = this.el.stage.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ── Model management ───────────────────────────────────────
  _getValidSlots() {
    const map = blueprintToMap(this.blueprint);
    const slots = new Map();
    if (this.blueprint.parts.length >= GRID_BOUNDS.maxParts) return [];
    for (const p of this.blueprint.parts) {
      for (const [dx, dy, dz] of NEIGHBORS) {
        const x = p.x + dx, y = p.y + dy, z = p.z + dz;
        const k = cellKey(x, y, z);
        if (map.has(k) || slots.has(k) || !inBounds(x, y, z)) continue;
        slots.set(k, { x, y, z });
      }
    }
    return [...slots.values()];
  }

  _rebuildParts(animateNew = false) {
    // Alte Puls-Sprites werden gleich mit entfernt und freigegeben – Referenzen nicht weiterführen.
    this._pulses = [];
    while (this.partsGroup.children.length) {
      const child = this.partsGroup.children.pop();
      if (child.isSprite) { this.partsGroup.remove(child); child.material?.dispose?.(); } else disposeBlockMesh(child);
    }
    this._spawnAnims.length = 0;
    const palette = this.blueprint.palette;
    for (const p of this.blueprint.parts) {
      const block = createBlockMesh(p.t, palette, p.r || 0, { withFlames: false });
      block.position.set(p.x, p.y, p.z);
      this.partsGroup.add(block);
    }
    this._buildSlotLines();
    this._syncUi();
    this._refreshGhost();
    this._refreshHover();
  }

  _buildSlotLines() {
    while (this.slotsGroup.children.length) {
      const old = this.slotsGroup.children[0];
      this.slotsGroup.remove(old);
      old.geometry?.dispose?.(); // alte Linien-Geometrie freigeben (wird bei jedem Umbau neu erzeugt)
    }
    this.validSlots = this._getValidSlots();
    if (!this.validSlots.length) return;
    const h = 0.43;
    const verts = [];
    const corners = [
      [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
      [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h],
    ];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const s of this.validSlots) {
      for (const [a, b] of edges) {
        verts.push(s.x + corners[a][0], s.y + corners[a][1], s.z + corners[a][2]);
        verts.push(s.x + corners[b][0], s.y + corners[b][1], s.z + corners[b][2]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const lines = new THREE.LineSegments(geo, this.slotMat);
    lines.renderOrder = 2;
    this.slotsGroup.add(lines);
  }

  _syncUi() {
    const parts = this.blueprint.parts;
    const isRover = this.kind === 'rover';
    const check = validateBlueprint(this.blueprint, this.kind);
    this.valid = check;
    const stats = isRover ? computeRoverStats(this.blueprint, {}) : computeStats(this.blueprint, {});
    this.stats = stats;
    this.el.count.textContent = `${parts.length}/${GRID_BOUNDS.maxParts}`;
    if (this.el.name.value !== (this.blueprint.name || '')) this.el.name.value = this.blueprint.name || '';
    const drives = parts.filter((p) => SHIP_DRIVE_BLOCKS.includes(p.t)).length;
    const wheels = parts.filter((p) => p.t === 'wheel').length;
    const cockpits = parts.filter((p) => p.t === 'cockpit').length;
    let ok = check.valid && (isRover ? wheels >= 2 : drives > 0);
    let msg = '';
    if (!check.valid) msg = `⚠ ${check.error}`;
    else if (!isRover && drives === 0) msg = '⚠ Mindestens eine Düse (Ionen-, Turbo- oder Schwebetriebwerk) einbauen, sonst hebt dein Schiff nicht ab.';
    else if (isRover && wheels < 2) msg = '⚠ Ein Fahrzeug braucht mindestens 2 Räder (Allrad-Reifen).';
    else if (cockpits !== 1) msg = '⚠ Genau ein Cockpit wird benötigt.';
    else if (isRover) msg = `✓ Fahrbereit · ${parts.length} Blöcke · ${wheels} Räder · Grip ${Math.round(stats.grip * 100)} %`;
    else msg = `✓ Startklar · ${parts.length} Blöcke · ${drives} ${drives === 1 ? 'Triebwerk' : 'Triebwerke'} · Schild ${stats.shield} %`;
    this.el.status.textContent = msg;
    this.el.status.className = `builder-status ${ok ? 'ok' : 'warn'}`;
    this.el.save.disabled = !ok;
    this.el.classChip.textContent = ok ? (isRover ? 'Fahrbereit' : 'Flugbereit') : 'Im Bau';
    this.el.classChip.className = `builder-class ${ok ? 'ok' : ''}`;

    let rows;
    if (isRover) {
      rows = [
        { label: 'Hülle', value: `${stats.maxHp}`, pct: stats.maxHp / 520, color: '#4fe3ff' },
        { label: 'Tempo', value: `${stats.speed} m/s`, pct: stats.speed / 36, color: '#9dff5a' },
        { label: 'Wendigkeit', value: `${stats.handling.toFixed(2)}×`, pct: stats.handling / 1.65, color: '#ffd23f' },
        { label: 'Grip', value: `${Math.round(stats.grip * 100)} %`, pct: stats.grip, color: '#ffb347' },
      ];
    } else {
      rows = [
        { label: 'Hülle', value: `${stats.maxHp}`, pct: stats.maxHp / 640, color: '#4fe3ff' },
        { label: 'Tempo', value: `${stats.speed} m/s`, pct: stats.speed / 94, color: '#9dff5a' },
        { label: 'Wendigkeit', value: `${stats.handling.toFixed(2)}×`, pct: stats.handling / 1.8, color: '#ffd23f' },
        { label: 'Feuerkraft', value: `${stats.firepower}`, pct: stats.firepower / 38, color: '#ff7a9e' },
      ];
    }
    const mini = isRover
      ? `<span>Räder <b>${stats.wheels}</b></span><span>Masse <b>${stats.mass}</b></span><span>Schild <b>${stats.shield} %</b></span><span>Boost <b>${stats.maxBoost}</b></span>`
      : `<span>Schub <b>${stats.thrust}</b></span><span>Masse <b>${stats.mass}</b></span><span>Schaden <b>${stats.boltDamage}×2</b></span><span>Schild <b>${stats.shield} %</b></span>${stats.repair ? `<span>Reparatur <b>${stats.repair.toFixed(1)}/s</b></span>` : ''}`;
    this.el.stats.innerHTML = rows.map((r) => `
      <div class="stat-row">
        <div class="stat-head"><span>${r.label}</span><b>${r.value}</b></div>
        <div class="stat-track"><div class="stat-fill" style="width:${clamp(r.pct * 100, 4, 100)}%;background:${r.color}"></div></div>
      </div>`).join('') + `
      <div class="stat-mini">${mini}</div>`;
    this._renderPalette();
    this.el.undo.disabled = this.history.length === 0;
  }

  _refreshGhost() {
    while (this.ghostBlockHolder.children.length) {
      const c = this.ghostBlockHolder.children.pop();
      disposeBlockMesh(c);
    }
    if (this.selectedType === 'cockpit') return;
    const block = createBlockMesh(this.selectedType, this.blueprint.palette, this.pendingRot, { withFlames: false });
    const stale = [];
    block.traverse((o) => {
      if (o.isMesh) {
        const old = o.material;
        const m = old.clone();
        m.transparent = true;
        m.opacity = old.isMeshBasicMaterial ? 0.8 : 0.6;
        m.depthWrite = false;
        o.material = m;
        o.castShadow = false;
        // Paletten-Materialien sind geteilt und bleiben; nur block-eigene Materialien (z. B. Schild-Drahtgitter) freigeben.
        if (!isSharedShipMaterial(old)) stale.push(old);
      }
    });
    for (const m of stale) m.dispose?.();
    this.ghostBlockHolder.add(block);
  }

  _refreshHover() {
    const hv = this.hover;
    if (!hv || !this.pointerInside) {
      this.ghostGroup.visible = false;
      this.removeGroup.visible = false;
      return;
    }
    if (hv.mode === 'place' && this.selectedType !== 'cockpit') {
      this.ghostGroup.visible = true;
      this.removeGroup.visible = false;
      this.ghostFrameMat.color.set(0x5dffa8);
      this.ghostGroup.position.set(hv.cell.x, hv.cell.y, hv.cell.z);
      this.ghostBlockHolder.rotation.y = 0;
    } else if (hv.mode === 'remove') {
      this.ghostGroup.visible = false;
      this.removeGroup.visible = true;
      this.removeFrame.position.set(hv.cell.x, hv.cell.y, hv.cell.z);
    } else {
      this.ghostGroup.visible = false;
      this.removeGroup.visible = false;
    }
  }

  _updateHoverFromPointer(clientX, clientY) {
    if (!this.pointerInside) return;
    const rect = this.el.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const ray = this.raycaster.ray;
    let best = null;
    const map = blueprintToMap(this.blueprint);
    for (const p of this.blueprint.parts) {
      const t = rayAabb(ray, p.x, p.y, p.z, 0.5);
      if (t != null && (!best || t < best.t)) best = { mode: 'remove', t, cell: { x: p.x, y: p.y, z: p.z }, part: p };
    }
    if (this.selectedType !== 'cockpit') {
      for (const s of this.validSlots) {
        const t = rayAabb(ray, s.x, s.y, s.z, 0.47);
        if (t != null && (!best || t < best.t)) best = { mode: 'place', t, cell: s };
      }
    }
    this.hover = best ? { mode: best.mode, cell: best.cell } : null;
    this._refreshHover();
  }

  _pushHistory() {
    this.history.push(JSON.stringify({ palette: this.blueprint.palette, parts: this.blueprint.parts }));
    if (this.history.length > 30) this.history.shift();
    this.el.undo.disabled = false;
  }

  _undo() {
    if (!this.history.length) return;
    const snap = JSON.parse(this.history.pop());
    this.blueprint.palette = snap.palette;
    this.blueprint.parts = snap.parts;
    this.audio?.click?.();
    this._rebuildParts();
    this._renderPaint();
  }

  _placeAt(cell) {
    if (this.selectedType === 'cockpit') {
      this._toast('Es gibt bereits ein Cockpit – wähle einen anderen Block.', 'warn');
      this.audio?.deny?.();
      return;
    }
    const check = canPlacePart(this.blueprint, cell.x, cell.y, cell.z, this.selectedType);
    if (!check.ok) {
      this._toast(check.reason, 'warn');
      this.audio?.deny?.();
      return;
    }
    this._pushHistory();
    const part = { t: this.selectedType, x: cell.x, y: cell.y, z: cell.z, r: this.pendingRot };
    this.blueprint.parts.push(part);
    this.audio?.click?.();
    this._rebuildParts();
    // pop-in animation for the freshly placed block
    const last = this.partsGroup.children[this.partsGroup.children.length - 1];
    if (last) { last.scale.setScalar(0.35); this._spawnAnims.push({ obj: last, t: 0 }); }
    this._spawnPulse(cell);
    this._updateHoverFromPointer(this._lastPointer?.x ?? 0, this._lastPointer?.y ?? 0);
  }

  _removeAt(cell) {
    const res = canRemovePart(this.blueprint, cell.x, cell.y, cell.z);
    if (!res.ok) {
      this._toast(res.reason, 'warn');
      this.audio?.deny?.();
      return;
    }
    this._pushHistory();
    this.blueprint.parts = this.blueprint.parts.filter((p) => !(p.x === cell.x && p.y === cell.y && p.z === cell.z));
    this.audio?.close?.();
    this._rebuildParts();
    this._spawnPulse(cell, 0xff8a7a);
    if (this._lastPointer) this._updateHoverFromPointer(this._lastPointer.x, this._lastPointer.y);
  }

  _spawnPulse(cell, color = 0x62f2ff) {
    const mat = new THREE.SpriteMaterial({ map: getGlowTexture(), color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(cell.x, cell.y, cell.z);
    sp.scale.setScalar(0.6);
    this.partsGroup.add(sp);
    if (!this._pulses) this._pulses = [];
    this._pulses.push({ sp, t: 0 });
  }

  _toast(msg, kind = 'info') {
    this.el.toast.textContent = msg;
    this.el.toast.className = `builder-toast show ${kind}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this.el.toast.className = 'builder-toast'; }, 2400);
  }

  _save() {
    const isRover = this.kind === 'rover';
    const check = validateBlueprint(this.blueprint, this.kind);
    const drives = this.blueprint.parts.filter((p) => SHIP_DRIVE_BLOCKS.includes(p.t)).length;
    const wheels = this.blueprint.parts.filter((p) => p.t === 'wheel').length;
    if (!check.valid) { this._toast(check.error, 'warn'); this.audio?.deny?.(); return; }
    if (!isRover && drives === 0) { this._toast('Dein Schiff braucht mindestens eine Düse!', 'warn'); this.audio?.deny?.(); return; }
    if (isRover && wheels < 2) { this._toast('Dein Fahrzeug braucht mindestens 2 Räder!', 'warn'); this.audio?.deny?.(); return; }
    const name = (this.blueprint.name || '').trim().slice(0, 18) || (isRover ? 'Mein Flitzer' : 'Mein Wunderwerk');
    const bp = { name, palette: this.blueprint.palette, parts: clone(this.blueprint.parts) };
    this.audio?.unlock?.();
    this.onSave?.(bp, this.kind);
  }

  // ── Pointer + keys ─────────────────────────────────────────
  _onPointerDown(e) {
    if (!this.isOpen) return;
    this.el.canvas.setPointerCapture?.(e.pointerId);
    this.pointerInside = true;
    this._lastPointer = { x: e.clientX, y: e.clientY };
    const rect = this.el.canvas.getBoundingClientRect();
    this.drag = {
      button: e.button, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      moved: false, pan: e.button === 1 || (e.button === 0 && e.shiftKey),
    };
    this._updateHoverFromPointer(e.clientX, e.clientY);
  }

  _onPointerMove(e) {
    if (!this.isOpen) return;
    this.pointerInside = true;
    this._lastPointer = { x: e.clientX, y: e.clientY };
    if (this.drag) {
      const dx = e.clientX - this.drag.lastX, dy = e.clientY - this.drag.lastY;
      this.drag.lastX = e.clientX; this.drag.lastY = e.clientY;
      if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 5) this.drag.moved = true;
      if (this.drag.moved) {
        if (this.drag.pan) {
          const scale = this.cameraState.dist * 0.0016;
          const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
          const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
          this.cameraState.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
          this.cameraState.target.x = clamp(this.cameraState.target.x, -7, 7);
          this.cameraState.target.y = clamp(this.cameraState.target.y, -3, 5);
          this.cameraState.target.z = clamp(this.cameraState.target.z, -7, 7);
        } else {
          this.cameraState.yaw -= dx * 0.0075;
          this.cameraState.pitch = clamp(this.cameraState.pitch + dy * 0.006, 0.08, 1.32);
        }
        this._updateCamera();
        this.ghostGroup.visible = false;
        this.removeGroup.visible = false;
      } else {
        this._updateHoverFromPointer(e.clientX, e.clientY);
      }
    } else {
      this._updateHoverFromPointer(e.clientX, e.clientY);
    }
  }

  _onPointerUp(e) {
    if (!this.isOpen) return;
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;
    if (drag.moved) {
      this._updateHoverFromPointer(e.clientX, e.clientY);
      return;
    }
    this._updateHoverFromPointer(e.clientX, e.clientY);
    const hv = this.hover;
    if (e.button === 0) {
      if (hv?.mode === 'place') this._placeAt(hv.cell);
    } else if (e.button === 2) {
      if (hv?.mode === 'remove') this._removeAt(hv.cell);
    }
  }

  _onKeyDown(e) {
    if (!this.isOpen) return;
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    // Gedrückthalten von R / Strg+Z / Entf soll nicht Dutzende Aktionen pro Sekunde auslösen.
    if (e.repeat && (e.code === 'KeyR' || e.code === 'KeyZ' || e.code === 'Delete' || e.code === 'Backspace')) return;
    if (e.code === 'KeyR') {
      e.preventDefault();
      this.pendingRot = (this.pendingRot + 1) % 4;
      this.audio?.click?.();
      this._refreshGhost();
      if (this.ghostGroup.visible) this._toast(`Ausrichtung: ${this.pendingRot * 90}°`, 'info');
    } else if (e.code === 'Delete' || e.code === 'Backspace') {
      e.preventDefault();
      if (this.hover?.mode === 'remove') this._removeAt(this.hover.cell);
      else if (this.hover?.mode === 'place') {
        // delete the block in front of the hovered slot? keep simple: no-op
      } else {
        // delete last placed part (not cockpit)
        for (let i = this.blueprint.parts.length - 1; i >= 0; i--) {
          const p = this.blueprint.parts[i];
          if (p.t !== 'cockpit' && canRemovePart(this.blueprint, p.x, p.y, p.z).ok) { this._removeAt({ x: p.x, y: p.y, z: p.z }); break; }
        }
      }
    } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      this._undo();
    } else if (/^Digit[1-9]$/.test(e.code)) {
      const idx = Number(e.code.slice(5)) - 1;
      const id = BLOCK_ORDER[idx];
      if (id && !(id === 'cockpit' && this.blueprint.parts.some((p) => p.t === 'cockpit'))) {
        this.selectedType = id;
        this._renderPalette();
        this._refreshGhost();
        this._refreshHover();
      }
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────
  open(blueprints = {}, kind = 'ship') {
    this.isOpen = true;
    const source = blueprints && Array.isArray(blueprints.parts) ? { ship: blueprints } : (blueprints || {});
    const sanitize = (raw, fallback, k) => {
      const bp = {
        name: raw?.name || fallback.name,
        palette: SHIP_PALETTES[raw?.palette] ? raw.palette : fallback.palette,
        parts: clone(raw?.parts?.length ? raw.parts : fallback.parts),
      };
      return validateBlueprint(bp, k).valid ? bp : clone(fallback);
    };
    this.blueprints = {
      ship: sanitize(source.ship, DEFAULT_CUSTOM_BLUEPRINT, 'ship'),
      rover: sanitize(source.rover, DEFAULT_ROVER_BLUEPRINT, 'rover'),
    };
    this.kind = kind === 'rover' ? 'rover' : 'ship';
    this.blueprint = this.blueprints[this.kind];
    this.history = [];
    this.pendingRot = 0;
    this.hover = null;
    this.pointerInside = false;
    this.selectedType = this.blueprint.parts.some((p) => p.t === 'laser' || p.t === 'cannon') ? (this.blueprint.parts.some((p) => p.t === 'laser') ? 'laser' : 'cannon') : 'hull';
    this._resetCamera();
    this._updateKindUi();
    this.el.name.value = this.blueprint.name;
    this._renderPaint();
    this._rebuildParts();
    this.mount.classList.add('active');
    // wait for layout, then size + start loop
    requestAnimationFrame(() => {
      this._resize();
      this._lastT = performance.now();
      if (!this._raf) this._raf = requestAnimationFrame((t) => this._loop(t));
    });
  }

  close() {
    this.isOpen = false;
    this.drag = null;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    this.mount.classList.remove('active');
  }

  _loop(now) {
    if (!this.isOpen) { this._raf = 0; return; }
    this._raf = requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, (now - this._lastT) / 1000 || 0.016);
    this._lastT = now;
    const t = now / 1000;
    // animate spawn pop-in
    for (let i = this._spawnAnims.length - 1; i >= 0; i--) {
      const a = this._spawnAnims[i];
      a.t += dt * 6;
      const k = clamp(a.t, 0, 1);
      const s = 0.35 + 0.65 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * 0.08;
      a.obj.scale.setScalar(s);
      if (k >= 1) { a.obj.scale.setScalar(1); this._spawnAnims.splice(i, 1); }
    }
    if (this._pulses?.length) {
      for (let i = this._pulses.length - 1; i >= 0; i--) {
        const p = this._pulses[i];
        p.t += dt * 3.4;
        p.sp.scale.setScalar(0.6 + p.t * 4.2);
        p.sp.material.opacity = Math.max(0, 1 - p.t) * 0.9;
        if (p.t >= 1) { this.partsGroup.remove(p.sp); p.sp.material.dispose(); this._pulses.splice(i, 1); }
      }
    }
    // pulse valid slot lines & ghost
    this.slotMat.opacity = 0.34 + Math.sin(t * 2.6) * 0.12;
    if (this.ghostGroup.visible) {
      this.ghostFrameMat.opacity = 0.72 + Math.sin(t * 5) * 0.25;
    }
    this.beamMat.opacity = 0.05 + Math.sin(t * 1.4) * 0.015;
    this.dust.rotation.y = t * 0.012;
    this.renderer.render(this.scene, this.camera);
  }
}
