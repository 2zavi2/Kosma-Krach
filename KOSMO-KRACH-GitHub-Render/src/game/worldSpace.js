import * as THREE from 'three';
import { WORLDS, SPACE_PLANETS, SPACE_LANDING_MARGIN } from './config.js';
import { createRingMesh, SKY_PRESETS } from './sky.js';
import { getGlowTexture, getStarTexture } from './textures.js';

// ─────────────────────────────────────────────────────────────────────────────
// Shader der Planetenoberflächen
// ─────────────────────────────────────────────────────────────────────────────
const SURFACE_VERT = `
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vObj = normalize(position);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Jeder Himmelskörper hat seinen eigenen Stil (uStyle):
// 0 Dschungel (Lumen) · 1 Ozean (Thalassa) · 2 Eis (Cryon) · 3 Vulkan (Ignis)
// 4 Festung (Morvex) · 5 Rost/Dünen (Ferro) · 6 Kristallnacht (Nyx)
// Prozedurale 3D-Noise ist auflösungsunabhängig (keine Textur-Pixel) und blendet feine
// Details mit der Entfernung aus, damit nichts flimmert oder körnig wirkt.
const SURFACE_FRAG = `
  precision highp float;
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  uniform vec3 uC1, uC2, uC3, uC4, uAtmo, uEmissive, uSunDir, uCloudA, uCloudB;
  uniform float uSeed, uTime, uStyle, uCloud, uCloudSpeed;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i), n100 = hash(i + vec3(1,0,0)), n010 = hash(i + vec3(0,1,0)), n110 = hash(i + vec3(1,1,0));
    float n001 = hash(i + vec3(0,0,1)), n101 = hash(i + vec3(1,0,1)), n011 = hash(i + vec3(0,1,1)), n111 = hash(i + vec3(1,1,1));
    return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z);
  }
  float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.07 + 7.13; a *= 0.5; } return v; }
  float fbm3o(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.07 + 7.13; a *= 0.5; } return v; }
  float ridged(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * (1.0 - abs(noise(p) * 2.0 - 1.0)); p = p * 2.13 + 3.71; a *= 0.5; } return v; }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  void main() {
    vec3 p = normalize(vObj);
    float dist = distance(cameraPosition, vWorldPos);
    float lod = clamp(1.15 - dist / 620.0, 0.3, 1.0); // feine Details verblassen mit der Entfernung
    float t = uTime;
    vec3 base; vec3 emis = vec3(0.0);
    float spec = 0.0;

    if (uStyle < 0.5) {
      // Dschungelwelt (Lumen): Kontinente, Ozeane, biolumineszierende Flecken
      float n = fbm(p * 2.1 + vec3(uSeed));
      float n2 = fbm3o(p * 6.0 - uSeed);
      float land = smoothstep(0.5, 0.575, n + (n2 - 0.5) * 0.25 * lod);
      vec3 ocean = mix(uC1 * 0.7, uC1 * 1.3, smoothstep(0.3, 0.7, n2));
      vec3 jungle = mix(uC2, uC3, smoothstep(0.45, 0.8, fbm3o(p * 4.0 + 9.0)));
      base = mix(ocean, jungle, land);
      float bio = smoothstep(0.62, 0.74, fbm3o(p * 9.0 + vec3(1.7, 0.0, 4.2))) * land;
      emis = uEmissive * bio * 0.8;
      spec = 0.25 * (1.0 - land);
    } else if (uStyle < 1.5) {
      // Ozeanwelt (Thalassa): tiefe Meere, türkise Küsten, Inseln
      float n = fbm(p * 2.0 + vec3(uSeed));
      float n2 = fbm3o(p * 7.0 + 4.0);
      float land = smoothstep(0.56, 0.6, n + (n2 - 0.5) * 0.2 * lod);
      float shallow = smoothstep(0.47, 0.56, n);
      vec3 sea = mix(uC1, uC2, shallow);
      base = mix(sea, mix(uC3, uC4, smoothstep(0.5, 0.85, n2)), land);
      spec = 0.35 * (1.0 - land);
    } else if (uStyle < 2.5) {
      // Eiswelt (Cryon): gefrorene Meere, Bruchlinien, Schneewehen
      float n = fbm(p * 2.3 + vec3(uSeed));
      float cracks = ridged(p * 3.1 + vec3(uSeed * 0.7));
      float line = smoothstep(0.52, 0.6, cracks) * (1.0 - smoothstep(0.62, 0.78, cracks));
      float n2 = fbm3o(p * 6.5 - uSeed);
      base = mix(uC1, uC2, smoothstep(0.3, 0.7, n));
      base = mix(base, uC3, smoothstep(0.5, 0.8, n2) * 0.8);
      base = mix(base, uC4 * 0.55, (1.0 - smoothstep(0.32, 0.48, cracks)) * 0.55);
      base += uC3 * line * 0.25;
      spec = 0.35;
    } else if (uStyle < 3.5) {
      // Vulkanwelt (Ignis): Basaltkruste mit glühenden Lavarissen
      float n = fbm(p * 2.4 + vec3(uSeed));
      float cr = ridged(p * 2.6 + vec3(uSeed * 1.3));
      float crack = smoothstep(0.64, 0.74, cr) * (0.55 + 0.45 * fbm3o(p * 8.0 + t * 0.03));
      float cells = smoothstep(0.3, 0.6, fbm3o(p * 5.2 - uSeed));
      base = mix(uC1, uC2, cells);
      base = mix(base, uC2 * 0.55, smoothstep(0.45, 0.75, n) * 0.6);
      emis = mix(uC3, uC4, crack) * crack * 1.8;
      spec = 0.06;
    } else if (uStyle < 4.5) {
      // Festungswelt (Morvex): Obsidian mit magentafarbenen Adern
      float n = fbm(p * 2.5 + vec3(uSeed));
      float cr = ridged(p * 3.0 + vec3(uSeed * 0.9));
      float vein = smoothstep(0.6, 0.68, cr) * (1.0 - smoothstep(0.72, 0.86, cr));
      float n2 = fbm3o(p * 6.0 + 3.0);
      base = mix(uC1, uC2, smoothstep(0.32, 0.68, n));
      base = mix(base, uC3, smoothstep(0.55, 0.82, n2) * 0.6);
      emis = uEmissive * vein * (0.9 + 0.5 * sin(t * 0.6 + n * 6.0));
      spec = 0.18;
    } else if (uStyle < 5.5) {
      // Rost- und Dünenwelt (Ferro): Dünenbänder, dunkle Schrottflächen, Staub
      float bands = sin(p.y * 6.0 + fbm(p * 2.0 + vec3(uSeed)) * 5.0);
      float n = fbm(p * 3.0 + vec3(uSeed));
      float n2 = fbm3o(p * 7.0 - uSeed);
      base = mix(uC1, uC2, 0.5 + 0.5 * bands);
      base = mix(base, uC3, smoothstep(0.5, 0.8, n));
      base = mix(base, uC1 * 0.45, smoothstep(0.6, 0.78, fbm3o(p * 2.2 + 11.0)) * 0.55);
      base += uC4 * (n2 - 0.5) * 0.12 * lod;
      spec = 0.05;
    } else {
      // Kristall-Nachtwelt (Nyx): dunkler Kristall mit leuchtenden Adern
      float n = fbm(p * 2.6 + vec3(uSeed));
      float cr = ridged(p * 3.4 + vec3(uSeed * 1.1));
      float vein = smoothstep(0.58, 0.66, cr) * (1.0 - smoothstep(0.7, 0.82, cr));
      float facet = smoothstep(0.55, 0.75, fbm3o(p * 5.0 + 2.0));
      base = mix(uC1, uC2, smoothstep(0.25, 0.65, n));
      base = mix(base, uC3, smoothstep(0.5, 0.8, fbm3o(p * 6.0 - 4.0)) * 0.55);
      emis = mix(uC3, uC4, facet) * vein * 1.25;
      spec = 0.22;
    }

    // Wolken / Dunst (drehen sich langsam mit der Zeit)
    float cloud = 0.0;
    if (uCloud > 0.001) {
      vec3 cp = p * 2.7 + vec3(uCloudSpeed * t * 0.02 + uSeed, 0.0, uCloudSpeed * t * 0.012);
      cp.xz = rot(0.25 + t * 0.006 * uCloudSpeed) * cp.xz;
      float c1 = fbm(cp);
      float c2 = fbm3o(cp * 2.6 + 5.0);
      cloud = smoothstep(0.52 - uCloud * 0.16, 0.78 - uCloud * 0.1, c1 * 0.72 + c2 * 0.38) * uCloud;
    }
    vec3 cloudCol = mix(uCloudA, uCloudB, smoothstep(0.35, 0.75, cloud));

    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndl = dot(N, L);
    float day = smoothstep(-0.18, 0.55, ndl);
    float diff = max(ndl, 0.0);
    float night = 1.0 - day;

    vec3 col = base * (0.03 + diff * 1.12 + day * 0.16);
    col += emis * (0.35 + night * 0.95);
    if (spec > 0.001) {
      vec3 H = normalize(L + V + vec3(1e-5)); // winziger Versatz: kein NaN, wenn die Sonne genau hinter der Kamera steht
      float sp = pow(max(dot(N, H), 0.0), 42.0) * spec * day;
      col += vec3(0.85, 0.93, 1.0) * sp * 0.9;
    }
    col = mix(col, cloudCol * (0.05 + diff * 1.0 + day * 0.22), cloud);
    // Atmosphären-Rand (Fresnel): tagsüber kräftig, nachts schwach
    float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
    col += uAtmo * rim * (0.16 + day * 0.85);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Wolken-/Dunstschicht (eigene Kugel, die langsamer driftet als der Boden)
const CLOUD_SHELL_FRAG = `
  precision highp float;
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  uniform vec3 uA, uB, uSunDir;
  uniform float uSeed, uTime, uStrength, uSpeed;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i), n100 = hash(i + vec3(1,0,0)), n010 = hash(i + vec3(0,1,0)), n110 = hash(i + vec3(1,1,0));
    float n001 = hash(i + vec3(0,0,1)), n101 = hash(i + vec3(1,0,1)), n011 = hash(i + vec3(0,1,1)), n111 = hash(i + vec3(1,1,1));
    return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z);
  }
  float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.07 + 7.13; a *= 0.5; } return v; }
  void main() {
    vec3 p = normalize(vObj);
    float t = uTime * uSpeed;
    float a = 0.25 + t * 0.012;
    float cs = cos(a), sn = sin(a);
    vec3 q = p * 2.5;
    q.xz = mat2(cs, -sn, sn, cs) * q.xz;
    q *= 1.0 + 0.1 * sin(p.y * 3.0 + t * 0.05);
    float n = fbm(q + vec3(uSeed, 0.0, uSeed * 0.5));
    float n2 = fbm(q * 2.4 + 4.0);
    float cover = smoothstep(0.5, 0.74, n * 0.72 + n2 * 0.34);
    float alpha = cover * uStrength;
    if (alpha < 0.012) discard;
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uSunDir);
    float day = smoothstep(-0.22, 0.5, dot(N, L));
    float diff = max(dot(N, L), 0.0);
    vec3 col = mix(uA, uB, smoothstep(0.3, 0.8, n2)) * (0.05 + diff * 1.05 + day * 0.25);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Polarlicht-Schicht (additiv): wehende Bänder um die Pole – für Cryon und Nyx
const AURORA_FRAG = `
  precision highp float;
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  uniform vec3 uA, uB, uSunDir;
  uniform float uSeed, uTime, uStrength, uSpeed;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i), n100 = hash(i + vec3(1,0,0)), n010 = hash(i + vec3(0,1,0)), n110 = hash(i + vec3(1,1,0));
    float n001 = hash(i + vec3(0,0,1)), n101 = hash(i + vec3(1,0,1)), n011 = hash(i + vec3(0,1,1)), n111 = hash(i + vec3(1,1,1));
    return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z);
  }
  float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.07 + 7.13; a *= 0.5; } return v; }
  void main() {
    vec3 p = normalize(vObj);
    float t = uTime * uSpeed;
    float polar = smoothstep(0.4, 0.92, abs(p.y));
    float ang = atan(p.z, p.x + 1e-5) + uSeed;
    float wob = sin(ang * 3.0 + t * 0.35 + p.y * 4.0) * 0.5 + 0.5;
    float cur = smoothstep(0.42, 0.9, wob * 0.55 + fbm(p * 4.0 + t * 0.06) * 0.65);
    float bands = 0.55 + 0.45 * sin(p.y * 22.0 + sin(ang * 5.0 + t * 0.4) * 2.0);
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = 0.5 + 0.5 * pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 1.5);
    float a = polar * cur * bands * rim * uStrength;
    if (a < 0.012) discard;
    vec3 col = mix(uA, uB, smoothstep(0.15, 0.9, abs(p.y)));
    float day = 0.4 + 0.6 * smoothstep(-0.35, 0.5, dot(N, normalize(uSunDir)));
    gl_FragColor = vec4(col * (a * 1.7 * day), 1.0);
  }
