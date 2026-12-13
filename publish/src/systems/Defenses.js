import * as THREE from 'three';
import { DEFENSES } from '../data/upgrades.js';
import { prep, merge, ellipsoid, segment, lowPolyMaterial, seeded, jitterVertices } from '../models/geo.js';
import { makeSplatterGeo } from './PowerUps.js';

export const MAX_DEFENSES = 12;

function buildDefenseMesh(type, seedVal = 1) {
  const rng = seeded(Math.floor(seedVal * 9973) + type.length * 131 + 17);
  const parts = [];

  if (type === 'stick') {
    // Randomized bundled twig barricade; local +Z faces AWAY from donut
    const bark = ['#7d522f', '#6b4223', '#8c5f38', '#5e391d'];
    const nLogs = 6 + Math.floor(rng() * 4);
    for (let i = 0; i < nLogs; i++) {
      const row = Math.floor(i / 3);
      const y = 0.09 + row * 0.11 + (rng() - 0.5) * 0.03;
      const z = -0.14 + row * 0.1 + (rng() - 0.5) * 0.09;
      const len = 1.05 + rng() * 0.42;
      const r = 0.055 + rng() * 0.03;
      const g = new THREE.CylinderGeometry(r * 0.85, r, len, 5)
        .rotateZ(Math.PI / 2 + (rng() - 0.5) * 0.1)
        .rotateY((rng() - 0.5) * 0.22);
      jitterVertices(g, 0.015, rng);
      g.translate((rng() - 0.5) * 0.14, y, z);
      parts.push(prep(g, bark[Math.floor(rng() * bark.length)], { rng }));
    }
    // Twine lashings wrapping the bundle
    for (const lx of [-0.36 - rng() * 0.08, 0.36 + rng() * 0.08]) {
      parts.push(prep(new THREE.TorusGeometry(0.18, 0.028, 4, 7).rotateY(Math.PI / 2).translate(lx, 0.2, -0.02), '#d8be8e', { rng }));
    }
    // Sharpened stakes pointing outward (+Z, away from donut)
    const nStakes = 3 + Math.floor(rng() * 2);
    for (let s = 0; s < nStakes; s++) {
      const sx = -0.44 + (s / Math.max(1, nStakes - 1)) * 0.88 + (rng() - 0.5) * 0.08;
      const tip = new THREE.Vector3(sx + (rng() - 0.5) * 0.08, 0.44 + rng() * 0.14, 0.42 + rng() * 0.1);
      const base = new THREE.Vector3(sx, 0.06, -0.16);
      parts.push(prep(segment(base, tip, 0.055, 0.018, 5), '#59361c', { rng }));
      // Rear support peg on -Z side
      if (s === 0 || s === nStakes - 1) {
        parts.push(prep(segment(new THREE.Vector3(sx, 0.26, 0), new THREE.Vector3(sx, 0.02, -0.38), 0.04, 0.03, 5), '#4f2f18', { rng }));
      }
    }
    // Tiny green leaf sprouts on random twigs
    const nLeaves = 2 + Math.floor(rng() * 3);
    for (let l = 0; l < nLeaves; l++) {
      const lx = (rng() - 0.5) * 0.9;
      const ly = 0.28 + rng() * 0.16;
      const lz = (rng() - 0.5) * 0.25;
      parts.push(prep(ellipsoid(0.08, 0.025, 0.045, 0).rotateY(rng() * 3).rotateZ(0.3).translate(lx, ly, lz), '#5eb842', { rng }));
    }
  } else if (type === 'rock') {
    // Randomized rocky cairn with taller steep front facing +Z and gravel/moss
    const stones = ['#8d96a0', '#747d87', '#9aa0a6', '#676f78', '#8c837a'];
    const nRocks = 7 + Math.floor(rng() * 3);
    for (let i = 0; i < nRocks; i++) {
      const isCore = i < 2;
      const s = isCore ? (0.3 + rng() * 0.1) : (0.16 + rng() * 0.14);
      const g = new THREE.DodecahedronGeometry(s, 0).scale(1.1 + rng() * 0.25, 0.65 + rng() * 0.35, 0.9 + rng() * 0.25);
      jitterVertices(g, 0.045, rng);
      const a = (i / Math.max(1, nRocks - 2)) * Math.PI * 2 + rng() * 0.5;
      const dist = isCore ? rng() * 0.14 : (0.28 + rng() * 0.26);
      const y = isCore ? (0.22 + i * 0.14) : (0.1 + rng() * 0.08);
      g.rotateY(rng() * 3).translate(Math.cos(a) * dist, y, Math.sin(a) * dist);
      parts.push(prep(g, stones[Math.floor(rng() * stones.length)], { rng }));
    }
    // Gravel chips & moss tufts
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2;
      const d = 0.48 + rng() * 0.25;
      const chip = new THREE.DodecahedronGeometry(0.06 + rng() * 0.05, 0).scale(1, 0.6, 1).translate(Math.cos(a) * d, 0.05, Math.sin(a) * d);
      parts.push(prep(chip, stones[i % stones.length], { rng }));
    }
    for (let m = 0; m < 3; m++) {
      const a = rng() * Math.PI * 2;
      const d = 0.25 + rng() * 0.28;
      parts.push(prep(ellipsoid(0.09, 0.04, 0.07, 0).translate(Math.cos(a) * d, 0.15 + rng() * 0.12, Math.sin(a) * d), '#569c3e', { rng }));
    }
  } else if (type === 'sugar_trap') {
    // Detailed fluted cupcake with frosting swirls, sprinkles, cherry & wafer
    const nFlutes = 10;
    for (let i = 0; i < nFlutes; i++) {
      const a = (i / nFlutes) * Math.PI * 2;
      const fin = new THREE.BoxGeometry(0.08, 0.26, 0.14).rotateX(-0.18).translate(0, 0.13, 0.34).rotateY(a);
      parts.push(prep(fin, i % 2 === 0 ? '#f7d8ac' : '#ebd0a2', { rng }));
    }
    parts.push(prep(new THREE.CylinderGeometry(0.42, 0.34, 0.25, 9).translate(0, 0.13, 0), '#f5d2a2', { rng }));
    parts.push(prep(ellipsoid(0.42, 0.2, 0.42, 1).translate(0, 0.31, 0), '#ff7eb3', { rng }));
    parts.push(prep(ellipsoid(0.28, 0.16, 0.28, 1).translate(0, 0.44, 0), '#ffb3d3', { rng }));
    // Sprinkles & wafer stick
    const sprCols = ['#ffd93b', '#4fc3ff', '#7ee07e', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.16 + rng() * 0.2;
      parts.push(prep(new THREE.BoxGeometry(0.035, 0.035, 0.1).rotateY(rng() * 3).translate(Math.cos(a) * r, 0.44, Math.sin(a) * r), sprCols[i % sprCols.length], { jitter: 0, rng }));
    }
    parts.push(prep(ellipsoid(0.11, 0.11, 0.11, 1).translate(0, 0.6, 0), '#e62244', { jitter: 0, rng }));
    parts.push(prep(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 5).rotateZ(-0.4 + (rng() - 0.5) * 0.2).translate(0.14, 0.56, 0), '#e8b36b', { rng }));
  } else if (type === 'acid_trap') {
    // Randomized organic acid puddle + sliced lemon wedge
    const splat = makeSplatterGeo(seedVal * 37, 1.05, 4);
    splat.translate(0, 0.056, 0);
    parts.push(prep(splat, (c) => new THREE.Color(Math.hypot(c.x, c.z) < 0.45 ? '#ccf73b' : '#9ee024'), { jitter: 0.04, rng }));
    // Lemon wedge sitting in the puddle facing outward
    const rAng = (rng() - 0.5) * 0.8;
    const wedge = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 6, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(rAng).translate(0, 0.12, 0.08);
    parts.push(prep(wedge, '#f5d428', { rng }));
    const pulp = new THREE.CylinderGeometry(0.26, 0.26, 0.13, 6, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(rAng).translate(0, 0.12, 0.08);
    parts.push(prep(pulp, '#e5f249', { rng }));
  } else if (type === 'honey_trap') {
    // Detailed honey pot + twine + wooden dipper + organic honey spill
    const spill = makeSplatterGeo(seedVal * 53, 1.0, 3);
    spill.scale(0.8, 1, 0.8).translate(0, 0.054, 0);
    parts.push(prep(spill, '#ffbe2e', { jitter: 0.03, rng }));
    parts.push(prep(new THREE.CylinderGeometry(0.3, 0.26, 0.22, 8).translate(0, 0.12, 0), '#e08e1b', { rng }));
    parts.push(prep(new THREE.CylinderGeometry(0.34, 0.3, 0.24, 8).translate(0, 0.33, 0), '#f5a623', { rng }));
    parts.push(prep(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 8).translate(0, 0.49, 0), '#e08e1b', { rng }));
    // Cloth cover & twine
    parts.push(prep(new THREE.CylinderGeometry(0.32, 0.35, 0.1, 8).translate(0, 0.56, 0), '#fff3d6', { rng }));
    parts.push(prep(new THREE.TorusGeometry(0.31, 0.025, 4, 8).rotateX(Math.PI / 2).translate(0, 0.51, 0), '#b5773c', { rng }));
    // Honey dipper sticking out at random angle
    const dAng = (rng() - 0.5) * 0.9;
    const stick = segment(new THREE.Vector3(0, 0.52, 0), new THREE.Vector3(Math.sin(dAng) * 0.28, 0.84, Math.cos(dAng) * 0.28), 0.028, 0.024, 5);
    parts.push(prep(stick, '#c98a4b', { rng }));
    parts.push(prep(ellipsoid(0.075, 0.08, 0.075, 0).translate(Math.sin(dAng) * 0.28, 0.84, Math.cos(dAng) * 0.28), '#ffe066', { rng }));
  }

  const mesh = new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.68, side: THREE.DoubleSide }));
  mesh.castShadow = type !== 'acid_trap';
  mesh.receiveShadow = true;
  return mesh;
}

