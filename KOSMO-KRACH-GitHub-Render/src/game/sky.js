import * as THREE from 'three';
import { getStarTexture, getGlowTexture, getCloudTexture } from './textures.js';
import { makeRng } from './utils.js';

function dir(x, y, z) {
  return new THREE.Vector3(x, y, z).normalize();
}

export const SKY_PRESETS = {
  basis: {
    zenith: '#081d3d', horizon: '#3d8edb', nadir: '#0a1528', cloudColor: '#e6f4ff', cloudStrength: 0.55,
    sunColor: '#fff3d2', sunDir: dir(0.46, 0.52, 0.42), starStrength: 0.55, aurora: 0,
    exposure: 1.08, fogColor: '#2b5f92', fogDensity: 0.0026,
    hemiSky: '#c4e6ff', hemiGround: '#253850', hemiIntensity: 1.05, sunColorLight: '#fff1d8', sunIntensity: 2.5,
    ambientColor: '#7da6d8', ambientIntensity: 0.3,
    backdrop: [
      { type: 'terra', radius: 185, pos: [-165, -175, -560], colors: ['#1b63a8', '#2f9a7c', '#f4f7ff'], atmo: '#7fd4ff', seed: 7 },
      { type: 'rock', radius: 26, pos: [285, 165, -520], colors: ['#8e9bb5', '#5d6b85', '#c9d4e6'], atmo: '#aac8ff', seed: 12 },
    ],
    stationRing: true,
  },
  lumen: {
    zenith: '#031e2b', horizon: '#2fc7a0', nadir: '#04161c', cloudColor: '#d3ffec', cloudStrength: 0.88,
    sunColor: '#fff8c8', sunDir: dir(0.35, 0.5, -0.46), starStrength: 0.22, aurora: 0.32,
    auroraA: '#48ffd0', auroraB: '#a4ff6a',
    exposure: 1.12, fogColor: '#2b9885', fogDensity: 0.0105,
    hemiSky: '#a4ffe2', hemiGround: '#0a3b34', hemiIntensity: 1.2, sunColorLight: '#ffedc0', sunIntensity: 2.35,
    ambientColor: '#4fd4b8', ambientIntensity: 0.28,
    backdrop: [
      { type: 'gas', radius: 92, pos: [-230, 178, -520], colors: ['#6ff0cc', '#1a8f98', '#e9ffd0'], atmo: '#8affdc', seed: 3, ring: { inner: 1.4, outer: 2.25, color: '#b7ffe8' } },
      { type: 'rock', radius: 24, pos: [250, 128, -470], colors: ['#a3d6b8', '#5e9b86', '#e4ffe9'], atmo: '#c7ffe0', seed: 21 },
    ],
  },
  ignis: {
    zenith: '#1c080a', horizon: '#c8491f', nadir: '#190808', cloudColor: '#632d25', cloudStrength: 0.92,
    sunColor: '#ffd08a', sunDir: dir(0.6, 0.3, -0.3), starStrength: 0.32, aurora: 0,
    exposure: 1.03, fogColor: '#6e2a1a', fogDensity: 0.0125,
    hemiSky: '#ffb27a', hemiGround: '#3a1510', hemiIntensity: 0.95, sunColorLight: '#ffb469', sunIntensity: 2.5,
    ambientColor: '#c85832', ambientIntensity: 0.26,
    backdrop: [
      { type: 'sun', radius: 58, pos: [-145, 118, -580], colors: ['#fff2ba', '#ffb347', '#ff5a1f'], atmo: '#ffcc80', seed: 2 },
      { type: 'lava', radius: 40, pos: [260, 150, -490], colors: ['#3b2324', '#ff6a2a', '#5c3934'], atmo: '#ff9a5c', seed: 18 },
    ],
  },
  cryon: {
    zenith: '#051633', horizon: '#7ac7f1', nadir: '#09152b', cloudColor: '#ecf9ff', cloudStrength: 0.6,
    sunColor: '#e9f7ff', sunDir: dir(-0.42, 0.38, 0.52), starStrength: 0.48, aurora: 1.0,
    auroraA: '#5cffc8', auroraB: '#b687ff',
    exposure: 1.1, fogColor: '#7cb2d8', fogDensity: 0.0085,
    hemiSky: '#c8eeff', hemiGround: '#385a80', hemiIntensity: 1.12, sunColorLight: '#e6f3ff', sunIntensity: 2.35,
    ambientColor: '#88bbe8', ambientIntensity: 0.28,
    backdrop: [
      { type: 'gas', radius: 88, pos: [225, 160, -500], colors: ['#bfe9ff', '#5c8ee6', '#f2fbff'], atmo: '#a5e4ff', seed: 9, ring: { inner: 1.42, outer: 2.3, color: '#d9f4ff' } },
      { type: 'rock', radius: 30, pos: [-255, 148, -480], colors: ['#e8f6ff', '#9bc3e2', '#ffffff'], atmo: '#d6f2ff', seed: 23 },
    ],
  },
  morvex: {
    zenith: '#080314', horizon: '#641340', nadir: '#0e0515', cloudColor: '#37153c', cloudStrength: 0.95,
    sunColor: '#ff5a7e', sunDir: dir(-0.28, 0.3, -0.55), starStrength: 0.38, aurora: 0.25,
    auroraA: '#ff3d81', auroraB: '#8e4dff',
    exposure: 1.02, fogColor: '#48102c', fogDensity: 0.0125,
    hemiSky: '#d47aff', hemiGround: '#220b22', hemiIntensity: 0.9, sunColorLight: '#ff6c8a', sunIntensity: 2.15,
    ambientColor: '#a044c8', ambientIntensity: 0.26,
    backdrop: [
      { type: 'eclipse', radius: 54, pos: [-150, 168, -570], colors: ['#050208', '#ff3d6e', '#ff9ab0'], atmo: '#ff3d6e', seed: 6, corona: true },
      { type: 'rock', radius: 42, pos: [245, 142, -480], colors: ['#3a2249', '#1b0e25', '#b642ff'], atmo: '#c25bff', seed: 31 },
    ],
  },
  ferro: {
    zenith: '#2a1a12', horizon: '#e69a4f', nadir: '#1a0f0a', cloudColor: '#f5d2a8', cloudStrength: 0.55,
    sunColor: '#ffe0a8', sunDir: dir(0.5, 0.4, 0.35), starStrength: 0.2, aurora: 0,
    exposure: 1.08, fogColor: '#b97a45', fogDensity: 0.0065,
    hemiSky: '#ffd9b0', hemiGround: '#4a2a1a', hemiIntensity: 1.05, sunColorLight: '#ffd6a0', sunIntensity: 2.55,
    ambientColor: '#d99a6a', ambientIntensity: 0.28,
    backdrop: [
      { type: 'gas', radius: 96, pos: [-235, 150, -520], colors: ['#f2c38a', '#c96a3c', '#ffe9c8'], atmo: '#ffc98a', seed: 14, ring: { inner: 1.45, outer: 2.3, color: '#ffe2bd' } },
      { type: 'rock', radius: 26, pos: [250, 130, -470], colors: ['#c98a5c', '#8a4a2c', '#f0c8a0'], atmo: '#e6b07a', seed: 27 },
    ],
  },
  thalassa: {
    zenith: '#072b4a', horizon: '#57c8e8', nadir: '#061826', cloudColor: '#f0fbff', cloudStrength: 0.74,
    sunColor: '#fff6d8', sunDir: dir(-0.36, 0.55, 0.34), starStrength: 0.16, aurora: 0.12,
    auroraA: '#7dffd8', auroraB: '#8fd8ff',
    exposure: 1.1, fogColor: '#63b6d2', fogDensity: 0.0052,
    hemiSky: '#d9f7ff', hemiGround: '#154c5e', hemiIntensity: 1.18, sunColorLight: '#fff3dc', sunIntensity: 2.5,
    ambientColor: '#7fcfe6', ambientIntensity: 0.3,
    backdrop: [
      { type: 'gas', radius: 90, pos: [230, 165, -510], colors: ['#bff2ff', '#3f9fd8', '#f2fdff'], atmo: '#a5ecff', seed: 17, ring: { inner: 1.42, outer: 2.28, color: '#d9f8ff' } },
      { type: 'rock', radius: 28, pos: [-250, 140, -480], colors: ['#cfe6d6', '#6a9a8a', '#f2fff4'], atmo: '#b8f0e0', seed: 29 },
    ],
  },
  nyx: {
    zenith: '#04061c', horizon: '#3a2a8a', nadir: '#050414', cloudColor: '#3d2f78', cloudStrength: 0.5,
    sunColor: '#cfd8ff', sunDir: dir(0.3, 0.42, -0.48), starStrength: 1.0, aurora: 0.95,
    auroraA: '#8a6bff', auroraB: '#5cf2ff',
    exposure: 1.05, fogColor: '#1a1650', fogDensity: 0.0075,
    hemiSky: '#9a8cff', hemiGround: '#0d0b2a', hemiIntensity: 0.98, sunColorLight: '#b9b8ff', sunIntensity: 1.95,
    ambientColor: '#6a5cd0', ambientIntensity: 0.32,
    backdrop: [
      { type: 'eclipse', radius: 64, pos: [-160, 170, -580], colors: ['#04030a', '#8a6bff', '#c8b8ff'], atmo: '#9d8cff', seed: 8, corona: true },
      { type: 'rock', radius: 38, pos: [248, 140, -490], colors: ['#2a2566', '#141238', '#8a6bff'], atmo: '#a58cff', seed: 33 },
    ],
  },
  space: {
    // Tiefschwarzes All: kein Dunst, kein Nebel – nur Sterne, Milchstraßen-Band und die Sonne.
    zenith: '#000002', horizon: '#000004', nadir: '#000001', cloudColor: '#000000', cloudStrength: 0,
    sunColor: '#fff6dc', sunDir: dir(0.55, 0.3, -0.62), starStrength: 1.0, aurora: 0,
    exposure: 1.0, fogColor: '#000000', fogDensity: 0,
    hemiSky: '#2a3c66', hemiGround: '#05070f', hemiIntensity: 0.72, sunColorLight: '#fff2dc', sunIntensity: 2.2,
    ambientColor: '#31406a', ambientIntensity: 0.42,
    backdrop: [],
  },
};

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = `
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uNadir;
  uniform vec3 uCloudColor;
  uniform float uCloudStrength;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uAurora;
  uniform float uSunGlow; // Streulicht um die Sonne: 1 = Atmosphärenwelt, 0.1 = luftleeres All
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform float uTime;
  uniform float uFlash;
  uniform vec3 uFlashColor;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.85, h), 0.72));
    col = mix(col, uNadir, smoothstep(0.0, -0.55, h));

    // Warm glow near the horizon
    float band = exp(-abs(h) * 9.0);
    col += uHorizon * band * 0.18;

    // Sun
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSunColor * (pow(sd, 1400.0) * 7.0 + (pow(sd, 90.0) * 0.5 + pow(sd, 9.0) * 0.22) * uSunGlow);

    // Aurora ribbons
    if (uAurora > 0.001) {
      float x = d.x * 4.2 + sin(d.z * 2.6 + uTime * 0.11) * 1.6;
      float wob = sin(x * 1.8 + uTime * 0.22) * 0.5 + 0.5;
      float ribbon1 = smoothstep(0.62, 1.0, wob * 0.5 + 0.5 * sin(d.z * 5.0 + uTime * 0.17 + 1.7) * 0.5 + 0.2);
      float curtain = 0.55 + 0.45 * sin(d.x * 34.0 + sin(d.z * 9.0 + uTime * 0.3) * 2.0);
      float mask = smoothstep(0.06, 0.3, h) * (1.0 - smoothstep(0.62, 0.95, h));
      float aur = ribbon1 * curtain * mask * uAurora;
      col += mix(uAuroraA, uAuroraB, smoothstep(0.1, 0.8, h)) * aur * 1.5;
      col += uAuroraA * aur * aur * 0.7;
    }

    // Clouds projected onto a dome plane
    if (uCloudStrength > 0.001) {
      vec2 p = d.xz / (max(h, 0.0) + 0.3);
      float n1 = fbm(p * 1.15 + vec2(uTime * 0.004, 0.0));
      float n2 = fbm(p * 2.4 - vec2(0.0, uTime * 0.006) + n1);
      float cover = smoothstep(0.5 - uCloudStrength * 0.22, 0.86 - uCloudStrength * 0.16, n1 * 0.62 + n2 * 0.48);
      float fade = smoothstep(-0.02, 0.22, h) * (1.0 - smoothstep(0.78, 0.98, h) * 0.6);
      float cloud = cover * fade * uCloudStrength;
      vec3 ccol = mix(uCloudColor * 0.58, uCloudColor, smoothstep(0.2, 0.9, n2) * 0.8 + 0.2);
      ccol += uSunColor * pow(sd, 6.0) * 0.35;
      col = mix(col, ccol, clamp(cloud * 0.72, 0.0, 0.86));
      // low mist band hugging the horizon
      float mist = exp(-abs(h + 0.01) * 16.0) * uCloudStrength;
      col = mix(col, uCloudColor * 0.82, mist * 0.24);
    }

    // Lightning flash
    col += uFlashColor * uFlash * (0.25 + 0.75 * smoothstep(-0.1, 0.5, h));

    // Vignette-ish darkening at the very bottom
    col = mix(col, uNadir, smoothstep(-0.25, -0.9, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const PLANET_VERT = `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vObj;
  void main() {
    vObj = normalize(position);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const PLANET_FRAG = `
  precision highp float;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vObj;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uAtmo;
  uniform vec3 uSunDir;
  uniform float uType;
  uniform float uSeed;
  uniform float uTime;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i), n100 = hash(i + vec3(1,0,0)), n010 = hash(i + vec3(0,1,0)), n110 = hash(i + vec3(1,1,0));
    float n001 = hash(i + vec3(0,0,1)), n101 = hash(i + vec3(1,0,1)), n011 = hash(i + vec3(0,1,1)), n111 = hash(i + vec3(1,1,1));
    return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.07 + 7.13; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 p = vObj;
    float n = fbm3(p * 2.3 + uSeed);
    float n2 = fbm3(p * 5.5 - uSeed);
    vec3 base;
    if (uType < 0.5) {
      // terra-like continents and clouds
      float land = smoothstep(0.48, 0.58, n + 0.12 * n2);
      vec3 ocean = mix(uC1 * 0.55, uC1, smoothstep(0.25, 0.55, n2));
      vec3 ground = mix(uC2 * 0.65, uC2 * 1.25, smoothstep(0.45, 0.8, n));
      base = mix(ocean, ground, land);
      float cloud = smoothstep(0.56, 0.78, fbm3(p * 3.6 + uSeed * 2.0 + vec3(uTime * 0.003, 0.0, 0.0)));
      base = mix(base, uC3, cloud * 0.72);
    } else if (uType < 1.5) {
      // gas giant bands
      float flow = n * 1.8 + n2 * 0.5;
      float bands = sin(p.y * 9.0 + flow * 3.2);
      float bands2 = sin(p.y * 21.0 + flow * 7.0 + 1.3);
      base = mix(uC2, uC1, 0.5 + 0.5 * bands);
      base = mix(base, uC3, 0.5 + 0.5 * bands2);
      base = mix(base, uC3, smoothstep(0.62, 0.8, n) * 0.4);
      // storm
      vec3 sp = normalize(vec3(0.5, -0.25, 0.82));
      float storm = smoothstep(0.18, 0.0, distance(p, sp));
      base = mix(base, uC3, storm * 0.85);
    } else if (uType < 2.5) {
      // rock / lava moons
      base = mix(uC2, uC1, smoothstep(0.35, 0.72, n));
      base = mix(base, uC3, smoothstep(0.66, 0.86, n2));
    } else if (uType < 3.5) {
      // sun
      float cells = fbm3(p * 3.0 + vec3(uTime * 0.01, 0.0, 0.0));
      base = mix(uC3, uC2, smoothstep(0.3, 0.65, cells));
      base = mix(base, uC1, smoothstep(0.62, 0.85, cells));
    } else {
      // eclipse: black core with glowing rim
      base = vec3(0.012, 0.004, 0.02);
    }

    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float diff = max(dot(N, L), 0.0);
    float day = smoothstep(-0.18, 0.65, dot(N, L));
    vec3 col;
    if (uType > 3.5) {
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2);
      col = base + uC2 * rim * 3.2 + uC3 * pow(rim, 4.0) * 2.0;
    } else if (uType > 2.5) {
      col = base * (1.45 + 0.35 * diff);
    } else {
      col = base * (0.07 + day * 1.12) + base * uAtmo * 0.05;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col += uAtmo * rim * (0.25 + day * 0.9) * 1.1;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeRingTexture(color, seed = 0) {
  const W = 1024, H = 16;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const base = new THREE.Color(color);
  const r = Math.round(base.r * 255), gr = Math.round(base.g * 255), b = Math.round(base.b * 255);
  for (let x = 0; x < W; x++) {
    const t = x / W;
    let a = 0.12 + 0.62 * Math.pow(Math.sin(t * Math.PI), 0.55);
    // feine Ringe (Wasser-Eis-Staub) wie bei Saturn: viele schmale Bänder statt weniger grober Streifen
    a *= 0.62 + 0.38 * Math.abs(Math.sin(t * 37 + seed * 1.7)) * (0.6 + 0.4 * Math.sin(t * 113 + seed * 2.3));
    a *= 0.75 + 0.25 * Math.sin(t * 251 + seed * 0.7);
    // Cassini-Lücken
    if (t > 0.44 && t < 0.5) a *= 0.1;
    if (t > 0.74 && t < 0.77) a *= 0.22;
    if (t > 0.88 && t < 0.9) a *= 0.4;
    const shade = 0.72 + 0.28 * Math.sin(t * 61 + seed * 3.1);
    g.fillStyle = `rgba(${Math.round(r * shade)},${Math.round(gr * shade)},${Math.round(b * shade)},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
    g.fillRect(x, 0, 1, H);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createRingMesh(radius, ring, yOffset = 0, rotX = -1.12, seed = 0) {
  const geo = new THREE.RingGeometry(radius * ring.inner, radius * ring.outer, 192, 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const inner = radius * ring.inner, outer = radius * ring.outer;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: makeRingTexture(ring.color, seed), transparent: true, opacity: 0.86, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.NormalBlending, fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = rotX;
  mesh.rotation.y = 0.2 + (seed % 7) * 0.17;
  mesh.position.y = yOffset;
  mesh.renderOrder = -6;
  return mesh;
}

function createBackdropPlanet(spec, sunDir) {
  const group = new THREE.Group();
  group.position.set(...spec.pos);
  const typeMap = { terra: 0, gas: 1, rock: 2, lava: 2, sun: 3, eclipse: 4 };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uC1: { value: new THREE.Color(spec.colors[0]) },
      uC2: { value: new THREE.Color(spec.colors[1]) },
      uC3: { value: new THREE.Color(spec.colors[2]) },
      uAtmo: { value: new THREE.Color(spec.atmo) },
      uSunDir: { value: sunDir.clone() },
      uType: { value: typeMap[spec.type] ?? 2 },
      uSeed: { value: spec.seed ?? 1 },
      uTime: { value: 0 },
    },
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    fog: false,
    depthWrite: false,
  });
  mat.userData.isSkyMat = true;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 48, 32), mat);
  mesh.rotation.set(0.35, 0.6, spec.seed * 0.3);
  mesh.renderOrder = -8;
  group.add(mesh);
  if (spec.ring) {
    group.add(createRingMesh(spec.radius, spec.ring));
  }
  if (spec.corona) {
    // soft glow layers behind the dark eclipse disc
    const glowTex = getGlowTexture();
    for (const [scale, opacity, col] of [[spec.radius * 5.4, 0.55, '#ff2e66'], [spec.radius * 3.4, 0.75, '#ff8aa8']]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sp.scale.setScalar(scale);
      sp.position.z = -8;
      sp.renderOrder = -9;
      group.add(sp);
    }
    // bright corona ring
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5b86).multiplyScalar(2.2), transparent: true, opacity: 0.95, toneMapped: false, fog: false, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(spec.radius * 1.08, spec.radius * 0.035, 8, 64), ringMat);
    ring.renderOrder = -7;
    group.add(ring);
  }
  if (spec.type === 'sun') {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: '#ff9a4d', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.scale.setScalar(spec.radius * 5.6);
    sp.position.z = -4;
    sp.renderOrder = -9;
    group.add(sp);
  }
  return group;
}

