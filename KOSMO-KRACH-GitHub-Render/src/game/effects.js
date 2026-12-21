import * as THREE from 'three';
import { getGlowTexture, getParticleTexture } from './textures.js';
import { randRange } from './utils.js';

const MAX_PARTICLES = 900;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'effects';
    scene.add(this.group);

    this.particles = [];
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.sizes = new Float32Array(MAX_PARTICLES);
    this.alphas = new Float32Array(MAX_PARTICLES);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    geo.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: getParticleTexture() } },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (260.0 / max(1.0, -mv.z)), 1.0, 150.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor, 1.0) * tex.a * vAlpha;
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.group.add(this.points);

    // Shockwave / flash sprite pool
    this.sprites = [];
    for (let i = 0; i < 26; i++) {
      const mat2 = new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
      });
      const sp = new THREE.Sprite(mat2);
      sp.visible = false;
      sp.renderOrder = 6;
      this.group.add(sp);
      this.sprites.push({ sprite: sp, life: 0, maxLife: 0, from: 1, to: 2, active: false });
    }
    this._tmpColor = new THREE.Color();
  }

  clear() {
    this.particles.length = 0;
    for (const s of this.sprites) { s.active = false; s.sprite.visible = false; }
    this.points.geometry.setDrawRange(0, 0);
  }

  spawn(opts) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    const color = this._tmpColor.set(opts.color ?? 0xffffff);
    this.particles.push({
      pos: opts.pos.clone(),
      vel: opts.vel.clone(),
      life: opts.life,
      maxLife: opts.life,
      size: opts.size,
      color: { r: color.r, g: color.g, b: color.b },
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0.6,
      alpha: opts.alpha ?? 1,
      shrink: opts.shrink ?? true,
    });
  }

  burst(pos, color = 0x66f6ff, { count = 14, speed = 9, life = 0.55, size = 0.5, gravity = 0, up = 0, spread = 1, drag = 0.9, alpha = 1, shrink = true } = {}) {
    const c = color instanceof THREE.Color ? color.getHex() : color;
    for (let i = 0; i < count; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.85) * spread);
      dir.y += up;
      this.spawn({
        pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)),
        vel: dir,
        life: life * (0.55 + Math.random() * 0.7),
        size: size * (0.55 + Math.random() * 0.9),
        color: c,
        gravity,
        drag,
        alpha,
        shrink,
      });
    }
  }

  explosion(pos, color = 0xff8a3d, { big = false } = {}) {
    const c1 = color, c2 = 0xffffff, c3 = 0xffcf4a;
    this.burst(pos, c1, { count: big ? 60 : 30, speed: big ? 26 : 17, life: big ? 1.15 : 0.8, size: big ? 1.4 : 0.95, gravity: -2, drag: 1.1 });
    this.burst(pos, c2, { count: big ? 22 : 12, speed: big ? 18 : 12, life: 0.45, size: big ? 1.8 : 1.1, drag: 1.4 });
    this.burst(pos, c3, { count: big ? 26 : 14, speed: big ? 12 : 8, life: 0.95, size: big ? 1.5 : 0.9, gravity: -3.5, up: 2.5, drag: 0.7 });
    this.flash(pos, color, big ? 16 : 8, big ? 0.7 : 0.45);
    this.ring(pos, color, big ? 2 : 1, big ? 20 : 9, big ? 0.7 : 0.45);
  }

  flash(pos, color = 0xffffff, size = 5, life = 0.3) {
    this._useSprite(pos, color, size * 0.45, size, life, true);
  }

  ring(pos, color = 0x66f6ff, from = 1, to = 8, life = 0.4) {
    this._useSprite(pos, color, from, to, life, false);
  }

  _useSprite(pos, color, from, to, life, bright) {
    let slot = this.sprites.find((s) => !s.active) || this.sprites[0];
    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.from = from;
    slot.to = to;
    slot.bright = bright;
    slot.sprite.position.copy(pos);
    slot.sprite.material.color.set(color);
    slot.sprite.material.opacity = 1;
    slot.sprite.scale.setScalar(from);
    slot.sprite.visible = true;
  }

  update(dt) {
    const ps = this.particles;
    let w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vel.y += p.gravity * dt;
      p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);
      ps[w] = p;
      const f = p.life / p.maxLife;
      this.positions[w * 3] = p.pos.x;
      this.positions[w * 3 + 1] = p.pos.y;
      this.positions[w * 3 + 2] = p.pos.z;
      this.colors[w * 3] = p.color.r;
      this.colors[w * 3 + 1] = p.color.g;
      this.colors[w * 3 + 2] = p.color.b;
      this.sizes[w] = p.size * (p.shrink ? 0.35 + f * 0.65 : 1);
      this.alphas[w] = p.alpha * Math.min(1, f * 2.2);
      w++;
    }
    ps.length = w;
    const geo = this.points.geometry;
    geo.setDrawRange(0, w);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;

    for (const s of this.sprites) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) { s.active = false; s.sprite.visible = false; continue; }
      const f = 1 - s.life / s.maxLife;
      const ease = 1 - (1 - f) * (1 - f);
      const scale = s.from + (s.to - s.from) * ease;
      s.sprite.scale.setScalar(scale);
      s.sprite.material.opacity = s.bright ? Math.sin(Math.min(1, f * 1.15) * Math.PI) : (1 - f) * (1 - f) * 0.9;
    }
  }
}

/** Simple animated trail/capsule projectile visuals with collision-friendly update helpers. */
export class BoltPool {
  constructor(scene, max = 80) {
    this.group = new THREE.Group();
    this.group.name = 'bolts';
    scene.add(this.group);
    this.pool = [];
    this.active = [];
    this.geo = new THREE.CapsuleGeometry(0.075, 0.75, 3, 6);
    this.geo.rotateX(Math.PI / 2);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x66f6ff, toneMapped: false, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.pool.push(mesh);
    }
  }

  clear() {
    for (const b of this.active) { b.mesh.visible = false; this.pool.push(b.mesh); }
    this.active.length = 0;
  }

  spawn({ pos, dir, speed = 90, life = 1.5, color = 0x66f6ff, length = 1.0, thickness = 1.0, kind = 'player' }) {
    const mesh = this.pool.pop();
    if (!mesh) return null;
    mesh.visible = true;
    mesh.material.color.set(color);
    mesh.material.opacity = 0.95;
    mesh.position.copy(pos);
    mesh.scale.set(thickness, thickness, length);
    if (!dir || dir.lengthSq() < 1e-10) { mesh.visible = false; this.pool.push(mesh); return null; }
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    mesh.quaternion.copy(q);
    const bolt = { mesh, pos: pos.clone(), dir: dir.clone().normalize(), speed, life, maxLife: life, kind, color };
    this.active.push(bolt);
    return bolt;
  }

  release(bolt) {
    bolt.mesh.visible = false;
    this.pool.push(bolt.mesh);
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.release(b);
        this.active.splice(i, 1);
        continue;
      }
      b.pos.addScaledVector(b.dir, b.speed * dt);
      b.mesh.position.copy(b.pos);
      const f = b.life / b.maxLife;
      b.mesh.material.opacity = Math.min(0.95, f * 4);
    }
  }
}
