import { WORLDS, WORLD_LIST, WEAPONS, WEAPON_ORDER, envFactors } from '../game/config.js';
import { icon } from './icons.js';

export const fmtDE = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtInt = (n) => Number(n).toLocaleString('de-DE');
export const fmtSpeed = (n) => {
  const v = Math.abs(n) < 0.05 ? 0 : n;
  return v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
};
export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const WEAPON_SHORT = { pulse: 'Plasma', scatter: 'Donner', needle: 'Nadel', torch: 'Brenner', hammer: 'Hammer', railgun: 'Lanze', frost: 'Frost' };

export function weaponGlyph(id, size = 20) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  switch (id) {
    case 'scatter':
      return `<svg ${s}><path d="M4 12h7"/><path d="m11 12 8-6M11 12h9M11 12l8 6"/><circle cx="19.5" cy="5.5" r="1" fill="currentColor"/><circle cx="21" cy="12" r="1" fill="currentColor"/><circle cx="19.5" cy="18.5" r="1" fill="currentColor"/></svg>`;
    case 'needle':
      return `<svg ${s}><path d="M4 6h11M4 12h14M4 18h11"/><path d="m18 6 2 0m1 6-3 0"/><circle cx="21" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="6" r="1" fill="currentColor"/><circle cx="16" cy="18" r="1" fill="currentColor"/></svg>`;
    case 'torch':
      return `<svg ${s}><path d="M5 13h8v5H5z"/><path d="M13 14h3.2l2.3-2.3v6.6L16.2 16H13"/><path d="M12.5 8.5c2-2.2 1.4-4.6 1.4-4.6s3 1.6 2.4 4.8c-.4 2-2 3.1-2 3.1"/><path d="M7 10V6.5"/></svg>`;
    case 'hammer':
      return `<svg ${s}><path d="m14 7 3-3 3 3-3 3"/><path d="m17 9.5-9 9"/><path d="m9 16 3 3-3.5 2.5-2-2L9 16Z"/><path d="M6 8.5 4 6.5l2-3 4.5 1 2 3.5L8 10 6 8.5Z"/></svg>`;
    case 'railgun':
      return `<svg ${s}><path d="M3 9h13l5-2v4l-5-1H3z"/><path d="M5 13h9M7 16h5"/><path d="M8 9V6M12 9V6"/><path d="M18 13l3 2"/></svg>`;
    case 'frost':
      return `<svg ${s}><path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2M4 10l3 1-1 3M20 10l-3 1 1 3"/></svg>`;
    default:
      return `<svg ${s}><path d="M12 2.5 14 9l6.5 2-6.5 2-2 6.5-2-6.5L3.5 11 10 9l2-6.5Z"/><circle cx="12" cy="11" r="1.6" fill="currentColor"/></svg>`;
  }
}

const COMPASS_LABELS = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const CARDINALS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];

const TOAST_ICONS = { info: 'ℹ', success: '✓', reward: '✦', warn: '!', error: '✕' };

function gravityWords(g) {
  if (g < 0.55) return 'federleichte Riesensprünge, schwebender Fall';
  if (g < 0.9) return 'weite Sprünge und sanftes Landen';
  if (g <= 1.06) return 'normale Sprungkraft wie auf der Erde';
  if (g < 1.3) return 'etwas kürzere Sprünge, spürbares Gewicht';
  return 'bleischwere Sprünge, schnelles Fallen';
}
function pressureWords(p) {
  if (p < 0.75) return 'dünne Luft, Düsen arbeiten besonders effizient';
  if (p <= 1.06) return 'Normaldruck, ausgewogener Luftwiderstand';
  if (p < 1.22) return 'leicht erhöhter Widerstand';
  return 'dichter Nebel bremst dein Schiff und die Düsen';
}
const WORLD_EFFECT = {
  basis: 'Unter der Atmosphärenkuppel gelten Erdwerte – Düsen und Sprünge wie zu Hause.',
  lumen: 'Der Smaragdnebel bremst Schiffe; die Leuchtflora lässt dich höher hüpfen.',
  ignis: 'Lavaseen verursachen Hitzeschaden – Düsen sind hier besonders sparsam.',
  cryon: 'Eisflächen sind rutschig; bei 0,38 G wirst du zum Flummi.',
  morvex: 'Giftnebel: Helm aktiv. Gewitterblitze zucken über der Obsidianfestung.',
  ferro: 'Trockener Staubwind und Dünen – mit dem Rover geht es am besten über die Schrottfelder.',
  thalassa: 'Dicke Meeresluft bremst Schiffe und Düsen; in den Lagunen glitzert türkises Wasser.',
  nyx: 'Ewige Nacht mit Polarlicht: Bei 0,55 G wirst du zum Flummi – Helm aktiv.',
  space: 'Schwerelosigkeit: kein Fall, kein Luftwiderstand – mit [Leertaste]/[C] steuerst du die Höhe, mit [F] landest du auf einem Planeten.',
};

