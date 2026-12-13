import * as THREE from 'three';
import { prep, merge, lowPolyMaterial, seeded, jitterVertices } from '../models/geo.js';

export const BLANKET_W = 17.5;
export const BLANKET_D = 11.2;

const BLANKETS = {
  beige: { base: '#f7f0e2', stripe: '#e6d4b6', cross: '#d3bb98' },
  red: { base: '#fbf3ea', stripe: '#ec9c92', cross: '#d9574b' },
  blue: { base: '#f3f6fb', stripe: '#a9c4ea', cross: '#6f97d6' },
  green: { base: '#f5f7ec', stripe: '#bfdca4', cross: '#8cbf6c' },
  christmas: { base: '#9e1b22', stripe: '#1e6336', cross: '#d4a238' },
};

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v) => Math.round(Math.max(0, Math.min(255, (v + m) * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function angularHueDist(a, b) {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return Math.min(d, 360 - d);
}

export function generateComplementaryPastelPalette(opts = {}) {
  const { christmas = false, avoidHue = null, seed = null } = opts;
  const actualSeed = seed != null ? seed : Math.floor(Math.random() * 0xffffffff);
  const rng = seed != null ? seeded(actualSeed || 1) : Math.random;

  let hue0 = rng() * 360;
  if (avoidHue != null && Number.isFinite(avoidHue)) {
    for (let i = 0; i < 8; i++) {
      if (angularHueDist(hue0, avoidHue) >= 38) break;
      hue0 = rng() * 360;
    }
  }
  const delta = (rng() * 2 - 1) * 18;
  const hue1 = ((hue0 + 180 + delta) % 360 + 360) % 360;

  const baseS = 0.28 + rng() * (0.46 - 0.28);
  const baseL = 0.78 + rng() * (0.85 - 0.78);
  const stripeS = 0.44 + rng() * (0.62 - 0.44);
  const stripeL = 0.70 + rng() * (0.79 - 0.70);
  const crossS = 0.46 + rng() * (0.66 - 0.46);
  const crossL = 0.64 + rng() * (0.74 - 0.64);

  return {
    base: hslToHex(hue0, baseS, baseL),
    stripe: hslToHex(hue0, stripeS, stripeL),
    cross: hslToHex(hue1, crossS, crossL),
    hue0,
    hue1,
    christmas: !!christmas,
    seed: actualSeed,
  };
}

function makeBlanketTexture(nameOrConfig) {
  const isObj = nameOrConfig && typeof nameOrConfig === 'object';
  const c = isObj ? nameOrConfig : (BLANKETS[nameOrConfig] || BLANKETS.beige);
  const isChristmas = isObj ? !!nameOrConfig.christmas : nameOrConfig === 'christmas';
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 720;
  const ctx = cv.getContext('2d');
  const cols = 14, rows = 10;
  const cw = cv.width / cols, ch = cv.height / rows;
  ctx.fillStyle = c.base;
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i % 2 === 1, b = j % 2 === 1;
      if (a && b) ctx.fillStyle = c.cross;
      else if (a || b) ctx.fillStyle = c.stripe;
      else continue;
      ctx.fillRect(i * cw, j * ch, cw + 1, ch + 1);
    }
  }
  // fabric noise
  const rng = seeded(9);
  ctx.globalAlpha = 0.05;
  for (let k = 0; k < 9000; k++) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(rng() * cv.width, rng() * cv.height, 2, 2);
  }
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#7a5a3a';
  for (let x = 0; x < cv.width; x += 4) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, cv.height); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // hem
  ctx.strokeStyle = isChristmas ? 'rgba(255,255,255,0.82)' : 'rgba(120,90,60,0.25)';
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(14, 14, cv.width - 28, cv.height - 28);
  if (isChristmas) {
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 40; i++) {
      const sx = 24 + rng() * (cv.width - 48);
      const sy = rng() > 0.5 ? 24 + rng() * 24 : cv.height - 48 + rng() * 24;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    const rng = seeded(42);

    // --- grass ground (extended for zoomed-out late levels) ---
    const grassGeo = new THREE.PlaneGeometry(260, 210, 72, 58).rotateX(-Math.PI / 2);
    jitterVertices(grassGeo, 0.38, rng);
    const gp = grassGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setY(i, gp.getY(i) * 0.6 - 0.45);
    const grass = new THREE.Mesh(
      prep(grassGeo, (c) => new THREE.Color().setHSL(0.27 + rng() * 0.03, 0.5, 0.42 + rng() * 0.08), { jitter: 0.06, rng }),
      lowPolyMaterial({ roughness: 1 }),
    );
    grass.receiveShadow = true;
    this.grassMesh = grass;
    this.group.add(grass);

    // dirt under compact wooden table
    const dirt = new THREE.Mesh(new THREE.PlaneGeometry(22.6, 15.8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4b3727', roughness: 1 }));
    dirt.position.y = -0.35;
    this.group.add(dirt);

    // --- wooden planks (compact picnic table footprint around the blanket) ---
    const plankParts = [];
    const woods = ['#b07a4b', '#a46f42', '#b98656', '#9c6a3f', '#ad7d50'];
    const rowW = 2.25;
    for (let z = -6.75; z <= 6.8; z += rowW) {
      let x = -11.2 - rng() * 0.5;
      const xEnd = 11.2 + rng() * 0.5;
      while (x < xEnd) {
        const len = Math.min(xEnd - x, 4.5 + rng() * 6);
        const py = -0.23 + (rng() - 0.5) * 0.03;
        const g = new THREE.BoxGeometry(len - 0.08, 0.36, rowW - 0.12, Math.max(2, Math.round(len / 1.5)), 1, 2);
        jitterVertices(g, 0.025, rng);
        g.rotateY((rng() - 0.5) * 0.02);
        g.translate(x + len / 2, py, z + (rng() - 0.5) * 0.04);
        const base = new THREE.Color(woods[Math.floor(rng() * woods.length)]);
        plankParts.push(prep(g, (c) => {
          const col = base.clone();
          const grain = Math.sin(c.z * 9 + c.x * 0.3) * 0.04;
          col.offsetHSL(0, 0, grain);
          return col;
        }, { jitter: 0.05, rng }));
        // knots / grain lines
        const topY = py + 0.182;
        if (rng() < 0.6) {
          const k = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 6).translate(x + len * rng(), topY, z + (rng() - 0.5) * 1.1);
          plankParts.push(prep(k, '#7d5232', { jitter: 0.05, rng }));
        }
        for (let s = 0; s < 2; s++) {
          const gl = new THREE.BoxGeometry(len * (0.3 + rng() * 0.45), 0.01, 0.04).translate(x + len * (0.3 + rng() * 0.4), topY, z + (rng() - 0.5) * 1.5);
          plankParts.push(prep(gl, '#8f5f38', { jitter: 0.05, rng }));
        }
        // nails
        for (const nz of [-0.7, 0.7]) {
          const n = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 5).translate(x + 0.3, topY + 0.003, z + nz);
          plankParts.push(prep(n, '#6b6b6b', { jitter: 0, rng }));
        }
        x += len;
      }
    }
    const planks = new THREE.Mesh(merge(plankParts), lowPolyMaterial({ roughness: 0.9 }));
    planks.receiveShadow = true;
    planks.castShadow = true;
    this.group.add(planks);

    // --- blanket ---
    const bg = new THREE.PlaneGeometry(BLANKET_W, BLANKET_D, 30, 21).rotateX(-Math.PI / 2);
    const bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), z = bp.getZ(i);
      const wrinkle = Math.sin(x * 0.9 + z * 0.4) * 0.02 + Math.sin(z * 1.3 - x * 0.2) * 0.015 + (rng() - 0.5) * 0.01;
      const edge = Math.max(Math.abs(x) / (BLANKET_W / 2), Math.abs(z) / (BLANKET_D / 2));
      bp.setY(i, 0.035 + wrinkle * (edge > 0.97 ? 0.3 : 1));
    }
    bg.computeVertexNormals();
    this.blanketMat = new THREE.MeshStandardMaterial({ map: makeBlanketTexture('beige'), roughness: 0.95, flatShading: true });
    this.blanket = new THREE.Mesh(bg, this.blanketMat);
    this.blanket.rotation.y = -0.05;
    this.blanket.receiveShadow = true;
    this.group.add(this.blanket);
    this.blanketName = 'beige';
    this.blanketPalette = { ...BLANKETS.beige, hue0: 39, hue1: 39, christmas: false, seed: null };
    this.baseObstacles = [];
    this.normalObstacles = [];
    this.winterObstacles = [];

    // --- grass tufts ---
    const tuftParts = [];
    const addTuft = (x, z, s = 1) => {
      const n = 4 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) {
        const h = (0.5 + rng() * 0.9) * s;
        const g = new THREE.ConeGeometry(0.07 * s, h, 3);
        g.translate(0, h / 2, 0);
        g.rotateZ((rng() - 0.5) * 0.9);
        g.rotateX((rng() - 0.5) * 0.9);
        g.translate(x + (rng() - 0.5) * 0.35 * s, -0.05, z + (rng() - 0.5) * 0.35 * s);
        tuftParts.push(prep(g, new THREE.Color().setHSL(0.26 + rng() * 0.06, 0.55, 0.38 + rng() * 0.15), { jitter: 0.05, rng }));
      }
    };
    for (let i = 0; i < 150; i++) {
      // around the compact deck edges & extended surrounding lawn
      let x = 0;
      let z = 0;
      if (i < 75) {
        const side = Math.floor(rng() * 4);
        if (side === 0) { x = (rng() - 0.5) * 28; z = -8.1 - rng() * 6.5; }
        else if (side === 1) { x = (rng() - 0.5) * 28; z = 8.1 + rng() * 6.5; }
        else if (side === 2) { x = -11.7 - rng() * 8.5; z = (rng() - 0.5) * 22; }
        else { x = 11.7 + rng() * 8.5; z = (rng() - 0.5) * 22; }
      } else {
        x = (rng() - 0.5) * 56;
        z = (rng() - 0.5) * 38;
        if (Math.abs(x) < 12.0 && Math.abs(z) < 8.4) continue;
      }
      addTuft(x, z, 0.95 + rng() * 0.55);
    }
    // tufts poking through plank gaps outside blanket
    for (let i = 0; i < 20; i++) {
      const row = Math.floor(rng() * 7);
      const z = -6.75 + row * rowW + rowW / 2;
      let x = (rng() - 0.5) * 21;
      if (Math.abs(x) < BLANKET_W / 2 + 0.4 && Math.abs(z) < BLANKET_D / 2 + 0.4) {
        x = (x < 0 ? -1 : 1) * (BLANKET_W / 2 + 0.6 + rng() * 2.0);
      }
      addTuft(x, z, 0.55);
    }
    const tufts = new THREE.Mesh(merge(tuftParts), lowPolyMaterial({ roughness: 0.9 }));
    tufts.castShadow = true;
    this.tuftsMesh = tufts;
    this.group.add(tufts);

    // --- pebbles ---
    const pebParts = [];
    for (let i = 0; i < 75; i++) {
      let x = (rng() - 0.5) * 52, z = (rng() - 0.5) * 36;
      if (Math.abs(x) < BLANKET_W / 2 + 0.3 && Math.abs(z) < BLANKET_D / 2 + 0.3) continue;
      const s = 0.12 + rng() * 0.22;
      const g = new THREE.DodecahedronGeometry(s, 0).scale(1, 0.6, 1);
      g.rotateY(rng() * 3);
      const onDeck = Math.abs(x) < 11.3 && Math.abs(z) < 7.9;
      g.translate(x, (onDeck ? -0.05 : -0.22) + s * 0.25, z);
      pebParts.push(prep(g, new THREE.Color().setHSL(0.08, 0.05, 0.62 + rng() * 0.2), { jitter: 0.05, rng }));
      this.baseObstacles.push({
        kind: 'pebble',
        x,
        z,
        radius: s * 0.92,
        topY: (onDeck ? -0.05 : -0.22) + s * 0.85,
        climbable: true,
        tall: false,
      });
    }
    const pebbles = new THREE.Mesh(merge(pebParts), lowPolyMaterial({ roughness: 0.9 }));
    pebbles.castShadow = true;
    pebbles.receiveShadow = true;
    this.group.add(pebbles);

    // --- crumbs & frosting chunks on the blanket ---
    const crumbParts = [];
    const sprinkle = ['#ff4f6d', '#ffd93b', '#4fc3ff', '#7ee07e', '#ffffff'];
    for (let i = 0; i < 36; i++) {
      const a = rng() * Math.PI * 2;
      const d = 2.6 + rng() * 4.8;
      let x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d * 0.8;
      const r0 = Math.hypot(x, z);
      if (r0 < 2.95) {
        const scR = 2.95 / (r0 || 1);
        x *= scR;
        z *= scR;
      }
      if (rng() < 0.3) {
        // frosting chunk
        const s = 0.18 + rng() * 0.16;
        const g = new THREE.BoxGeometry(s, s * 0.8, s);
        jitterVertices(g, s * 0.15, rng);
        g.rotateY(rng() * 3).rotateX((rng() - 0.5) * 0.4);
        g.translate(x, s * 0.4 + 0.06, z);
        crumbParts.push(prep(g, (c) => new THREE.Color(c.y > s * 0.6 ? '#f58fb6' : '#e7b06b'), { jitter: 0.05, rng }));
        const sp = new THREE.BoxGeometry(0.03, 0.03, 0.1).rotateY(rng() * 3).translate(x, s * 0.82 + 0.06, z);
        crumbParts.push(prep(sp, sprinkle[Math.floor(rng() * sprinkle.length)], { jitter: 0, rng }));
        this.normalObstacles.push({
          kind: 'frosting',
          x,
          z,
          radius: s * 0.72,
          topY: s * 0.8 + 0.06,
          climbable: true,
          tall: false,
        });
      } else {
        const s = 0.06 + rng() * 0.12;
        const g = new THREE.DodecahedronGeometry(s, 0);
        g.rotateY(rng() * 3).translate(x, s * 0.6 + 0.06, z);
        crumbParts.push(prep(g, new THREE.Color().setHSL(0.11, 0.55, 0.62 + rng() * 0.15), { jitter: 0.06, rng }));
        if (s >= 0.12) {
          this.normalObstacles.push({
            kind: 'frosting',
            x,
            z,
            radius: s * 0.72,
            topY: s * 0.8 + 0.06,
            climbable: true,
            tall: false,
          });
        }
      }
    }
    // a few loose sprinkles
    for (let i = 0; i < 30; i++) {
      const a = rng() * Math.PI * 2, d = 2.3 + rng() * 3.6;
      const sp = new THREE.BoxGeometry(0.035, 0.035, 0.13).rotateY(rng() * 3).translate(Math.cos(a) * d, 0.08, Math.sin(a) * d * 0.8);
      crumbParts.push(prep(sp, sprinkle[Math.floor(rng() * sprinkle.length)], { jitter: 0, rng }));
    }
    const crumbs = new THREE.Mesh(merge(crumbParts), lowPolyMaterial({ roughness: 0.8 }));
    crumbs.castShadow = true;
    crumbs.receiveShadow = true;
    this.crumbsMesh = crumbs;
    this.group.add(crumbs);

    this._normalAll = [...this.baseObstacles, ...this.normalObstacles];
    this._winterAll = null;
    this.winterMode = false;
    this.winterGroup = null;
    this.fairyBulbs = [];
  }

  _buildWinterProps() {
    const wg = new THREE.Group();
    const rng = seeded(1225);
    this.winterObstacles = [];

    // --- snowy ground plane ---
    const snowGeo = new THREE.PlaneGeometry(260, 210, 72, 58).rotateX(-Math.PI / 2);
    jitterVertices(snowGeo, 0.36, rng);
    const sp = snowGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) * 0.6 - 0.42);
    const snowGround = new THREE.Mesh(
      prep(snowGeo, () => new THREE.Color().setHSL(0.58, 0.35 + rng() * 0.12, 0.9 + rng() * 0.08), { jitter: 0.03, rng }),
      lowPolyMaterial({ roughness: 0.92 }),
    );
    snowGround.receiveShadow = true;
    wg.add(snowGround);

    const staticParts = [];

    // --- snowdrifts around wooden deck edges (deferred until trees are placed to avoid tree overlap) ---
    const pendingDrifts = [];
    for (let i = 0; i < 42; i++) {
      const side = i % 4;
      let x = 0, z = 0;
      if (side === 0) { x = (rng() - 0.5) * 26; z = -7.8 - rng() * 5.0; }
      else if (side === 1) { x = (rng() - 0.5) * 26; z = 7.8 + rng() * 5.0; }
      else if (side === 2) { x = -11.8 - rng() * 6.0; z = (rng() - 0.5) * 18; }
      else { x = 11.8 + rng() * 6.0; z = (rng() - 0.5) * 18; }
      const r = 0.7 + rng() * 1.1;
      const rot = rng() * Math.PI;
      pendingDrifts.push({ x, z, r, rot });
    }

    // --- snow-dusted mini Christmas trees outside the playable table ---
    const ornColors = ['#e63946', '#ffd166', '#4cc9f0', '#ffffff'];
    const treeObs = [];
    for (let i = 0; i < 16; i++) {
      let x, z;
      if (i < 8) {
        x = (i % 2 === 0 ? -1 : 1) * (12.4 + rng() * 7.5);
        z = (rng() - 0.5) * 22;
      } else {
        x = (rng() - 0.5) * 30;
        z = (i % 2 === 0 ? -1 : 1) * (8.6 + rng() * 6.0);
      }
      const sc = 0.85 + rng() * 0.65;
      const trunk = new THREE.CylinderGeometry(0.16 * sc, 0.22 * sc, 0.75 * sc, 6);
      trunk.translate(x, -0.45 + 0.37 * sc, z);
      staticParts.push(prep(trunk, '#5c3a21', { jitter: 0.04, rng }));

      for (let tier = 0; tier < 3; tier++) {
        const coneR = (1.05 - tier * 0.24) * sc;
        const coneH = (1.15 - tier * 0.14) * sc;
        const baseY = -0.1 + (0.65 + tier * 0.72) * sc;
        const pine = new THREE.ConeGeometry(coneR, coneH, 7);
        pine.translate(x, baseY, z);
        staticParts.push(prep(pine, (c) => new THREE.Color(c.y > baseY + coneH * 0.2 ? '#edf6ff' : '#1b5e34'), { jitter: 0.05, rng }));

        // ornaments
        for (let o = 0; o < 3; o++) {
          const oa = (o / 3) * Math.PI * 2 + tier * 0.9 + rng() * 0.5;
          const ob = new THREE.DodecahedronGeometry(0.08 * sc, 0);
          ob.translate(x + Math.cos(oa) * (coneR * 0.72), baseY - coneH * 0.2, z + Math.sin(oa) * (coneR * 0.72));
          staticParts.push(prep(ob, ornColors[(i + tier + o) % ornColors.length], { jitter: 0, rng }));
        }
      }
      const star = new THREE.OctahedronGeometry(0.18 * sc, 0);
      star.translate(x, -0.1 + 2.68 * sc, z);
      staticParts.push(prep(star, '#ffd447', { jitter: 0, rng }));
      const tObs = {
        kind: 'tree',
        x,
        z,
        radius: 0.95 * sc,
        topY: -0.1 + 2.75 * sc,
        climbable: false,
        tall: true,
      };
      treeObs.push(tObs);
      this.winterObstacles.push(tObs);
    }

    // Place snowdrifts cleanly outside tree collision radii
    for (let i = 0; i < pendingDrifts.length; i++) {
      const dr = pendingDrifts[i];
      let { x, z } = dr;
      const driftR = dr.r * 1.1;
      for (let pass = 0; pass < 3; pass++) {
        for (let t = 0; t < treeObs.length; t++) {
          const tr = treeObs[t];
          const dx = x - tr.x;
          const dz = z - tr.z;
          const d = Math.hypot(dx, dz);
          const minD = tr.radius + driftR + 0.35;
          if (d < minD) {
            const nx = d > 1e-4 ? dx / d : 1;
            const nz = d > 1e-4 ? dz / d : 0;
            x = tr.x + nx * minD;
            z = tr.z + nz * minD;
          }
        }
      }
      const overlapsTree = treeObs.some((tr) => Math.hypot(x - tr.x, z - tr.z) < tr.radius + driftR + 0.1);
      const onDeck = Math.abs(x) < 11.6 && Math.abs(z) < 7.9;
      if (overlapsTree || onDeck) continue;
      const g = new THREE.DodecahedronGeometry(dr.r, 1).scale(1.4, 0.35, 1.1);
      g.rotateY(dr.rot);
      g.translate(x, -0.32, z);
      staticParts.push(prep(g, '#f0f7ff', { jitter: 0.03, rng }));
      this.winterObstacles.push({
        kind: 'snowdrift',
        x,
        z,
        radius: driftR,
        topY: -0.32 + dr.r * 0.35,
        climbable: true,
        tall: false,
      });
    }

    // --- candy canes sticking out near deck corners ---
    const caneCoords = [
      [-11.8, -7.2], [11.8, -7.2], [-11.8, 7.2], [11.8, 7.2],
      [-12.6, 0.6], [12.6, -0.8], [0.4, -8.5], [-0.8, 8.5],
    ];
    for (let i = 0; i < caneCoords.length; i++) {
      const [cx, cz] = caneCoords[i];
      const yaw = rng() * Math.PI * 2;
      const tilt = (rng() - 0.5) * 0.25;
      for (let seg = 0; seg < 6; seg++) {
        const col = seg % 2 === 0 ? '#e62e3d' : '#ffffff';
        const stick = new THREE.CylinderGeometry(0.09, 0.09, 0.24, 6);
        stick.translate(0, seg * 0.22, 0);
        stick.rotateZ(tilt).rotateY(yaw).translate(cx, -0.2, cz);
        staticParts.push(prep(stick, col, { jitter: 0, rng }));
      }
      const hook = new THREE.TorusGeometry(0.18, 0.085, 5, 8, Math.PI);
      hook.translate(0.18, 1.25, 0);
      hook.rotateZ(tilt).rotateY(yaw).translate(cx, -0.2, cz);
      staticParts.push(prep(hook, '#e62e3d', { jitter: 0, rng }));
      this.winterObstacles.push({
        kind: 'candy_cane',
        x: cx,
        z: cz,
        radius: 0.24,
        topY: 1.35,
        climbable: false,
        tall: false,
      });
    }

    // --- wrapped gift boxes along perimeter ---
    const giftColors = ['#d92b3a', '#1f7a42', '#2b7de9', '#9b4dca'];
    for (let i = 0; i < 8; i++) {
      const side = i % 4;
      const gx = side < 2 ? (rng() - 0.5) * 19 : (side === 2 ? -12.1 : 12.1);
      const gz = side >= 2 ? (rng() - 0.5) * 12 : (side === 0 ? -8.2 : 8.2);
      const w = 0.5 + rng() * 0.35;
      const h = 0.42 + rng() * 0.3;
      const yaw = rng() * Math.PI;
      const box = new THREE.BoxGeometry(w, h, w).rotateY(yaw).translate(gx, -0.35 + h / 2, gz);
      staticParts.push(prep(box, giftColors[i % giftColors.length], { jitter: 0.04, rng }));
      const rib1 = new THREE.BoxGeometry(w + 0.03, h + 0.03, w * 0.2).rotateY(yaw).translate(gx, -0.35 + h / 2, gz);
      const rib2 = new THREE.BoxGeometry(w * 0.2, h + 0.03, w + 0.03).rotateY(yaw).translate(gx, -0.35 + h / 2, gz);
      staticParts.push(prep(rib1, '#ffd447', { jitter: 0, rng }));
      staticParts.push(prep(rib2, '#ffd447', { jitter: 0, rng }));
      this.winterObstacles.push({
        kind: 'gift_box',
        shape: 'obb',
        x: gx,
        z: gz,
        hx: w * 0.5,
        hz: w * 0.5,
        yaw,
        radius: w * 0.72,
        topY: -0.35 + h,
        climbable: false,
        tall: false,
      });
    }

    // --- holiday crumbs & peppermint bits on the blanket ---
    const holidayBits = ['#d92b3a', '#ffffff', '#2d8a4e', '#ffd447'];
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const d = 2.6 + rng() * 4.8;
      let x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d * 0.8;
      const r0 = Math.hypot(x, z);
      if (r0 < 2.95) {
        const scR = 2.95 / (r0 || 1);
        x *= scR;
        z *= scR;
      }
      if (rng() < 0.35) {
        const s = 0.08 + rng() * 0.08;
        const g = new THREE.CylinderGeometry(s, s, 0.05, 7);
        g.rotateY(rng() * 3).translate(x, 0.08, z);
        staticParts.push(prep(g, i % 2 === 0 ? '#e62e3d' : '#ffffff', { jitter: 0.02, rng }));
        if (s >= 0.12) {
          this.winterObstacles.push({
            kind: 'holiday_bit',
            x,
            z,
            radius: s * 0.85,
            topY: 0.105,
            climbable: true,
            tall: false,
          });
        }
      } else {
        const s = 0.06 + rng() * 0.1;
        const g = new THREE.DodecahedronGeometry(s, 0);
        g.rotateY(rng() * 3).translate(x, s * 0.6 + 0.06, z);
        staticParts.push(prep(g, '#b87635', { jitter: 0.05, rng }));
        if (s >= 0.12) {
          this.winterObstacles.push({
            kind: 'holiday_bit',
            x,
            z,
            radius: s * 0.85,
            topY: s * 1.6 + 0.06,
            climbable: true,
            tall: false,
          });
        }
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = rng() * Math.PI * 2, d = 2.3 + rng() * 3.6;
      const sp = new THREE.BoxGeometry(0.038, 0.035, 0.13).rotateY(rng() * 3).translate(Math.cos(a) * d, 0.08, Math.sin(a) * d * 0.8);
      staticParts.push(prep(sp, holidayBits[Math.floor(rng() * holidayBits.length)], { jitter: 0, rng }));
    }

    const staticMesh = new THREE.Mesh(merge(staticParts), lowPolyMaterial({ roughness: 0.85 }));
    staticMesh.castShadow = true;
    staticMesh.receiveShadow = true;
    wg.add(staticMesh);

    // --- twinkling fairy lights around the deck border ---
    const bulbGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const bulbPalette = ['#ff4444', '#ffd447', '#3be86b', '#5cd6ff'];
    this.fairyBulbs = [];
    const bulbCoords = [];
    for (let x = -10.5; x <= 10.5; x += 2.6) {
      bulbCoords.push([x, -7.15], [x, 7.15]);
    }
    for (let z = -5.2; z <= 5.2; z += 2.6) {
      bulbCoords.push([-11.0, z], [11.0, z]);
    }
    for (let i = 0; i < bulbCoords.length; i++) {
      const [bx, bz] = bulbCoords[i];
      const col = bulbPalette[i % bulbPalette.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.0,
        roughness: 0.3,
        flatShading: true,
      });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(bx, 0.08, bz);
      wg.add(bulb);
      this.fairyBulbs.push({ mat, phase: i * 0.85 });
      this.winterObstacles.push({
        kind: 'fairy_bulb',
        x: bx,
        z: bz,
        radius: 0.14,
        topY: 0.19,
        climbable: true,
        tall: false,
      });
    }

    this._winterAll = [...this.baseObstacles, ...this.winterObstacles];
    wg.visible = false;
    this.winterGroup = wg;
    this.group.add(wg);
  }

  setWinter(enabled) {
    const on = !!enabled;
    if (on && !this.winterGroup) {
      this._buildWinterProps();
    }
    this.winterMode = on;
    if (this.grassMesh) this.grassMesh.visible = !on;
    if (this.tuftsMesh) this.tuftsMesh.visible = !on;
    if (this.crumbsMesh) this.crumbsMesh.visible = !on;
    if (this.winterGroup) this.winterGroup.visible = on;
  }

  update(dt, time) {
    if (!this.winterMode) return;
    for (let i = 0; i < this.fairyBulbs.length; i++) {
      const fb = this.fairyBulbs[i];
      fb.mat.emissiveIntensity = 0.45 + 0.95 * (0.5 + 0.5 * Math.sin(time * 3.5 + fb.phase));
    }
  }

  getObstacles() {
    return this.winterMode ? (this._winterAll || this.baseObstacles) : this._normalAll;
  }

  getGroundHeight(x, z) {
    // Check rotated blanket footprint (mesh rotation.y = -0.05 -> world-to-local +0.05)
    const c = Math.cos(0.05);
    const s = Math.sin(0.05);
    const lx = x * c + z * s;
    const lz = -x * s + z * c;
    if (Math.abs(lx) <= BLANKET_W * 0.5 && Math.abs(lz) <= BLANKET_D * 0.5) {
      return 0.035;
    }

    const PLANK_HALF_X = 11.35;
    const PLANK_HALF_Z = 7.82;
    const RIM = 0.45;
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (ax <= PLANK_HALF_X && az <= PLANK_HALF_Z) {
      return -0.04;
    }
    if (ax <= PLANK_HALF_X + RIM && az <= PLANK_HALF_Z + RIM) {
      const dx = Math.max(0, ax - PLANK_HALF_X);
      const dz = Math.max(0, az - PLANK_HALF_Z);
      const dist = Math.hypot(dx, dz);
      if (dist < RIM) {
        const t = 1 - dist / RIM;
        const smooth = t * t * (3 - 2 * t);
        return -0.40 + 0.36 * smooth;
      }
    }
    return -0.40;
  }

  setBlanket(nameOrConfig, opts = {}) {
    const isObj = nameOrConfig && typeof nameOrConfig === 'object';
    if (!isObj && nameOrConfig === this.blanketName && !opts.force) {
      return;
    }
    const old = this.blanketMat.map;
    if (isObj) {
      const palette = {
        ...nameOrConfig,
        christmas: !!(opts.christmas ?? nameOrConfig.christmas),
      };
      this.blanketMat.map = makeBlanketTexture(palette);
      this.blanketMat.needsUpdate = true;
      if (old) old.dispose();
      this.blanketName = null;
      this.blanketPalette = palette;
    } else {
      const key = typeof nameOrConfig === 'string' ? nameOrConfig : 'beige';
      const preset = BLANKETS[key] || BLANKETS.beige;
      const isChristmas = opts.christmas ?? (key === 'christmas');
      this.blanketMat.map = makeBlanketTexture(isChristmas ? { ...preset, christmas: true } : key);
      this.blanketMat.needsUpdate = true;
      if (old) old.dispose();
      this.blanketName = key;
      this.blanketPalette = {
        ...preset,
        hue0: null,
        hue1: null,
        christmas: !!isChristmas,
        seed: null,
      };
    }
  }

  randomizeBlanket({ christmas = false } = {}) {
    const avoidHue = this.blanketPalette?.hue0 ?? null;
    const palette = generateComplementaryPastelPalette({ christmas, avoidHue });
    this.setBlanket(palette);
    return palette;
  }
}
