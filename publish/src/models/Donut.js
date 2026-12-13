import * as THREE from 'three';
import { prep, merge, lowPolyMaterial, seeded } from './geo.js';

export const DONUT_R = 1.25; // ring radius
export const DONUT_T = 0.66; // tube radius
const N = 14;

const FROSTINGS = {
  pink: { base: '#f58fb6', hi: '#ffb3cf' },
  chocolate: { base: '#6b3a22', hi: '#8a5232' },
  white: { base: '#fbf3e6', hi: '#ffffff' },
};
const SPRINKLES = ['#ff4f6d', '#ffd93b', '#4fc3ff', '#7ee07e', '#ffffff', '#b36bff', '#ff9a3b'];

function torusSeg(R, u0, u1, nu, nv, fn) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= nu; i++) {
    const u = u0 + ((u1 - u0) * i) / nu;
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * Math.PI * 2;
      const [rr, yy] = fn(u, v);
      pos.push((R + rr) * Math.cos(u), yy, (R + rr) * Math.sin(u));
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = (i + 1) * (nv + 1) + j, c = b + 1, d = a + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function capGeo(R, u, r, nv) {
  const pos = [];
  const cx = R * Math.cos(u), cz = R * Math.sin(u);
  for (let j = 0; j < nv; j++) {
    const v0 = (j / nv) * Math.PI * 2, v1 = ((j + 1) / nv) * Math.PI * 2;
    const p = (v) => [(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)];
    pos.push(cx, 0, cz, ...p(v0), ...p(v1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export class Donut {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.y = DONUT_T * 0.82;
    scene.add(this.group);
    this.material = lowPolyMaterial({ roughness: 0.6, side: THREE.DoubleSide });
    this.segments = [];
    this.plateGroup = null;
    this.maxHP = 100;
    this.hp = 100;
    this.frosting = 'pink';
    this.squash = 0;
    this.build('pink');
  }

  _clearPlate() {
    if (!this.plateGroup) return;
    this.group.remove(this.plateGroup);
    this.plateGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    this.plateGroup = null;
  }

  build(frostingName) {
    for (const s of this.segments) {
      this.group.remove(s.group);
      s.mesh.geometry.dispose();
    }
    this.segments = [];
    this._clearPlate();
    this.frosting = frostingName;

    if (frostingName === 'cookies') {
      this._buildCookies();
      return;
    }

    const fr = FROSTINGS[frostingName] || FROSTINGS.pink;
    const rng = seeded(1234);
    const R = DONUT_R, r = DONUT_T;
    const nv = 10;
    for (let i = 0; i < N; i++) {
      const u0 = (i / N) * Math.PI * 2;
      const u1 = ((i + 1) / N) * Math.PI * 2;
      const um = (u0 + u1) / 2;
      const parts = [];
      // dough
      const dough = torusSeg(R, u0, u1, 2, nv, (u, v) => [r * Math.cos(v), r * Math.sin(v)]);
      parts.push(prep(dough, (c) => (c.y < -0.25 ? new THREE.Color('#c97f3d') : new THREE.Color('#e0a35a')), { jitter: 0.06, rng }));
      // caps (inner bread colour, visible when bitten)
      parts.push(prep(capGeo(R, u0, r * 0.98, nv), '#f6dca4', { jitter: 0.04, rng }));
      parts.push(prep(capGeo(R, u1, r * 0.98, nv), '#f6dca4', { jitter: 0.04, rng }));
      // frosting
      const fr1 = r * 1.07;
      const frost = torusSeg(R, u0, u1, 2, nv, (u, v) => {
        const outer = Math.cos(v) >= 0;
        const drip = Math.pow(Math.max(0, Math.sin(u * (outer ? 9 : 6) + (outer ? 1.3 : 0.4))), 3);
        const thr = r * (outer ? 0.12 : 0.22) - drip * r * (outer ? 0.42 : 0.3);
        let rr = fr1 * Math.cos(v);
        let yy = fr1 * Math.sin(v);
        if (yy < thr) {
          yy = thr;
          const hug = Math.sqrt(Math.max(0, r * r - thr * thr)) * 1.02;
          rr = (outer ? 1 : -1) * hug;
        }
        return [rr, yy + 0.02];
      });
      parts.push(prep(frost, (c) => (c.y > r * 0.75 ? new THREE.Color(fr.hi) : new THREE.Color(fr.base)), { jitter: 0.04, rng }));
      // sprinkles
      const nSpr = 9;
      for (let k = 0; k < nSpr; k++) {
        const u = u0 + (u1 - u0) * (0.08 + 0.84 * rng());
        const v = Math.PI * (0.18 + 0.64 * rng());
        const rr = fr1 * Math.cos(v), yy = fr1 * Math.sin(v) + 0.03;
        const p = new THREE.Vector3((R + rr) * Math.cos(u), yy, (R + rr) * Math.sin(u));
        const nrm = new THREE.Vector3(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)).normalize();
        const g = new THREE.BoxGeometry(0.045, 0.045, 0.17);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
        const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI);
        g.applyQuaternion(spin).applyQuaternion(q).translate(p.x, p.y, p.z);
        parts.push(prep(g, SPRINKLES[Math.floor(rng() * SPRINKLES.length)], { jitter: 0, rng }));
      }
      const geo = merge(parts);
      const pivot = new THREE.Vector3(R * Math.cos(um), 0, R * Math.sin(um));
      geo.translate(-pivot.x, 0, -pivot.z);
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const group = new THREE.Group();
      group.position.copy(pivot);
      group.add(mesh);
      this.group.add(group);
      this.segments.push({ group, mesh, angle: um, hp: 1, max: 1, stage: 0, scale: 1, targetScale: 1, wobble: 0 });
    }
  }

  _buildCookies() {
    const rng = seeded(2512);
    const R = DONUT_R * 0.92;

    // Festive porcelain cookie plate
    const plateParts = [];
    const plateR = DONUT_R + DONUT_T + 0.22;
    const basePlate = new THREE.CylinderGeometry(plateR, plateR - 0.28, 0.14, 24);
    plateParts.push(prep(basePlate, (c) => new THREE.Color(c.y > 0.04 ? '#ffffff' : '#e6ebf2'), { jitter: 0.02, rng }));

    const redRim = new THREE.TorusGeometry(plateR - 0.06, 0.065, 6, 24).rotateX(Math.PI / 2);
    redRim.translate(0, 0.075, 0);
    plateParts.push(prep(redRim, '#c92a2a', { jitter: 0.03, rng }));

    const goldRing = new THREE.TorusGeometry(plateR - 0.3, 0.028, 5, 24).rotateX(Math.PI / 2);
    goldRing.translate(0, 0.072, 0);
    plateParts.push(prep(goldRing, '#f4c430', { jitter: 0.02, rng }));

    // Center raised cookie-pile base (tiny festive napkin doily)
    const doily = new THREE.CylinderGeometry(DONUT_R * 0.68, DONUT_R * 0.72, 0.03, 18);
    doily.translate(0, 0.08, 0);
    plateParts.push(prep(doily, '#fff8ed', { jitter: 0.02, rng }));

    // Holly sprig on plate edge
    const hollyA = 0.75;
    const hx = Math.cos(hollyA) * (plateR - 0.16);
    const hz = Math.sin(hollyA) * (plateR - 0.16);
    for (const sgn of [-1, 1]) {
      const leaf = new THREE.BoxGeometry(0.16, 0.03, 0.3).scale(1, 1, 1);
      leaf.rotateY(hollyA + sgn * 0.55);
      leaf.translate(hx + Math.cos(hollyA + sgn * 0.8) * 0.1, 0.12, hz + Math.sin(hollyA + sgn * 0.8) * 0.1);
      plateParts.push(prep(leaf, '#1e6f3d', { jitter: 0.04, rng }));
    }
    for (const [ox, oz] of [[0, 0], [0.07, 0.05], [-0.06, 0.06]]) {
      const berry = new THREE.DodecahedronGeometry(0.052, 0);
      berry.translate(hx + ox, 0.14, hz + oz);
      plateParts.push(prep(berry, '#e02424', { jitter: 0.02, rng }));
    }

    const plateMesh = new THREE.Mesh(merge(plateParts), this.material);
    plateMesh.receiveShadow = true;
    plateMesh.castShadow = true;
    this.plateGroup = new THREE.Group();
    this.plateGroup.position.y = -DONUT_T * 0.62;
    this.plateGroup.add(plateMesh);
    this.group.add(this.plateGroup);

    // 14 radial festive cookies (Chocolate Chip, Holiday Frosted Sugar, Gingerbread)
    const icingColors = [
      { base: '#d9383a', hi: '#ff6b6b' },
      { base: '#2d8a4e', hi: '#4cc473' },
      { base: '#fbf7ef', hi: '#ffffff' },
    ];
    const holidaySprinkles = ['#e63946', '#2a9d8f', '#f4d35e', '#ffffff'];

    for (let i = 0; i < N; i++) {
      const u0 = (i / N) * Math.PI * 2;
      const u1 = ((i + 1) / N) * Math.PI * 2;
      const um = (u0 + u1) / 2;
      const parts = [];
      const kind = i % 3;
      const radOffset = (i % 2 === 0 ? 0.08 : -0.14) + (rng() - 0.5) * 0.08;
      const cx = (R + radOffset) * Math.cos(um);
      const cz = (R + radOffset) * Math.sin(um);
      const cy = -0.22 + (i % 2 === 0 ? 0.02 : 0.13);
      const tiltX = (rng() - 0.5) * 0.16;
      const tiltZ = (rng() - 0.5) * 0.16;
      const cookieR = 0.52 + rng() * 0.06;
      const cookieH = 0.18;

      const addCookiePiece = (ox, oy, oz, rScale, k, icingIdx) => {
        const cr = cookieR * rScale;
        const ch = cookieH * (0.85 + 0.15 * rScale);
        const tiltMat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tiltX, rng() * Math.PI * 2, tiltZ));
        const posVec = new THREE.Vector3(cx + ox, cy + oy, cz + oz);
        const place = (g) => {
          g.applyMatrix4(tiltMat);
          g.translate(posVec.x, posVec.y, posVec.z);
          return g;
        };

        if (k === 0) {
          // Chocolate Chip Cookie
          const disc = place(new THREE.CylinderGeometry(cr * 0.94, cr, ch, 10));
          parts.push(prep(disc, (c) => new THREE.Color(c.y > cy + oy ? '#dca25a' : '#b87635'), { jitter: 0.05, rng }));
          for (let c = 0; c < 6; c++) {
            const ca = rng() * Math.PI * 2;
            const cd = (0.15 + 0.65 * rng()) * cr;
            const chip = new THREE.DodecahedronGeometry(0.055 * rScale, 0).scale(1, 0.65, 1);
            chip.translate(Math.cos(ca) * cd, ch * 0.5, Math.sin(ca) * cd);
            parts.push(prep(place(chip), '#3b2112', { jitter: 0.03, rng }));
          }
        } else if (k === 1) {
          // Frosted Holiday Sugar Cookie
          const ic = icingColors[icingIdx % icingColors.length];
          const base = place(new THREE.CylinderGeometry(cr * 0.96, cr, ch * 0.85, 10));
          parts.push(prep(base, '#efd093', { jitter: 0.04, rng }));
          const frost = new THREE.CylinderGeometry(cr * 0.84, cr * 0.9, ch * 0.36, 10);
          frost.translate(0, ch * 0.45, 0);
          parts.push(prep(place(frost), (c) => new THREE.Color(c.y > cy + oy + ch * 0.3 ? ic.hi : ic.base), { jitter: 0.03, rng }));
          for (let s = 0; s < 7; s++) {
            const sa = rng() * Math.PI * 2;
            const sd = rng() * cr * 0.72;
            const sp = new THREE.BoxGeometry(0.038, 0.035, 0.12).rotateY(rng() * Math.PI);
            sp.translate(Math.cos(sa) * sd, ch * 0.65, Math.sin(sa) * sd);
            parts.push(prep(place(sp), holidaySprinkles[Math.floor(rng() * holidaySprinkles.length)], { jitter: 0, rng }));
          }
        } else {
          // Spiced Gingerbread Cookie (star/scallop silhouette + white icing trim + gumdrop buttons)
          const base = place(new THREE.CylinderGeometry(cr * 0.92, cr * 0.98, ch, 8));
          parts.push(prep(base, (c) => new THREE.Color(c.y > cy + oy ? '#9f592a' : '#7a3f1a'), { jitter: 0.05, rng }));
          const trim = new THREE.TorusGeometry(cr * 0.72, 0.032, 4, 8).rotateX(Math.PI / 2);
          trim.translate(0, ch * 0.52, 0);
          parts.push(prep(place(trim), '#ffffff', { jitter: 0.02, rng }));
          for (let b = 0; b < 3; b++) {
            const ba = (b / 3) * Math.PI * 2 + 0.4;
            const btn = new THREE.DodecahedronGeometry(0.052 * rScale, 0);
            btn.translate(Math.cos(ba) * cr * 0.32, ch * 0.55, Math.sin(ba) * cr * 0.32);
            parts.push(prep(place(btn), holidaySprinkles[b % 3], { jitter: 0, rng }));
          }
        }
      };

      addCookiePiece(0, 0, 0, 1.0, kind, i);
      // Add a smaller overlapping cookie tucked slightly inward so the platter looks bountiful
      const inX = -Math.cos(um) * 0.34;
      const inZ = -Math.sin(um) * 0.34;
      addCookiePiece(inX, 0.14, inZ, 0.68, (kind + 1) % 3, i + 1);

      const geo = merge(parts);
      const pivot = new THREE.Vector3(R * Math.cos(um), 0, R * Math.sin(um));
      geo.translate(-pivot.x, 0, -pivot.z);
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const group = new THREE.Group();
      group.position.copy(pivot);
      group.add(mesh);
      this.group.add(group);
      this.segments.push({ group, mesh, angle: um, hp: 1, max: 1, stage: 0, scale: 1, targetScale: 1, wobble: 0 });
    }
  }

  reset(maxHP, frosting) {
    if (frosting && frosting !== this.frosting) this.build(frosting);
    this.maxHP = maxHP;
    this.hp = maxHP;
    const per = maxHP / N;
    for (const s of this.segments) {
      s.hp = per; s.max = per; s.stage = 0; s.scale = 1; s.targetScale = 1; s.wobble = 0;
      s.group.visible = true;
      s.group.scale.setScalar(1);
    }
  }

  _syncSegmentStage(s) {
    const frac = Math.max(0, s.hp / s.max);
    s.stage = frac <= 0 ? 4 : frac < 0.25 ? 3 : frac < 0.5 ? 2 : frac < 0.75 ? 1 : 0;
    s.targetScale = [1, 0.84, 0.68, 0.52, 0][s.stage];
    s.scale = s.targetScale;
    s.group.visible = s.scale >= 0.03;
    s.group.scale.setScalar(s.scale || 0.001);
  }

  exportSegments() {
    return this.segments.map((s) => Math.max(0, Math.min(1, s.hp / s.max)));
  }

  loadSegments(maxHP, fractions, frosting) {
    if (frosting && frosting !== this.frosting) this.build(frosting);
    this.maxHP = maxHP;
    const per = maxHP / N;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const s = this.segments[i];
      const f = fractions && fractions[i] != null ? Math.max(0, Math.min(1, fractions[i])) : 1;
      s.max = per;
      s.hp = per * f;
      s.wobble = 0;
      total += s.hp;
      this._syncSegmentStage(s);
    }
    this.hp = total;
  }

  heal(fraction = 0.25) {
    const need = this.maxHP - this.hp;
    if (need <= 0.01) return 0;
    let pool = Math.min(need, this.maxHP * fraction);
    const healed = pool;
    // Restore the most damaged (including eaten) segments smoothly
    const sorted = [...this.segments].sort((a, b) => (a.hp / a.max) - (b.hp / b.max));
    while (pool > 0.01) {
      let any = false;
      for (const s of sorted) {
        if (s.hp < s.max) {
          const add = Math.min(s.max - s.hp, pool / sorted.length + 0.5);
          s.hp += add;
          pool -= add;
          any = true;
          if (pool <= 0.01) break;
        }
      }
      if (!any) break;
    }
    let total = 0;
    for (const s of this.segments) {
      total += s.hp;
      this._syncSegmentStage(s);
    }
    this.hp = Math.min(this.maxHP, total);
    return healed;
  }

  addMaxHP(newMaxHP) {
    if (newMaxHP <= this.maxHP) return;
    const ratio = this.maxHP > 0 ? this.hp / this.maxHP : 1;
    const per = newMaxHP / N;
    const fracs = this.exportSegments();
    this.maxHP = newMaxHP;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const s = this.segments[i];
      s.max = per;
      s.hp = per * fracs[i];
      total += s.hp;
    }
    // Also grant the newly gained max HP directly as bonus health
    const bonus = Math.max(0, newMaxHP - (total / Math.max(0.01, ratio))) * 0.5;
    this.hp = total;
    if (bonus > 0) this.heal(bonus / newMaxHP);
  }

  get fraction() { return Math.max(0, this.hp / this.maxHP); }

  get plateRadius() {
    return this.frosting === 'cookies' ? DONUT_R + DONUT_T + 0.22 : 0;
  }

  segIndex(angle) {
    let a = angle % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return Math.floor((a / (Math.PI * 2)) * N) % N;
  }

  /** nearest alive segment to angle; returns segment or null */
  nearestAlive(angle) {
    const i0 = this.segIndex(angle);
    for (let d = 0; d <= N / 2; d++) {
      const a = this.segments[(i0 + d) % N];
      if (a.hp > 0) return a;
      const b = this.segments[(i0 - d + N) % N];
      if (b.hp > 0) return b;
    }
    return null;
  }

  /** world-space radius of the donut edge at given angle */
  rimRadius(angle) {
    const s = this.segments[this.segIndex(angle)];
    if (!s || s.hp <= 0) return DONUT_R * 0.6;
    return DONUT_R + DONUT_T * s.scale;
  }

  /** returns {stageChanged, destroyed, segment} */
  damage(amount, angle) {
    const s = this.nearestAlive(angle);
    if (!s) return null;
    s.hp = Math.max(0, s.hp - amount);
    s.wobble = 1;
    const frac = Math.max(0, s.hp / s.max);
    const stage = frac <= 0 ? 4 : frac < 0.25 ? 3 : frac < 0.5 ? 2 : frac < 0.75 ? 1 : 0;
    let changed = false;
    if (stage !== s.stage) {
      s.stage = stage;
      s.targetScale = [1, 0.84, 0.68, 0.52, 0][stage];
      changed = true;
    }
    let total = 0;
    for (const seg of this.segments) total += seg.hp;
    this.hp = Math.max(0, total);
    return { changed, destroyed: s.hp <= 0, segment: s };
  }

  impact() { this.squash = 1; }

  update(dt, time) {
    for (const s of this.segments) {
      s.scale += (s.targetScale - s.scale) * Math.min(1, dt * 10);
      s.wobble = Math.max(0, s.wobble - dt * 4);
      const w = 1 + Math.sin(time * 40) * 0.04 * s.wobble;
      if (s.scale < 0.03) { s.group.visible = false; continue; }
      s.group.visible = true;
      s.group.scale.set(s.scale * w, s.scale / w, s.scale * w);
    }
    this.squash = Math.max(0, this.squash - dt * 5);
    const sq = Math.sin(this.squash * Math.PI) * 0.12;
    this.group.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  }
}
