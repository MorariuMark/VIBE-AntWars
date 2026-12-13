import * as THREE from 'three';
import { prep, merge, ellipsoid, segment, chain, lowPolyMaterial } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Material for bugs with per-instance animation (aAnim) and effects (aFx: flash, freeze, burn/dark, poison) */
export function bugMaterial(params = {}) {
  const m = lowPolyMaterial({ roughness: 0.55, ...params });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart;
attribute float aW;
attribute vec2 aAnim;
attribute vec4 aFx;
varying vec4 vFx;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vFx = aFx;
{
  float ph = aAnim.x;
  float amp = aAnim.y;
  float ap = abs(aPart);
  if (ap > 0.5 && ap < 1.5) {
    transformed.x += sin(ph) * aPart * aW * amp * 0.15;
    transformed.y += max(0.0, cos(ph) * aPart) * aW * amp * 0.07;
  } else if (aPart > 1.5 && aPart < 2.5) {
    transformed.y += sin(ph * 2.0) * aW * amp * 0.32;
  } else if (aPart > 2.5) {
    transformed.y += sin(ph * 0.5 + position.z * 9.0) * aW * 0.05;
  }
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vFx;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), clamp(vFx.x, 0.0, 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.86, 1.0), clamp(vFx.y, 0.0, 1.0) * 0.7);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.65, 0.96, 0.18), clamp(vFx.w, 0.0, 1.0) * 0.55);
diffuseColor.rgb *= 1.0 - clamp(vFx.z, 0.0, 1.0) * 0.86;`);
  };
  return m;
}

function legGeo(hip, knee, foot, r, color, group) {
  const len = hip.distanceTo(knee) + knee.distanceTo(foot);
  const weight = (v) => Math.min(1, v.distanceTo(hip) / len);
  return chain([hip, knee, foot], r, r * 0.7, 4).map((g) => prep(g, color, { part: group, weight }));
}

function antennaGeo(points, r, color) {
  const base = points[0];
  let len = 0;
  for (let i = 1; i < points.length; i++) len += points[i].distanceTo(points[i - 1]);
  const weight = (v) => Math.min(1, v.distanceTo(base) / len);
  return chain(points, r, r * 0.7, 3).map((g) => prep(g, color, { part: 3, weight }));
}

/** Six legs for insect bodies. hips: x positions; spread & knee height customisable */
function sixLegs(parts, { hipXs, hipY = 0.16, hipZ = 0.05, kneeY = 0.28, kneeZ = 0.25, footZ = 0.42, reach = [0.14, 0.02, -0.16], footReach = [0.28, 0.03, -0.32], r = 0.022, color }) {
  for (let k = 0; k < 3; k++) {
    for (const s of [1, -1]) {
      const hx = hipXs[k];
      const hip = V(hx, hipY, hipZ * s);
      const knee = V(hx + reach[k], kneeY, kneeZ * s);
      const foot = V(hx + footReach[k], 0.0, footZ * s);
      const group = (k % 2 === 0 ? 1 : -1) * s;
      parts.push(...legGeo(hip, knee, foot, r, color, group));
    }
  }
}

function antModel({ body, head = body, gasterColor = body, stripe = null, leg = '#1d1a1a', headR = 1, gaster = 1, mand = 1, wings = false, crown = false, leaf = false, eye = '#0d0d0d' }) {
  const parts = [];
  const gx = -0.34 - (gaster - 1) * 0.22;
  const gColor = stripe
    ? (c) => new THREE.Color((c.x - gx) > -0.06 && (c.x - gx) < 0.08 ? stripe : gasterColor)
    : gasterColor;
  parts.push(prep(ellipsoid(0.27 * gaster, 0.2 * gaster, 0.21 * gaster).translate(gx, 0.2 + (gaster - 1) * 0.05, 0), gColor));
  parts.push(prep(ellipsoid(0.06, 0.06, 0.06, 0).translate(-0.07, 0.19, 0), body));
  parts.push(prep(ellipsoid(0.17, 0.1, 0.095).rotateZ(0.18).translate(0.05, 0.21, 0), body));
  const hx = 0.27 + (headR - 1) * 0.12;
  parts.push(prep(ellipsoid(0.13 * headR, 0.11 * headR, 0.125 * headR).translate(hx, 0.22, 0), head));
  // eyes
  for (const s of [1, -1]) {
    parts.push(prep(ellipsoid(0.035 * headR, 0.035 * headR, 0.035 * headR, 0).translate(hx + 0.05 * headR, 0.25, 0.1 * headR * s), eye, { jitter: 0 }));
  }
  // mandibles
  for (const s of [1, -1]) {
    const m0 = V(hx + 0.1 * headR, 0.18, 0.05 * s * headR);
    const m1 = V(hx + 0.1 * headR + 0.1 * mand, 0.16, 0.06 * s * headR);
    const m2 = V(hx + 0.1 * headR + 0.16 * mand, 0.15, 0.0);
    parts.push(...chain([m0, m1, m2], 0.026 * mand, 0.012, 3).map((g) => prep(g, leg)));
  }
  // antennae
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(hx + 0.04, 0.29, 0.05 * s), V(hx + 0.1, 0.42, 0.13 * s), V(hx + 0.28, 0.37, 0.22 * s)], 0.018, leg));
  }
  sixLegs(parts, { hipXs: [0.12, 0.05, -0.02], color: leg });
  if (leaf) {
    // held leaf shield angled back over thorax & gaster
    parts.push(prep(segment(V(hx + 0.18, 0.17, 0), V(0.08, 0.56, 0.02), 0.02, 0.015, 4), '#3e9630'));
    const blade = ellipsoid(0.44, 0.028, 0.28, 1).rotateZ(0.28).rotateX(0.18).translate(-0.08, 0.58, 0.03);
    parts.push(prep(blade, (c) => new THREE.Color(Math.abs(c.z - 0.03) < 0.03 ? '#3e9630' : '#54b842'), { jitter: 0.04 }));
  }
  if (wings) {
    for (const s of [1, -1]) {
      const w = ellipsoid(0.42, 0.015, 0.13, 1).rotateY(0.35 * s).translate(-0.3, 0.42, 0.16 * s);
      parts.push(prep(w, '#eef6ff', { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.35) * 0.25, jitter: 0.02 }));
    }
  }
  if (crown) {
    const cy = 0.22 + 0.11 * headR;
    parts.push(prep(new THREE.CylinderGeometry(0.09, 0.08, 0.05, 7).translate(hx, cy + 0.02, 0), '#ffcc33', { jitter: 0.08 }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(prep(new THREE.ConeGeometry(0.025, 0.08, 4).translate(hx + Math.cos(a) * 0.075, cy + 0.08, Math.sin(a) * 0.075), '#ffd84a'));
    }
    parts.push(prep(ellipsoid(0.022, 0.022, 0.022, 0).translate(hx + 0.085, cy + 0.03, 0), '#e2245a', { jitter: 0 }));
  }
  return merge(parts);
}

function beetleModel({ shell = '#2f8a5f', dark = '#1d4f37', hi = '#4fb886', horns = 0 } = {}) {
  const parts = [];
  const shellColor = (c) => {
    if (Math.abs(c.z) < 0.035 && c.y > 0.25) return new THREE.Color(dark);
    if (c.y > 0.33) return new THREE.Color(hi);
    return new THREE.Color(shell);
  };
  parts.push(prep(ellipsoid(0.42, 0.25, 0.31, 1).translate(-0.08, 0.16, 0), shellColor, { jitter: 0.06 }));
  parts.push(prep(ellipsoid(0.15, 0.13, 0.22, 1).translate(0.3, 0.17, 0), dark));
  parts.push(prep(ellipsoid(0.1, 0.08, 0.12, 1).translate(0.45, 0.14, 0), '#141a17'));
  for (const s of [1, -1]) {
    parts.push(...chain([V(0.52, 0.14, 0.05 * s), V(0.64, 0.17, 0.09 * s), V(0.72, 0.16, 0.02 * s)], 0.03, 0.014, 3).map((g) => prep(g, '#141a17')));
    parts.push(...antennaGeo([V(0.5, 0.18, 0.07 * s), V(0.6, 0.27, 0.16 * s), V(0.68, 0.25, 0.24 * s)], 0.016, '#141a17'));
  }
  if (horns === 1) {
    // stag pincers
    for (const s of [1, -1]) {
      parts.push(...chain([V(0.5, 0.16, 0.07 * s), V(0.74, 0.24, 0.14 * s), V(0.92, 0.28, 0.04 * s)], 0.04, 0.015, 4).map((g) => prep(g, '#c2b08a')));
    }
  } else if (horns === 2) {
    // rhino horn
    parts.push(...chain([V(0.45, 0.19, 0), V(0.7, 0.3, 0), V(0.88, 0.48, 0)], 0.065, 0.02, 5).map((g) => prep(g, '#d9c6a3')));
  }
  sixLegs(parts, { hipXs: [0.25, 0.08, -0.1], hipY: 0.1, hipZ: 0.18, kneeY: 0.18, kneeZ: 0.36, footZ: 0.48, r: 0.03, reach: [0.12, 0.0, -0.12], footReach: [0.24, 0.0, -0.26], color: '#141a17' });
  return merge(parts);
}

function spiderModel({ body = '#3a2a42', mark = '#e0283c', crown = false } = {}) {
  const parts = [];
  const abdColor = (c) => {
    const dx = c.x + 0.25, dz = c.z;
    if (c.y > 0.36 && Math.abs(dz) < 0.06 && Math.abs(dx) < 0.13) return new THREE.Color(mark);
    return new THREE.Color(body);
  };
  parts.push(prep(ellipsoid(0.28, 0.23, 0.25, 1).translate(-0.25, 0.26, 0), abdColor));
  parts.push(prep(ellipsoid(0.17, 0.11, 0.15, 1).translate(0.1, 0.22, 0), body));
  for (const [ex, ez] of [[0.25, 0.04], [0.25, -0.04], [0.23, 0.08], [0.23, -0.08]]) {
    parts.push(prep(ellipsoid(0.025, 0.025, 0.025, 0).translate(ex, 0.27, ez), '#ff3344', { jitter: 0 }));
  }
  for (const s of [1, -1]) parts.push(prep(segment(V(0.24, 0.2, 0.04 * s), V(0.3, 0.1, 0.03 * s), 0.025, 0.01, 3), '#1a1220'));
  const hips = [0.17, 0.12, 0.06, 0.0];
  const kneeX = [0.36, 0.17, -0.02, -0.2];
  const footX = [0.6, 0.25, -0.12, -0.45];
  for (let k = 0; k < 4; k++) {
    for (const s of [1, -1]) {
      const hip = V(hips[k], 0.22, 0.08 * s);
      const knee = V(kneeX[k], 0.48, 0.36 * s);
      const foot = V(footX[k], 0.0, 0.62 * s);
      const group = (k % 2 === 0 ? 1 : -1) * s;
      parts.push(...legGeo(hip, knee, foot, 0.025, '#2a1d30', group));
    }
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.08, 0.14, 5).translate(0.1, 0.39, 0), '#ffd84a'));
  }
  return merge(parts);
}

function waspModel({ bandA = '#f6c425', bandB = '#1f1a14', crown = false } = {}) {
  const parts = [];
  const abdColor = (c) => {
    const t = (c.x + 0.62) / 0.5;
    const band = Math.floor(t * 4.0);
    return new THREE.Color(band % 2 === 0 ? bandA : bandB);
  };
  parts.push(prep(ellipsoid(0.27, 0.16, 0.16, 1).rotateZ(0.12).translate(-0.33, 0.3, 0), abdColor, { jitter: 0.03 }));
  parts.push(prep(new THREE.ConeGeometry(0.03, 0.12, 4).rotateZ(Math.PI / 2 + 0.2).translate(-0.63, 0.25, 0), bandB));
  parts.push(prep(ellipsoid(0.04, 0.04, 0.04, 0).translate(-0.05, 0.33, 0), bandB));
  parts.push(prep(ellipsoid(0.15, 0.12, 0.11, 1).translate(0.07, 0.35, 0), (c) => new THREE.Color(c.y > 0.43 ? bandB : bandA)));
  parts.push(prep(ellipsoid(0.11, 0.11, 0.12, 1).translate(0.26, 0.35, 0), bandA));
  for (const s of [1, -1]) {
    parts.push(prep(ellipsoid(0.05, 0.06, 0.04, 0).translate(0.3, 0.38, 0.08 * s), '#1a140e', { jitter: 0 }));
    parts.push(...antennaGeo([V(0.33, 0.43, 0.04 * s), V(0.4, 0.55, 0.1 * s), V(0.5, 0.52, 0.16 * s)], 0.015, bandB));
    const w = ellipsoid(0.36, 0.012, 0.12, 1).rotateY(-0.5 * s).translate(-0.1, 0.48, 0.24 * s);
    parts.push(prep(w, '#e6f4ff', { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.4), jitter: 0.02 }));
  }
  for (let k = 0; k < 3; k++) {
    for (const s of [1, -1]) {
      const hx = 0.12 - k * 0.07;
      const hip = V(hx, 0.28, 0.05 * s);
      parts.push(...legGeo(hip, V(hx + 0.05, 0.2, 0.17 * s), V(hx - 0.05, 0.07, 0.22 * s), 0.018, '#2a2216', (k % 2 === 0 ? 1 : -1) * s));
    }
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.07, 0.12, 5).translate(0.26, 0.52, 0), '#ffd84a'));
  }
  return merge(parts);
}

function roachModel({ shell = '#8a4a22', dark = '#6b3518', crown = false } = {}) {
  const parts = [];
  const bodyCol = (c) => {
    if (Math.abs(c.z) < 0.03 && c.y > 0.2) return new THREE.Color('#3e1f0c');
    return new THREE.Color(c.y > 0.22 ? shell : dark);
  };
  parts.push(prep(ellipsoid(0.46, 0.12, 0.23, 1).translate(-0.12, 0.15, 0), bodyCol, { jitter: 0.05 }));
  parts.push(prep(ellipsoid(0.16, 0.08, 0.21, 1).translate(0.3, 0.16, 0), (c) => new THREE.Color(Math.abs(c.z) < 0.09 && c.y > 0.2 ? '#4a2410' : '#b97a42')));
  parts.push(prep(ellipsoid(0.08, 0.07, 0.1, 1).translate(0.44, 0.13, 0), '#3b1d0b'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.5, 0.15, 0.04 * s), V(0.66, 0.24, 0.18 * s), V(0.88, 0.22, 0.34 * s), V(1.05, 0.15, 0.45 * s)], 0.012, '#3b1d0b'));
    parts.push(prep(segment(V(-0.55, 0.14, 0.05 * s), V(-0.72, 0.12, 0.1 * s), 0.02, 0.008, 3), '#4a2410'));
  }
  sixLegs(parts, { hipXs: [0.24, 0.05, -0.12], hipY: 0.1, hipZ: 0.12, kneeY: 0.24, kneeZ: 0.38, footZ: 0.55, r: 0.024, reach: [0.18, 0.0, -0.2], footReach: [0.36, 0.02, -0.5], color: '#4a2410' });
  if (crown) {
    parts.push(prep(new THREE.CylinderGeometry(0.09, 0.08, 0.06, 6).translate(0.3, 0.27, 0), '#ffd84a'));
  }
  return merge(parts);
}

function hopperModel({ body = '#67b538', accent = '#478522', crown = false } = {}) {
  const parts = [];
  parts.push(prep(ellipsoid(0.42, 0.14, 0.14, 1).rotateZ(-0.08).translate(-0.14, 0.25, 0), body));
  parts.push(prep(ellipsoid(0.17, 0.14, 0.13, 1).translate(0.24, 0.31, 0), accent));
  parts.push(prep(ellipsoid(0.11, 0.13, 0.12, 1).translate(0.42, 0.33, 0), body));
  for (const s of [1, -1]) {
    parts.push(prep(ellipsoid(0.045, 0.05, 0.035, 0).translate(0.47, 0.37, 0.08 * s), '#1a2b10', { jitter: 0 }));
    parts.push(...antennaGeo([V(0.49, 0.4, 0.04 * s), V(0.62, 0.54, 0.12 * s)], 0.015, accent));
    // folded front legs
    parts.push(...legGeo(V(0.24, 0.22, 0.08 * s), V(0.32, 0.14, 0.22 * s), V(0.38, 0, 0.28 * s), 0.02, accent, s));
    parts.push(...legGeo(V(0.1, 0.22, 0.08 * s), V(0.12, 0.15, 0.25 * s), V(0.14, 0, 0.3 * s), 0.02, accent, -s));
    // big jumping hind legs
    parts.push(...legGeo(V(-0.15, 0.22, 0.1 * s), V(-0.36, 0.62, 0.28 * s), V(-0.56, 0, 0.3 * s), 0.036, accent, s));
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.07, 0.14, 5).translate(0.42, 0.52, 0), '#ffd84a'));
  }
  return merge(parts);
}

function pillbugModel() {
  const parts = [];
  const segCol = (c) => new THREE.Color(Math.sin(c.x * 26) > 0 ? '#68768c' : '#4a5566');
  parts.push(prep(ellipsoid(0.44, 0.28, 0.32, 1).translate(0, 0.16, 0), segCol, { jitter: 0.05 }));
  parts.push(prep(ellipsoid(0.14, 0.14, 0.2, 1).translate(0.4, 0.12, 0), '#3b4452'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.5, 0.14, 0.06 * s), V(0.62, 0.18, 0.14 * s)], 0.015, '#2b323d'));
  }
  sixLegs(parts, { hipXs: [0.22, 0.0, -0.22], hipY: 0.08, hipZ: 0.18, kneeY: 0.12, kneeZ: 0.32, footZ: 0.38, r: 0.022, reach: [0.06, 0, -0.06], footReach: [0.1, 0, -0.1], color: '#2b323d' });
  return merge(parts);
}

function stinkbugModel() {
  const parts = [];
  const shield = (c) => new THREE.Color(c.y > 0.22 ? '#78993a' : '#536b27');
  parts.push(prep(new THREE.CylinderGeometry(0.36, 0.28, 0.16, 6).scale(1.1, 1, 0.92).translate(-0.04, 0.18, 0), shield, { jitter: 0.05 }));
  parts.push(prep(ellipsoid(0.14, 0.1, 0.13, 1).translate(0.34, 0.18, 0), '#4a6122'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.44, 0.2, 0.04 * s), V(0.6, 0.28, 0.14 * s)], 0.015, '#2f3d16'));
  }
  sixLegs(parts, { hipXs: [0.2, 0.0, -0.2], hipY: 0.13, hipZ: 0.18, kneeY: 0.2, kneeZ: 0.36, footZ: 0.48, r: 0.024, reach: [0.12, 0, -0.14], footReach: [0.22, 0, -0.26], color: '#394a1c' });
  return merge(parts);
}

function centipedeModel({ body = '#9e331f', hi = '#d45a31', leg = '#f0a637', crown = false } = {}) {
  const parts = [];
  const nSeg = 6;
  for (let i = 0; i < nSeg; i++) {
    const x = 0.36 - i * 0.18;
    const w = 0.13 - i * 0.008;
    parts.push(prep(ellipsoid(0.12, 0.1, w, 1).translate(x, 0.14, 0), i % 2 === 0 ? body : hi));
    for (const s of [1, -1]) {
      const hip = V(x, 0.12, 0.09 * s);
      const knee = V(x - 0.02, 0.2, 0.26 * s);
      const foot = V(x - 0.05, 0, 0.38 * s);
      parts.push(...legGeo(hip, knee, foot, 0.018, leg, (i % 2 === 0 ? 1 : -1) * s));
    }
  }
  // head + antennae + tail pincers
  parts.push(prep(ellipsoid(0.13, 0.11, 0.14, 1).translate(0.5, 0.15, 0), '#6b1c0e'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.58, 0.18, 0.05 * s), V(0.75, 0.26, 0.16 * s)], 0.016, leg));
    parts.push(prep(segment(V(-0.6, 0.14, 0.04 * s), V(-0.78, 0.16, 0.11 * s), 0.02, 0.008, 3), '#6b1c0e'));
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.08, 0.15, 5).translate(0.5, 0.32, 0), '#ffd84a'));
  }
  return merge(parts);
}

function mantisModel({ body = '#67b83c', dark = '#458524', crown = false } = {}) {
  const parts = [];
  parts.push(prep(ellipsoid(0.32, 0.13, 0.15, 1).rotateZ(-0.1).translate(-0.22, 0.24, 0), body));
  parts.push(prep(segment(V(0.02, 0.24, 0), V(0.32, 0.48, 0), 0.06, 0.055, 5), dark));
  // triangular head
  parts.push(prep(new THREE.ConeGeometry(0.13, 0.16, 4).rotateZ(-Math.PI / 2).translate(0.38, 0.52, 0), body));
  for (const s of [1, -1]) {
    parts.push(prep(ellipsoid(0.045, 0.045, 0.045, 0).translate(0.41, 0.54, 0.1 * s), '#1a2e10', { jitter: 0 }));
    parts.push(...antennaGeo([V(0.42, 0.56, 0.04 * s), V(0.56, 0.68, 0.12 * s)], 0.012, dark));
    // raptorial forelegs (blades)
    parts.push(...chain([V(0.26, 0.44, 0.06 * s), V(0.44, 0.34, 0.15 * s), V(0.3, 0.18, 0.13 * s)], 0.032, 0.016, 4).map((g) => prep(g, body)));
    // walking legs
    parts.push(...legGeo(V(0.06, 0.2, 0.07 * s), V(0.08, 0.22, 0.32 * s), V(0.08, 0, 0.46 * s), 0.02, dark, s));
    parts.push(...legGeo(V(-0.1, 0.2, 0.07 * s), V(-0.2, 0.24, 0.34 * s), V(-0.28, 0, 0.48 * s), 0.02, dark, -s));
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.075, 0.14, 5).translate(0.38, 0.68, 0), '#ffd84a'));
  }
  return merge(parts);
}

function scorpionModel({ body = '#6e3b1c', claw = '#8f4f24', stinger = '#c73222', crown = false } = {}) {
  const parts = [];
  parts.push(prep(ellipsoid(0.34, 0.13, 0.22, 1).translate(0.0, 0.16, 0), body));
  parts.push(prep(ellipsoid(0.14, 0.11, 0.16, 1).translate(0.32, 0.15, 0), claw));
  // segmented curled tail over the back
  const tailPts = [V(-0.28, 0.18, 0), V(-0.46, 0.3, 0), V(-0.44, 0.5, 0), V(-0.26, 0.64, 0), V(-0.08, 0.58, 0)];
  parts.push(...chain(tailPts, 0.07, 0.04, 5).map((g) => prep(g, body)));
  parts.push(prep(new THREE.ConeGeometry(0.045, 0.14, 4).rotateZ(-1.3).translate(0.0, 0.54, 0), stinger));
  // big front pincers
  for (const s of [1, -1]) {
    parts.push(...chain([V(0.36, 0.14, 0.1 * s), V(0.54, 0.18, 0.28 * s), V(0.7, 0.18, 0.18 * s)], 0.045, 0.055, 5).map((g) => prep(g, claw)));
    parts.push(prep(ellipsoid(0.09, 0.055, 0.065, 0).translate(0.76, 0.18, 0.16 * s), stinger));
  }
  // 8 walking legs
  for (let k = 0; k < 4; k++) {
    const hx = 0.2 - k * 0.12;
    for (const s of [1, -1]) {
      parts.push(...legGeo(V(hx, 0.13, 0.14 * s), V(hx, 0.2, 0.34 * s), V(hx - 0.04, 0, 0.46 * s), 0.022, body, (k % 2 === 0 ? 1 : -1) * s));
    }
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.08, 0.15, 5).translate(0.32, 0.34, 0), '#ffd84a'));
  }
  return merge(parts);
}

function termiteModel() {
  const parts = [];
  parts.push(prep(ellipsoid(0.3, 0.17, 0.19, 1).translate(-0.25, 0.18, 0), '#e8cfa6'));
  parts.push(prep(ellipsoid(0.14, 0.11, 0.11, 1).translate(0.08, 0.18, 0), '#d4b281'));
  parts.push(prep(ellipsoid(0.15, 0.13, 0.14, 1).translate(0.29, 0.2, 0), '#9c5227'));
  for (const s of [1, -1]) {
    parts.push(...chain([V(0.39, 0.18, 0.05 * s), V(0.52, 0.17, 0.06 * s), V(0.58, 0.16, 0)], 0.028, 0.012, 3).map((g) => prep(g, '#59280e')));
    parts.push(...antennaGeo([V(0.36, 0.26, 0.05 * s), V(0.46, 0.36, 0.13 * s)], 0.014, '#8f5932'));
  }
  sixLegs(parts, { hipXs: [0.14, 0.05, -0.04], color: '#b58d5e' });
  return merge(parts);
}

function dragonflyModel() {
  const parts = [];
  parts.push(prep(ellipsoid(0.46, 0.065, 0.065, 1).translate(-0.34, 0.32, 0), '#1f7a96'));
  parts.push(prep(ellipsoid(0.16, 0.13, 0.12, 1).translate(0.14, 0.34, 0), '#28a3bd'));
  parts.push(prep(ellipsoid(0.11, 0.11, 0.13, 1).translate(0.32, 0.35, 0), '#1c6d85'));
  for (const s of [1, -1]) {
    parts.push(prep(ellipsoid(0.06, 0.07, 0.05, 0).translate(0.36, 0.38, 0.08 * s), '#0d2630', { jitter: 0 }));
    for (const [wx, rot] of [[0.14, -0.15], [0.02, 0.18]]) {
      const w = ellipsoid(0.1, 0.01, 0.45, 1).rotateY(rot * s).translate(wx, 0.45, 0.42 * s);
      parts.push(prep(w, '#d9f5ff', { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.55), jitter: 0.02 }));
    }
    parts.push(...legGeo(V(0.14, 0.26, 0.05 * s), V(0.18, 0.16, 0.16 * s), V(0.1, 0.06, 0.2 * s), 0.016, '#143c4a', s));
  }
  return merge(parts);
}

function fireflyModel() {
  const parts = [];
  parts.push(prep(ellipsoid(0.28, 0.14, 0.15, 1).translate(-0.24, 0.3, 0), (c) => new THREE.Color(c.x < -0.2 ? '#d9ff3b' : '#2e2b27'), { jitter: 0.03 }));
  parts.push(prep(ellipsoid(0.14, 0.11, 0.12, 1).translate(0.08, 0.34, 0), '#3d2a20'));
  parts.push(prep(ellipsoid(0.09, 0.09, 0.1, 1).translate(0.24, 0.34, 0), '#241a14'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.29, 0.4, 0.04 * s), V(0.39, 0.5, 0.12 * s)], 0.014, '#1a1410'));
    const w = ellipsoid(0.32, 0.012, 0.11, 1).rotateY(-0.45 * s).translate(-0.08, 0.46, 0.22 * s);
    parts.push(prep(w, '#f0ffd9', { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.35), jitter: 0.02 }));
    parts.push(...legGeo(V(0.08, 0.26, 0.05 * s), V(0.12, 0.16, 0.15 * s), V(0.04, 0.06, 0.18 * s), 0.016, '#241a14', s));
  }
  return merge(parts);
}

function bumblebeeModel() {
  const parts = [];
  const abdColor = (c) => new THREE.Color(Math.floor(((c.x + 0.58) / 0.48) * 3) % 2 === 0 ? '#f5b81d' : '#1f1a14');
  parts.push(prep(ellipsoid(0.29, 0.24, 0.24, 1).translate(-0.28, 0.32, 0), abdColor, { jitter: 0.05 }));
  parts.push(prep(ellipsoid(0.18, 0.17, 0.18, 1).translate(0.08, 0.34, 0), '#292218'));
  parts.push(prep(ellipsoid(0.11, 0.11, 0.12, 1).translate(0.28, 0.34, 0), '#1f1a14'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.34, 0.41, 0.04 * s), V(0.44, 0.51, 0.11 * s)], 0.015, '#1f1a14'));
    const w = ellipsoid(0.28, 0.012, 0.12, 1).rotateY(-0.45 * s).translate(-0.04, 0.5, 0.22 * s);
    parts.push(prep(w, '#eef6ff', { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.35), jitter: 0.02 }));
    parts.push(...legGeo(V(0.08, 0.24, 0.06 * s), V(0.12, 0.16, 0.18 * s), V(0.05, 0.05, 0.22 * s), 0.02, '#1f1a14', s));
  }
  return merge(parts);
}

function mothModel({ body = '#9eb8cc', wing = '#c7e2f5', crown = false } = {}) {
  const parts = [];
  parts.push(prep(ellipsoid(0.32, 0.14, 0.15, 1).translate(-0.12, 0.32, 0), body));
  parts.push(prep(ellipsoid(0.12, 0.12, 0.13, 1).translate(0.24, 0.34, 0), '#dcebf7'));
  for (const s of [1, -1]) {
    parts.push(...antennaGeo([V(0.3, 0.42, 0.05 * s), V(0.42, 0.56, 0.18 * s)], 0.022, '#dcebf7'));
    const w1 = ellipsoid(0.26, 0.014, 0.34, 1).rotateY(-0.25 * s).translate(0.0, 0.46, 0.38 * s);
    const w2 = ellipsoid(0.18, 0.014, 0.22, 1).rotateY(0.25 * s).translate(-0.24, 0.44, 0.28 * s);
    parts.push(prep(w1, wing, { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.45), jitter: 0.03 }));
    parts.push(prep(w2, body, { part: 2, weight: (v) => Math.min(1, Math.abs(v.z) / 0.4), jitter: 0.03 }));
  }
  if (crown) {
    parts.push(prep(new THREE.ConeGeometry(0.08, 0.15, 5).translate(0.24, 0.52, 0), '#ffd84a'));
  }
  return merge(parts);
}

let _cache = null;
export function getBugGeometries() {
  if (_cache) return _cache;
  _cache = {
    ant: antModel({ body: '#2a2a30', head: '#232328', leg: '#1b1b1f' }),
    fire: antModel({ body: '#b8452a', head: '#9a3520', leg: '#6e2414', eye: '#140806' }),
    sugar: antModel({ body: '#9e5b1e', head: '#874914', gasterColor: '#f5b83d', leg: '#5c330d', gaster: 1.25 }),
    soldier: antModel({ body: '#26221f', head: '#3a2b22', leg: '#191512', headR: 1.45, mand: 1.6 }),
    leafcutter: antModel({ body: '#8a3e24', head: '#73311a', leg: '#4d2011', mand: 1.3, leaf: true }),
    leafcutter_bare: antModel({ body: '#8a3e24', head: '#73311a', leg: '#4d2011', mand: 1.3, leaf: false }),
    beetle: beetleModel(),
    honeypot: antModel({ body: '#5c3114', head: '#47250e', gasterColor: '#ffbe2e', leg: '#331a08', gaster: 1.75 }),
    army: antModel({ body: '#3b1214', head: '#7d1c1c', stripe: '#a62626', leg: '#24090a', mand: 1.45 }),
    spider: spiderModel(),
    acid: antModel({ body: '#222b20', head: '#1a2218', gasterColor: '#76e835', leg: '#141a12', gaster: 1.2, eye: '#9eff4a' }),
    wasp: waspModel(),
    carpenter: antModel({ body: '#421d12', head: '#2b120a', leg: '#1c0b06', headR: 1.35, gaster: 1.2, mand: 1.5 }),
    roach: roachModel(),
    hopper: hopperModel(),
    pillbug: pillbugModel(),
    stinkbug: stinkbugModel(),
    centipede: centipedeModel(),
    hornet: waspModel({ bandA: '#f2871d', bandB: '#2b1307' }),
    termite: termiteModel(),
    mantis: mantisModel(),
    scorpion: scorpionModel(),
    dragonfly: dragonflyModel(),
    firefly: fireflyModel(),
    bumblebee: bumblebeeModel(),
    // Bosses
    boss_captain: antModel({ body: '#4a1b12', head: '#6e2316', leg: '#240c07', headR: 1.45, mand: 1.7, crown: true }),
    boss_stag: beetleModel({ shell: '#2d5742', dark: '#172e22', hi: '#4e8a6b', horns: 1 }),
    queen: antModel({ body: '#8f3420', head: '#5e1f12', leg: '#3d150c', gaster: 1.55, headR: 1.15, wings: true, crown: true }),
    boss_widow: spiderModel({ body: '#281330', mark: '#ff245b', crown: true }),
    boss_acid: antModel({ body: '#1f2e18', head: '#14210f', gasterColor: '#7cff2b', leg: '#111a0d', gaster: 1.6, crown: true, eye: '#b5ff4d' }),
    boss_wasp: waspModel({ bandA: '#ffd22b', bandB: '#1c150f', crown: true }),
    boss_rhino: beetleModel({ shell: '#3c3152', dark: '#211b2e', hi: '#604e85', horns: 2 }),
    boss_roach: roachModel({ shell: '#6b3216', dark: '#471e0a', crown: true }),
    boss_firelord: antModel({ body: '#cc3512', head: '#8f1b06', gasterColor: '#ff7b1c', leg: '#4f0c03', mand: 1.6, crown: true }),
    boss_hopper: hopperModel({ body: '#4e8c26', accent: '#2f5914', crown: true }),
    boss_centipede: centipedeModel({ body: '#751810', hi: '#b83223', leg: '#ffaa33', crown: true }),
    boss_hornet: waspModel({ bandA: '#ff6e14', bandB: '#1f0b05', crown: true }),
    boss_overlord: antModel({ body: '#420d26', head: '#6b163e', gasterColor: '#8c1d52', stripe: '#ff3b7f', leg: '#240614', gaster: 1.65, headR: 1.3, mand: 1.75, wings: true, crown: true }),
    boss_mantis: mantisModel({ body: '#4c992c', dark: '#2c6116', crown: true }),
    boss_scorpion: scorpionModel({ body: '#5c2a0f', claw: '#853c14', stinger: '#ff2b2b', crown: true }),
    boss_moth: mothModel({ body: '#7896b0', wing: '#d4edff', crown: true }),
    boss_goliath: beetleModel({ shell: '#472430', dark: '#261017', hi: '#783b50', horns: 2 }),
    boss_emperor: antModel({ body: '#59082b', head: '#8c0f45', gasterColor: '#b31458', stripe: '#ffd84a', leg: '#2e0416', gaster: 1.75, headR: 1.4, mand: 1.85, wings: true, crown: true }),
  };
  return _cache;
}

let _mats = null;
export function getBugMaterials() {
  if (_mats) return _mats;
  _mats = {
    ant: bugMaterial({ roughness: 0.45 }),
    fire: bugMaterial({ roughness: 0.5 }),
    sugar: bugMaterial({ roughness: 0.4 }),
    soldier: bugMaterial({ roughness: 0.45 }),
    leafcutter: bugMaterial({ roughness: 0.55 }),
    leafcutter_bare: bugMaterial({ roughness: 0.55 }),
    beetle: bugMaterial({ roughness: 0.25, metalness: 0.35 }),
    honeypot: bugMaterial({ roughness: 0.25 }),
    army: bugMaterial({ roughness: 0.42 }),
    spider: bugMaterial({ roughness: 0.7 }),
    acid: bugMaterial({ roughness: 0.35 }),
    wasp: bugMaterial({ roughness: 0.5 }),
    carpenter: bugMaterial({ roughness: 0.48 }),
    roach: bugMaterial({ roughness: 0.3, metalness: 0.1 }),
    hopper: bugMaterial({ roughness: 0.55 }),
    pillbug: bugMaterial({ roughness: 0.35, metalness: 0.2 }),
    stinkbug: bugMaterial({ roughness: 0.5 }),
    centipede: bugMaterial({ roughness: 0.4 }),
    hornet: bugMaterial({ roughness: 0.42 }),
    termite: bugMaterial({ roughness: 0.55 }),
    mantis: bugMaterial({ roughness: 0.48 }),
    scorpion: bugMaterial({ roughness: 0.32, metalness: 0.2 }),
    dragonfly: bugMaterial({ roughness: 0.28, metalness: 0.3 }),
    firefly: bugMaterial({ roughness: 0.35 }),
    bumblebee: bugMaterial({ roughness: 0.65 }),
    boss_captain: bugMaterial({ roughness: 0.4 }),
    boss_stag: bugMaterial({ roughness: 0.25, metalness: 0.4 }),
    queen: bugMaterial({ roughness: 0.4 }),
    boss_widow: bugMaterial({ roughness: 0.6 }),
    boss_acid: bugMaterial({ roughness: 0.3 }),
    boss_wasp: bugMaterial({ roughness: 0.45 }),
    boss_rhino: bugMaterial({ roughness: 0.22, metalness: 0.45 }),
    boss_roach: bugMaterial({ roughness: 0.28, metalness: 0.15 }),
    boss_firelord: bugMaterial({ roughness: 0.35 }),
    boss_hopper: bugMaterial({ roughness: 0.45 }),
    boss_centipede: bugMaterial({ roughness: 0.35 }),
    boss_hornet: bugMaterial({ roughness: 0.38 }),
    boss_overlord: bugMaterial({ roughness: 0.3, metalness: 0.2 }),
    boss_mantis: bugMaterial({ roughness: 0.4 }),
    boss_scorpion: bugMaterial({ roughness: 0.28, metalness: 0.28 }),
    boss_moth: bugMaterial({ roughness: 0.5 }),
    boss_goliath: bugMaterial({ roughness: 0.2, metalness: 0.5 }),
    boss_emperor: bugMaterial({ roughness: 0.28, metalness: 0.25 }),
  };
  return _mats;
}