function createStars(rng, cameraRadius = 900, dense = false) {
  const group = new THREE.Group();
  const tex = getStarTexture();
  const layers = dense
    ? [
        { count: 2400, size: 2.4, opacity: 0.5 },
        { count: 1100, size: 3.6, opacity: 0.78 },
        { count: 320, size: 5.4, opacity: 0.92 },
        { count: 70, size: 8.6, opacity: 1.0 },
      ]
    : [
        { count: 900, size: 3.2, opacity: 0.62 },
        { count: 320, size: 5.2, opacity: 0.8 },
        { count: 70, size: 8.0, opacity: 0.95 },
      ];
  const tintPalette = [
    [1, 1, 1], [0.78, 0.88, 1], [1, 0.9, 0.75], [0.72, 0.95, 1], [1, 0.8, 0.92], [0.9, 0.85, 1],
  ];
  for (const layer of layers) {
    const positions = new Float32Array(layer.count * 3);
    const colors = new Float32Array(layer.count * 3);
    for (let i = 0; i < layer.count; i++) {
      // Random direction on upper-biased sphere
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = cameraRadius;
      positions[i * 3] = Math.cos(theta) * s * r;
      positions[i * 3 + 1] = u * r;
      positions[i * 3 + 2] = Math.sin(theta) * s * r;
      const tint = tintPalette[Math.floor(rng() * tintPalette.length)];
      const bright = 0.55 + rng() * 0.45;
      colors[i * 3] = tint[0] * bright;
      colors[i * 3 + 1] = tint[1] * bright;
      colors[i * 3 + 2] = tint[2] * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: layer.size, map: tex, vertexColors: true, transparent: true, opacity: layer.opacity,
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false, toneMapped: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    group.add(pts);
  }
  if (dense) {
    // Milchstraßen-Band: viele sehr kleine Sterne entlang einer schiefen Ebene über den Himmel
    const count = 1700;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const n = new THREE.Vector3(0.35, 0.82, 0.45).normalize();
    const u = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(n, u).normalize();
    const dir = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      // gaußähnlicher Versatz quer zum Band → weiche Mitte, diffuse Ränder
      const off = (rng() + rng() + rng() - 1.5) * 0.17;
      dir.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).addScaledVector(n, off).normalize();
      positions[i * 3] = dir.x * cameraRadius;
      positions[i * 3 + 1] = dir.y * cameraRadius;
      positions[i * 3 + 2] = dir.z * cameraRadius;
      const tint = tintPalette[Math.floor(rng() * tintPalette.length)];
      const bright = 0.3 + rng() * 0.45;
      colors[i * 3] = tint[0] * bright;
      colors[i * 3 + 1] = tint[1] * bright;
      colors[i * 3 + 2] = tint[2] * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.0, map: tex, vertexColors: true, transparent: true, opacity: 0.5,
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false, toneMapped: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    group.add(pts);
  }
  return group;
}

