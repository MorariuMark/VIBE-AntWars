import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _cent = new THREE.Vector3();

export function rand(a, b) { return a + Math.random() * (b - a); }
export function randi(a, b) { return Math.floor(rand(a, b + 1)); }

// Simple seeded random for deterministic decor
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Prepare a geometry for merging into a low-poly vertex coloured model.
 * - converts to non-indexed, removes uv
 * - colours every triangle with a flat colour (optionally per-face jitter or function of face centre)
 * - adds aPart (animation group) and aW (animation weight) attributes
 */
export function prep(geo, color, opts = {}) {
  const { part = 0, weight = null, jitter = 0.05, rng = Math.random } = opts;
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const ap = new Float32Array(n);
  const aw = new Float32Array(n);
  for (let i = 0; i < n; i += 3) {
    _a.fromBufferAttribute(pos, i);
    _b.fromBufferAttribute(pos, i + 1);
    _d.fromBufferAttribute(pos, i + 2);
    _cent.copy(_a).add(_b).add(_d).multiplyScalar(1 / 3);
    if (typeof color === 'function') _c.copy(color(_cent));
    else _c.set(color);
    if (jitter) {
      const j = 1 + (rng() * 2 - 1) * jitter;
      _c.r *= j; _c.g *= j; _c.b *= j;
    }
    for (let k = 0; k < 3; k++) {
      col[(i + k) * 3] = _c.r;
      col[(i + k) * 3 + 1] = _c.g;
      col[(i + k) * 3 + 2] = _c.b;
    }
  }
  for (let i = 0; i < n; i++) {
    ap[i] = part;
    if (weight) {
      _a.fromBufferAttribute(pos, i);
      aw[i] = weight(_a);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(ap, 1));
  g.setAttribute('aW', new THREE.BufferAttribute(aw, 1));
  return g;
}

export function merge(list) {
  const g = mergeGeometries(list, false);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

export function ellipsoid(rx, ry, rz, detail = 1) {
  return new THREE.IcosahedronGeometry(1, detail).scale(rx, ry, rz);
}

const _up = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
/** Cylinder between two points */
export function segment(a, b, r1, r2 = r1, sides = 5) {
  const pa = a instanceof THREE.Vector3 ? a : new THREE.Vector3(...a);
  const pb = b instanceof THREE.Vector3 ? b : new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(pb, pa);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, sides, 1);
  _q.setFromUnitVectors(_up, dir.normalize());
  g.applyQuaternion(_q);
  const mid = new THREE.Vector3().addVectors(pa, pb).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** Polyline of segments, returns array of geometries */
export function chain(points, r1, r2 = r1, sides = 4) {
  const out = [];
  const n = points.length - 1;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    out.push(segment(points[i], points[i + 1], r1 + (r2 - r1) * t0, r1 + (r2 - r1) * t1, sides));
  }
  return out;
}

/** Material with flat shading + vertex colours, and optional per-instance animation hooks */
export function lowPolyMaterial(params = {}) {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.75,
    metalness: 0.0,
    ...params,
  });
}

export function jitterVertices(geo, amount, rng = Math.random, filter = null) {
  const pos = geo.attributes.position;
  // jitter shared positions consistently by hashing coordinates
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (filter && !filter(x, y, z)) continue;
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let off = map.get(key);
    if (!off) {
      off = [(rng() * 2 - 1) * amount, (rng() * 2 - 1) * amount, (rng() * 2 - 1) * amount];
      map.set(key, off);
    }
    pos.setXYZ(i, x + off[0], y + off[1], z + off[2]);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