export class UI {
  constructor() {
    this.$ = (id) => document.getElementById(id);
    this.enemyLabels = new Map();
    this._hmTimer = null;
    this._toastCount = 0;
    this._hotbarSig = '';
    this._lastSpeed = '';
    this._lastSub = '';
    this._lastCompassCard = '';
    this._lastCompassDeg = '';
    this._lastVig = [0, 0, 0];
    this._lastVitals = {};
    this._lastEnv = null;
    this.interactVisible = false;
    this._onlineCount = 1;
    this._interactText = '';
    this._interactKey = '';
    this.compassMarks = [];
    this.init();
  }

  init() {
    // Fill all static SVG icon holders
    document.querySelectorAll('[data-ico]').forEach((el) => {
      el.innerHTML = icon(el.dataset.ico, 18);
    });
    // Gemerkten Ton-Zustand anzeigen, statt das Icon bei jedem Start auf „Ton an“ zu setzen.
    let muted = false;
    try { muted = localStorage.getItem('kosmo-krach-muted') === '1'; } catch { /* ignore */ }
    this.setSoundMuted(muted);

    // Compass marks every 15 degrees
    const strip = this.$('compass-strip');
    if (strip) {
      strip.innerHTML = '';
      for (let deg = 0; deg < 360; deg += 15) {
        const label = COMPASS_LABELS[deg];
        const el = document.createElement('div');
        const isCardinal = deg % 90 === 0;
        el.className = `compass-mark ${label ? 'major' : ''} ${isCardinal ? 'cardinal' : ''} ${deg === 0 ? 'north' : ''}`;
        el.innerHTML = `<i></i>${label ? `<span>${label}</span>` : ''}`;
        el.style.display = 'none';
        strip.appendChild(el);
        this.compassMarks.push({ deg, el });
      }
    }

    // Help table with world physics
    const hw = this.$('help-worlds');
    if (hw) {
      hw.innerHTML = WORLD_LIST.map((w) => `<div class="ht-row"><span class="ht-dot" style="--c:${w.accent}"></span><span class="ht-name">${w.name}</span><span>${fmtDE(w.gravity, 2)} G · ${fmtDE(w.pressure, 2)} atm</span></div>`).join('');
    }
    this.renderHotbar(['pulse'], 'pulse', 'foot');
  }

  setSoundMuted(muted) {
    const btn = this.$('dock-sound');
    if (!btn) return;
    btn.classList.toggle('muted', !!muted);
    const ico = btn.querySelector('.dock-ico');
    if (ico) ico.innerHTML = icon(muted ? 'mute' : 'sound', 18);
    btn.title = muted ? 'Ton an [T]' : 'Ton aus [T]';
  }

  // ── Profile / online ───────────────────────────────────────
  setProfile({ name, color, credits, status }) {
    if (name != null) this.$('profile-name').textContent = name;
    if (credits != null) this.$('profile-credits').textContent = fmtInt(credits);
    if (status != null) this.$('profile-status').textContent = status;
    if (color) {
      const av = this.$('profile-avatar');
      av.style.color = color;
      const card = this.$('profile-card');
      if (card) card.style.setProperty('--pc', color);
    }
  }
  setCredits(credits) { this.$('profile-credits').textContent = fmtInt(credits); }
  setOnline(count, max = 10) {
    const n = Math.max(1, count | 0);
    this._onlineCount = n;
    const solo = n <= 1;
    const a = this.$('online-count');
    if (a) { a.textContent = `${Math.min(n, max)}/${max}`; a.title = solo ? 'Du spielst allein – Solo-Modus' : 'Spieler online'; }
    const b = this.$('chat-online'); if (b) b.textContent = `${Math.min(n, max)}/${max}`;
    const chip = this.$('profile-role');
    if (chip) { chip.textContent = solo ? 'SOLO' : 'CREW'; chip.classList.toggle('solo', solo); }
    this._updateResumeNote();
  }