export class Defenses {
  constructor(game) {
    this.game = game;
    this.scene = game.stage.scene;
    this.list = [];
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.hpBgGeo = new THREE.PlaneGeometry(0.82, 0.11);
    this.hpFillGeo = new THREE.PlaneGeometry(0.76, 0.065);
    this.hpFillGeo.translate(0.38, 0, 0); // anchor left edge for clean horizontal scaling

    this.ghost = new THREE.Group();
    this.ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.0, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#6dd66d', transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.ghostRing.position.y = 0.08;
    this.ghost.add(this.ghostRing);
    this.ghost.visible = false;
    this.scene.add(this.ghost);
    this.ghostType = null;
    this.ghostSeed = 1;
    this.ghostMesh = null;
  }

  clear() {
    for (const d of this.list) this._disposeEntry(d);
    this.list.length = 0;
  }

  _disposeEntry(d) {
    this.group.remove(d.group);
    d.mesh.geometry.dispose();
    d.mesh.material.dispose();
    d.ring.geometry.dispose();
    d.ring.material.dispose();
    d.hpBg.material.dispose();
    d.hpFill.material.dispose();
  }

  exportList() {
    return this.list.map((d) => ({
      type: d.type,
      x: Number(d.x.toFixed(2)),
      z: Number(d.z.toFixed(2)),
      hp: Number(d.hp.toFixed(2)),
      seed: Number(d.seed.toFixed(3)),
    }));
  }

