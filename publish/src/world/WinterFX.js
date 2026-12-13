import * as THREE from 'three';
import { POWERUPS } from '../data/upgrades.js';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

const HOLIDAY_SPELLS = ['freeze', 'mega', 'fire', 'dome', 'zap', 'rapid', 'rain', 'blade'];

export class WinterFX {
  constructor(game) {
    this.game = game;
    this.scene = game.stage.scene;
    this.active = false;
    this.time = 0;

    // Blizzard state
    this.blizzardTimer = 0;
    this.nextBlizzardIn = 26;

    // Santa's Gift Box pickups
    this.gifts = [];
    this.giftTimer = 14;

    // Falling snow InstancedMesh (220 low-poly flakes)
    this.snowMax = 220;
    this.flakes = Array.from({ length: this.snowMax }, () => ({
      x: (Math.random() - 0.5) * 38,
      y: Math.random() * 14,
      z: (Math.random() - 0.5) * 26,
      vy: 1.6 + Math.random() * 1.8,
      scale: 0.55 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
    }));

    const flakeGeo = new THREE.OctahedronGeometry(0.085, 0);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.88,
    });
    this.snowMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, this.snowMax);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    this.scene.add(this.snowMesh);

    // Shared gift geometry/materials
    this._boxGeo = new THREE.BoxGeometry(0.56, 0.46, 0.56);
    this._rib1Geo = new THREE.BoxGeometry(0.59, 0.49, 0.12);
    this._rib2Geo = new THREE.BoxGeometry(0.12, 0.49, 0.59);
    this._bowGeo = new THREE.OctahedronGeometry(0.13, 0);
    this._ringGeo = new THREE.RingGeometry(0.42, 0.54, 20).rotateX(-Math.PI / 2);

    this._giftMats = [
      new THREE.MeshStandardMaterial({ color: '#d92b3a', emissive: '#590b12', emissiveIntensity: 0.35, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: '#1f8a4c', emissive: '#09381d', emissiveIntensity: 0.35, flatShading: true }),
    ];
    this._ribMat = new THREE.MeshStandardMaterial({ color: '#ffd447', emissive: '#a67c00', emissiveIntensity: 0.4, flatShading: true });
    this._ringMat = new THREE.MeshBasicMaterial({ color: '#ffd447', transparent: true, opacity: 0.78, depthWrite: false });
  }

  get chillFactor() {
    return this.active && this.blizzardTimer > 0 ? 0.55 : 1.0;
  }

  setActive(enabled) {
    this.active = !!enabled;
    this.snowMesh.visible = this.active;
    if (!this.active) {
      this.clearGifts();
      this.blizzardTimer = 0;
    }
  }

  reset() {
    this.clearGifts();
    this.time = 0;
    this.blizzardTimer = 0;
    this.nextBlizzardIn = 26;
    this.giftTimer = 14;
  }

  clearGifts() {
    for (const g of this.gifts) {
      this.scene.remove(g.group);
    }
    this.gifts = [];
  }

  _spawnGift() {
    if (this.gifts.length >= 2) return;
    const B = this.game.stage.bounds;
    const obstacles = this.game.env ? this.game.env.getObstacles() : [];
    const defs = this.game.defenses ? this.game.defenses.list : [];
    const decoy = this.game.powerUps?.decoyPos;
    const zapper = this.game.powerUps?.zapTimer > 0 ? this.game.powerUps.zapPos : null;

    let x = 0, z = 0;
    let bestX = 4.0, bestZ = 0;
    let bestClear = -Infinity;
    for (let t = 0; t < 32; t++) {
      const cx = THREE.MathUtils.lerp(B.minX + 2.4, B.maxX - 2.4, Math.random());
      const cz = THREE.MathUtils.lerp(B.minZ + 2.2, B.maxZ - 2.2, Math.random());
      const donutDist = Math.hypot(cx, cz);
      if (donutDist < 3.0) continue;

      let minClear = donutDist - 3.0;
      let blocked = false;

      for (let i = 0; i < defs.length; i++) {
        const df = defs[i];
        const clear = Math.hypot(cx - df.x, cz - df.z) - ((df.def?.radius || 0.7) + 0.55);
        if (clear < 0) { blocked = true; break; }
        if (clear < minClear) minClear = clear;
      }
      if (blocked) continue;

      if (decoy) {
        const clear = Math.hypot(cx - decoy.x, cz - decoy.z) - 1.0;
        if (clear < 0) continue;
        if (clear < minClear) minClear = clear;
      }
      if (zapper) {
        const clear = Math.hypot(cx - zapper.x, cz - zapper.z) - 1.0;
        if (clear < 0) continue;
        if (clear < minClear) minClear = clear;
      }
      for (let i = 0; i < this.gifts.length; i++) {
        const g = this.gifts[i];
        const clear = Math.hypot(cx - g.x, cz - g.z) - 1.1;
        if (clear < 0) { blocked = true; break; }
        if (clear < minClear) minClear = clear;
      }
      if (blocked) continue;

      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const clear = Math.hypot(cx - obs.x, cz - obs.z) - ((obs.radius || 0.5) + 0.55);
        if (clear < 0) { blocked = true; break; }
        if (clear < minClear) minClear = clear;
      }

      if (!blocked) {
        x = cx;
        z = cz;
        bestClear = Infinity;
        break;
      }
      if (minClear > bestClear) {
        bestClear = minClear;
        bestX = cx;
        bestZ = cz;
      }
    }
    if (bestClear !== Infinity) {
      x = bestX;
      z = bestZ;
    }

    const group = new THREE.Group();
    const boxMat = this._giftMats[Math.floor(Math.random() * this._giftMats.length)];
    const box = new THREE.Mesh(this._boxGeo, boxMat);
    box.position.y = 0.34;
    box.castShadow = true;

    const r1 = new THREE.Mesh(this._rib1Geo, this._ribMat);
    r1.position.y = 0.34;
    const r2 = new THREE.Mesh(this._rib2Geo, this._ribMat);
    r2.position.y = 0.34;
    const bow = new THREE.Mesh(this._bowGeo, this._ribMat);
    bow.position.y = 0.62;
    bow.scale.set(1.2, 0.75, 1.2);

    const ring = new THREE.Mesh(this._ringGeo, this._ringMat);
    ring.position.y = 0.08;

    const body = new THREE.Group();
    body.add(box, r1, r2, bow);
    group.add(body, ring);
    group.position.set(x, 0, z);
    this.scene.add(group);

    this.gifts.push({ x, z, radius: 0.36, topY: 0.65, group, body, ring, life: 13.5, age: 0 });
  }

  checkCollect(x, z, radius) {
    if (!this.active) return [];
    const hit = [];
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const g = this.gifts[i];
      if (Math.hypot(g.x - x, g.z - z) <= radius + 0.65) {
        this.scene.remove(g.group);
        this.gifts.splice(i, 1);
        this._grantGiftReward(g.x, g.z);
        hit.push(g);
      }
    }
    return hit;
  }

  _grantGiftReward(x, z) {
    const g = this.game;
    g.audio.jingle();
    g.particles.burst(x, z, {
      count: 20,
      colors: ['#ff4444', '#2dd46a', '#ffd447', '#ffffff'],
      speed: 5.5,
      up: 5.0,
      size: 0.12,
    });

    const roll = Math.random();
    if (g.donut.fraction < 0.85 && roll < 0.45) {
      g.donut.heal(0.12);
      g.audio.heal();
      g.ui.spawnWorldFloat(
        g.stage.worldToScreen(new THREE.Vector3(x, 0.9, z)),
        '🎁 +12% COOKIE HP!',
        '#ff85b3',
      );
    } else if (roll < 0.82) {
      const spell = HOLIDAY_SPELLS[Math.floor(Math.random() * HOLIDAY_SPELLS.length)];
      g.powerUps.inventory[spell] = (g.powerUps.inventory[spell] || 0) + 1;
      g.ui.spawnWorldFloat(
        g.stage.worldToScreen(new THREE.Vector3(x, 0.9, z)),
        `🎁 +1 ${POWERUPS[spell].name}!`,
        '#ffd447',
      );
    } else {
      const bonus = Math.round(45 * (g.stats?.crumbMult || 1));
      g.save.addCrumbs(bonus);
      g.levelCrumbs += bonus;
      g.score += bonus * 10;
      g.ui.addCrumbToast(bonus);
      g.ui.spawnWorldFloat(
        g.stage.worldToScreen(new THREE.Vector3(x, 0.9, z)),
        `🎁 +${bonus} CRUMBS!`,
        '#7ee07e',
      );
    }
  }

  update(dt, isPlaying = true) {
    if (!this.active) return;
    this.time += dt;

    // Blizzard gust cycle during active play
    if (isPlaying) {
      if (this.blizzardTimer > 0) {
        this.blizzardTimer = Math.max(0, this.blizzardTimer - dt);
      } else {
        this.nextBlizzardIn -= dt;
        if (this.nextBlizzardIn <= 0) {
          this.blizzardTimer = 6.0;
          this.nextBlizzardIn = 26 + Math.random() * 8;
          this.game.audio.blizzard();
          this.game.audio.jingle();
          this.game.ui.showTip('❄️ BLIZZARD GUST! Bugs chilled & slowed by 45%!');
        }
      }

      // Gift box spawning & animation
      this.giftTimer -= dt;
      if (this.giftTimer <= 0) {
        this.giftTimer = 16 + Math.random() * 6;
        this._spawnGift();
      }
      for (let i = this.gifts.length - 1; i >= 0; i--) {
        const gf = this.gifts[i];
        gf.age += dt;
        gf.life -= dt;
        gf.body.rotation.y += dt * 1.8;
        gf.body.position.y = Math.sin(gf.age * 4) * 0.08;
        const pulse = 0.95 + Math.sin(gf.age * 6) * 0.1;
        gf.ring.scale.setScalar(pulse);
        if (gf.life <= 0) {
          this.scene.remove(gf.group);
          this.gifts.splice(i, 1);
        }
      }
    }

    // Falling snow update
    const windX = this.blizzardTimer > 0 ? 7.2 : 0.75;
    const windZ = this.blizzardTimer > 0 ? 2.4 : 0.25;
    const speedY = this.blizzardTimer > 0 ? 1.8 : 1.0;

    for (let i = 0; i < this.snowMax; i++) {
      const f = this.flakes[i];
      f.y -= f.vy * speedY * dt;
      f.x += (windX + Math.sin(this.time * 1.4 + f.phase) * 0.65) * dt;
      f.z += (windZ + Math.cos(this.time * 1.1 + f.phase) * 0.45) * dt;

      if (f.y < 0.05) {
        f.y = 12 + Math.random() * 2.5;
        f.x = (Math.random() - 0.5) * 38;
        f.z = (Math.random() - 0.5) * 26;
      }
      if (f.x > 20) f.x -= 40;
      if (f.x < -20) f.x += 40;
      if (f.z > 14) f.z -= 28;
      if (f.z < -14) f.z += 28;

      _p.set(f.x, f.y, f.z);
      _q.setFromAxisAngle(_p.clone().normalize(), this.time + f.phase);
      _s.setScalar(f.scale * (this.blizzardTimer > 0 ? 1.25 : 1.0));
      _m.compose(_p, _q, _s);
      this.snowMesh.setMatrixAt(i, _m);
    }
    this.snowMesh.instanceMatrix.needsUpdate = true;
  }
}