  // ── Layout: Fokus-Modus & einklappbare Panels ──────────────
  setFocusMode(on) {
    document.body.classList.toggle('hud-focus', !!on);
    const exit = this.$('focus-exit');
    if (exit) exit.classList.toggle('hidden', !on);
  }
  setChatCollapsed(collapsed) {
    const panel = this.$('chat-panel');
    if (panel) panel.classList.toggle('collapsed', !!collapsed);
    const btn = this.$('chat-toggle');
    if (btn) {
      btn.textContent = collapsed ? '▸' : '▾';
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.title = collapsed ? 'Chat ausklappen' : 'Chat einklappen';
    }
  }
  setMissionCollapsed(collapsed) {
    const panel = this.$('mission-panel');
    if (panel) panel.classList.toggle('collapsed', !!collapsed);
    const btn = this.$('mission-toggle');
    if (btn) {
      btn.textContent = collapsed ? '▸' : '▾';
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.title = collapsed ? 'Missionen ausklappen' : 'Missionen einklappen';
    }
  }
  applyLayoutPrefs(p = {}) {
    this.setChatCollapsed(!!p.chatCollapsed);
    this.setMissionCollapsed(!!p.missionCollapsed);
    this.setFocusMode(!!p.focus);
  }
  _updateResumeNote() {
    const note = this.$('resume-note');
    if (note) note.classList.toggle('hidden', this._onlineCount !== 1);
  }

