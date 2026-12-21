import * as THREE from 'three';
import { createShipMesh, disposeBlockMesh } from './shipMesh.js';
import { SHIP_PALETTES } from './shipData.js';
import { clamp, damp } from './utils.js';

/** Interactive 3D ship showcase used inside the hangar modal. */
export class HangarPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.running = false;
    this.raf = 0;
    this.rotY = 0.5;
    this.rotX = 0.12;
    this.targetRotY = 0.5;
    this.targetRotX = 0.12;
    this.dist = 11.2;
    this.targetDist = 11.2;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.autoSpin = true;
    this.t = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d19);
    scene.fog = new THREE.FogExp2(0x060d19, 0.026);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);

    scene.add(new THREE.HemisphereLight(0xb8e6ff, 0x141f34, 1.15));
    scene.add(new THREE.AmbientLight(0x8fb4e8, 0.3));
    const key = new THREE.DirectionalLight(0xfff3df, 2.8);
    key.position.set(5, 9, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.camera.left = -7; key.shadow.camera.right = 7;
    key.shadow.camera.top = 7; key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 1; key.shadow.camera.far = 30;
    key.shadow.bias = -0.0008;
    scene.add(key);
    this.rimA = new THREE.PointLight(0x44d8ff, 150, 30, 2);
    this.rimA.position.set(-6, 3.5, -5);
    scene.add(this.rimA);
    this.rimB = new THREE.PointLight(0xffa64d, 120, 28, 2);
    this.rimB.position.set(6, 2, -5);
    scene.add(this.rimB);
    this.under = new THREE.PointLight(0x4fd8ff, 30, 14, 2);
    this.under.position.set(0, -1.4, 1.5);
    scene.add(this.under);

    // Showcase floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(8.2, 64),
      new THREE.MeshStandardMaterial({ color: 0x0c1729, roughness: 0.42, metalness: 0.72 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.PolarGridHelper(7.6, 12, 6, 64, 0x2a6d98, 0x17344e);
    grid.position.y = -2.98;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    scene.add(grid);
    for (const [r, tube, col] of [[7.2, 0.06, 0x38d8ff], [5.0, 0.035, 0xffb347]]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, tube, 8, 96),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.7), transparent: true, opacity: 0.55, toneMapped: false }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -2.96;
      scene.add(ring);
    }
    // Holographic pedestal beam
    this.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd8ff).multiplyScalar(1.2), transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.5, 0.7, 48, 1, true), this.beamMat);
    beam.position.y = -2.62;
    scene.add(beam);
    const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.9, 5.6, 48, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd8ff), transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam2.position.y = 0.2;
    scene.add(beam2);

    // Background arches for depth
    const archMat = new THREE.MeshStandardMaterial({ color: 0x16263f, roughness: 0.5, metalness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9.5 + i * 1.9, 0.18 + i * 0.06, 8, 64, Math.PI), archMat);
      arch.position.set(0, -3, -7 - i * 2.4);
      scene.add(arch);
    }

    this.holder = new THREE.Group();
    scene.add(this.holder);
    this.shipWrap = new THREE.Group();
    this.holder.add(this.shipWrap);
    this.shipWrap.position.y = 0.15;

    this._bind();
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => { if (this.running) this.resize(); });
      this._ro.observe(canvas.parentElement || canvas);
    }
  }

  _bind() {
    const c = this.canvas;
    this._onDown = (e) => {
      // Nur die linke Maustaste (bzw. ein Finger) dreht das Modell.
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      c.setPointerCapture?.(e.pointerId);
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.targetRotY += dx * 0.0085;
      this.targetRotX = clamp(this.targetRotX + dy * 0.0055, -0.55, 0.65);
    };
    this._onUp = () => { this.dragging = false; };
    this._onWheel = (e) => {
      e.preventDefault();
      this.targetDist = clamp(this.targetDist + Math.sign(e.deltaY) * 0.9, 7.2, 16.5);
    };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', this._onDown);
    c.addEventListener('pointermove', this._onMove);
    c.addEventListener('pointerup', this._onUp);
    c.addEventListener('pointercancel', this._onUp);
    c.addEventListener('wheel', this._onWheel, { passive: false });
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth || this.canvas.clientWidth || 640;
    const h = parent?.clientHeight || this.canvas.clientHeight || 480;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setShip(loadout) {
    while (this.shipWrap.children.length) {
      const c = this.shipWrap.children.pop();
      this.shipWrap.remove(c);
      disposeBlockMesh(c);
    }
    const pal = SHIP_PALETTES[loadout?.palette] || SHIP_PALETTES.cyan;
    this.rimA.color.set(pal.css);
    this.rimB.color.set(pal.css2);
    const raw = createShipMesh({ palette: loadout?.palette || 'cyan', parts: loadout?.parts || [] }, { scale: 1, withFlames: false });
    const bbox = new THREE.Box3().setFromObject(raw);
    const size = bbox.getSize(new THREE.Vector3());
    const center = bbox.getCenter(new THREE.Vector3());
    const maxExtent = Math.max(size.x, size.y, size.z * 0.82, 1.5);
    const k = 7.3 / maxExtent;
    raw.position.copy(center).multiplyScalar(-1);
    const pivot = new THREE.Group();
    pivot.add(raw);
    pivot.scale.setScalar(k);
    this.shipWrap.add(pivot);
    this.targetRotY = 0.55;
    this.targetRotX = 0.14;
    this.targetDist = 11.2;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.canvas.style.cursor = 'grab';
    requestAnimationFrame(() => {
      if (!this.running) return;
      this.resize();
      this._last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(loop);
        this._frame(now);
      };
      this.raf = requestAnimationFrame(loop);
    });
  }

  stop() {
    this.running = false;
    this.dragging = false;
    cancelAnimationFrame(this.raf);
  }

  _frame(now) {
    const dt = Math.min(0.05, (now - this._last) / 1000 || 0.016);
    this._last = now;
    this.t += dt;
    const t = this.t;
    if (!this.dragging) this.targetRotY += dt * 0.24;
    this.rotY = damp(this.rotY, this.targetRotY, 8, dt);
    this.rotX = damp(this.rotX, this.targetRotX, 8, dt);
    this.dist = damp(this.dist, this.targetDist, 6, dt);
    this.holder.rotation.y = this.rotY;
    this.holder.rotation.x = this.rotX;
    this.shipWrap.position.y = 0.15 + Math.sin(t * 1.15) * 0.14;
    this.shipWrap.rotation.z = Math.sin(t * 0.7) * 0.025;
    this.beamMat.opacity = 0.06 + Math.sin(t * 1.6) * 0.02;
    this.camera.position.set(0, 1.25, this.dist);
    this.camera.lookAt(0, 0.1, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
