import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POWERUP_TYPES } from '../data/upgrades.js';
import { seeded } from '../models/geo.js';

export const SPELL_HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

const PICKUP_COLORS = {
  mega: '#ffb300',
  freeze: '#5bd6ff',
  decoy: '#ff77bb',
  rapid: '#ff9233',
  fire: '#ff5226',
  lemon: '#b7eb34',
  blade: '#b8d4e8',
  rain: '#47a8ff',
  zap: '#40d4ff',
  salt: '#eef5ff',
  vacuum: '#a882ff',
  dome: '#9ef0ff',
  heal: '#ff5c93',
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Build a randomized organic liquid splatter ShapeGeometry (+ satellite droplets) */
export function makeSplatterGeo(seedVal, stretch = 1.0, droplets = 3) {
  const rng = seeded(Math.floor(seedVal * 9973) + 17);
  const pts = [];
  const lobes = 10 + Math.floor(rng() * 5);
  const f1 = 2 + Math.floor(rng() * 3);
  const f2 = 3 + Math.floor(rng() * 4);
  const ph1 = rng() * Math.PI * 2;
  const ph2 = rng() * Math.PI * 2;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const wave = 1 + 0.24 * Math.sin(a * f1 + ph1) + 0.16 * Math.cos(a * f2 + ph2) + (rng() - 0.5) * 0.24;
    pts.push(new THREE.Vector2(Math.cos(a) * wave, Math.sin(a) * wave * stretch));
  }
  const shape = new THREE.Shape();
  shape.moveTo((pts[0].x + pts[lobes - 1].x) * 0.5, (pts[0].y + pts[lobes - 1].y) * 0.5);
  for (let i = 0; i < lobes; i++) {
    const next = pts[(i + 1) % lobes];
    const mx = (pts[i].x + next.x) * 0.5;
    const my = (pts[i].y + next.y) * 0.5;
    shape.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const parts = [new THREE.ShapeGeometry(shape, 5).rotateX(-Math.PI / 2)];
  for (let k = 0; k < droplets; k++) {
    const a = rng() * Math.PI * 2;
    const dist = 1.05 + rng() * 0.55;
    const r = 0.14 + rng() * 0.16;
    const d = new THREE.CircleGeometry(r, 7).rotateX(-Math.PI / 2);
    d.translate(Math.cos(a) * dist, 0, Math.sin(a) * dist * stretch);
    parts.push(d);
  }
  return parts.length > 1 ? mergeGeometries(parts, false) : parts[0];
}

export class PowerUps {
  constructor(game) {
    this.game = game;
    this.scene = game.stage.scene;

    this.inventory = this._emptyInv();
    this.pickups = [];
    this.spawnTimer = 9;
    this.healTimer = 15;
    this.frozen = 0;
    this.rapid = 0;
    this.decoyTimer = 0;
    this.decoyPos = null;
    this.decoyRange = 6.5;
    this.decoyRadius = 0.42;
    this.decoyTopY = 0.56;

    // Active hand-tool spells: fire | lemon | blade | salt | vacuum
    this.activeTool = null;
    this.toolTimer = 0;
    this.toolTick = 0;
    this.lemonDropTick = 0;
    this.lastLemonPos = null;
    this.lemonSeed = 1;
    this.lastSaltPos = null;
    this.saltSeed = 1;

    // Rain storm state
    this.rainTimer = 0;
    this.rainPuddleTick = 0;
    this.rainDrownTime = 2.6;

    // Bug Zapper coil state
    this.zapTimer = 0;
    this.zapTick = 0;
    this.zapPos = null;
    this.zapBoltTimer = 0;
    this.zapRadius = 0.40;
    this.zapTopY = 0.90;

    // Protective Glass Dome over donut
    this.domeTimer = 0;
    this.domeRadius = 2.45;
    this.domeTopY = 2.5;

    // Ground zones: acid pools (lemon), water puddles (rain), salt lines (salt)
    this.zones = [];
    this.zoneGeo = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);

    this.time = 0;
    this.orbGeo = new THREE.OctahedronGeometry(0.34, 0);
    this.healGeo = new THREE.TorusGeometry(0.24, 0.11, 6, 10).rotateX(Math.PI / 2);
    this.ringGeo = new THREE.RingGeometry(0.46, 0.58, 20).rotateX(-Math.PI / 2);

    this.decoyGroup = this._buildDecoyMesh();
    this.decoyGroup.visible = false;
    this.scene.add(this.decoyGroup);

    this.zapperGroup = this._buildZapperMesh();
    this.zapperGroup.visible = false;
    this.scene.add(this.zapperGroup);

    const boltGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(),
    ]);
    this.zapBolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: '#8af0ff' }));
    this.zapBolt.visible = false;
    this.scene.add(this.zapBolt);

    this.domeGroup = this._buildDomeMesh();
    this.domeGroup.visible = false;
    this.scene.add(this.domeGroup);

    // Instanced falling rain streaks
    this.rainMax = 140;
    this.rainDrops = Array.from({ length: this.rainMax }, () => ({
      x: (Math.random() - 0.5) * 26,
      y: Math.random() * 11,
      z: (Math.random() - 0.5) * 18,
      vy: 16 + Math.random() * 6,
    }));
    const rGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.55, 3);
    const rMat = new THREE.MeshBasicMaterial({ color: '#9cd6ff', transparent: true, opacity: 0.55 });
    this.rainMesh = new THREE.InstancedMesh(rGeo, rMat, this.rainMax);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.count = 0;
    this.scene.add(this.rainMesh);
  }

  _emptyInv() {
    return {
      mega: 0, freeze: 0, decoy: 0, rapid: 0,
      fire: 0, lemon: 0, blade: 0, rain: 0,
      zap: 0, salt: 0, vacuum: 0, dome: 0,
    };
  }

  _buildDecoyMesh() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#fff8ef', flatShading: true, roughness: 0.55 });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.65), mat);
    cube.position.y = 0.28;
    cube.castShadow = true;
    cube.receiveShadow = true;
    g.add(cube);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.74, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff77bb', transparent: true, opacity: 0.7, depthWrite: false }),
    );
    ring.position.y = 0.07;
    g.add(ring);
    return g;
  }

  _buildZapperMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.14, 7),
      new THREE.MeshStandardMaterial({ color: '#2b3642', flatShading: true }),
    );
    base.position.y = 0.07;
    base.castShadow = true;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.72, 7),
      new THREE.MeshStandardMaterial({ color: '#40d4ff', emissive: '#2bb8ff', emissiveIntensity: 0.7, flatShading: true }),
    );
    core.position.y = 0.45;
    core.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.28, 0.12, 7),
      new THREE.MeshStandardMaterial({ color: '#2b3642', flatShading: true }),
    );
    cap.position.y = 0.84;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.0, 30).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#40d4ff', transparent: true, opacity: 0.35, depthWrite: false }),
    );
    ring.position.y = 0.068;
    g.add(base, core, cap, ring);
    g.userData.ring = ring;
    return g;
  }

  _buildDomeMesh() {
    const g = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.38, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#b5f3ff',
        emissive: '#3bb8e6',
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.36,
        flatShading: true,
        roughness: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    dome.position.y = 0.04;
    const knob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({ color: '#dff9ff', flatShading: true, roughness: 0.2 }),
    );
    knob.position.y = 2.45;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 2.45, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#9ef0ff', transparent: true, opacity: 0.75, depthWrite: false }),
    );
    rim.position.y = 0.07;
    g.add(dome, knob, rim);
    return g;
  }

  flashZapBolt(tx, tz) {
    if (!this.zapPos) return;
    const sx = this.zapPos.x;
    const sz = this.zapPos.z;
    const mx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 0.45;
    const mz = (sz + tz) * 0.5 + (Math.random() - 0.5) * 0.45;
    const pos = this.zapBolt.geometry.attributes.position;
    pos.setXYZ(0, sx, 0.58, sz);
    pos.setXYZ(1, mx, 0.75 + Math.random() * 0.25, mz);
    pos.setXYZ(2, tx, 0.22, tz);
    pos.needsUpdate = true;
    this.zapBolt.visible = true;
    this.zapBoltTimer = 0.12;
  }

  reset(levelId, preserveInventory = false) {
    this.clearPickups();
    this.clearZones();
    if (!preserveInventory) {
      this.inventory = this._emptyInv();
      if (typeof levelId === 'number') {
        if (levelId >= 3) this.inventory.mega = 1;
        if (levelId >= 5) this.inventory.lemon = 1;
        if (levelId >= 7) this.inventory.fire = 1;
        if (levelId >= 8) this.inventory.blade = 1;
        if (levelId >= 9) this.inventory.rain = 1;
        if (levelId >= 12) this.inventory.zap = 1;
        if (levelId >= 14) this.inventory.vacuum = 1;
        if (levelId >= 16) this.inventory.dome = 1;
        if (levelId >= 17) this.inventory.salt = 1;
      }
    }
    this.spawnTimer = 8.5;
    this.healTimer = 14;
    this.frozen = 0;
    this.rapid = 0;
    this.decoyTimer = 0;
    this.decoyPos = null;
    this.decoyGroup.visible = false;
    this.activeTool = null;
    this.toolTimer = 0;
    this.lastLemonPos = null;
    this.lastSaltPos = null;
    this.rainTimer = 0;
    this.rainMesh.count = 0;
    this.zapTimer = 0;
    this.zapPos = null;
    this.zapperGroup.visible = false;
    this.zapBolt.visible = false;
    this.domeTimer = 0;
    this.domeGroup.visible = false;
    if (this.game.hand) this.game.hand.setMode('thumb');
  }

  clearPickups() {
    for (const p of this.pickups) {
      this.scene.remove(p.group);
      p.orb.material.dispose();
      p.ring.material.dispose();
    }
    this.pickups.length = 0;
  }

  clearZones() {
    for (const z of this.zones) {
      this.scene.remove(z.mesh);
      if (z.ownGeo) z.mesh.geometry.dispose();
      z.mesh.material.dispose();
    }
    this.zones.length = 0;
  }

  addZone(kind, x, z, radius, life, opts = {}) {
    if (this.zones.length >= 44) {
      const oldest = this.zones.shift();
      this.scene.remove(oldest.mesh);
      if (oldest.ownGeo) oldest.mesh.geometry.dispose();
      oldest.mesh.material.dispose();
    }
    const color = kind === 'acid'
      ? (opts.color || '#b8eb2d')
      : kind === 'salt'
        ? (opts.color || '#f2f7ff')
        : '#4faeff';
    const baseOpacity = kind === 'acid' ? 0.68 : kind === 'salt' ? 0.82 : 0.55;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
    });
    const ownGeo = kind === 'acid' || kind === 'salt' || opts.organic;
    const geo = ownGeo
      ? makeSplatterGeo(opts.seed ?? Math.random() * 1000, opts.stretch ?? 1.0, opts.droplets ?? 2)
      : this.zoneGeo;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, kind === 'acid' ? 0.056 : kind === 'salt' ? 0.058 : 0.054, z);
    if (opts.rot != null) mesh.rotation.y = opts.rot;
    mesh.scale.setScalar(radius);
    mesh.renderOrder = 2;
    this.scene.add(mesh);
    this.zones.push({
      kind,
      x,
      z,
      radius,
      life,
      maxLife: life,
      dps: opts.dps ?? 1.0,
      slow: opts.slow ?? 0.5,
      drownTime: opts.drownTime ?? this.rainDrownTime,
      baseOpacity,
      mesh,
      ownGeo,
    });
  }

  _spawnGroundPickup(type, life = 16) {
    const color = PICKUP_COLORS[type];
    const ang = Math.random() * Math.PI * 2;
    const dist = 3.2 + Math.random() * 3.5;
    const x = Math.cos(ang) * dist * 1.25;
    const z = Math.sin(ang) * dist * 0.85;

    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const isHeal = type === 'heal';
    const orb = new THREE.Mesh(
      isHeal ? this.healGeo : this.orbGeo,
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isHeal ? 0.45 : 0.35,
        flatShading: true,
        roughness: 0.3,
      }),
    );
    orb.position.y = 0.48;
    orb.castShadow = true;
    group.add(orb);

    const ring = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    ring.position.y = 0.072;
    group.add(ring);

    this.scene.add(group);
    this.pickups.push({ type, x, z, group, orb, ring, age: 0, life });
  }

  spawnPickup() {
    if (this.pickups.filter((p) => p.type !== 'heal').length >= 2) return;
    const lvl = typeof this.game.currentLevel?.id === 'number' ? this.game.currentLevel.id : 12;
    let pool = ['mega', 'freeze', 'decoy', 'rapid'];
    if (lvl >= 2) pool.push('lemon', 'rain');
    if (lvl >= 3) pool.push('fire', 'blade');
    if (lvl >= 6) pool.push('zap', 'salt');
    if (lvl >= 9) pool.push('vacuum', 'dome');
    if (this.game.currentLevel?.id === 'demo') pool = POWERUP_TYPES;
    const type = pool[Math.floor(Math.random() * pool.length)];
    this._spawnGroundPickup(type, 16);
  }

  spawnHealthDrop() {
    if (this.pickups.some((p) => p.type === 'heal')) return;
    this._spawnGroundPickup('heal', 14);
  }

  checkCollect(x, z, radius) {
    const collected = [];
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (Math.hypot(p.x - x, p.z - z) <= radius + 0.8) {
        if (p.type !== 'heal') {
          this.inventory[p.type] = (this.inventory[p.type] || 0) + 1;
        }
        collected.push({ type: p.type, x: p.x, z: p.z, color: PICKUP_COLORS[p.type] });
        this.scene.remove(p.group);
        p.orb.material.dispose();
        p.ring.material.dispose();
        this.pickups.splice(i, 1);
      }
    }
    return collected;
  }

  hasActiveSpell() {
    return !!(
      this.activeTool ||
      this.game.hand?.mega ||
      this.frozen > 0 ||
      this.rapid > 0 ||
      this.decoyTimer > 0 ||
      this.rainTimer > 0 ||
      this.zapTimer > 0 ||
      this.domeTimer > 0
    );
  }

  getAvailableTypes() {
    return POWERUP_TYPES.filter((t) => (this.inventory[t] || 0) > 0);
  }

  getHotkeyMap() {
    const map = {};
    const avail = this.getAvailableTypes();
    for (let i = 0; i < avail.length && i < SPELL_HOTKEYS.length; i++) {
      map[avail[i]] = SPELL_HOTKEYS[i];
    }
    return map;
  }

  getTypeForHotkey(key) {
    const idx = SPELL_HOTKEYS.indexOf(key);
    if (idx < 0) return null;
    const avail = this.getAvailableTypes();
    return avail[idx] || null;
  }

  activate(type) {
    if (!this.inventory[type] || this.inventory[type] <= 0) return false;
    const sp = this.game.stats.spells;
    if (type === 'mega') {
      if (this.game.hand.mega) return false;
      this.game.hand.mega = true;
    } else if (type === 'freeze') {
      this.frozen = sp.freezeDur;
    } else if (type === 'decoy') {
      const obstacles = this.game.env ? this.game.env.getObstacles() : [];
      const defs = this.game.defenses ? this.game.defenses.list : [];
      let x = 0, z = 0;
      for (let t = 0; t < 16; t++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 4.2 + Math.random() * 1.4;
        x = Math.cos(ang) * r * 1.25;
        z = Math.sin(ang) * r * 0.85;
        const hitObs = obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < (o.radius || 0.4) + 0.6);
        const hitDef = defs.some((d) => Math.hypot(x - d.x, z - d.z) < (d.def?.radius || 0.7) + 0.6);
        if (!hitObs && !hitDef) break;
      }
      this.decoyPos = { x, z, radius: this.decoyRadius, topY: this.decoyTopY };
      this.decoyTimer = sp.decoyDur;
      this.decoyRange = sp.decoyRange;
      this.decoyGroup.position.set(x, 0, z);
      this.decoyGroup.visible = true;
    } else if (type === 'rapid') {
      this.rapid = sp.rapidDur;
    } else if (type === 'fire') {
      this.activeTool = 'fire';
      this.toolTimer = sp.fireDur;
      this.toolTick = 0;
      this.game.hand.setMode('fire', sp.fireRadius);
    } else if (type === 'lemon') {
      this.activeTool = 'lemon';
      this.toolTimer = sp.lemonDur;
      this.toolTick = 0;
      this.lemonDropTick = 0;
      this.lastLemonPos = null;
      this.lemonSeed = Math.random() * 10000;
      this.game.hand.setMode('lemon', sp.lemonRadius);
    } else if (type === 'blade') {
      this.activeTool = 'blade';
      this.toolTimer = sp.bladeDur;
      this.toolTick = 0;
      this.game.hand.setMode('blade', sp.bladeRadius);
    } else if (type === 'rain') {
      this.rainTimer = sp.rainDur;
      this.rainPuddleTick = 0.15;
      this.rainDrownTime = sp.rainDrownTime;
    } else if (type === 'zap') {
      const p = this.game._target;
      let zx = p ? p.x : 3.2;
      let zz = p ? p.z : 0;
      if (Math.hypot(zx, zz) < 2.6) {
        const a = Math.atan2(zz || 0.2, zx || 1);
        zx = Math.cos(a) * 3.0;
        zz = Math.sin(a) * 3.0;
      }
      this.zapPos = { x: zx, z: zz, radius: this.zapRadius, topY: this.zapTopY };
      this.zapTimer = sp.zapDur;
      this.zapTick = 0.1;
      this.zapperGroup.position.set(zx, 0, zz);
      this.zapperGroup.userData.ring.scale.setScalar(sp.zapRange);
      this.zapperGroup.visible = true;
    } else if (type === 'salt') {
      this.activeTool = 'salt';
      this.toolTimer = sp.saltDur;
      this.toolTick = 0;
      this.lastSaltPos = null;
      this.saltSeed = Math.random() * 10000;
      this.game.hand.setMode('salt', sp.saltRadius);
    } else if (type === 'vacuum') {
      this.activeTool = 'vacuum';
      this.toolTimer = sp.vacuumDur;
      this.toolTick = 0;
      this.game.hand.setMode('vacuum', sp.vacuumRadius);
    } else if (type === 'dome') {
      this.domeTimer = sp.domeDur;
      this.domeGroup.visible = true;
    } else {
      return false;
    }
    this.inventory[type]--;
    this.game.audio.powerup(type);
    return true;
  }

  update(dt, allowSpawning = true) {
    this.time += dt;
    const sp = this.game.stats.spells;

    if (this.frozen > 0) this.frozen = Math.max(0, this.frozen - dt);
    if (this.rapid > 0) this.rapid = Math.max(0, this.rapid - dt);
    if (this.decoyTimer > 0) {
      this.decoyTimer = Math.max(0, this.decoyTimer - dt);
      this.decoyGroup.rotation.y += dt * 0.9;
      if (this.decoyTimer <= 0) {
        this.decoyPos = null;
        this.decoyGroup.visible = false;
      }
    }

    // Protective Glass Dome timer
    if (this.domeTimer > 0) {
      this.domeTimer = Math.max(0, this.domeTimer - dt);
      const blink = this.domeTimer < 1.5 ? (0.85 + Math.sin(this.time * 20) * 0.15) : 1;
      this.domeGroup.scale.setScalar(blink);
      if (this.domeTimer <= 0) this.domeGroup.visible = false;
    }

    // Bug Zapper Coil
    if (this.zapBoltTimer > 0) {
      this.zapBoltTimer -= dt;
      if (this.zapBoltTimer <= 0) this.zapBolt.visible = false;
    }
    if (this.zapTimer > 0 && this.zapPos) {
      this.zapTimer = Math.max(0, this.zapTimer - dt);
      this.zapTick -= dt;
      this.zapperGroup.rotation.y += dt * 1.4;
      if (this.zapTick <= 0) {
        this.zapTick = 0.62;
        this.game.onZapTick(this.zapPos.x, this.zapPos.z, sp.zapRange, sp.zapDmg);
      }
      if (this.zapTimer <= 0) {
        this.zapPos = null;
        this.zapperGroup.visible = false;
        this.zapBolt.visible = false;
      }
    }

    // Active continuous hand-tool spells
    if (this.activeTool) {
      this.toolTimer -= dt;
      const hx = this.game.hand.pos.x;
      const hz = this.game.hand.pos.z;
      this.toolTick -= dt;

      if (this.activeTool === 'fire') {
        if (Math.random() < dt * 28) {
          this.game.particles.spawn({
            x: hx + (Math.random() - 0.5) * sp.fireRadius * 0.7,
            y: 0.35,
            z: hz + (Math.random() - 0.5) * sp.fireRadius * 0.7,
            vx: (Math.random() - 0.5) * 2.5,
            vy: 1.5 + Math.random() * 2,
            vz: (Math.random() - 0.5) * 2.5,
            size: 0.14,
            life: 0.38,
            color: Math.random() < 0.5 ? '#ff5226' : '#ffd038',
            gravity: -2,
          });
        }
        if (this.toolTick <= 0) {
          this.toolTick = 0.14;
          this.game.audio.fireTick();
          this.game.onFireTick(hx, hz, sp.fireRadius, sp.fireDps * 0.14);
        }
      } else if (this.activeTool === 'lemon') {
        this.lemonDropTick -= dt;
        const stepDist = Math.max(0.24, sp.lemonRadius * 0.48);
        const moved = this.lastLemonPos
          ? Math.hypot(hx - this.lastLemonPos.x, hz - this.lastLemonPos.z)
          : Infinity;
        if ((moved >= stepDist || this.lemonDropTick <= 0) && Math.hypot(hx, hz) > 1.55) {
          const dx = this.lastLemonPos ? hx - this.lastLemonPos.x : (Math.random() - 0.5);
          const dz = this.lastLemonPos ? hz - this.lastLemonPos.z : (Math.random() - 0.5);
          const rot = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.4;
          const stretch = moved >= stepDist && moved < 3 ? 1.25 + Math.random() * 0.45 : 1.0 + Math.random() * 0.25;
          const rMul = 0.8 + Math.random() * 0.36;
          this.lemonSeed += 1.37 + Math.random();
          this.addZone('acid', hx, hz, sp.lemonRadius * rMul, sp.lemonPoolLife, {
            dps: sp.lemonDps * 0.65,
            slow: sp.lemonSlow,
            seed: this.lemonSeed,
            stretch,
            rot,
            droplets: 2 + Math.floor(Math.random() * 3),
            color: Math.random() < 0.5 ? '#b8eb2d' : '#c9f235',
          });
          this.lastLemonPos = { x: hx, z: hz };
          this.lemonDropTick = 0.18;
        }
        if (Math.random() < dt * 18) {
          this.game.particles.spawn({
            x: hx + (Math.random() - 0.5) * 0.4,
            y: 0.55,
            z: hz + (Math.random() - 0.5) * 0.4,
            vx: (Math.random() - 0.5) * 2,
            vy: -1,
            vz: (Math.random() - 0.5) * 2,
            size: 0.08,
            life: 0.35,
            color: '#c4f035',
            gravity: 10,
          });
        }
        if (this.toolTick <= 0) {
          this.toolTick = 0.15;
          this.game.audio.lemonTick();
          this.game.onLemonTick(hx, hz, sp.lemonRadius, sp.lemonDps * 0.25, sp.lemonSlow * 0.65);
        }
      } else if (this.activeTool === 'blade') {
        if (this.toolTick <= 0) {
          this.toolTick = 0.12;
          this.game.audio.bladeTick();
          this.game.onBladeTick(hx, hz, sp.bladeRadius, sp.bladeDps * 0.12);
        }
      } else if (this.activeTool === 'salt') {
        const stepDist = Math.max(0.28, sp.saltRadius * 0.52);
        const moved = this.lastSaltPos
          ? Math.hypot(hx - this.lastSaltPos.x, hz - this.lastSaltPos.z)
          : Infinity;
        if (moved >= stepDist && Math.hypot(hx, hz) > 1.65) {
          const dx = this.lastSaltPos ? hx - this.lastSaltPos.x : (Math.random() - 0.5);
          const dz = this.lastSaltPos ? hz - this.lastSaltPos.z : (Math.random() - 0.5);
          this.saltSeed += 1.91;
          this.addZone('salt', hx, hz, sp.saltRadius * (0.85 + Math.random() * 0.25), sp.saltLife, {
            dps: sp.saltDps,
            slow: 0.48,
            seed: this.saltSeed,
            stretch: moved < 3 ? 1.2 : 1.0,
            rot: Math.atan2(dx, dz),
            droplets: 3,
          });
          this.lastSaltPos = { x: hx, z: hz };
        }
        if (Math.random() < dt * 20) {
          this.game.particles.spawn({
            x: hx + (Math.random() - 0.5) * 0.35,
            y: 0.55,
            z: hz + (Math.random() - 0.5) * 0.35,
            vx: (Math.random() - 0.5) * 1.5,
            vy: -1.5,
            vz: (Math.random() - 0.5) * 1.5,
            size: 0.055,
            life: 0.28,
            color: '#ffffff',
            gravity: 12,
          });
        }
        if (this.toolTick <= 0) {
          this.toolTick = 0.16;
          this.game.audio.saltTick();
          this.game.onSaltTick(hx, hz, sp.saltRadius, sp.saltDps * 0.2);
        }
      } else if (this.activeTool === 'vacuum') {
        if (this.toolTick <= 0) {
          this.toolTick = 0.1;
          this.game.audio.vacuumTick();
          this.game.onVacuumTick(hx, hz, sp.vacuumRadius, sp.vacuumDps * 0.1, sp.vacuumPull);
        }
      }

      if (this.toolTimer <= 0) {
        this.activeTool = null;
        this.lastLemonPos = null;
        this.lastSaltPos = null;
        this.game.hand.setMode('thumb');
      }
    }

    // Rain storm + puddle spawning
    if (this.rainTimer > 0) {
      this.rainTimer = Math.max(0, this.rainTimer - dt);
      this.rainPuddleTick -= dt;
      if (this.rainPuddleTick <= 0) {
        this.rainPuddleTick = sp.rainDur / Math.max(2, sp.rainPuddles);
        const B = this.game.stage.bounds;
        for (let tries = 0; tries < 5; tries++) {
          const px = (Math.random() - 0.5) * Math.min(26, B.maxX - B.minX - 2.4);
          const pz = (Math.random() - 0.5) * Math.min(18, B.maxZ - B.minZ - 2.4);
          if (Math.hypot(px, pz) > 2.5) {
            this.addZone('puddle', px, pz, 0.95 + Math.random() * 0.4, sp.rainPuddleLife, {
              slow: 0.2,
              drownTime: sp.rainDrownTime,
              organic: true,
              seed: Math.random() * 9999,
              stretch: 1.0 + Math.random() * 0.3,
              rot: Math.random() * Math.PI * 2,
              droplets: 2,
            });
            break;
          }
        }
      }
      const B = this.game.stage.bounds;
      const spanX = B.maxX - B.minX + 4;
      const spanZ = B.maxZ - B.minZ + 4;
      for (let i = 0; i < this.rainMax; i++) {
        const d = this.rainDrops[i];
        d.y -= d.vy * dt;
        d.x -= 2.0 * dt;
        if (d.y < 0) {
          d.y = 9 + Math.random() * 3;
          d.x = B.minX - 2 + Math.random() * spanX;
          d.z = B.minZ - 2 + Math.random() * spanZ;
        }
        _p.set(d.x, d.y, d.z);
        _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.14);
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        this.rainMesh.setMatrixAt(i, _m);
      }
      this.rainMesh.count = this.rainMax;
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.rainMesh.count = 0;
    }

    // Ground zones update & fade
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.scene.remove(z.mesh);
        if (z.ownGeo) z.mesh.geometry.dispose();
        z.mesh.material.dispose();
        this.zones.splice(i, 1);
        continue;
      }
      const fade = z.life < 2.2 ? z.life / 2.2 : 1;
      z.mesh.scale.setScalar(z.radius * (0.45 + 0.55 * fade));
      z.mesh.material.opacity = (z.baseOpacity || 0.55) * fade;
    }

    if (allowSpawning) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 14 + Math.random() * 5;
        this.spawnPickup();
      }
      if (this.game.donut && this.game.donut.fraction < 0.98) {
        this.healTimer -= dt;
        if (this.healTimer <= 0) {
          this.healTimer = 16 + Math.random() * 6;
          this.spawnHealthDrop();
        }
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.scene.remove(p.group);
        p.orb.material.dispose();
        p.ring.material.dispose();
        this.pickups.splice(i, 1);
        continue;
      }
      p.orb.rotation.y += dt * 2.4;
      p.orb.position.y = 0.48 + Math.sin(this.time * 3.5 + p.age) * 0.12;
      const pulse = 1 + Math.sin(this.time * 5 + p.age) * 0.12;
      p.ring.scale.setScalar(pulse);
      if (p.age > p.life - 2.5) {
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(p.age * 10));
        p.group.scale.setScalar(blink);
      }
    }
  }
}