`;

// Atmosphären-Hülle: leuchtender Rand um jeden Planeten, Farbe/Dicke/Stärke je Welt anders
const ATMO_FRAG = `
  precision highp float;
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  uniform vec3 uColor, uSunDir;
  uniform float uPow, uStrength;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fres = clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0);
    float rim = pow(fres, uPow);
    float day = 0.24 + 0.76 * smoothstep(-0.32, 0.5, dot(N, normalize(uSunDir)));
    vec3 col = uColor * (rim * uStrength * day);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ─────────────────────────────────────────────────────────────────────────────
// Optik je Welt: Farben, Wolken, Polarlicht, Atmosphäre, Halo, Ring
// ─────────────────────────────────────────────────────────────────────────────
const LOOKS = {
  lumen: {
    style: 0, seed: 3.1, spin: 0.085, tilt: [0.3, 0, 0.35],
    c1: '#0f4d3c', c2: '#2fae6e', c3: '#a8f07a', c4: '#d9fff0', atmo: '#5fffc4', emissive: '#9dffb0',
    clouds: { strength: 0.55, a: '#eafff4', b: '#8fe9c8', speed: 1.0 },
    shell: { color: '#4dffbe', scale: 1.075, pow: 2.8, strength: 1.25 },
    halo: { color: '#4dffbe', scale: 3.3, opacity: 0.3 },
    ring: { inner: 1.55, outer: 2.35, color: '#b7ffe8', rotX: -1.18, seed: 2 },
  },
  ignis: {
    style: 3, seed: 5.3, spin: 0.06, tilt: [0.2, 0, -0.25],
    c1: '#2a1512', c2: '#6b2a1a', c3: '#ff7a2f', c4: '#ffd27a', atmo: '#ff8a4a', emissive: '#ff6a22',
    clouds: { strength: 0.5, a: '#3a1c16', b: '#1a0d0c', speed: 1.6 },
    shell: { color: '#ff7a3a', scale: 1.065, pow: 2.4, strength: 1.5 },
    halo: { color: '#ff8a4a', scale: 3.3, opacity: 0.32 },
  },
  cryon: {
    style: 2, seed: 9.4, spin: 0.07, tilt: [0.36, 0, 0.12],
    c1: '#5b86c9', c2: '#bfe2ff', c3: '#f4fbff', c4: '#7fb0e8', atmo: '#a9e6ff', emissive: '#bfeaff',
    clouds: { strength: 0.28, a: '#f2fbff', b: '#bcdcff', speed: 0.7 },
    aurora: { a: '#5cffc8', b: '#b687ff', strength: 0.85, speed: 0.5 },
    shell: { color: '#9fdcff', scale: 1.07, pow: 3.2, strength: 1.1 },
    halo: { color: '#a5e4ff', scale: 3.2, opacity: 0.28 },
    ring: { inner: 1.5, outer: 2.35, color: '#d9f4ff', rotX: -1.05, seed: 5 },
  },
  morvex: {
    style: 4, seed: 6.6, spin: 0.055, tilt: [0.26, 0, 0.5],
    c1: '#160a22', c2: '#3d1a5c', c3: '#8a2fb8', c4: '#ff4d9a', atmo: '#c25bff', emissive: '#ff3d9a',
    clouds: { strength: 0.55, a: '#45185a', b: '#1c0b2a', speed: 1.3 },
    shell: { color: '#b44dff', scale: 1.08, pow: 2.6, strength: 1.55 },
    halo: { color: '#c25bff', scale: 3.5, opacity: 0.32 },
    ring: { inner: 1.6, outer: 2.4, color: '#e0b3ff', rotX: -1.32, seed: 7 },
  },
  ferro: {
    style: 5, seed: 14.2, spin: 0.08, tilt: [0.22, 0, -0.4],
    c1: '#7a3a1c', c2: '#c97a45', c3: '#f0b070', c4: '#ffe2bd', atmo: '#ffb877', emissive: '#ffb347',
    clouds: { strength: 0.42, a: '#e8b98a', b: '#8a5a3a', speed: 1.8 },
    shell: { color: '#ffb46a', scale: 1.06, pow: 2.9, strength: 1.0 },
    halo: { color: '#ffb46a', scale: 3.1, opacity: 0.28 },
  },
  thalassa: {
    style: 1, seed: 17.7, spin: 0.075, tilt: [0.32, 0, 0.2],
    c1: '#062a55', c2: '#1c78c4', c3: '#5fd0e8', c4: '#d8f6ff', atmo: '#7fe4ff', emissive: '#7fe4ff',
    clouds: { strength: 0.85, a: '#ffffff', b: '#bfe8f8', speed: 1.1 },
    shell: { color: '#6fdcff', scale: 1.08, pow: 3.0, strength: 1.3 },
    halo: { color: '#9fe8ff', scale: 3.3, opacity: 0.3 },
    ring: { inner: 1.55, outer: 2.4, color: '#d9f8ff', rotX: -1.16, seed: 9 },
  },
  nyx: {
    style: 6, seed: 8.8, spin: 0.05, tilt: [0.4, 0, -0.15],
    c1: '#070a26', c2: '#1d2466', c3: '#4a3cc0', c4: '#8a6bff', atmo: '#9d8cff', emissive: '#8a6bff',
    clouds: { strength: 0.3, a: '#2a2c78', b: '#12143c', speed: 0.9 },
    aurora: { a: '#8a6bff', b: '#5cf2ff', strength: 1.0, speed: 0.6 },
    shell: { color: '#8f7cff', scale: 1.075, pow: 2.7, strength: 1.4 },
    halo: { color: '#9d8cff', scale: 3.3, opacity: 0.3 },
    ring: { inner: 1.65, outer: 2.45, color: '#b9a8ff', rotX: -1.2, seed: 11 },
  },
};

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

