import { WORLDS, WORLD_LIST, WEAPONS, WEAPON_ORDER, MAX_ARSENAL } from '../game/config.js';
import {
  SHIP_PRESETS, SHIP_PALETTES, BLOCKS, resolveShipLoadout, computeStats, getPreset,
} from '../game/shipData.js';
import { icon } from './icons.js';
import { weaponGlyph, escapeHtml as esc } from './ui.js';

const fmt = (n, d = 2) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const int = (n) => Number(n).toLocaleString('de-DE');

// ─────────────────────────────────────────────────────────────────────────────
// Planet artwork (inline SVG, no external assets)
// ─────────────────────────────────────────────────────────────────────────────
export function planetArt(worldId, suffix = '') {
  const u = `${worldId}${suffix}`;
  const defs = {
    basis: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#dff5ff"/><stop offset=".45" stop-color="#5aa9e8"/><stop offset="1" stop-color="#173a70"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#59d8ff" stop-opacity=".5"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>`,
    lumen: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#c8ffe0"/><stop offset=".42" stop-color="#35c98a"/><stop offset="1" stop-color="#0c4a3f"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#4dffb8" stop-opacity=".45"/><stop offset="1" stop-color="#4dffb8" stop-opacity="0"/></radialGradient>`,
    ignis: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#ffd08a"/><stop offset=".4" stop-color="#e8552a"/><stop offset="1" stop-color="#3d1010"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#ff7a2f" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a2f" stop-opacity="0"/></radialGradient>
      <linearGradient id="plava-${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset="1" stop-color="#ff7a1f"/></linearGradient>`,
    cryon: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#8fdcff"/><stop offset="1" stop-color="#244b86"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#8fe6ff" stop-opacity=".5"/><stop offset="1" stop-color="#8fe6ff" stop-opacity="0"/></radialGradient>
      <linearGradient id="paur-${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9dffd9"/><stop offset=".5" stop-color="#b48cff"/><stop offset="1" stop-color="#7de6ff"/></linearGradient>`,
    morvex: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#d9a6ff"/><stop offset=".4" stop-color="#6b2bb8"/><stop offset="1" stop-color="#200a3a"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#ff3d81" stop-opacity=".5"/><stop offset="1" stop-color="#ff3d81" stop-opacity="0"/></radialGradient>`,
    ferro: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#ffe0ae"/><stop offset=".42" stop-color="#e08a44"/><stop offset="1" stop-color="#5a2a18"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#ffb347" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>`,
    thalassa: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#e6fbff"/><stop offset=".42" stop-color="#2fb8e0"/><stop offset="1" stop-color="#0c3a66"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#3fe0ff" stop-opacity=".5"/><stop offset="1" stop-color="#3fe0ff" stop-opacity="0"/></radialGradient>`,
    nyx: `
      <radialGradient id="pg-${u}" cx="34%" cy="30%" r="82%"><stop offset="0" stop-color="#cdbcff"/><stop offset=".42" stop-color="#4a36a8"/><stop offset="1" stop-color="#0d0930"/></radialGradient>
      <radialGradient id="pgl-${u}" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#9d8cff" stop-opacity=".55"/><stop offset="1" stop-color="#9d8cff" stop-opacity="0"/></radialGradient>`,
  };
  const decor = {
    basis: `
      <g clip-path="url(#pc-${u})">
        <rect x="62" y="86" width="76" height="12" rx="4" fill="#e8f4ff" opacity=".85"/>
        <rect x="88" y="66" width="24" height="50" rx="6" fill="#d5ecff" opacity=".9"/>
        <rect x="92" y="44" width="16" height="26" rx="5" fill="#f2faff"/>
        <circle cx="100" cy="55" r="9" fill="#3c9df0"/><circle cx="97" cy="52" r="3" fill="#fff" opacity=".8"/>
        <rect x="66" y="72" width="16" height="8" rx="2" fill="#59e3ff"/><rect x="118" y="72" width="16" height="8" rx="2" fill="#59e3ff"/>
        <circle cx="84" cy="92" r="5" fill="#59e3ff"/><circle cx="116" cy="92" r="5" fill="#ffcb55"/>
        <path d="M70 120 Q100 134 130 120" stroke="#ffcb55" stroke-width="3" fill="none" opacity=".6"/>
        <path d="M18 128 L182 130" stroke="#07182c" stroke-width="10" opacity="0"/>
      </g>
      <ellipse cx="100" cy="104" rx="88" ry="24" fill="none" stroke="#ffcb55" stroke-width="5" opacity=".9" transform="rotate(-20 100 104)"/>
      <ellipse cx="100" cy="104" rx="88" ry="24" fill="none" stroke="#fff3c9" stroke-width="1.5" opacity=".7" transform="rotate(-20 100 104)"/>
      <circle cx="178" cy="76" r="5" fill="#ffcb55"/><circle cx="26" cy="134" r="3.5" fill="#59e3ff"/>`,
    lumen: `
      <g clip-path="url(#pc-${u})">
        <ellipse cx="76" cy="84" rx="26" ry="14" fill="#0f6b55" opacity=".55" transform="rotate(-25 76 84)"/>
        <ellipse cx="124" cy="118" rx="30" ry="16" fill="#0f6b55" opacity=".5" transform="rotate(-20 124 118)"/>
        <ellipse cx="112" cy="72" rx="20" ry="10" fill="#0b5546" opacity=".5" transform="rotate(15 112 72)"/>
        <path d="M98 128 C96 108 98 96 100 86 L108 86 C109 98 112 110 110 128 Z" fill="#fff4dc"/>
        <ellipse cx="104" cy="82" rx="28" ry="16" fill="#ff7ed4"/>
        <ellipse cx="104" cy="79" rx="23" ry="10" fill="#9dffd9" opacity=".55"/>
        <circle cx="93" cy="80" r="4" fill="#fff3a8"/><circle cx="110" cy="76" r="3" fill="#fff3a8"/><circle cx="118" cy="86" r="2.6" fill="#fff"/><circle cx="100" cy="88" r="2.4" fill="#fff"/>
        <path d="M56 132 C70 118 84 116 96 120 C82 126 70 130 56 132 Z" fill="#0c4f42"/>
        <path d="M128 54 C144 62 150 76 146 92 C142 78 136 68 128 54 Z" fill="#0c4f42" opacity=".8"/>
        <circle cx="70" cy="70" r="3" fill="#fff3a8" opacity=".85"/><circle cx="134" cy="112" r="2.5" fill="#fff3a8" opacity=".8"/>
      </g>
      <path d="M30 96 Q100 152 176 92" fill="none" stroke="#a8ff8a" stroke-width="4" opacity=".45" stroke-linecap="round"/>`,
    ignis: `
      <g clip-path="url(#pc-${u})">
        <ellipse cx="82" cy="78" rx="34" ry="12" fill="#7a1f1c" opacity=".7" transform="rotate(-18 82 78)"/>
        <ellipse cx="128" cy="112" rx="34" ry="12" fill="#6a1818" opacity=".7" transform="rotate(-14 128 112)"/>
        <path d="M62 142 L90 86 L106 96 L128 66 L150 142 Z" fill="#2c0d12" opacity=".92"/>
        <path d="M122 72 L130 62 L140 78 L132 86 L128 78 Z" fill="#ffd65a"/>
        <path d="M96 138 C102 118 104 108 100 96 C110 108 114 122 116 138 Z" fill="url(#plava-${u})"/>
        <path d="M64 92 L78 104 L72 112 L88 124 L82 132" fill="none" stroke="#ffd65a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M126 104 L138 112 L132 122 L146 130" fill="none" stroke="#ffb03a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="80" cy="62" r="3" fill="#ffe08a" opacity=".8"/><circle cx="140" cy="80" r="2.4" fill="#ffe08a" opacity=".7"/><circle cx="70" cy="116" r="2" fill="#ffb03a" opacity=".8"/>
      </g>
      <ellipse cx="100" cy="102" rx="90" ry="22" fill="none" stroke="#ffb03a" stroke-width="3.5" opacity=".55" transform="rotate(16 100 102)"/>`,
    cryon: `
      <g clip-path="url(#pc-${u})">
        <path d="M58 128 L86 78 L98 128 Z" fill="#d9f6ff" opacity=".85"/>
        <path d="M78 136 L112 62 L130 136 Z" fill="#bfeeff" opacity=".78"/>
        <path d="M106 136 L136 88 L150 136 Z" fill="#e8fbff" opacity=".72"/>
        <path d="M86 78 L90 104 L82 100 Z" fill="#6fb9e8" opacity=".55"/>
        <path d="M112 62 L116 96 L106 88 Z" fill="#6fb9e8" opacity=".55"/>
        <path d="M50 84 Q92 94 142 66" fill="none" stroke="#ffffff" stroke-width="5" opacity=".35" stroke-linecap="round"/>
        <ellipse cx="76" cy="112" rx="26" ry="9" fill="#3f78c4" opacity=".4" transform="rotate(-16 76 112)"/>
      </g>
      <path d="M32 56 C56 26 96 20 128 34 C150 44 164 52 174 48" fill="none" stroke="url(#paur-${u})" stroke-width="7" opacity=".8" stroke-linecap="round"/>
      <path d="M40 44 C64 18 100 14 132 26" fill="none" stroke="url(#paur-${u})" stroke-width="3" opacity=".55" stroke-linecap="round"/>
      <ellipse cx="100" cy="104" rx="90" ry="20" fill="none" stroke="#c8f4ff" stroke-width="3" opacity=".5" transform="rotate(-18 100 104)"/>`,
    morvex: `
      <g clip-path="url(#pc-${u})">
        <ellipse cx="84" cy="70" rx="36" ry="11" fill="#2a0d4f" opacity=".75" transform="rotate(-16 84 70)"/>
        <ellipse cx="126" cy="104" rx="34" ry="11" fill="#32105c" opacity=".7" transform="rotate(-12 126 104)"/>
        <path d="M62 142 L70 104 L78 104 L82 88 L90 88 L94 142 Z" fill="#160726"/>
        <path d="M92 142 L98 78 L106 70 L112 78 L120 142 Z" fill="#10051d"/>
        <path d="M116 142 L122 96 L130 90 L138 142 Z" fill="#160726"/>
        <rect x="101" y="88" width="7" height="9" rx="1.5" fill="#ff3d81"/><rect x="72" y="110" width="5" height="7" rx="1.5" fill="#b45bff"/><rect x="124" y="102" width="5" height="7" rx="1.5" fill="#ff3d81"/>
        <path d="M104 70 L104 54" stroke="#ff3d81" stroke-width="2.5"/><circle cx="104" cy="52" r="4" fill="#ff8ab8"/>
        <path d="M74 92 L82 98 L76 104" stroke="#ff8ab8" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M118 52 L126 60 L120 66 L130 74" stroke="#ffd0e2" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M50 132 L60 122 L64 134 Z" fill="#2a1050"/><path d="M138 128 L146 118 L150 130 Z" fill="#2a1050"/>
        <circle cx="68" cy="62" r="2.6" fill="#ff8ab8" opacity=".8"/><circle cx="136" cy="76" r="2.2" fill="#b48cff" opacity=".9"/>
      </g>
      <ellipse cx="100" cy="104" rx="90" ry="22" fill="none" stroke="#b45bff" stroke-width="3.5" opacity=".6" transform="rotate(14 100 104)"/>
      <circle cx="176" cy="132" r="4" fill="#ff3d81"/><circle cx="24" cy="70" r="3" fill="#b48cff"/>`,
    ferro: `
      <g clip-path="url(#pc-${u})">
        <path d="M48 122 Q84 86 120 116 Q142 96 158 118 L158 142 L48 142 Z" fill="#b86a36" opacity=".75"/>
        <path d="M62 128 Q92 104 124 124" fill="none" stroke="#ffd166" stroke-width="4" opacity=".6" stroke-linecap="round"/>
        <path d="M124 92 L138 74 L150 92" fill="none" stroke="#5c3222" stroke-width="6" stroke-linecap="round"/>
        <rect x="70" y="104" width="20" height="9" rx="2" fill="#7a8896" transform="rotate(-18 70 104)"/>
        <rect x="128" y="108" width="16" height="7" rx="2" fill="#8a4426" transform="rotate(14 128 108)"/>
        <circle cx="146" cy="104" r="3" fill="#ffd166"/><circle cx="84" cy="96" r="2.4" fill="#ffe0ae"/>
        <path d="M60 72 Q84 82 112 68" fill="none" stroke="#ffe0ae" stroke-width="3" opacity=".4" stroke-linecap="round"/>
      </g>
      <ellipse cx="100" cy="104" rx="90" ry="20" fill="none" stroke="#ffb347" stroke-width="3" opacity=".45" transform="rotate(-14 100 104)"/>`,
    thalassa: `
      <g clip-path="url(#pc-${u})">
        <path d="M54 86 Q78 70 104 84 Q128 70 150 90 Q130 108 102 102 Q76 110 54 86 Z" fill="#3fae7c" opacity=".9"/>
        <path d="M84 76 Q100 64 120 76 Q112 92 98 86 Q90 90 84 76 Z" fill="#7fd8a8" opacity=".85"/>
        <path d="M112 112 Q132 102 150 114 Q134 126 112 112 Z" fill="#3fae7c" opacity=".8"/>
        <path d="M48 104 Q72 118 96 108" fill="none" stroke="#bff4ff" stroke-width="4" opacity=".65" stroke-linecap="round"/>
        <path d="M104 124 Q128 136 152 122" fill="none" stroke="#bff4ff" stroke-width="3.4" opacity=".55" stroke-linecap="round"/>
        <circle cx="112" cy="82" r="4" fill="#ff8fb8"/><circle cx="84" cy="132" r="3" fill="#ffd166"/>
        <path d="M70 96 L70 80 M70 80 Q62 76 58 82 M70 80 Q78 74 82 82" fill="none" stroke="#1f7a52" stroke-width="3" stroke-linecap="round"/>
      </g>
      <ellipse cx="100" cy="104" rx="90" ry="20" fill="none" stroke="#c8f8ff" stroke-width="3" opacity=".5" transform="rotate(12 100 104)"/>`,
    nyx: `
      <g clip-path="url(#pc-${u})">
        <path d="M74 132 L82 84 L90 132 Z" fill="#8a6bff" opacity=".9"/>
        <path d="M92 132 L102 64 L112 132 Z" fill="#5cf2ff" opacity=".85"/>
        <path d="M114 132 L122 92 L130 132 Z" fill="#b48cff" opacity=".9"/>
        <path d="M102 64 L106 92 L98 88 Z" fill="#e6f6ff" opacity=".5"/>
        <path d="M60 100 L64 82 L68 100 Z" fill="#6b4dff" opacity=".8"/>
        <path d="M136 104 L140 88 L144 104 Z" fill="#6b4dff" opacity=".8"/>
        <circle cx="78" cy="70" r="2.4" fill="#fff"/><circle cx="132" cy="62" r="2" fill="#c8b8ff"/><circle cx="64" cy="118" r="1.8" fill="#5cf2ff"/>
      </g>
      <path d="M28 54 Q70 28 112 38 Q146 46 174 32" fill="none" stroke="#8a6bff" stroke-width="6" opacity=".55" stroke-linecap="round"/>
      <path d="M40 42 Q80 22 128 30" fill="none" stroke="#5cf2ff" stroke-width="3" opacity=".5" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      ${defs[worldId] || defs.basis}
      <clipPath id="pc-${u}"><circle cx="100" cy="100" r="62"/></clipPath>
    </defs>
    <circle cx="100" cy="100" r="92" fill="url(#pgl-${u})" opacity=".8"/>
    <circle cx="100" cy="100" r="62" fill="url(#pg-${u})"/>
    ${decor[worldId] || ''}
    <circle cx="100" cy="100" r="62" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.6"/>
    <ellipse cx="82" cy="74" rx="30" ry="18" fill="#fff" opacity=".12" transform="rotate(-28 82 74)"/>
  </svg>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Star map
// ─────────────────────────────────────────────────────────────────────────────
// All worlds are laid out from config.mapPos so the whole sector fits on one screen.
const MAP_STYLE = {
  basis: { size: 50 },
  lumen: { size: 44, ring: true },
  nyx: { size: 44, ring: true },
  ferro: { size: 46 },
  ignis: { size: 46 },
  thalassa: { size: 44, ring: true },
  cryon: { size: 44, ring: true },
  morvex: { size: 46, villain: true, ring: true },
};
const MAP_NODES = Object.fromEntries(WORLD_LIST.map((w) => [w.id, {
  x: w.mapPos?.x ?? 50, y: w.mapPos?.y ?? 50, ...(MAP_STYLE[w.id] || { size: 44 }),
}]));
const NODE_ORBS = {
  basis: 'radial-gradient(circle at 36% 30%, #e8f8ff, #5aa9e8 42%, #173a70 80%)',
  lumen: 'radial-gradient(circle at 36% 30%, #d6ffe6, #3bd891 42%, #0d5747 80%)',
  ignis: 'radial-gradient(circle at 36% 30%, #ffe0a8, #f06a2e 42%, #471414 80%)',
  cryon: 'radial-gradient(circle at 36% 30%, #ffffff, #9be2ff 42%, #274e8c 80%)',
  morvex: 'radial-gradient(circle at 36% 30%, #e0b3ff, #7a35cc 42%, #260b44 80%)',
  ferro: 'radial-gradient(circle at 36% 30%, #ffe6bd, #e08a44 42%, #5a2a18 80%)',
  thalassa: 'radial-gradient(circle at 36% 30%, #e6fbff, #2fb8e0 42%, #0c3a66 80%)',
  nyx: 'radial-gradient(circle at 36% 30%, #d9c9ff, #4a36a8 42%, #0d0930 80%)',
};
const BASIS_POS = MAP_NODES.basis;
const MAP_LINKS = WORLD_LIST.filter((w) => w.id !== 'basis').map((w) => {
  const p = MAP_NODES[w.id];
  const mx = (BASIS_POS.x + p.x) / 2, my = (BASIS_POS.y + p.y) / 2;
  const nx = -(p.y - BASIS_POS.y), ny = p.x - BASIS_POS.x;
  const len = Math.hypot(nx, ny) || 1;
  const bow = 5.5;
  const cx = mx + (nx / len) * bow, cy = my + (ny / len) * bow;
  return [`M${BASIS_POS.x} ${BASIS_POS.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${p.x} ${p.y}`, 0.42];
});

export { WORLDS };

export class MapPanel {
  constructor({ mount, getSave, getCurrentWorld, getMode, getShipName, onTravel, onTeleport, audio }) {
    this.mount = mount;
    this.getSave = getSave;
    this.getCurrentWorld = getCurrentWorld;
    this.getMode = getMode;
    this.getShipName = getShipName;
    this.onTravel = onTravel;
    this.onTeleport = onTeleport;
    this.audio = audio;
    this.selected = 'lumen';
  }

  open() {
    const cur = this.getCurrentWorld();
    const save = this.getSave();
    // In der Basis oder im Weltraum (kein Kartenknoten) schlagen wir ein noch unbekanntes Ziel vor.
    const inMap = WORLD_LIST.some((w) => w.id === cur);
    const undiscovered = WORLD_LIST.find((w) => w.id !== cur && !save.discovered?.includes(w.id));
    if (!inMap || cur === 'basis') this.selected = undiscovered?.id || 'lumen';
    else this.selected = cur;
    if (this.selected === cur) this.selected = WORLD_LIST.find((w) => w.id !== cur)?.id || 'lumen';
    this.render();
  }

  render() {
    const cur = this.getCurrentWorld();
    const sel = this.selected;
    const world = WORLDS[sel];
    const save = this.getSave();
    const mode = this.getMode();
    const nodesHtml = WORLD_LIST.map((w) => {
      const n = MAP_NODES[w.id];
      const you = w.id === cur;
      return `<button type="button" class="map-node ${w.id === sel ? 'selected' : ''} ${w.id === cur ? 'current' : ''} ${n.villain ? 'villain' : ''} ${w.id === 'basis' ? 'basis' : ''}"
        data-world="${w.id}" style="left:${n.x}%;top:${n.y}%;--orb:${NODE_ORBS[w.id]};--accent:${w.accent};--accent2:${w.accent2};--ns:${n.size}px" aria-label="${w.name}">
        ${you ? '<span class="node-you">DU BIST HIER</span>' : ''}
        <span class="node-body">${n.ring ? '<span class="node-ring"></span>' : ''}${n.villain ? '<span class="node-ship">👾</span>' : ''}</span>
        <span class="node-label">${w.name}</span>
      </button>`;
    }).join('');

    const linksHtml = MAP_LINKS.map(([d, o]) => `<path d="${d}" fill="none" stroke="rgba(140,215,255,${o})" stroke-width="0.38" stroke-dasharray="1.6 1.8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('');
    const starsHtml = [[8, 22, 1.2], [14, 48, 0.9], [33, 12, 1.1], [55, 16, 0.9], [68, 82, 1.1], [20, 84, 1], [38, 78, 0.8], [52, 44, 1], [92, 40, 1.2], [6, 64, 0.9], [74, 44, 0.8], [31, 50, 0.8]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="#dff4ff" opacity="0.8"/>`).join('');

    const wm = save.missions?.[sel] || {};
    const missionsHtml = world.missions.map((m) => {
      const done = !!wm[m.id]?.done;
      return `<div class="mm-row ${done ? 'done' : ''}"><span class="mm-ico">${done ? '✓' : ''}</span><span>${m.title}</span><span class="mm-reward">+${m.reward} ✦</span></div>`;
    }).join('');
    const doneCount = world.missions.filter((m) => wm[m.id]?.done).length;

    const canTravel = sel !== cur && mode === 'ship';
    const canTeleport = sel !== cur;
    let btnLabel;
    if (sel === cur) btnLabel = 'Du bist bereits hier';
    else if (canTravel) btnLabel = `Kurs setzen: ${world.name}`;
    else btnLabel = 'Reise nur im Raumschiff möglich';
    let note;
    if (sel === cur) note = `Du erkundest gerade <b>${world.name}</b>. Wähle einen anderen Himmelskörper.`;
    else if (mode !== 'ship') note = 'Der Teleport bringt dich sofort auf die Oberfläche – ganz ohne Schiff.';
    else if (cur === 'space') note = `Freier Flug: Flieg im All direkt zu <b>${world.name}</b> und lande mit <kbd>F</kbd> – oder setze den Kurs für einen Hyperraumsprung.`;
    else note = `Dein Schiff: <b>${esc(this.getShipName())}</b> · Ankunft im Orbit von ${world.name}.`;

    this.mount.innerHTML = `
      <div class="map-canvas">
        <div class="map-grid"></div>
        <div class="map-sun">AURORA-SONNE</div>
        <svg class="map-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <ellipse cx="57" cy="49" rx="41" ry="30" fill="none" stroke="rgba(120,195,255,.16)" stroke-width="1" stroke-dasharray="3 5" vector-effect="non-scaling-stroke"/>
          <ellipse cx="57" cy="49" rx="29" ry="19" fill="none" stroke="rgba(120,195,255,.11)" stroke-width="1" stroke-dasharray="2 6" vector-effect="non-scaling-stroke"/>
          ${linksHtml}${starsHtml}
        </svg>
        ${nodesHtml}
        <div class="map-scale">SEKTOR 7 · 1 Raster ≈ 2 AE</div>
      </div>
      <div class="map-detail" style="--accent:${world.accent};--accent2:${world.accent2}">
        <div class="map-hero">
          ${planetArt(sel, '-map')}
          <div class="map-hero-txt">
            <div class="eyebrow">${world.typeLabel}</div>
            <h3>${world.name}</h3>
            <p>${world.tagline}</p>
          </div>
        </div>
        <p class="map-desc">${world.description}</p>
        <div class="map-stat-grid">
          <div class="map-stat"><small>Gravitation</small><b>${fmt(world.gravity)} G</b></div>
          <div class="map-stat"><small>Luftdruck</small><b>${fmt(world.pressure)} atm</b></div>
          <div class="map-stat"><small>Temperatur</small><b>${world.temperature > 0 ? '+' : ''}${int(world.temperature)} °C</b></div>
          <div class="map-stat"><small>Distanz</small><b>${world.distance}</b></div>
        </div>
        <div class="map-atmo-line"><span class="orb"></span><span>${world.atmosphere}</span></div>
        <div class="map-traits">${world.traits.map((t) => `<span>${t}</span>`).join('')}</div>
        <div class="map-missions">
          <div class="mm-head"><span>Missionen vor Ort</span><span class="chip ${doneCount === world.missions.length ? 'chip-green' : 'chip-amber'}" style="font-size:9.5px;padding:3px 8px">${doneCount}/${world.missions.length} erledigt</span></div>
          ${missionsHtml}
        </div>
        <div class="map-travel">
          <div class="map-actions">
            <button type="button" id="map-teleport-btn" class="btn btn-teleport btn-lg" ${canTeleport ? '' : 'disabled'}>
              ${sel === cur ? icon('check', 16) : icon('planet', 16)} ${canTeleport ? `Teleportieren: ${world.name}` : 'Du bist bereits hier'}
            </button>
            <button type="button" id="map-travel-btn" class="btn ${canTravel ? 'btn-primary' : 'btn-ghost'} btn-lg" ${canTravel ? '' : 'disabled'}>
              ${sel === cur ? icon('check', 16) : icon('rocket', 16)} ${btnLabel}
            </button>
          </div>
          <div class="map-travel-note">${note} <span class="map-count">${WORLD_LIST.length} Welten · alle auf einen Blick</span></div>
        </div>
      </div>`;

    this.mount.querySelectorAll('.map-node').forEach((node) => {
      node.addEventListener('click', () => {
        const id = node.dataset.world;
        if (id === this.selected) return;
        this.selected = id;
        this.audio?.click?.();
        this.render();
      });
    });
    const btn = this.mount.querySelector('#map-travel-btn');
    btn?.addEventListener('click', () => {
      if (!canTravel) return;
      this.onTravel?.(sel);
    });
    const tp = this.mount.querySelector('#map-teleport-btn');
    tp?.addEventListener('click', () => {
      if (!canTeleport) return;
      this.onTeleport?.(sel);
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Hangar
// ─────────────────────────────────────────────────────────────────────────────
const STAT_COLORS = { hp: '#4fe3ff', speed: '#9dff5a', handling: '#ffd23f', firepower: '#ff7a9e' };

function statRowsHtml(stats) {
  const maxes = { hp: 640, speed: 94, handling: 1.8, firepower: 38 };
  const rows = [
    { label: 'Hülle', value: `${stats.maxHp}`, pct: stats.maxHp / maxes.hp, color: STAT_COLORS.hp },
    { label: 'Tempo', value: `${stats.speed} m/s`, pct: stats.speed / maxes.speed, color: STAT_COLORS.speed },
    { label: 'Wendigkeit', value: `${stats.handling.toFixed(2)}×`, pct: stats.handling / maxes.handling, color: STAT_COLORS.handling },
    { label: 'Feuerkraft', value: `${stats.firepower}`, pct: stats.firepower / maxes.firepower, color: STAT_COLORS.firepower },
  ];
  return rows.map((r) => `<div class="stat-row"><div class="stat-head"><span>${r.label}</span><b>${r.value}</b></div><div class="stat-track"><div class="stat-fill" style="width:${Math.max(5, Math.min(100, r.pct * 100)).toFixed(0)}%;background:${r.color}"></div></div></div>`).join('')
    + `<div class="stat-mini"><span>Schub <b>${stats.thrust}</b></span><span>Masse <b>${stats.mass}</b></span><span>Laser <b>${stats.boltDamage}×2</b></span><span>Schild <b>${stats.shield || 0} %</b></span>${stats.repair ? `<span>Reparatur <b>${stats.repair.toFixed(1)}/s</b></span>` : ''}</div>`;
}

export class HangarPanel {
  constructor({ mount, getSave, onSelect, onBuy, onOpenBuilder, onClose, onPreview, audio }) {
    this.mount = mount;
    this.getSave = getSave;
    this.onSelect = onSelect;
    this.onBuy = onBuy;
    this.onOpenBuilder = onOpenBuilder;
    this.onClose = onClose;
    this.onPreview = onPreview;
    this.audio = audio;
    this.selected = 'kaefer';
    this.built = false;
  }

  open() {
    if (!this.built) this._buildSkeleton();
    const save = this.getSave();
    this.selected = save.activeShip || 'kaefer';
    this.render();
  }

  _buildSkeleton() {
    this.mount.innerHTML = `
      <div class="hangar-list" id="hangar-list"></div>
      <div class="hangar-stage" id="hangar-stage">
        <canvas id="hangar-canvas"></canvas>
        <div class="hangar-stage-top">
          <div><div class="eyebrow">3D-Vorschau</div><div class="hangar-stage-name" id="hangar-stage-name"></div></div>
          <span class="chip chip-cyan" id="hangar-stage-chip">Hangar</span>
        </div>
        <div class="hangar-stage-bottom">🖱️ Ziehen zum Drehen · Mausrad zoomt · Schiff schwebt in der Werft</div>
      </div>
      <div class="hangar-detail" id="hangar-detail"></div>`;
    this.listEl = this.mount.querySelector('#hangar-list');
    this.detailEl = this.mount.querySelector('#hangar-detail');
    this.stageName = this.mount.querySelector('#hangar-stage-name');
    this.stageChip = this.mount.querySelector('#hangar-stage-chip');
    this.built = true;
  }

  _entries() {
    const save = this.getSave();
    const owned = new Set(save.ownedShips || ['kaefer']);
    owned.add('kaefer');
    const customBuilt = !!save.customBuilt;
    const customLoadout = resolveShipLoadout('custom', save.customBlueprint);
    const customName = save.customBlueprint?.name || 'Mein Wunderwerk';
    const list = SHIP_PRESETS.map((p) => {
      const loadout = resolveShipLoadout(p.id);
      return { id: p.id, name: p.name, className: p.className, desc: p.desc, cost: p.cost, palette: SHIP_PALETTES[p.palette], owned: owned.has(p.id), loadout, isCustom: false, built: true };
    });
    list.push({
      id: 'custom', name: customBuilt ? customName : 'Eigenbau (leer)', className: 'Eigenbau · Builder',
      desc: customBuilt ? 'Dein selbstgebautes Schiff aus der Werkstatt. Jeder Block zählt – du kannst es jederzeit im Builder umbauen.' : 'Hier entsteht dein eigenes Raumschiff. Öffne den Builder, setze Blöcke auf das Raster und speichere deinen Entwurf.',
      cost: 0, palette: SHIP_PALETTES[customLoadout.palette] || SHIP_PALETTES.lime, owned: customBuilt, loadout: customLoadout, isCustom: true, built: customBuilt,
    });
    return list;
  }

  render() {
    const save = this.getSave();
    const entries = this._entries();
    let sel = entries.find((e) => e.id === this.selected) || entries[0];
    this.selected = sel.id;

    this.listEl.innerHTML = `<div class="hangar-section-label">Flotte · ${entries.length} Schiffe</div>` + entries.map((e) => {
      const active = (save.activeShip || 'kaefer') === e.id;
      const badge = active && e.owned ? '<span class="sc-badge active">AKTIV</span>'
        : e.owned ? '<span class="sc-badge owned">BESITZ</span>'
        : e.isCustom ? '<span class="sc-badge locked">BAUEN</span>' : `<span class="sc-badge locked">${int(e.cost)} ✦</span>`;
      const glyph = e.isCustom ? '🛠' : e.id === 'kaefer' ? 'K' : e.id === 'manta' ? 'M' : e.id === 'phantom' ? 'P' : 'T';
      return `<button type="button" class="ship-card ${e.id === sel.id ? 'selected' : ''}" data-ship="${e.id}" style="--c1:${e.palette.css};--c2:${e.palette.css2}">
        <span class="sc-dot">${glyph}</span>
        <span class="sc-txt"><span class="sc-name">${esc(e.name)}</span><span class="sc-class">${esc(e.className)}</span></span>
        ${badge}
      </button>`;
    }).join('');

    this.listEl.querySelectorAll('.ship-card').forEach((el) => {
      el.addEventListener('click', () => {
        this.selected = el.dataset.ship;
        this.audio?.click?.();
        this.render();
      });
    });

    this._renderDetail(sel, save, entries);
    const loadout = sel.loadout;
    this.stageName.textContent = sel.name;
    this.stageChip.textContent = sel.isCustom ? 'Eigenbau' : sel.className;
    this.stageChip.className = `chip ${sel.owned ? 'chip-cyan' : 'chip-amber'}`;
    this.onPreview?.(loadout, sel.id);
  }

  _renderDetail(sel, save, entries) {
    const active = (save.activeShip || 'kaefer') === sel.id;
    const credits = save.credits || 0;
    const stats = sel.loadout.stats || computeStats(sel.loadout, sel.loadout.mods || {});
    const ownedPresets = entries.filter((e) => !e.isCustom && e.owned).length;

    let priceHtml;
    if (sel.isCustom) {
      priceHtml = `<div class="hd-price"><span>${sel.built ? 'Eigenbau aus deiner Werkstatt' : 'Baukosten'}</span><b>${sel.built ? '0 ✦' : 'kostenlos'}</b></div>`;
    } else if (sel.owned) {
      priceHtml = `<div class="hd-price"><span>Bereits freigeschaltet</span><b>0 ✦</b></div>`;
    } else {
      priceHtml = `<div class="hd-price"><span>Freischalten für</span><b>${int(sel.cost)} ✦</b></div>
        <div class="hd-note">Dein Guthaben: <b>${int(credits)} ✦</b> · Missionen bringen neue Credits${credits < sel.cost ? ` · es fehlen noch ${int(sel.cost - credits)} ✦` : ''}</div>`;
    }

    let actionsHtml = '';
    if (active && sel.owned) {
      actionsHtml = `<button type="button" class="btn btn-ghost btn-wide btn-lg" disabled>${icon('check', 16)} Aktives Schiff</button>`;
    } else if (sel.owned) {
      actionsHtml = `<button type="button" id="hangar-equip" class="btn btn-primary btn-wide btn-lg">${icon('rocket', 16)} Als aktives Schiff wählen</button>`;
    } else if (sel.isCustom) {
      actionsHtml = `<button type="button" id="hangar-builder" class="btn btn-primary btn-wide btn-lg">${icon('builder', 16)} Eigenes Schiff im Builder bauen</button>`;
    } else if (credits >= sel.cost) {
      actionsHtml = `<button type="button" id="hangar-buy" class="btn btn-primary btn-wide btn-lg">${icon('lock', 16)} Für ${int(sel.cost)} ✦ freischalten</button>`;
    } else {
      actionsHtml = `<button type="button" class="btn btn-ghost btn-wide btn-lg" disabled>${icon('lock', 16)} Noch ${int(sel.cost - credits)} ✦ fehlen</button>
        <div class="hd-locked-info">Erledige Missionen auf den Planeten, um Credits zu verdienen.</div>`;
    }

    const hint = sel.isCustom
      ? `<button type="button" class="btn btn-ghost btn-wide" data-open-builder="1">${icon('builder', 16)} ${sel.built ? 'Im Builder bearbeiten' : 'Builder öffnen'}</button>`
      : `<div class="hd-note">${sel.owned ? `${ownedPresets} von 4 Serienschiffen freigeschaltet.` : 'Nach dem Freischalten kannst du jederzeit zwischen allen eigenen Schiffen wechseln.'}</div>`;

    this.detailEl.innerHTML = `
      <div>
        <div class="hd-title"><h3>${esc(sel.name)}</h3><span class="chip chip-amber">${esc(sel.className)}</span></div>
      </div>
      <p class="hd-desc">${esc(sel.desc)}</p>
      <div>${statRowsHtml(stats)}</div>
      ${priceHtml}
      <div class="hd-actions">${actionsHtml}${hint}</div>`;

    this.detailEl.querySelector('#hangar-equip')?.addEventListener('click', () => {
      this.onSelect?.(sel.id);
    });
    this.detailEl.querySelector('#hangar-buy')?.addEventListener('click', () => {
      this.onBuy?.(sel.id);
    });
    this.detailEl.querySelectorAll('#hangar-builder, [data-open-builder]').forEach((b) => {
      b.addEventListener('click', () => this.onOpenBuilder?.());
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Waffenwand / Arsenal (5er-Inventar, 7 Waffen zur Auswahl)
// ─────────────────────────────────────────────────────────────────────────────
const WEAPON_TYPES_DE = { blaster: 'Präzisionswaffe', shotgun: 'Streuwaffe', rapid: 'Schnellfeuer', tool: 'Werkzeug', melee: 'Nahkampf' };

export class ArmoryPanel {
  constructor({ mount, getSave, getActive, onSelect, onToggle, audio }) {
    this.mount = mount;
    this.getSave = getSave;
    this.getActive = getActive;
    this.onSelect = onSelect;
    this.onToggle = onToggle;
    this.audio = audio;
    this.selected = 'pulse';
  }

  open() {
    const id = this.getActive();
    if (WEAPONS[id]) this.selected = id;
    this.render();
  }

  render() {
    const save = this.getSave();
    const active = this.getActive();
    const arsenal = (save.arsenal || []).filter((w) => WEAPONS[w]).slice(0, MAX_ARSENAL);
    if (!WEAPONS[this.selected]) this.selected = arsenal[0] || 'pulse';
    const sel = WEAPONS[this.selected];
    const inArsenal = arsenal.includes(this.selected);
    const full = arsenal.length >= MAX_ARSENAL;

    const slotsHtml = Array.from({ length: MAX_ARSENAL }, (_, i) => {
      const id = arsenal[i];
      if (!id) return `<div class="armory-slot empty"><span class="as-key">${i + 1}</span><span class="as-empty">Leerer Platz</span></div>`;
      const w = WEAPONS[id];
      const isAct = id === active;
      return `<div class="armory-slot filled ${isAct ? 'active' : ''}" style="--wc:${w.color}" data-slot="${i}">
        <button type="button" class="as-pick" data-select="${id}" title="${esc(w.name)} ausrüsten">
          <span class="as-key">${i + 1}</span>
          <span class="as-ico">${weaponGlyph(id, 20)}</span>
          <span class="as-name">${esc(w.name)}</span>
        </button>
        ${arsenal.length > 1 ? `<button type="button" class="as-remove" data-remove="${id}" title="Aus dem Inventar entfernen" aria-label="${esc(w.name)} entfernen">✕</button>` : ''}
      </div>`;
    }).join('');

    const wallHtml = WEAPON_ORDER.map((id) => {
      const w = WEAPONS[id];
      const owned = arsenal.includes(id);
      const isAct = active === id;
      const stateLabel = isAct ? 'AKTIV' : owned ? 'IM INVENTAR' : full ? 'TAUSCHEN' : 'EINBAUEN';
      return `<button type="button" class="armory-item ${owned ? 'owned' : ''} ${isAct ? 'active' : ''} ${this.selected === id ? 'selected' : ''}" data-weapon="${id}" style="--wc:${w.color}">
        <span class="ai-ico">${weaponGlyph(id, 26)}</span>
        <span class="ai-txt"><b>${esc(w.name)}</b><small>${esc(w.tooltip)}</small></span>
        <span class="ai-state">${stateLabel}</span>
      </button>`;
    }).join('');

    const stats = [
      ['Typ', WEAPON_TYPES_DE[sel.type] || sel.type],
      ['Schaden', sel.type === 'tool' ? `+${sel.heal} Heilung` : `${sel.damage}${sel.pellets > 1 ? ` × ${sel.pellets} Schrote` : ''}`],
      ['Feuerrate', sel.type === 'melee' ? `${sel.cooldown.toFixed(2)} s Schlag` : `${(1 / sel.cooldown).toFixed(1)} / s`],
      ['Reichweite', `${sel.range} m`],
    ].map(([k, v]) => `<div class="armory-stat"><small>${k}</small><b>${esc(String(v))}</b></div>`).join('');

    let actionHtml;
    if (!inArsenal) {
      actionHtml = `<button type="button" class="btn btn-primary btn-wide btn-lg" id="armory-add">${full ? 'In Inventar tauschen' : 'Ins Inventar einbauen'} <kbd>${arsenal.length + 1 <= MAX_ARSENAL ? arsenal.length + 1 : ''}</kbd></button>
        <div class="armory-note">${full ? 'Dein Inventar ist voll (5/5): Die aktive Waffe wird durch diese ersetzt. Du kannst sie danach hier wieder einbauen.' : 'Wird deinem Inventar hinzugefügt und sofort ausgerüstet.'}</div>`;
    } else {
      actionHtml = `<button type="button" class="btn btn-primary btn-wide btn-lg" id="armory-equip" ${active === sel.id ? 'disabled' : ''}>${active === sel.id ? '✓ Bereits ausgerüstet' : 'Ausrüsten'} <kbd>${arsenal.indexOf(sel.id) + 1}</kbd></button>
        ${arsenal.length > 1 ? `<button type="button" class="btn btn-ghost btn-wide" id="armory-unequip">Aus Inventar entfernen</button>` : ''}
        <div class="armory-note">Platz ${arsenal.indexOf(sel.id) + 1} von 5 · Wechsle im Spiel mit <b>[1–5]</b>, <b>[Q]</b> oder an der Waffenwand.</div>`;
    }

    this.mount.innerHTML = `
      <div class="armory-wrap">
        <div class="armory-left">
          <div class="armory-slots-head"><span class="eyebrow">Dein Inventar · max. ${MAX_ARSENAL} Waffen</span><span class="chip ${full ? 'chip-amber' : 'chip-cyan'}">${arsenal.length}/${MAX_ARSENAL} Plätze</span></div>
          <div class="armory-slots">${slotsHtml}</div>
          <div class="armory-wall">
            <div class="armory-wall-head"><span class="eyebrow">Waffenwand · Aurora-Hauptbasis</span><span>Waffe anklicken für Details · Einbauen oder Ausrüsten über den Button rechts</span></div>
            <div class="armory-grid">${wallHtml}</div>
          </div>
        </div>
        <aside class="armory-detail" style="--wc:${sel.color}">
          <div class="ad-ico">${weaponGlyph(sel.id, 46)}</div>
          <div class="ad-head"><h3>${esc(sel.name)}</h3><span class="chip ${inArsenal ? 'chip-green' : 'chip-amber'}">${inArsenal ? 'Im Inventar' : 'An der Waffenwand'}</span></div>
          <p class="ad-desc">${esc(sel.desc)}</p>
          <div class="armory-stats">${stats}</div>
          <div class="ad-found">Fundort: <b>${esc(sel.found)}</b></div>
          <div class="ad-actions">${actionHtml}</div>
          <div class="ad-tip">Tipp: Mit <b>[X]</b> öffnest du die Waffenwand von überall. Mit <b>[V]</b> wechselst du in die Third-Person-Ansicht und siehst deinen Astronauten (und seine albernen Accessoires).</div>
        </aside>
      </div>`;

    this.mount.querySelectorAll('[data-select]').forEach((el) => el.addEventListener('click', () => {
      this.audio?.click?.();
      this.selected = el.dataset.select;
      this.onSelect?.(el.dataset.select);
      this.render();
    }));
    this.mount.querySelectorAll('[data-remove]').forEach((el) => el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selected = el.dataset.remove;
      this.onToggle?.(el.dataset.remove);
      this.render();
    }));
    // Klick auf eine Wandwaffe zeigt nur die Details – das Inventar ändert sich erst über die Aktionsbuttons.
    this.mount.querySelectorAll('.armory-item').forEach((el) => el.addEventListener('click', () => {
      this.audio?.click?.();
      this.selected = el.dataset.weapon;
      this.render();
    }));
    this.mount.querySelector('#armory-add')?.addEventListener('click', () => {
      this.onToggle?.(this.selected);
      this.render();
    });
    this.mount.querySelector('#armory-equip')?.addEventListener('click', () => {
      this.onSelect?.(this.selected);
      this.render();
    });
    this.mount.querySelector('#armory-unequip')?.addEventListener('click', () => {
      this.onToggle?.(this.selected);
      this.render();
    });
  }
}
