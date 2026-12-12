import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Pooled low-poly particle chunks (dust, crumbs, debris, confetti) */
export class Particles {
  constructor(scene, max = 700) {
    this.max = max;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, _c.set('#ffffff'));
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.list = [];
  }

  spawn(o) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({
      x: o.x, y: o.y ?? 0.1, z: o.z,
      vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0,
      size: o.size ?? 0.1, life: o.life ?? 1, max: o.life ?? 1,
      color: new THREE.Color(o.color ?? '#ffffff'),
      gravity: o.gravity ?? 14, drag: o.drag ?? 0.5,
      rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 14,
      grow: o.grow ?? 0, flat: o.flat ?? 1,
    });
  }

  burst(x, z, { count = 12, color = '#e8dcc4', colors = null, speed = 4, up = 4, size = 0.12, life = 0.8, y = 0.1, gravity = 14, grow = 0, drag = 0.5 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.6);
      this.spawn({
        x, y, z,
        vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up * (0.4 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.6),
        color: colors ? colors[Math.floor(Math.random() * colors.length)] : color,
        gravity, grow, drag,
      });
    }
  }

  clear() { this.list.length = 0; this.mesh.count = 0; }

  update(dt) {
    let n = 0;
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
    }
    for (const p of list) {
      p.vy -= p.gravity * dt;
      const d = Math.pow(p.drag, dt);
      p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.size * 0.5) {
        p.y = p.size * 0.5;
        p.vy = Math.abs(p.vy) * 0.3;
        p.vx *= 0.6; p.vz *= 0.6;
        p.spin *= 0.6;
      }
      p.rx += p.spin * dt; p.ry += p.spin * 0.7 * dt;
      const t = p.life / p.max;
      const sc = p.size * (t < 0.3 ? t / 0.3 : 1) * (1 + p.grow * (1 - t));
      _e.set(p.rx, p.ry, 0);
      _q.setFromEuler(_e);
      _p.set(p.x, p.y, p.z);
      _s.set(sc, sc * p.flat, sc);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, p.color);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Squash splats on the ground */
export class Splats {
  constructor(scene, max = 260) {
    this.max = max;
    // irregular blob shape
    const shape = new THREE.Shape();
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.62 + ((i * 37) % 10) / 40;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, _c.set('#333333'));
    this.mesh.count = 0;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.list = [];
  }

  add(x, z, size, color) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, z, size, color: new THREE.Color(color), rot: Math.random() * Math.PI * 2, age: 0, life: 9 + Math.random() * 3, grow: 0 });
  }

  clear() { this.list.length = 0; this.mesh.count = 0; }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.age += dt;
      if (s.age > s.life) this.list.splice(i, 1);
    }
    let n = 0;
    for (const s of this.list) {
      const g = Math.min(1, s.age / 0.08);
      const fade = s.age > s.life - 1.5 ? (s.life - s.age) / 1.5 : 1;
      const sc = s.size * g * (0.4 + 0.6 * fade);
      _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, s.rot);
      _p.set(s.x, 0.062 + n * 0.00002, s.z);
      _s.set(sc, 1, sc);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, s.color);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Expanding impact rings */
export class Rings {
  constructor(scene) {
    this.pool = [];
    this.scene = scene;
    this.geo = new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2);
  }
  spawn(x, z, radius, color = '#ffffff', life = 0.35) {
    let r = this.pool.find((p) => !p.active);
    if (!r) {
      const mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      r = { mesh };
      this.pool.push(r);
    }
    r.active = true; r.t = 0; r.life = life; r.radius = radius;
    r.mesh.material.color.set(color);
    r.mesh.position.set(x, 0.09, z);
    r.mesh.visible = true;
  }
  update(dt) {
    for (const r of this.pool) {
      if (!r.active) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(r.radius * (0.3 + k * 1.1));
      r.mesh.material.opacity = 0.8 * (1 - k);
    }
  }
}