/** Schild mit Name und Typ, das über dem Himmelskörper schwebt (hochauflösend für scharfe Schrift). */
function makeLabelSprite(name, sub, accent) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.scale(2, 2); // in 512×128-Koordinaten zeichnen, aber doppelt so scharf rendern
  g.fillStyle = 'rgba(4, 10, 22, 0.82)';
  g.strokeStyle = accent; g.lineWidth = 4;
  roundRect(g, 12, 12, 488, 104, 26);
  g.fill(); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4fbff';
  g.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  g.fillText(String(name).slice(0, 18), 256, 52);
  g.fillStyle = accent;
  g.font = '600 24px "Segoe UI", Arial, sans-serif';
  g.fillText(sub, 256, 93);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(78, 19.5, 1);
  sp.renderOrder = 30;
  return sp;
}

/** Halo hinter einem Himmelskörper: der Kern verschwindet hinter der Kugel, nur der Rand leuchtet. */
function makeHalo(radius, color, opacity = 0.5, scale = 4.4) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false,
  }));
  sp.scale.setScalar(radius * scale);
  return sp;
}

/** Aurora-Hauptbasis als Raumstation mit Ringen, Speichen, Solarflügeln und Positionslichtern. */
function buildStation(radius) {
  const g = new THREE.Group();
  const s = radius / 30;
  const metal = new THREE.MeshStandardMaterial({ color: 0xc7d8ea, metalness: 0.55, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x243a5a, metalness: 0.5, roughness: 0.5 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1d4fa0, emissive: 0x2f7fe0, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.35 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xffcf4a, emissive: 0xffb020, emissiveIntensity: 1.8 });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(20 * s, 2.6 * s, 12, 64), metal);
  ring.rotation.x = Math.PI / 2 - 0.26;
  g.add(ring);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(11.5 * s, 1.1 * s, 8, 48), dark);
  innerRing.rotation.x = Math.PI / 2 - 0.26;
  g.add(innerRing);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * s, 3.6 * s, 13 * s, 16), metal);
  g.add(hub);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(5.2 * s, 22, 16), metal);
  g.add(cap);
  const band = new THREE.Mesh(new THREE.TorusGeometry(5.3 * s, 0.55 * s, 8, 32), glow);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * s, 0.75 * s, 19 * s, 8), dark);
    spoke.position.set(Math.cos(a) * 10.5 * s, 0, Math.sin(a) * 10.5 * s);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = -a;
    g.add(spoke);
  }
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(13 * s, 0.35 * s, 5.4 * s), panel);
    p.position.set(sx * 13 * s, 0, 0);
    g.add(p);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 1.4 * s, 9 * s, 8), dark);
  spire.position.y = -10 * s;
  g.add(spire);
  return g;
}