  loadList(saved = []) {
    this.clear();
    if (!Array.isArray(saved)) return;
    for (const item of saved) {
      if (!DEFENSES[item.type]) continue;
      this.add(item.type, item.x, item.z, item.hp, item.seed);
    }
  }

  canPlace(x, z, type) {
    const def = DEFENSES[type];
    if (!def) return false;
    if (this.list.length >= MAX_DEFENSES) return false;
    if (Math.hypot(x, z) < 2.55) return false;
    const B = this.game.stage.bounds;
    if (x < B.minX + 1.0 || x > B.maxX - 1.0 || z < B.minZ + 1.0 || z > B.maxZ - 1.0) return false;
    for (const d of this.list) {
      if (Math.hypot(d.x - x, d.z - z) < def.radius + d.def.radius * 0.65) return false;
    }
    return true;
  }

  add(type, x, z, hpOverride = null, seedOverride = null) {
    const def = DEFENSES[type];
    if (!def) return null;
    const seed = seedOverride ?? (Math.random() * 1000 + 1);
    const groundY = Math.min(0, this.game.env?.getGroundHeight(x, z) ?? 0);
    const g = new THREE.Group();
    g.position.set(x, groundY, z);

    const mesh = buildDefenseMesh(type, seed);
    // Face directly away from donut at (0, 0): local +Z points outward
    mesh.rotation.y = Math.atan2(x, z);
    g.add(mesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(def.radius * 0.88, def.radius * 0.98, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }),
    );
    ring.position.y = 0.065;
    g.add(ring);