/**
 * Builds sky dome, stars, celestial backdrop and world lighting for a world.
 */
export function createSky(worldId, scene) {
  const preset = SKY_PRESETS[worldId] || SKY_PRESETS.basis;
  const sunDir = preset.sunDir.clone().normalize();
  const rng = makeRng(worldId.length * 977 + 31);

  const group = new THREE.Group();
  group.name = `sky-${worldId}`;
  scene.add(group);

  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(preset.zenith) },
      uHorizon: { value: new THREE.Color(preset.horizon) },
      uNadir: { value: new THREE.Color(preset.nadir) },
      uCloudColor: { value: new THREE.Color(preset.cloudColor) },
      uCloudStrength: { value: preset.cloudStrength },
      uSunColor: { value: new THREE.Color(preset.sunColor) },
      uSunDir: { value: sunDir.clone() },
      uAurora: { value: preset.aurora || 0 },
      uSunGlow: { value: worldId === 'space' ? 0.1 : 1.0 },
      uAuroraA: { value: new THREE.Color(preset.auroraA || '#5cffc8') },
      uAuroraB: { value: new THREE.Color(preset.auroraB || '#b687ff') },
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uFlashColor: { value: new THREE.Color('#d8b6ff') },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), domeMat);
  dome.renderOrder = -12;
  dome.frustumCulled = false;
  group.add(dome);

  const isSpace = worldId === 'space';
  const stars = createStars(rng, 760, isSpace);
  // Fade stars with starStrength by scaling opacity
  stars.traverse((o) => { if (o.isPoints) { o.material.opacity *= preset.starStrength; o.material.needsUpdate = true; } });
  group.add(stars);

  const backdrop = new THREE.Group();
  backdrop.name = 'backdrop';
  const skyMats = [];
  for (const spec of preset.backdrop || []) {
    backdrop.add(createBackdropPlanet(spec, sunDir));
  }
  if (preset.stationRing) {
    // distant orbital ring station silhouette with tiny lights
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6b8fb8, transparent: true, opacity: 0.55, fog: false, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(88, 2.8, 8, 90), ringMat);
    ring.position.set(235, 95, -560);
    ring.rotation.x = 1.05; ring.rotation.z = 0.35;
    ring.renderOrder = -8;
    backdrop.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 26, 12), ringMat);
    hub.position.copy(ring.position); hub.rotation.z = 0.6; hub.renderOrder = -8;
    backdrop.add(hub);
    const lights = [], lightsGeo = new THREE.BufferGeometry();
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      const x = Math.cos(a) * 88, y = Math.sin(a) * 88;
      const v = new THREE.Vector3(x, y, 0).applyEuler(ring.rotation).add(ring.position);
      lights.push(v.x, v.y, v.z);
    }
    lightsGeo.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
    const lightPts = new THREE.Points(lightsGeo, new THREE.PointsMaterial({ color: 0xffd47a, size: 4, sizeAttenuation: false, map: getStarTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false, opacity: 0.9 }));
    lightPts.renderOrder = -7;
    backdrop.add(lightPts);
  }
  group.add(backdrop);
  backdrop.traverse((o) => { if (o.material?.userData?.isSkyMat) skyMats.push(o.material); });

  // Soft sun glow sprite placed toward the sun direction on the sky
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), color: preset.sunColor, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
  }));
  sunGlow.position.copy(sunDir).multiplyScalar(650);
  sunGlow.scale.setScalar(isSpace ? 280 : 170);
  if (isSpace) sunGlow.material.opacity = 0.4;
  sunGlow.renderOrder = -10;
  group.add(sunGlow);

  // Lights
  const hemi = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(preset.ambientColor, preset.ambientIntensity);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(preset.sunColorLight, preset.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
  scene.fog = fog;

  const env = {
    group, dome, stars, backdrop, sun, hemi, ambient, fog, preset, sunDir,
    skyMats, domeMat, sunGlow,
    lightning: 0,
    hemiBase: preset.hemiIntensity,
    ambientBase: preset.ambientIntensity,
    sunBase: preset.sunIntensity,
    update(dt, t, camera, playerPos) {
      domeMat.uniforms.uTime.value = t;
      for (const m of skyMats) m.uniforms.uTime.value = t;
      // Sky follows camera; backdrop gives stable distant view.
      group.position.copy(camera.position);
      dome.position.set(0, 0, 0);
      stars.position.set(0, 0, 0);
      // Im All dreht sich der Sternenhimmel ganz langsam – das gibt dem Flug Tiefe.
      if (isSpace) stars.rotation.y = t * 0.0032;
      backdrop.position.set(0, 0, 0);
      // sun light follows the player so shadows stay crisp everywhere
      sun.position.copy(playerPos).addScaledVector(sunDir, 90);
      sun.target.position.copy(playerPos);
      sun.target.updateMatrixWorld();
      if (env.lightning > 0.001) {
        env.lightning = Math.max(0, env.lightning - dt * 3.2);
        domeMat.uniforms.uFlash.value = env.lightning;
        hemi.intensity = env.hemiBase + env.lightning * 3.5;
        ambient.intensity = env.ambientBase + env.lightning * 1.6;
        sun.intensity = env.sunBase + env.lightning * 1.2;
      } else if (hemi.intensity !== env.hemiBase) {
        hemi.intensity = env.hemiBase;
        ambient.intensity = env.ambientBase;
        sun.intensity = env.sunBase;
        domeMat.uniforms.uFlash.value = 0;
      }
    },
    triggerLightning(strength = 1) {
      env.lightning = Math.max(env.lightning, strength);
    },
    dispose() {
      // Eigene GPU-Ressourcen des Himmels freigeben: Ohne das sammeln sich bei jedem Weltwechsel
      // Kuppel-, Sternen-, Planeten- und Ring-Geometrien sowie die Ring-Texturen im Speicher an.
      const keepTex = new Set([getStarTexture(), getGlowTexture()]);
      group.traverse((o) => {
        if (o.isMesh || o.isPoints) {
          o.geometry?.dispose?.();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map && !keepTex.has(m.map)) m.map.dispose?.();
            m.dispose?.();
          }
        } else if (o.isSprite) {
          // Sprites teilen sich in three.js EINE globale BufferGeometry → nur das Material freigeben.
          o.material?.dispose?.();
        }
      });
      scene.remove(group, hemi, ambient, sun, sun.target);
      if (scene.fog === fog) scene.fog = null;
      try { sun.dispose(); } catch { /* ältere three-Versionen */ }
    },
  };
  return env;
}