/**
 * Baut die Weltraum-Ebene ("Sektor 7"): schwarzer Himmel mit Sternen und Milchstraßen-Band,
 * Sonne und alle 8 Himmelskörper als echte Planeten mit eigener Atmosphäre, Wolken, Ringen
 * und Leuchtschildern. Das Schiff fliegt hier frei zwischen ihnen – ohne Sektorgrenze.
 */
export function buildSpace(scene) {
  const root = new THREE.Group();
  root.name = 'space-sector';
  scene.add(root);

  const sunDir = (SKY_PRESETS.space?.sunDir || new THREE.Vector3(0.55, 0.3, -0.62)).clone().normalize();
  const planets = [];
  const spinners = [];
  const timeMats = [];
  const beacons = [];

  // Sonne: echter Fixstern weit draußen, damit sie beim Fliegen ihre Richtung leicht ändert.
  const sunPos = sunDir.clone().multiplyScalar(1400);
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(55, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false }),
  );
  sunMesh.position.copy(sunPos);
  root.add(sunMesh);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: 0xffb85a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false,
  }));
  sunHalo.position.copy(sunPos);
  sunHalo.scale.setScalar(280);
  root.add(sunHalo);

  for (const def of SPACE_PLANETS) {
    const cfg = WORLDS[def.id];
    const pos = new THREE.Vector3(def.x, def.y, def.z);
    const group = new THREE.Group();
    group.name = `space-${def.id}`;
    group.position.copy(pos);
    root.add(group);

    if (def.id === 'basis') {
      const station = buildStation(def.radius);
      station.rotation.y = 0.6;
      group.add(station);
      spinners.push({ obj: station, speed: 0.07 });
      group.add(makeHalo(def.radius, cfg.accent, 0.3, 3.0));
      // Positionslichter entlang des Außenrings
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.25;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: getGlowTexture(), color: i % 2 ? 0x7fe9ff : 0xffcf4a, transparent: true, opacity: 0.9,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
        }));
        const rr = 20 * (def.radius / 30);
        sp.position.set(Math.cos(a) * rr, Math.sin(a) * rr * 0.26, Math.sin(a) * rr);
        sp.position.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.26);
        sp.scale.setScalar(5.5);
        group.add(sp);
        beacons.push({ sp, phase: i * 1.7 });
      }
    } else {
      const look = LOOKS[def.id] || LOOKS.lumen;
      const tilt = new THREE.Group();
      tilt.rotation.set(look.tilt[0], look.tilt[1], look.tilt[2]);
      group.add(tilt);

      // 1) Oberfläche
      const surfaceMat = new THREE.ShaderMaterial({
        uniforms: {
          uC1: { value: new THREE.Color(look.c1) },
          uC2: { value: new THREE.Color(look.c2) },
          uC3: { value: new THREE.Color(look.c3) },
          uC4: { value: new THREE.Color(look.c4) },
          uAtmo: { value: new THREE.Color(look.atmo) },
          uEmissive: { value: new THREE.Color(look.emissive) },
          uSunDir: { value: sunDir.clone() },
          uSeed: { value: look.seed },
          uTime: { value: 0 },
          uStyle: { value: look.style },
          uCloud: { value: look.clouds?.strength || 0 },
          uCloudA: { value: new THREE.Color(look.clouds?.a || '#ffffff') },
          uCloudB: { value: new THREE.Color(look.clouds?.b || '#cccccc') },
          uCloudSpeed: { value: look.clouds?.speed || 1 },
        },
        vertexShader: SURFACE_VERT,
        fragmentShader: SURFACE_FRAG,
        fog: false,
      });
      timeMats.push(surfaceMat);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(def.radius, 72, 48), surfaceMat);
      tilt.add(sphere);
      spinners.push({ obj: sphere, speed: look.spin });

      // 2) Wolken-/Dunstschicht (eigene, langsamere Drift)
      if (look.clouds) {
        const cloudMat = new THREE.ShaderMaterial({
          uniforms: {
            uA: { value: new THREE.Color(look.clouds.a) },
            uB: { value: new THREE.Color(look.clouds.b) },
            uSunDir: { value: sunDir.clone() },
            uSeed: { value: look.seed * 1.7 },
            uTime: { value: 0 },
            uStrength: { value: Math.min(0.85, look.clouds.strength + 0.25) },
            uSpeed: { value: look.clouds.speed },
          },
          vertexShader: SURFACE_VERT,
          fragmentShader: CLOUD_SHELL_FRAG,
          transparent: true,
          depthWrite: false,
          fog: false,
        });
        timeMats.push(cloudMat);
        const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 1.018, 56, 36), cloudMat);
        cloudMesh.renderOrder = 2;
        tilt.add(cloudMesh);
      }

      // 3) Polarlicht (nur Cryon und Nyx)
      if (look.aurora) {
        const aurMat = new THREE.ShaderMaterial({
          uniforms: {
            uA: { value: new THREE.Color(look.aurora.a) },
            uB: { value: new THREE.Color(look.aurora.b) },
            uSunDir: { value: sunDir.clone() },
            uSeed: { value: look.seed },
            uTime: { value: 0 },
            uStrength: { value: look.aurora.strength },
            uSpeed: { value: look.aurora.speed },
          },
          vertexShader: SURFACE_VERT,
          fragmentShader: AURORA_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        });
        timeMats.push(aurMat);
        const aurMesh = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 1.035, 56, 36), aurMat);
        aurMesh.renderOrder = 3;
        tilt.add(aurMesh);
      }

      // 4) Atmosphären-Hülle (eigener Farbrand je Welt)
      if (look.shell) {
        const atmoMat = new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: new THREE.Color(look.shell.color) },
            uSunDir: { value: sunDir.clone() },
            uPow: { value: look.shell.pow },
            uStrength: { value: look.shell.strength },
          },
          vertexShader: SURFACE_VERT,
          fragmentShader: ATMO_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        });
        const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(def.radius * look.shell.scale, 56, 36), atmoMat);
        atmoMesh.renderOrder = 4;
        group.add(atmoMesh);
      }

      // 5) Ring (nur bei den Ringwelten, Neigung und Farbe je Welt anders)
      if (look.ring) {
        tilt.add(createRingMesh(def.radius, look.ring, 0, look.ring.rotX, look.ring.seed));
      }

      // 6) Leuchthof
      group.add(makeHalo(def.radius, look.halo.color, look.halo.opacity, look.halo.scale));
    }

    const label = makeLabelSprite(def.name, cfg.type || cfg.typeLabel, def.accent);
    label.position.set(0, def.radius + 17, 0);
    group.add(label);

    planets.push({
      id: def.id, name: def.name, shortName: def.shortName,
      pos, radius: def.radius, landingRange: def.landingRange, accent: def.accent, group, label,
    });
  }

  const world = {
    id: 'space',
    root,
    planets,
    landingMargin: SPACE_LANDING_MARGIN,
    spawn: { x: 0, y: 0, z: 0 },
    spawnYaw: 0,
    shipPad: null,
    shipArrival: null,
    interactables: [],
    collectibles: [],
    beacons: [],
    updates: [
      (dt, t, center) => {
        for (const s of spinners) s.obj.rotation.y += s.speed * dt;
        for (const m of timeMats) m.uniforms.uTime.value = t;
        sunHalo.material.opacity = 0.4 + Math.sin(t * 1.4) * 0.05;
        for (const b of beacons) b.sp.material.opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.2 + b.phase));
        if (!center) return;
        for (const p of planets) {
          const surf = center.distanceTo(p.pos) - p.radius;
          // Nah am Landen verschwindet das Schild (der [F]-Hinweis übernimmt), weit draußen bleibt es lesbar.
          if (p.label) {
            const fade = Math.min(1, Math.max(0, (surf - SPACE_LANDING_MARGIN) / 30));
            p.label.visible = fade > 0.02;
            p.label.material.opacity = fade;
            // Nahe am Planeten kleiner, in der Ferne konstant lesbar groß (nie größer als der Planet).
            const dist = Math.max(30, surf - 10);
            const s = Math.min(3.4, Math.max(0.42, dist / 520));
            p.label.scale.set(78 * s, 19.5 * s, 1);
          }
        }
      },
    ],
    animated: [],
    env: null,
    /**
     * Einstiegspunkt nach dem Abflug von einem Planeten: etwas Abstand zur Oberfläche,
     * Blickrichtung zur Sektormitte, wo die anderen Welten warten.
     */
    makeEntry(fromId) {
      const p = planets.find((pl) => pl.id === fromId) || planets.find((pl) => pl.id === 'basis') || planets[0];
      const cl = Math.hypot(p.pos.x, p.pos.z) || 1;
      // Immer gut außerhalb der Landezone starten (kein Sofort-Landehinweis direkt nach dem Abflug).
      const step = p.radius + SPACE_LANDING_MARGIN + 25;
      let dir;
      if (cl - step > 45) {
        // Blick zur Sektormitte, auf der planetennahen Seite bleiben.
        dir = new THREE.Vector3(-p.pos.x / cl, 0.16, -p.pos.z / cl).normalize();
      } else {
        // Welt nahe der Sektormitte (z. B. Ignis): seitlich versetzt starten und zur Mitte schauen.
        dir = new THREE.Vector3(-p.pos.z / cl, 0.2, p.pos.x / cl).normalize();
      }
      const pos = p.pos.clone().addScaledVector(dir, step);
      const look = new THREE.Vector3(0, 12, 0).sub(pos);
      // Nicht in die Mitte stürzen: Blick leicht anheben.
      look.y = Math.max(look.y, Math.hypot(look.x, look.z) * 0.14);
      look.normalize();
      const yaw = Math.atan2(-look.x, -look.z);
      const pitch = Math.asin(Math.max(-1, Math.min(1, look.y)));
      return { pos, yaw, pitch, vel: look.clone().multiplyScalar(10) };
    },
    /** Nächster Himmelskörper (Abstand ab Oberfläche); optional nur innerhalb von maxDist. */
    nearestPlanet(pos, maxDist = Infinity) {
      let best = null, bestD = Infinity;
      for (const p of planets) {
        const d = pos.distanceTo(p.pos) - p.radius;
        if (d < bestD) { bestD = d; best = p; }
      }
      if (!best || bestD > maxDist) return null;
      return { planet: best, dist: Math.max(0, bestD) };
    },
    /** Hält das Schiff außerhalb der Himmelskörper und nimmt ihm die Geschwindigkeit hinein. */
    collide(pos, vel) {
      for (const p of planets) {
        const dx = pos.x - p.pos.x, dy = pos.y - p.pos.y, dz = pos.z - p.pos.z;
        const minD = p.radius + 6;
        const d = Math.hypot(dx, dy, dz);
        if (d >= minD || d < 1e-4) continue;
        const nx = dx / d, ny = dy / d, nz = dz / d;
        pos.set(p.pos.x + nx * minD, p.pos.y + ny * minD, p.pos.z + nz * minD);
        const vn = vel.x * nx + vel.y * ny + vel.z * nz;
        if (vn < 0) { vel.x -= nx * vn * 1.05; vel.y -= ny * vn * 1.05; vel.z -= nz * vn * 1.05; }
        return p;
      }
      return null;
    },
    dispose() {
      scene.remove(root);
      const keepTex = new Set([getGlowTexture(), getStarTexture()]);
      root.traverse((o) => {
        // Sprites nutzen three's gemeinsame Geometrie – die darf nicht entsorgt werden.
        if (o.geometry && !o.isSprite) o.geometry.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map && !keepTex.has(m.map)) m.map.dispose?.();
          m.dispose?.();
        }
      });
    },
  };
  return world;
}