    // Discrete small health bar (hidden until damaged)
    const hpBar = new THREE.Group();
    hpBar.position.set(0, type === 'acid_trap' ? 0.48 : 0.88, 0);
    hpBar.rotation.x = -Math.PI / 3;
    const hpBg = new THREE.Mesh(
      this.hpBgGeo,
      new THREE.MeshBasicMaterial({ color: '#1b110a', transparent: true, opacity: 0.78, depthTest: false }),
    );
    const hpFill = new THREE.Mesh(
      this.hpFillGeo,
      new THREE.MeshBasicMaterial({ color: '#6dd66d', transparent: true, opacity: 0.95, depthTest: false }),
    );
    hpFill.position.set(-0.38, 0, 0.004);
    hpBg.renderOrder = 15;
    hpFill.renderOrder = 16;
    hpBar.add(hpBg, hpFill);
    hpBar.visible = false;
    g.add(hpBar);

    this.group.add(g);
    const solidRadius = type === 'sugar_trap' ? 0.46 : type === 'acid_trap' ? 0 : def.radius;
    const topY = type === 'stick'
      ? 0.58
      : type === 'honey_trap'
        ? 0.88
        : type === 'rock'
          ? 0.45
          : type === 'sugar_trap'
            ? 0.68
            : 0.06;
    const entry = {
      type,
      def,
      x,
      z,
      solidRadius,
      topY,
      climbable: true,
      seed,
      hp: hpOverride != null ? Math.min(def.hp, hpOverride) : def.hp,
      maxHp: def.hp,
      group: g,
      mesh,
      ring,
      hpBar,
      hpBg,
      hpFill,
      flash: 0,
    };
    this._syncVisual(entry);
    this.list.push(entry);
    return entry;
  }

  findAt(x, z, maxDist = 0.95) {
    let best = null;
    let bestD = Infinity;
    for (const d of this.list) {
      const dist = Math.hypot(d.x - x, d.z - z);
      if (dist <= Math.max(maxDist, d.def.radius + 0.25) && dist < bestD) {
        best = d;
        bestD = dist;
      }
    }
    return best;
  }

  remove(entry) {
    const idx = this.list.indexOf(entry);
    if (idx === -1) return 0;
    const refund = Math.max(5, Math.round(entry.def.cost * 0.5 * (entry.hp / entry.maxHp)));
    this._disposeEntry(entry);
    this.list.splice(idx, 1);
    return refund;
  }

  damage(entry, amount) {
    if (!entry || entry.hp <= 0) return false;
    entry.hp -= amount;
    entry.flash = 0.35;
    if (entry.hp <= 0) {
      this._break(entry);
      return true;
    }
    this._syncVisual(entry);
    return false;
  }

  _break(entry) {
    const { x, z, type } = entry;
    this.game.audio.defenseBreak();
    this.game.particles.burst(x, z, {
      count: 14,
      color: type === 'rock' ? '#7b838c' : type === 'acid_trap' ? '#b7eb34' : type === 'honey_trap' ? '#ffbe2e' : '#8a5d3b',
      speed: 4.5,
      up: 3.5,
      size: 0.11,
    });
    if (type === 'honey_trap') {
      this.game.bugs.stunArea(x, z, 3.0, 2.6);
      this.game.rings.spawn(x, z, 3.0, '#ffbe2e', 0.45);
      this.game.ui.spawnWorldFloat(
        this.game.stage.worldToScreen(new THREE.Vector3(x, 0.9, z)),
        'HONEY BURST!',
        '#ffbe2e',
      );
    }
    const idx = this.list.indexOf(entry);
    if (idx !== -1) {
      this._disposeEntry(entry);
      this.list.splice(idx, 1);
    }
  }

  _syncVisual(d) {
    const frac = Math.max(0.05, Math.min(1, d.hp / d.maxHp));
    d.ring.material.opacity = 0.16 + 0.3 * frac;
    d.ring.material.color.set(frac < 0.35 ? '#ff5947' : '#ffffff');

    const damaged = d.hp < d.maxHp - 0.08;
    d.hpBar.visible = damaged;
    if (damaged) {
      d.hpFill.scale.x = frac;
      d.hpFill.material.color.set(frac > 0.55 ? '#6dd66d' : frac > 0.28 ? '#ffb338' : '#ff4d4d');
    }
  }

  setGhost(visible, type = null, x = 0, z = 0) {
    this.ghost.visible = visible;
    if (!visible) return;
    if (type === 'remove') {
      if (this.ghostMesh) {
        this.ghost.remove(this.ghostMesh);
        this.ghostMesh.geometry.dispose();
        this.ghostMesh.material.dispose();
        this.ghostMesh = null;
      }
      this.ghostType = 'remove';
      const target = this.findAt(x, z);
      this.ghost.position.set(target ? target.x : x, 0, target ? target.z : z);
      this.ghostRing.scale.setScalar(target ? target.def.radius + 0.15 : 0.75);
      this.ghostRing.material.color.set(target ? '#ff4d4d' : '#999999');
      return;
    }
    if (type !== this.ghostType) {
      if (this.ghostMesh) {
        this.ghost.remove(this.ghostMesh);
        this.ghostMesh.geometry.dispose();
        this.ghostMesh.material.dispose();
      }
      this.ghostType = type;
      this.ghostSeed = Math.random() * 1000 + 1;
      this.ghostMesh = buildDefenseMesh(type, this.ghostSeed);
      this.ghostMesh.castShadow = false;
      this.ghostMesh.material.transparent = true;
      this.ghostMesh.material.opacity = 0.62;
      this.ghost.add(this.ghostMesh);
    }
    this.ghost.position.set(x, 0, z);
    if (this.ghostMesh) this.ghostMesh.rotation.y = Math.atan2(x, z);
    const def = DEFENSES[type];
    const ok = this.canPlace(x, z, type);
    this.ghostRing.scale.setScalar(def ? def.radius : 0.7);
    this.ghostRing.material.color.set(ok ? '#6dd66d' : '#ff4d4d');
  }

  cycleGhostSeed() {
    this.ghostType = null; // forces next setGhost to rebuild with a fresh random bundle/shape
  }

  update(dt, decayActive = true) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt * 4);
      if (decayActive) {
        d.hp -= d.def.decay * dt;
        if (d.hp <= 0) {
          this._break(d);
          continue;
        }
        this._syncVisual(d);
      }
    }
  }
}