  // ── Compass ────────────────────────────────────────────────
  updateCompass(yawRad) {
    const heading = (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
    for (const m of this.compassMarks) {
      let delta = ((m.deg - heading + 540) % 360) - 180;
      if (Math.abs(delta) > 84) {
        if (m.el.style.display !== 'none') m.el.style.display = 'none';
        continue;
      }
      const f = Math.abs(delta) / 84;
      m.el.style.display = '';
      m.el.style.left = `${50 + (delta / 84) * 45}%`;
      m.el.style.opacity = String(Math.max(0.15, 1 - f * f * 0.9).toFixed(2));
    }
    const idx = Math.round(heading / 45) % 8;
    const card = CARDINALS[idx];
    const deg = `${String(Math.round(heading) % 360).padStart(3, '0')}°`;
    if (card !== this._lastCompassCard) { this._lastCompassCard = card; this.$('compass-card').textContent = card; }
    if (deg !== this._lastCompassDeg) { this._lastCompassDeg = deg; this.$('compass-deg').textContent = deg; }
  }

  // ── Missions ───────────────────────────────────────────────
  renderMissions(worldId, save) {
    const world = WORLDS[worldId];
    if (!world) return;
    if (worldId === 'space') {
      // Im Weltraum gibt es keine Missionen – stattdessen ein kurzer Flug-Hinweis.
      this.$('mission-world').textContent = 'Weltraum';
      this.$('mission-done').textContent = '8';
      const spaceCount = this.$('mission-done')?.nextElementSibling;
      if (spaceCount) spaceCount.textContent = ' Welten';
      this.$('mission-list').innerHTML = `<div class="mission-item active">
        <span class="mission-dot"></span>
        <div class="mission-title-row"><span class="mission-title">Kurs auf einen Planeten</span><span class="mission-reward">🪐</span></div>
        <div class="mission-desc">Flieg zu einem der 8 Himmelskörper und lande mit <b>[F]</b>. <b>[M]</b> öffnet die Sternenkarte.</div>
      </div>`;
      return;
    }
    const wm = save?.missions?.[worldId] || {};
    let doneCount = 0;
    let activeSet = false;
    const html = world.missions.map((m) => {
      const st = wm[m.id] || { progress: 0, done: false };
      const p = st.done ? m.goal : Math.min(m.goal, st.progress || 0);
      if (st.done) doneCount++;
      let cls = '';
      if (st.done) cls = 'done';
      else if (!activeSet) { cls = 'active'; activeSet = true; }
      const unit = m.type === 'enemy' ? (m.enemyGroup === 'boss' ? 'Schiff' : 'Abschüsse') : m.type === 'activate' ? (m.label || 'Gerät') : m.type === 'collect' ? (m.label || 'Fund') : '';
      const pct = Math.round((p / m.goal) * 100);
      return `<div class="mission-item ${cls}">
        <span class="mission-dot">${st.done ? '✓' : ''}</span>
        <div class="mission-title-row"><span class="mission-title">${m.title}</span><span class="mission-reward">${st.done ? '✓ ' : '+'}${m.reward} ✦</span></div>
        <div class="mission-desc">${st.done ? 'Erledigt – gut gemacht, Crew!' : m.desc}</div>
        <div class="mission-progress"><div class="mission-track"><i style="width:${st.done ? 100 : pct}%"></i></div><span class="mission-num">${p}/${m.goal}${unit ? ' ' + unit : ''}</span></div>
      </div>`;
    }).join('');
    this.$('mission-world').textContent = world.name;
    this.$('mission-done').textContent = String(doneCount);
    const countUnit = this.$('mission-done')?.nextElementSibling;
    if (countUnit && countUnit.textContent !== '/3') countUnit.textContent = '/3';
    const list = this.$('mission-list');
    list.innerHTML = html + (doneCount === world.missions.length ? `<div class="mission-complete-note">${icon('trophy', 15)} Alle Missionen hier abgeschlossen!</div>` : '');
  }

  // ── Hotbar ─────────────────────────────────────────────────
  renderHotbar(arsenal, active, mode, shipStats = null) {
    const inv = (arsenal || []).filter((id) => WEAPONS[id]).slice(0, 5);
    const sig = `${mode}:${inv.join(',')}:${active}:${shipStats ? [shipStats.boltDamage, shipStats.maxHp, shipStats.speed, shipStats.wheels, shipStats.shield].join(':') : ''}`;
    if (sig === this._hotbarSig) return;
    this._hotbarSig = sig;
    const bar = this.$('hotbar');
    const label = this.$('hotbar-label');
    if (mode === 'ship' || mode === 'rover') {
      const isRover = mode === 'rover';
      label.textContent = isRover
        ? 'FAHRZEUG · [W]/[S] Gas & Bremse · [A]/[D] Lenken · [Leertaste] Handbremse · [Shift] Boost · [F] Aussteigen'
        : 'SCHIFFSWAFFEN · [LMB] Laser · [Shift] Nachbrenner · [C] Sinken · [F] Landen';
      const sub = isRover
        ? (shipStats ? `${shipStats.speed} m/s · ${shipStats.wheels} Räder · Schild ${shipStats.shield || 0} %` : 'Eigenbau-Fahrzeug')
        : (shipStats ? `${shipStats.boltDamage} Schaden × 2 Läufe · Schild ${shipStats.shield || 0} %` : 'Zwillingslaser');
      bar.innerHTML = `<div class="slot ship-slot active" style="--wc:#59e3ff">
        <span class="slot-ico">${icon(isRover ? 'target' : 'rocket', 22)}</span>
        <span class="slot-info"><b>${isRover ? 'Fahrzeug-Steuerung' : 'Laserkanonen'}</b><small>${sub}</small></span>
        <span class="slot-key">F</span>
      </div>`;
      return;
    }
    label.textContent = 'INVENTAR · [1–5] oder [Q] wechseln · [LMB] benutzen · [X] Waffenwand';
    bar.innerHTML = inv.map((id, i) => {
      const w = WEAPONS[id];
      const isActive = active === id;
      return `<div class="slot ${isActive ? 'active' : ''}" style="--wc:${w.color}" title="${escapeHtml(w.name)} – ${escapeHtml(w.tooltip)}">
        <span class="slot-key">${i + 1}</span>
        <span class="slot-ico">${weaponGlyph(id, 21)}</span>
        <span class="slot-name">${WEAPON_SHORT[id]}</span>
      </div>`;
    }).join('');
  }

  // ── Environment panel (bottom-right) ───────────────────────
  updateEnvironment(worldId) {
    if (this._lastEnv === worldId) return;
    this._lastEnv = worldId;
    const w = WORLDS[worldId];
    const f = envFactors(w);
    const panel = this.$('env-panel');
    panel.style.setProperty('--world-accent', w.accent);
    const app = this.$('app');
    if (app) app.style.setProperty('--world-accent', w.accent);
    const inSpace = worldId === 'space';
    const gWords = inSpace ? 'Schwerelosigkeit – das Schiff gleitet' : gravityWords(w.gravity);
    const pWords = inSpace ? 'Vakuum – kein Luftwiderstand' : pressureWords(w.pressure);
    this.$('env-type').textContent = w.typeLabel;
    this.$('env-name').textContent = w.name;
    this.$('env-gravity').textContent = `${fmtDE(w.gravity, 2)} G`;
    this.$('env-g-bar').style.width = `${Math.max(8, Math.min(100, (w.gravity / 1.6) * 100))}%`;
    this.$('env-g-note').textContent = gWords;
    this.$('env-pressure').textContent = `${fmtDE(w.pressure, 2)} atm`;
    this.$('env-p-bar').style.width = `${Math.max(8, Math.min(100, (w.pressure / 1.5) * 100))}%`;
    this.$('env-p-note').textContent = pWords;
    const sw = this.$('env-atmo-swatch');
    sw.style.background = `linear-gradient(180deg, ${w.accent}cc, ${w.accent}33 60%, #06101f)`;
    const breath = this.$('env-breath');
    breath.textContent = w.breathable ? 'atembar' : 'Helm aktiv';
    breath.className = w.breathable ? '' : 'danger';
    this.$('env-atmo').textContent = w.atmosphere;
    this.$('env-temp').textContent = `${w.temperature > 0 ? '+' : ''}${fmtInt(w.temperature)} °C`;
    this.$('env-effect').textContent = `${fmtDE(w.gravity, 2)} G: ${gWords} · ${fmtDE(w.pressure, 2)} atm: ${pWords}. ${WORLD_EFFECT[worldId] || ''}`;
    const orb = this.$('env-orb');
    orb.style.background = `radial-gradient(circle at 36% 32%, color-mix(in srgb, ${w.accent} 85%, #fff), color-mix(in srgb, ${w.accent} 60%, #06101f) 62%, #050b16 100%)`;
    orb.style.setProperty('--orb-accent', w.accent);
    // space readout
    this.$('space-label').textContent = inSpace ? 'WELTALL · TIEFRAUM' : worldId === 'basis' ? 'WELTALL · SEKTOR 7' : `WELTALL · ${w.sector.replace('Sektor 7 · ', '').toUpperCase()}`;
    this.$('travel-label').textContent = inSpace ? 'Sektor 7 · 8 Welten in Flugreichweite' : worldId === 'basis' ? 'Aurora-Orbit · 0,0 AE vom Sprungpunkt' : `${w.name} · ${w.distance} von Aurora`;
    // physics summary for game speed sub text
    this._factors = f;
    void panel;
  }

  // ── Speed panel (bottom-left) ──────────────────────────────
  updateSpeed(speed, sub) {
    const s = fmtSpeed(speed);
    if (s !== this._lastSpeed) { this._lastSpeed = s; this.$('speed-value').textContent = s; }
    if (sub !== this._lastSub) { this._lastSub = sub; this.$('speed-sub').textContent = sub; }
  }

  // ── Vitals + vignettes ─────────────────────────────────────
  updateVitals(d) {
    const mode = d.mode;
    const hp = Math.max(0, Math.ceil(d.hp));
    const maxHp = d.maxHp || 100;
    const sig = `${mode}|${hp}|${maxHp}|${Math.round(d.jet ?? -1)}|${Math.round(d.hull ?? -1)}|${Math.round(d.maxHull ?? -1)}|${Math.round(d.boost ?? -1)}|${Math.round(d.boostMax ?? 100)}|${d.boostActive ? 1 : 0}|${d.shield || 0}|${d.repair || 0}|${d.hazard ? 1 : 0}|${d.dead ? 1 : 0}`;
    if (sig === this._lastVitals.sig) return;
    const prev = this._lastVitals;
    this._lastVitals = { sig };
    const inVehicle = mode === 'ship' || mode === 'rover';
    if (prev.mode !== mode) {
      this.$('vital-mode').textContent = mode === 'ship' ? 'RAUMSCHIFF' : mode === 'rover' ? 'FAHRZEUG' : 'ZU FUSS';
      this.$('vital-jet-row').classList.toggle('hidden', inVehicle);
      this.$('vital-hull-row').classList.toggle('hidden', !inVehicle);
      this.$('vital-boost-row').classList.toggle('hidden', !inVehicle);
      this.$('vital-hp-label').textContent = inVehicle ? 'Pilotenleben' : 'Leben';
      const hullLabel = this.$('vital-hull-label');
      if (hullLabel) hullLabel.textContent = mode === 'rover' ? 'Fahrzeughülle' : 'Schiffshülle';
    }
    // HP
    const pct = Math.max(0, Math.min(100, (d.hp / maxHp) * 100));
    const fill = this.$('vital-hp-fill');
    fill.style.width = `${pct}%`;
    fill.className = pct < 26 ? 'low' : pct < 55 ? 'mid' : '';
    this.$('vital-hp-text').textContent = `${hp} / ${maxHp}`;
    let state;
    const shieldTxt = d.shield ? ` · Schild ${d.shield} %` : '';
    const repairTxt = d.repair ? ` · Reparatur +${Number(d.repair).toFixed(1)}/s` : '';
    if (d.dead) state = 'Bewusstlos … Autopilot startet';
    else if (mode === 'ship') state = (d.boostActive ? 'Nachbrenner aktiv!' : 'Flugbereit · Systeme stabil') + shieldTxt + repairTxt;
    else if (mode === 'rover') state = (d.boostActive ? 'Boost aktiv!' : 'Fahrbereit · Reifen greifen') + shieldTxt + repairTxt;
    else if (d.hazard) state = 'Achtung: Hitzeschaden!';
    else if (pct >= 100) state = 'Fit wie ein Astronaut';
    else if (pct > 65) state = 'Leicht verkatert, aber stabil';
    else if (pct > 35) state = 'Der Anzug qualmt …';
    else state = 'Nur noch ein Faden am Helm!';
    this.$('vital-state').textContent = state;
    if (!inVehicle) {
      const jet = Math.max(0, Math.min(100, d.jet ?? 100));
      this.$('vital-jet-text').textContent = `${Math.round(jet)} %`;
      this.$('vital-jet-fill').style.width = `${jet}%`;
    } else {
      const hull = Math.max(0, d.hull ?? 0);
      this.$('vital-hull-text').textContent = `${Math.ceil(hull)} / ${d.maxHull ?? hull}`;
      this.$('vital-hull-fill').style.width = `${Math.max(0, Math.min(100, (hull / (d.maxHull || 1)) * 100))}%`;
      const boostMax = Math.max(1, d.boostMax ?? 100);
      const boost = Math.max(0, Math.min(100, ((d.boost ?? 100) / boostMax) * 100));
      this.$('vital-boost-text').textContent = `${Math.round((d.boost ?? 100))} / ${Math.round(boostMax)}`;
      this.$('vital-boost-fill').style.width = `${boost}%`;
    }
  }

  updateVignettes(low, damage, speed) {
    const arr = [low, damage, speed];
    const ids = ['vignette-low', 'vignette-damage', 'vignette-speed'];
    for (let i = 0; i < 3; i++) {
      const v = Math.max(0, Math.min(1, arr[i]));
      if (Math.abs(v - this._lastVig[i]) < 0.015) continue;
      this._lastVig[i] = v;
      this.$(ids[i]).style.opacity = v.toFixed(2);
    }
  }

  // ── Crosshair / hitmarker / interact ───────────────────────
  setCrosshair(mode, aiming) {
    const ch = this.$('crosshair');
    ch.classList.toggle('ship', mode === 'ship' || mode === 'rover');
    ch.classList.toggle('aiming', !!aiming);
  }
  setCrosshairVisible(v) {
    const ch = this.$('crosshair');
    ch.style.display = v ? '' : 'none';
  }
  hitmarker(kind = '') {
    const hm = this.$('hitmarker');
    hm.className = 'hitmarker';
    void hm.offsetWidth;
    hm.className = `hitmarker show ${kind}`;
    clearTimeout(this._hmTimer);
    this._hmTimer = setTimeout(() => { hm.className = `hitmarker ${kind}`; }, 280);
  }
  showInteract(text, key = 'E') {
    if (this.interactVisible && this._interactText === text && this._interactKey === key) return;
    this.interactVisible = true;
    this._interactText = text;
    this._interactKey = key;
    this.$('interact-key').textContent = key;
    this.$('interact-text').textContent = text;
    this.$('interact-prompt').classList.remove('hidden');
  }
  hideInteract() {
    if (!this.interactVisible) return;
    this.interactVisible = false;
    this._interactText = '';
    this.$('interact-prompt').classList.add('hidden');
  }

  // ── Enemy nameplates ───────────────────────────────────────
  updateEnemyLabels(labels, camera, width, height, playerPos) {
    const seen = new Set();
    for (const l of labels) {
      seen.add(l.id);
      let rec = this.enemyLabels.get(l.id);
      if (!rec) {
        const root = document.createElement('div');
        root.className = `enemy-label ${l.kind}`;
        root.innerHTML = `<div class="el-name"><span class="el-title"></span><span class="el-dist"></span></div><div class="el-bar"><i></i></div>`;
        root.querySelector('.el-title').textContent = l.name;
        this.$('enemy-labels').appendChild(root);
        rec = { root, dist: root.querySelector('.el-dist'), fill: root.querySelector('.el-bar i'), lastPct: -1, lastDist: -1 };
        this.enemyLabels.set(l.id, rec);
      }
      const dist = playerPos.distanceTo(l.position);
      // Project label position
      const px = l.position.x, py = l.position.y + l.labelY, pz = l.position.z;
      const e = camera.matrixWorldInverse.elements;
      const camX = e[0] * px + e[4] * py + e[8] * pz + e[12];
      const camY = e[1] * px + e[5] * py + e[9] * pz + e[13];
      const camZ = e[2] * px + e[6] * py + e[10] * pz + e[14];
      const pe = camera.projectionMatrix.elements;
      const cx = pe[0] * camX + pe[4] * camY + pe[8] * camZ + pe[12];
      const cy = pe[1] * camX + pe[5] * camY + pe[9] * camZ + pe[13];
      const cw = pe[3] * camX + pe[7] * camY + pe[11] * camZ + pe[15];
      if (cw <= 0.1 || camZ > -1.5) { rec.root.style.display = 'none'; continue; }
      const sx = (cx / cw * 0.5 + 0.5) * width;
      const sy = (-cy / cw * 0.5 + 0.5) * height;
      if (sx < -80 || sx > width + 80 || sy < -20 || sy > height + 40) { rec.root.style.display = 'none'; continue; }
      rec.root.style.display = '';
      rec.root.style.left = `${sx.toFixed(1)}px`;
      rec.root.style.top = `${sy.toFixed(1)}px`;
      const pct = Math.max(0, Math.min(100, Math.round((l.hp / l.maxHp) * 100)));
      if (pct !== rec.lastPct) { rec.lastPct = pct; rec.fill.style.width = `${pct}%`; }
      const dm = Math.round(dist);
      if (dm !== rec.lastDist) { rec.lastDist = dm; rec.dist.textContent = `${dm} m`; }
    }
    for (const [id, rec] of this.enemyLabels) {
      if (!seen.has(id)) { rec.root.remove(); this.enemyLabels.delete(id); }
    }
  }
  clearEnemyLabels() {
    for (const rec of this.enemyLabels.values()) rec.root.remove();
    this.enemyLabels.clear();
  }

  // ── Chat ───────────────────────────────────────────────────
  clearChat() { this.$('chat-log').innerHTML = ''; }
  pushChat(msg, myId) {
    const log = this.$('chat-log');
    if (!log) return;
    if (!msg) return;
    const div = document.createElement('div');
    if (msg.system) {
      div.className = 'chat-msg system';
      div.innerHTML = `<span class="sys-ico">📡</span>${escapeHtml(msg.text)}`;
    } else {
      const from = msg.from || {};
      const own = myId && from.id === myId;
      div.className = `chat-msg ${own ? 'own' : ''}`;
      const col = escapeHtml(from.color || '#59e3ff');
      const worldName = from.world && from.world !== 'basis' && WORLDS[from.world] ? `<span class="chat-tag">· ${WORLDS[from.world].shortName}</span>` : '';
      div.innerHTML = `<span class="chat-from" style="color:${col}">${escapeHtml(from.name || 'Unbekannt')}</span><span class="chat-sep">›</span><span class="chat-text">${escapeHtml(msg.text)}</span>${worldName}`;
    }
    // avoid duplicate messages (history + live event can overlap)
    if (msg.id && log.querySelector(`[data-mid="${CSS.escape(msg.id)}"]`)) return;
    if (msg.id) div.dataset.mid = msg.id;
    // Platzhalter „Noch keine Nachrichten“ entfernen, sobald die erste Nachricht eintrifft.
    const emptyEl = log.querySelector('.chat-empty');
    if (emptyEl) emptyEl.remove();
    log.appendChild(div);
    while (log.children.length > 60) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }
  chatHistory(history, myId) {
    this.clearChat();
    if (!history?.length) {
      const empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = 'Noch keine Nachrichten – sag deiner Crew Hallo!';
      this.$('chat-log').appendChild(empty);
      return;
    }
    for (const m of history) this.pushChat(m, myId);
  }

  // ── Toasts / pickup cards / killfeed ───────────────────────
  toast(text, kind = 'info', glyph = null) {
    const wrap = this.$('toasts');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const ico = glyph || TOAST_ICONS[kind] || TOAST_ICONS.info;
    el.innerHTML = `<span class="toast-ico">${ico}</span><span>${text}</span>`;
    wrap.appendChild(el);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 320);
    }, 3600);
  }
  pickupCard(label, title, glyph, c1 = '#ffe07a', c2 = '#ffb23d') {
    const layer = this.$('pickup-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'pickup-card';
    el.style.setProperty('--c1', c1);
    el.style.setProperty('--c2', c2);
    el.innerHTML = `<span class="pc-ico">${glyph || '✦'}</span><span class="pc-txt"><small>${label}</small><b>${title}</b></span>`;
    layer.appendChild(el);
    while (layer.children.length > 3) layer.removeChild(layer.firstChild);
    setTimeout(() => el.remove(), 3500);
  }
  killfeed(html, kind = '') {
    const kf = this.$('killfeed');
    if (!kf) return;
    const el = document.createElement('div');
    el.className = `killfeed-item ${kind}`;
    el.innerHTML = html;
    kf.appendChild(el);
    while (kf.children.length > 5) kf.removeChild(kf.firstChild);
    setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 520); }, 5600);
  }

  // ── Overlays ───────────────────────────────────────────────
  setLoading(show, title, sub) {
    const o = this.$('loading-overlay');
    if (!o) return;
    if (show) {
      if (title) this.$('loading-title').textContent = title;
      if (sub) this.$('loading-sub').textContent = sub;
      o.classList.remove('hidden');
    } else o.classList.add('hidden');
  }
  setLoadingSub(sub) { const e = this.$('loading-sub'); if (e) e.textContent = sub; }
  setResume(show, info = {}) {
    const o = this.$('resume-overlay');
    if (!o) return;
    if (show) {
      if (info.worldName) this.$('resume-world').textContent = info.worldName;
      if (info.shipName) {
        const lead = o.querySelector('.resume-lead');
        if (lead) lead.textContent = `Aktives Schiff: ${info.shipName} · Hol dir die Maussteuerung zurück oder spring direkt in ein Menü.`;
      }
      o.classList.remove('hidden');
      document.body.classList.add('paused');
      this._updateResumeNote();
    } else {
      o.classList.add('hidden');
      document.body.classList.remove('paused');
    }
  }
  setWarp(show, title, sub) {
    const o = this.$('warp-overlay');
    if (!o) return;
    if (show) {
      if (title) this.$('warp-title').textContent = title;
      if (sub) this.$('warp-sub').textContent = sub;
      const bar = o.querySelector('.warp-bar i');
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      o.classList.remove('hidden');
    } else o.classList.add('hidden');
  }
  showDeath(title, quip) {
    this.$('death-title').textContent = title;
    this.$('death-quip').textContent = quip;
    this.$('death-overlay').classList.remove('hidden');
  }
  hideDeath() { this.$('death-overlay').classList.add('hidden'); }
  updateDeath(count, ratio) {
    const c = this.$('death-count');
    const txt = fmtDE(count, 1);
    if (c.textContent !== txt) c.textContent = txt;
    this.$('death-bar-fill').style.width = `${Math.max(0, Math.min(100, ratio * 100))}%`;
  }
  showFatal(msg) {
    const f = this.$('fatal-error');
    if (!f) return;
    f.textContent = msg;
    f.classList.remove('hidden');
  }
}
