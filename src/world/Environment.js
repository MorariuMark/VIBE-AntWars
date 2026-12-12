import * as THREE from 'three';
import { prep, merge, lowPolyMaterial, seeded, jitterVertices } from '../models/geo.js';

export const BLANKET_W = 17.5;
export const BLANKET_D = 11.2;

const BLANKETS = {
  beige: { base: '#f7f0e2', stripe: '#e6d4b6', cross: '#d3bb98' },
  red: { base: '#fbf3ea', stripe: '#ec9c92', cross: '#d9574b' },
  blue: { base: '#f3f6fb', stripe: '#a9c4ea', cross: '#6f97d6' },
  green: { base: '#f5f7ec', stripe: '#bfdca4', cross: '#8cbf6c' },
};

function makeBlanketTexture(name) {
  const c = BLANKETS[name] || BLANKETS.beige;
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
  ctx.strokeStyle = 'rgba(120,90,60,0.25)';
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(14, 14, cv.width - 28, cv.height - 28);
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
      const x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d * 0.8;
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
      } else {
        const s = 0.06 + rng() * 0.12;
        const g = new THREE.DodecahedronGeometry(s, 0);
        g.rotateY(rng() * 3).translate(x, s * 0.6 + 0.06, z);
        crumbParts.push(prep(g, new THREE.Color().setHSL(0.11, 0.55, 0.62 + rng() * 0.15), { jitter: 0.06, rng }));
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
    this.group.add(crumbs);
  }

  setBlanket(name) {
    if (name === this.blanketName) return;
    const old = this.blanketMat.map;
    this.blanketMat.map = makeBlanketTexture(name);
    this.blanketMat.needsUpdate = true;
    old.dispose();
    this.blanketName = name;
  }
}
