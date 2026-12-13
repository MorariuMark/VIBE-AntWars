import * as THREE from 'three';
import { prep, merge, lowPolyMaterial, seeded } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SKIN_LIGHT = new THREE.Color('#f7c6a3');
const SKIN_MID = new THREE.Color('#eba982');
const SKIN_DARK = new THREE.Color('#bf7754');
const NAIL = '#fce2d8';
const CUTICLE = '#fff3ed';

/**
 * One pass of Catmull-Clark subdivision on a closed quad mesh whose vertices
 * store `{ p: THREE.Vector3, ao: number }` (interpolating `ao` crease shading cleanly).
 */
function subdivideCatmullClark(verts, quads) {
  const nV = verts.length;
  const nF = quads.length;

  // 1. Face points
  const facePts = quads.map(([a, b, c, d]) => {
    const p = new THREE.Vector3()
      .add(verts[a].p)
      .add(verts[b].p)
      .add(verts[c].p)
      .add(verts[d].p)
      .multiplyScalar(0.25);
    const ao = (verts[a].ao + verts[b].ao + verts[c].ao + verts[d].ao) * 0.25;
    return { p, ao };
  });

  // 2. Build edge & vertex adjacency
  const edgeMap = new Map();
  const vFaces = Array.from({ length: nV }, () => []);
  const vEdges = Array.from({ length: nV }, () => []);

  for (let fi = 0; fi < nF; fi++) {
    const q = quads[fi];
    for (let k = 0; k < 4; k++) {
      const a = q[k];
      const b = q[(k + 1) % 4];
      vFaces[a].push(fi);
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      let e = edgeMap.get(key);
      if (!e) {
        e = { a: Math.min(a, b), b: Math.max(a, b), faces: [], ptIdx: -1 };
        edgeMap.set(key, e);
        vEdges[a].push(e);
        vEdges[b].push(e);
      }
      e.faces.push(fi);
    }
  }

  // 3. New vertex list: [updated originals..., face points..., edge points...]
  const outVerts = new Array(nV + nF + edgeMap.size);

  // Face points
  for (let fi = 0; fi < nF; fi++) {
    outVerts[nV + fi] = facePts[fi];
  }

  // Edge points
  let ei = 0;
  for (const e of edgeMap.values()) {
    const p = new THREE.Vector3().add(verts[e.a].p).add(verts[e.b].p);
    let ao = verts[e.a].ao + verts[e.b].ao;
    for (const fi of e.faces) {
      p.add(facePts[fi].p);
      ao += facePts[fi].ao;
    }
    const denom = 2 + e.faces.length;
    p.multiplyScalar(1 / denom);
    ao /= denom;
    e.ptIdx = nV + nF + ei;
    outVerts[e.ptIdx] = { p, ao };
    ei++;
  }

  // Updated original vertices
  for (let vi = 0; vi < nV; vi++) {
    const orig = verts[vi];
    const adjF = vFaces[vi];
    const adjE = vEdges[vi];
    const n = adjF.length;
    if (n === 0 || adjE.length !== n) {
      outVerts[vi] = { p: orig.p.clone(), ao: orig.ao };
      continue;
    }
    const F = new THREE.Vector3();
    let aoF = 0;
    for (const fi of adjF) {
      F.add(facePts[fi].p);
      aoF += facePts[fi].ao;
    }
    F.multiplyScalar(1 / n);
    aoF /= n;

    const R = new THREE.Vector3();
    for (const e of adjE) {
      R.add(verts[e.a].p).add(verts[e.b].p).multiplyScalar(1);
    }
    R.multiplyScalar(0.5 / n);

    const newP = new THREE.Vector3()
      .addScaledVector(F, 1 / n)
      .addScaledVector(R, 2 / n)
      .addScaledVector(orig.p, (n - 3) / n);
    const newAo = aoF * 0.25 + orig.ao * 0.75;
    outVerts[vi] = { p: newP, ao: newAo };
  }

  // 4. Emit 4 child quads per parent quad, preserving CCW outward winding
  const outQuads = [];
  const edgePt = (a, b) => edgeMap.get(a < b ? `${a}_${b}` : `${b}_${a}`).ptIdx;
  for (let fi = 0; fi < nF; fi++) {
    const [a, b, c, d] = quads[fi];
    const fp = nV + fi;
    const ab = edgePt(a, b);
    const bc = edgePt(b, c);
    const cd = edgePt(c, d);
    const da = edgePt(d, a);
    outQuads.push([a, ab, fp, da]);
    outQuads.push([ab, b, bc, fp]);
    outQuads.push([fp, bc, c, cd]);
    outQuads.push([da, fp, cd, d]);
  }

  return { verts: outVerts, quads: outQuads };
}

/**
 * Convert subdivided quad mesh with per-vertex `ao` into a non-indexed flat-shaded
 * Three.js BufferGeometry compatible with `prep` / `merge`.
 */
function quadsToLowPolyGeometry(verts, quads, matrix, rng) {
  const count = quads.length * 6;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const ap = new Float32Array(count);
  const aw = new Float32Array(count);

  const tp = verts.map((v) => ({
    p: v.p.clone().applyMatrix4(matrix),
    ao: v.ao,
  }));

  const _ab = new THREE.Vector3();
  const _ac = new THREE.Vector3();
  const _nrm = new THREE.Vector3();
  const _c = new THREE.Color();

  let ptr = 0;
  const pushTri = (ia, ib, ic) => {
    const A = tp[ia], B = tp[ib], C = tp[ic];
    _ab.subVectors(B.p, A.p);
    _ac.subVectors(C.p, A.p);
    _nrm.crossVectors(_ab, _ac).normalize();

    const ao = (A.ao + B.ao + C.ao) / 3;
    const sky = THREE.MathUtils.clamp(_nrm.y * 0.55 + _nrm.z * 0.2 + 0.42, 0, 1);
    const shade = THREE.MathUtils.clamp(ao * (0.76 + sky * 0.28), 0, 1);

    if (shade > 0.58) {
      _c.copy(SKIN_MID).lerp(SKIN_LIGHT, (shade - 0.58) / 0.42);
    } else {
      _c.copy(SKIN_DARK).lerp(SKIN_MID, shade / 0.58);
    }
    const j = 1 + (rng() * 2 - 1) * 0.015;
    _c.r *= j; _c.g *= j; _c.b *= j;

    const pts = [A.p, B.p, C.p];
    for (let k = 0; k < 3; k++) {
      pos[ptr * 3] = pts[k].x;
      pos[ptr * 3 + 1] = pts[k].y;
      pos[ptr * 3 + 2] = pts[k].z;
      col[ptr * 3] = _c.r;
      col[ptr * 3 + 1] = _c.g;
      col[ptr * 3 + 2] = _c.b;
      ptr++;
    }
  };

  for (let qi = 0; qi < quads.length; qi++) {
    const [a, b, c, d] = quads[qi];
    if (qi % 2 === 0) {
      pushTri(a, b, c);
      pushTri(a, c, d);
    } else {
      pushTri(a, b, d);
      pushTri(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aPart', new THREE.BufferAttribute(ap, 1));
  geo.setAttribute('aW', new THREE.BufferAttribute(aw, 1));
  geo.computeVertexNormals();
  return geo;
}

function buildHandGeometry() {
  const rng = seeded(77);
  const verts = [];
  const quads = [];
  const addV = (x, y, z, ao = 0.94) => {
    verts.push({ p: V(x, y, z), ao });
    return verts.length - 1;
  };

  // Canonical hand space:
  // +Z = wrist -> fingertips | +Y = dorsal back of hand | +X = index/thumb (right) | -X = pinky (left)
  // Top row T0..T7 (x left->right), Bottom row B0..B7 (x left->right), 16-vert CCW ring [T0..T7, B7..B0]
  const xsBase = [-1.06, -0.66, -0.58, -0.10, -0.02, 0.50, 0.58, 1.12];
  const archZ = [1.80, 1.92, 1.96, 2.06, 2.08, 2.04, 2.00, 1.96];
  const topY = [0.24, 0.34, 0.37, 0.42, 0.43, 0.42, 0.40, 0.33];
  const botY = [-0.24, -0.27, -0.26, -0.32, -0.31, -0.33, -0.31, -0.28];

  const stations = [
    { z: -2.05, sx: 0.72, sy: 1.15, oy: 0.07, ao: 0.86 }, // rounded tapered end cap above wrist
    { z: -1.65, sx: 0.87, sy: 1.42, oy: 0.08, ao: 0.94 }, // short forearm just above wrist
    { z: -0.2, sx: 0.82, sy: 1.28, oy: 0.06, ao: 0.92 }, // wrist
    { z: 0.55, sx: 0.95, sy: 1.38, oy: 0.04, ao: 0.96 }, // heel of hand
    { z: 1.25, sx: 1.05, sy: 1.42, oy: 0.02, ao: 1.00 }, // broad dorsal palm
    { z: 1.98, sx: 1.04, sy: 1.26, oy: 0.00, ao: 1.02, useArch: true }, // knuckle ridge
  ];

  const rings = stations.map((st, si) => {
    const r = new Array(16);
    for (let k = 0; k < 8; k++) {
      const x = xsBase[k] * st.sx;
      const z = st.useArch ? archZ[k] : st.z;
      const isWeb = (k === 1 || k === 2 || k === 3 || k === 4 || k === 5 || k === 6) && si === stations.length - 1;
      const topCrease = (k === 1 || k === 3 || k === 5) && si === stations.length - 1 ? 0.80 : st.ao;
      const knuckleBump = si === stations.length - 1 && !isWeb ? 0.03 : 0;
      const yt = topY[k] * st.sy + st.oy + knuckleBump;
      const yb = botY[k] * st.sy + st.oy * 0.4;
      r[k] = addV(x, yt, z, topCrease);           // T_k
      r[15 - k] = addV(x, yb, z, st.ao * 0.85);   // B_k
    }
    return r;
  });

  // Connect palm & forearm rings (omit one quad at index side between r[3] and r[4] for thumb extrusion)
  let thumbSocket = null;
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < 16; j++) {
      const jn = (j + 1) % 16;
      if (i === 3 && j === 7) {
        // Right side edge T7(7)->B7(8) between heel r[3] and mid-palm r[4] becomes the Thumb socket
        thumbSocket = [r1[7], r0[7], r0[8], r1[8]];
        continue;
      }
      quads.push([r0[j], r1[j], r1[jn], r0[jn]]);
    }
  }

  // Close forearm back (-Z) across the 7 vertical strips
  const rBack = rings[0];
  for (let k = 0; k < 7; k++) {
    quads.push([rBack[k], rBack[k + 1], rBack[15 - (k + 1)], rBack[15 - k]]);
  }

  // Close the 3 narrow recessed inter-finger webs at the knuckle ring (+Z)
  const rKnuck = rings[rings.length - 1];
  for (const w of [1, 3, 5]) {
    const Ta = rKnuck[w], Tb = rKnuck[w + 1], Ba = rKnuck[15 - w], Bb = rKnuck[15 - (w + 1)];
    verts[Ta].p.z -= 0.06; verts[Tb].p.z -= 0.06;
    verts[Ba].p.z -= 0.04; verts[Bb].p.z -= 0.04;
    verts[Ta].ao = 0.68; verts[Tb].ao = 0.68;
    verts[Ba].ao = 0.66; verts[Bb].ao = 0.66;
    quads.push([Ta, Ba, Bb, Tb]);
  }

  // Helper to extrude a 4-sided articulated finger from a socket [TL, TR, BR, BL]
  const extrudeFinger = (socket, steps) => {
    let prev = socket;
    const builtRings = [socket];
    for (const s of steps) {
      const [TL, TR, BR, BL] = prev;
      const cx = (verts[TL].p.x + verts[TR].p.x + verts[BR].p.x + verts[BL].p.x) * 0.25 + (s.dx || 0);
      const cy = (verts[TL].p.y + verts[TR].p.y + verts[BR].p.y + verts[BL].p.y) * 0.25 + (s.dy || 0);
      const cz = (verts[TL].p.z + verts[TR].p.z + verts[BR].p.z + verts[BL].p.z) * 0.25 + (s.dz || 0);

      // Compute forward tangent & perpendicular frame for finger segment orientation
      const nx = s.nx ?? 0, ny = s.ny ?? 0, nz = s.nz ?? 1;
      const fwd = V(nx, ny, nz).normalize();
      const right = V(1, 0, 0).addScaledVector(fwd, -fwd.x).normalize();
      const up = new THREE.Vector3().crossVectors(fwd, right).normalize();

      const hw = s.w * 0.5;
      const hh = s.h * 0.5;
      const aoTop = s.aoTop ?? 0.98;
      const aoBot = s.aoBot ?? 0.82;
      const nTL = addV(cx - right.x * hw + up.x * hh, cy - right.y * hw + up.y * hh, cz - right.z * hw + up.z * hh, aoTop);
      const nTR = addV(cx + right.x * hw + up.x * hh, cy + right.y * hw + up.y * hh, cz + right.z * hw + up.z * hh, aoTop);
      const nBR = addV(cx + right.x * hw - up.x * hh, cy + right.y * hw - up.y * hh, cz + right.z * hw - up.z * hh, aoBot);
      const nBL = addV(cx - right.x * hw - up.x * hh, cy - right.y * hw - up.y * hh, cz - right.z * hw - up.z * hh, aoBot);
      const next = [nTL, nTR, nBR, nBL];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        quads.push([prev[k], next[k], next[kn], prev[kn]]);
      }
      prev = next;
      builtRings.push(next);
    }
    // Cap fingertip cleanly
    quads.push([prev[0], prev[3], prev[2], prev[1]]);
    return builtRings;
  };

  // 1. Extended Sturdy Pressing Index Finger (from [T6, T7, B7, B6])
  const indexSocket = [rKnuck[6], rKnuck[7], rKnuck[15 - 7], rKnuck[15 - 6]];
  const indexRings = extrudeFinger(indexSocket, [
    { dx: 0.00, dy: -0.05, dz: 0.38, w: 0.56, h: 0.52, nx: 0.01, ny: -0.10, nz: 1, aoTop: 1.00 }, // proximal shaft
    { dx: -0.01, dy: -0.05, dz: 0.38, w: 0.56, h: 0.52, nx: 0.00, ny: -0.14, nz: 1, aoTop: 1.03 }, // PIP knuckle swell
    { dx: -0.01, dy: -0.06, dz: 0.36, w: 0.52, h: 0.48, nx: 0.00, ny: -0.17, nz: 1, aoTop: 1.01 }, // middle shaft
    { dx: 0.00, dy: -0.05, dz: 0.30, w: 0.50, h: 0.46, nx: 0.00, ny: -0.20, nz: 1, aoTop: 1.02 }, // DIP joint
    { dx: 0.00, dy: -0.05, dz: 0.28, w: 0.46, h: 0.41, nx: 0.00, ny: -0.22, nz: 1, aoTop: 1.00 }, // nail bed
    { dx: 0.00, dy: -0.04, dz: 0.18, w: 0.28, h: 0.24, nx: 0.00, ny: -0.24, nz: 1, aoTop: 0.98 }, // rounded tip dome
  ]);

  // 2. Three Tightly Cupped Curled Fingers (Middle, Ring, Pinky) tucked into a compact fist
  const curledSteps = (scale, xDrift) => [
    { dx: xDrift * 0.2, dy: -0.20 * scale, dz: 0.34 * scale, w: 0.54 * scale, h: 0.50 * scale, nx: xDrift * 0.2, ny: -0.68, nz: 0.73, aoTop: 1.00, aoBot: 0.76 },
    { dx: xDrift * 0.2, dy: -0.34 * scale, dz: 0.20 * scale, w: 0.52 * scale, h: 0.46 * scale, nx: xDrift * 0.1, ny: -0.92, nz: 0.38, aoTop: 1.01, aoBot: 0.72 }, // compact PIP fold
    { dx: 0.0,          dy: -0.34 * scale, dz: -0.08 * scale, w: 0.46 * scale, h: 0.42 * scale, nx: 0.0,          ny: -0.88, nz: -0.48, aoTop: 0.88, aoBot: 0.66 },
    { dx: -xDrift * 0.1, dy: -0.16 * scale, dz: -0.28 * scale, w: 0.40 * scale, h: 0.36 * scale, nx: 0.0,         ny: -0.35, nz: -0.94, aoTop: 0.78, aoBot: 0.62 },
    { dx: 0.0,          dy: 0.02 * scale,  dz: -0.22 * scale, w: 0.28 * scale, h: 0.26 * scale, nx: 0.0,          ny: 0.08,  nz: -0.99, aoTop: 0.70, aoBot: 0.60 },
  ];

  // Middle finger ([T4, T5, B5, B4])
  extrudeFinger([rKnuck[4], rKnuck[5], rKnuck[15 - 5], rKnuck[15 - 4]], curledSteps(1.00, -0.04));
  // Ring finger ([T2, T3, B3, B2])
  extrudeFinger([rKnuck[2], rKnuck[3], rKnuck[15 - 3], rKnuck[15 - 2]], curledSteps(0.92, 0.00));
  // Pinky finger ([T0, T1, B1, B0])
  extrudeFinger([rKnuck[0], rKnuck[1], rKnuck[15 - 1], rKnuck[15 - 0]], curledSteps(0.76, 0.08));

  // 3. Tightly Tucked Thumb nestled softly along the inner-right side of palm & index base
  {
    let prev = thumbSocket;
    const tSteps = [
      { dx: 0.24, dy: -0.06, dz: 0.20, w: 0.56, h: 0.48, aoTop: 0.96, aoBot: 0.78 },
      { dx: 0.14, dy: -0.14, dz: 0.36, w: 0.48, h: 0.42, aoTop: 0.95, aoBot: 0.75 },
      { dx: -0.02, dy: -0.16, dz: 0.32, w: 0.38, h: 0.35, aoTop: 0.91, aoBot: 0.72 },
      { dx: -0.10, dy: -0.08, dz: 0.18, w: 0.24, h: 0.22, aoTop: 0.86, aoBot: 0.70 },
    ];
    for (let i = 0; i < tSteps.length; i++) {
      const s = tSteps[i];
      const [TL, TR, BR, BL] = prev;
      const cx = (verts[TL].p.x + verts[TR].p.x + verts[BR].p.x + verts[BL].p.x) * 0.25 + s.dx;
      const cy = (verts[TL].p.y + verts[TR].p.y + verts[BR].p.y + verts[BL].p.y) * 0.25 + s.dy;
      const cz = (verts[TL].p.z + verts[TR].p.z + verts[BR].p.z + verts[BL].p.z) * 0.25 + s.dz;
      const fwd = V(s.dx, s.dy, s.dz).normalize();
      const side = new THREE.Vector3().crossVectors(fwd, V(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(side, fwd).normalize();
      const hw = s.w * 0.5;
      const hh = s.h * 0.5;
      // Preserve thumbSocket orientation: [0: top-fwd, 1: top-back, 2: bot-back, 3: bot-fwd]
      const n0 = addV(cx + side.x * hw + up.x * hh, cy + side.y * hw + up.y * hh, cz + side.z * hw + up.z * hh, s.aoTop);
      const n1 = addV(cx - side.x * hw + up.x * hh, cy - side.y * hw + up.y * hh, cz - side.z * hw + up.z * hh, s.aoTop);
      const n2 = addV(cx - side.x * hw - up.x * hh, cy - side.y * hw - up.y * hh, cz - side.z * hw - up.z * hh, s.aoBot);
      const n3 = addV(cx + side.x * hw - up.x * hh, cy + side.y * hw - up.y * hh, cz + side.z * hw - up.z * hh, s.aoBot);
      const next = [n0, n1, n2, n3];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        quads.push([prev[k], next[k], next[kn], prev[kn]]);
      }
      prev = next;
    }
    quads.push([prev[0], prev[3], prev[2], prev[1]]);
  }

  // Subdivide the entire single-manifold hand cage cleanly (1 Catmull-Clark pass)
  const sub = subdivideCatmullClark(verts, quads);

  // Transform canonical hand into game orientation matching reference.jpg:
  // Forearm enters from top-left (-X, +Y, -Z), curled fingers visible on bottom-left, index presses down-right
  const mPitch = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(36));
  const mRoll = new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(14));
  const mYaw = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(35));
  const mScale = new THREE.Matrix4().makeScale(0.82, 0.82, 0.82);
  const handMat = new THREE.Matrix4().multiply(mYaw).multiply(mPitch).multiply(mRoll).multiply(mScale);

  // Locate bottom pad of index fingertip in canonical space before building offset
  const tipRing = indexRings[indexRings.length - 1];
  const tipPadLocal = new THREE.Vector3()
    .add(verts[tipRing[2]].p)
    .add(verts[tipRing[3]].p)
    .add(verts[indexRings[indexRings.length - 2][2]].p)
    .add(verts[indexRings[indexRings.length - 2][3]].p)
    .multiplyScalar(0.25)
    .applyMatrix4(handMat);
  const offsetMat = new THREE.Matrix4().makeTranslation(-tipPadLocal.x, -tipPadLocal.y + 0.04, -tipPadLocal.z);
  const finalMat = new THREE.Matrix4().multiplyMatrices(offsetMat, handMat);

  const parts = [];
  parts.push(quadsToLowPolyGeometry(sub.verts, sub.quads, finalMat, rng));

  // Build beveled low-poly fingernail + cuticle in canonical index space, then apply exact finalMat
  const bedRing = indexRings[indexRings.length - 2];
  const dipRing = indexRings[indexRings.length - 3];
  const nailCenter = new THREE.Vector3()
    .add(verts[bedRing[0]].p)
    .add(verts[bedRing[1]].p)
    .add(verts[dipRing[0]].p)
    .add(verts[dipRing[1]].p)
    .multiplyScalar(0.25);
  nailCenter.y += 0.008;
  nailCenter.z += 0.03;

  const nailGeo = new THREE.BoxGeometry(0.28, 0.055, 0.27, 2, 1, 2);
  const np = nailGeo.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i);
    const z = np.getZ(i);
    // Arch across width and taper gently toward tip (+Z)
    if (z > 0.04) np.setX(i, x * 0.80);
    np.setY(i, np.getY(i) - Math.abs(x) * 0.14 - (z > 0.05 ? 0.015 : 0));
  }
  nailGeo.computeVertexNormals();
  nailGeo.rotateX(THREE.MathUtils.degToRad(18));
  nailGeo.translate(nailCenter.x, nailCenter.y - 0.015, nailCenter.z - 0.01);
  nailGeo.applyMatrix4(finalMat);
  parts.push(prep(nailGeo, NAIL, { jitter: 0.012, rng }));

  const cutGeo = new THREE.BoxGeometry(0.20, 0.038, 0.05);
  cutGeo.rotateX(THREE.MathUtils.degToRad(18));
  cutGeo.translate(nailCenter.x, nailCenter.y + 0.005, nailCenter.z - 0.13);
  cutGeo.applyMatrix4(finalMat);
  parts.push(prep(cutGeo, CUTICLE, { jitter: 0.008, rng }));

  return merge(parts);
}

function buildFireTool() {
  const rng = seeded(101);
  const g = new THREE.Group();
  const parts = [];
  // spray can body tilted in hand
  parts.push(prep(new THREE.CylinderGeometry(0.28, 0.28, 1.05, 8).rotateZ(0.45).rotateX(0.25).translate(-0.22, 1.35, -0.1), '#d63329', { rng }));
  parts.push(prep(new THREE.CylinderGeometry(0.14, 0.28, 0.16, 8).rotateZ(0.45).rotateX(0.25).translate(0.02, 1.82, 0.02), '#cfd6de', { rng }));
  parts.push(prep(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 6).rotateZ(0.45).translate(0.09, 1.94, 0.05), '#f5f5f5', { rng }));
  // lighter held in front of nozzle
  parts.push(prep(new THREE.BoxGeometry(0.2, 0.36, 0.14).rotateZ(-0.2).translate(0.28, 1.4, 0.16), '#f29e2e', { rng }));
  parts.push(prep(new THREE.BoxGeometry(0.18, 0.12, 0.13).rotateZ(-0.2).translate(0.25, 1.58, 0.16), '#d9dfe6', { rng }));
  g.add(new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.45 })));
  g.children[0].castShadow = true;

  // flickering flame cone pointing down toward target
  const flameParts = [
    prep(new THREE.ConeGeometry(0.26, 0.95, 6).rotateX(Math.PI).translate(0, -0.45, 0), '#ff5514', { jitter: 0.05, rng }),
    prep(new THREE.ConeGeometry(0.15, 0.65, 5).rotateX(Math.PI).translate(0, -0.32, 0), '#ffd038', { jitter: 0.03, rng }),
  ];
  const flame = new THREE.Mesh(
    merge(flameParts),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88 }),
  );
  flame.position.set(0.16, 1.25, 0.14);
  flame.rotation.z = 0.25;
  g.add(flame);
  g.userData.flame = flame;
  return g;
}

function buildLemonTool() {
  const rng = seeded(202);
  const g = new THREE.Group();
  const parts = [];
  // half lemon hemisphere (rind outside, pith + segments underneath)
  const rind = new THREE.SphereGeometry(0.55, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  parts.push(prep(rind, '#f5d428', { jitter: 0.04, rng }));
  const pith = new THREE.CylinderGeometry(0.54, 0.54, 0.05, 9).translate(0, 0.01, 0);
  parts.push(prep(pith, '#fff7cc', { jitter: 0.02, rng }));
  const pulp = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 9).translate(0, -0.01, 0);
  parts.push(prep(pulp, '#e5eb34', { jitter: 0.05, rng }));
  const mesh = new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.45 }));
  mesh.castShadow = true;
  mesh.position.set(0, 1.35, 0);
  mesh.rotation.set(0.35, 0, -0.2);
  g.add(mesh);
  g.userData.lemon = mesh;

  const drip = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.55, 5).rotateX(Math.PI),
    new THREE.MeshBasicMaterial({ color: '#c4f035', transparent: true, opacity: 0.78 }),
  );
  drip.position.set(0, 0.82, 0);
  g.add(drip);
  g.userData.drip = drip;
  return g;
}

function buildBladeTool() {
  const rng = seeded(303);
  const g = new THREE.Group();
  const spinner = new THREE.Group();
  spinner.position.y = 0.34;
  const parts = [];
  parts.push(prep(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 7), '#d93829', { rng }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = new THREE.BoxGeometry(1.15, 0.04, 0.24).rotateX(0.22).translate(0.65, 0, 0).rotateY(a);
    parts.push(prep(b, (c) => new THREE.Color(c.z > 0 ? '#eef5fa' : '#9eb2c2'), { jitter: 0.03, rng }));
  }
  const mesh = new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.28, metalness: 0.55 }));
  mesh.castShadow = true;
  spinner.add(mesh);
  g.add(spinner);
  g.userData.spinner = spinner;
  return g;
}

function buildSaltTool() {
  const rng = seeded(404);
  const g = new THREE.Group();
  const parts = [];
  parts.push(prep(new THREE.CylinderGeometry(0.24, 0.28, 0.85, 8).translate(0, 1.35, 0), '#e8f1f8', { rng }));
  parts.push(prep(new THREE.CylinderGeometry(0.18, 0.2, 0.55, 8).translate(0, 1.25, 0), '#ffffff', { jitter: 0.01, rng }));
  parts.push(prep(new THREE.CylinderGeometry(0.26, 0.24, 0.18, 8).translate(0, 0.85, 0), '#c8d2dc', { rng }));
  const mesh = new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.35 }));
  mesh.castShadow = true;
  mesh.rotation.x = Math.PI;
  mesh.position.y = 2.6;
  g.add(mesh);
  g.userData.shaker = mesh;
  return g;
}

function buildVacuumTool() {
  const rng = seeded(505);
  const g = new THREE.Group();
  const parts = [];
  parts.push(prep(new THREE.CylinderGeometry(0.26, 0.22, 0.85, 7).rotateX(0.35).translate(0, 1.55, -0.25), '#4e78d4', { rng }));
  parts.push(prep(new THREE.CylinderGeometry(0.14, 0.36, 0.45, 8).rotateX(0.2).translate(0, 1.0, -0.05), '#cfd8e3', { rng }));
  const mesh = new THREE.Mesh(merge(parts), lowPolyMaterial({ roughness: 0.4 }));
  mesh.castShadow = true;
  g.add(mesh);

  const swirl = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#b58cff', transparent: true, opacity: 0.65, depthWrite: false }),
  );
  swirl.position.y = 0.25;
  g.add(swirl);
  g.userData.swirl = swirl;
  return g;
}

export class Hand {
  constructor(scene) {
    this.root = new THREE.Group();
    const geo = buildHandGeometry();
    this.mesh = new THREE.Mesh(geo, lowPolyMaterial({ roughness: 0.62 }));
    this.mesh.castShadow = true;
    this.pivot = new THREE.Group();
    this.pivot.add(this.mesh);
    this.root.add(this.pivot);

    this.fireTool = buildFireTool();
    this.lemonTool = buildLemonTool();
    this.bladeTool = buildBladeTool();
    this.saltTool = buildSaltTool();
    this.vacuumTool = buildVacuumTool();
    this.fireTool.visible = false;
    this.lemonTool.visible = false;
    this.bladeTool.visible = false;
    this.saltTool.visible = false;
    this.vacuumTool.visible = false;
    this.root.add(this.fireTool, this.lemonTool, this.bladeTool, this.saltTool, this.vacuumTool);

    scene.add(this.root);

    this.hoverY = 0.85;
    this.pos = new THREE.Vector3(3, this.hoverY, 3);
    this.target = new THREE.Vector3(3, 0, 3);
    this.state = 'idle'; // idle | down | hold | up
    this.t = 0;
    this.cooldown = 0;
    this.cooldownMax = 0.48;
    this.radius = 0.72;
    this.sizeMul = 1;
    this.mega = false;
    this.megaMul = 2.35;
    this.mode = 'thumb'; // thumb | fire | lemon | blade | salt | vacuum
    this.toolRadius = 1.3;
    this.onImpact = null;
    this.slamPoint = new THREE.Vector3();
    this.time = 0;
    this._visible = true;

    // reticle
    this.reticle = this.buildReticle();
    scene.add(this.reticle);
    this.root.position.set(this.pos.x, this.hoverY * 1.05, this.pos.z);
    this.reticle.position.set(this.target.x, 0.075, this.target.z);
  }

  setMode(mode, toolRadius = 1.3) {
    this.mode = mode;
    this.toolRadius = toolRadius;
    this.pivot.visible = mode === 'thumb';
    this.fireTool.visible = mode === 'fire';
    this.lemonTool.visible = mode === 'lemon';
    this.bladeTool.visible = mode === 'blade';
    this.saltTool.visible = mode === 'salt';
    this.vacuumTool.visible = mode === 'vacuum';
    if (mode !== 'thumb') {
      this.state = 'idle';
      this.t = 0;
    }
  }

  get visible() { return this._visible; }
  set visible(v) {
    this._visible = v;
    this.root.visible = v;
    if (this.reticle) this.reticle.visible = v;
  }

  buildReticle() {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#e8322b', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), mat);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.48, 32), mat);
    inner.rotation.x = -Math.PI / 2;
    g.add(inner);
    for (let i = 0; i < 4; i++) {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.36), mat);
      tick.rotation.x = -Math.PI / 2;
      const a = (i / 4) * Math.PI * 2;
      tick.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
      tick.rotation.z = -a + Math.PI / 2;
      g.add(tick);
    }
    g.renderOrder = 10;
    g.traverse((o) => { o.renderOrder = 10; });
    g.position.y = 0.075;
    this.reticleMat = mat;
    return g;
  }

  setStats(radius, cooldown) {
    this.radius = radius;
    this.cooldownMax = cooldown;
  }

  get ready() { return this.mode === 'thumb' && this.cooldown <= 0 && (this.state === 'idle' || this.state === 'up'); }

  setTarget(x, z) { this.target.set(x, 0, z); }

  slam(x, z) {
    if (!this.ready) return false;
    this.slamPoint.set(x, 0, z);
    this.target.set(x, 0, z);
    this.state = 'down';
    this.t = 0;
    this.cooldown = this.cooldownMax;
    return true;
  }

  update(dt, rapid = false) {
    this.time += dt;
    if (this.cooldown > 0) this.cooldown -= dt * (rapid ? 4 : 1);

    const isTool = this.mode !== 'thumb';
    const effRadius = isTool ? this.toolRadius : this.radius * (this.mega ? this.megaMul : 1);
    const targetSizeMul = isTool ? (this.mode === 'blade' ? effRadius / 1.35 : 1.05) : (effRadius / 0.72);
    this.sizeMul += (targetSizeMul - this.sizeMul) * Math.min(1, dt * 10);
    const s = (isTool ? 1.15 : 1.02) * this.sizeMul;
    this.root.scale.setScalar(s);

    const DOWN = 0.075, HOLD = 0.06, UP = 0.16;
    let y = this.hoverY + Math.sin(this.time * 2.2) * 0.08;
    let follow = isTool ? 20 : 14;
    if (this.mode === 'blade') {
      y = 0.0;
      this.bladeTool.userData.spinner.rotation.y += dt * 26;
    } else if (this.mode === 'fire') {
      y = 0.55;
      const f = this.fireTool.userData.flame;
      const pulse = 0.85 + Math.sin(this.time * 42) * 0.22;
      f.scale.set(pulse, 0.9 + Math.cos(this.time * 35) * 0.25, pulse);
    } else if (this.mode === 'lemon') {
      y = 0.65;
      const sq = 1 + Math.sin(this.time * 14) * 0.1;
      this.lemonTool.userData.lemon.scale.set(sq, 2 - sq, sq);
      this.lemonTool.userData.drip.scale.y = 0.8 + Math.sin(this.time * 20) * 0.35;
    } else if (this.mode === 'salt') {
      y = 0.55 + Math.abs(Math.sin(this.time * 24)) * 0.25;
      this.saltTool.userData.shaker.rotation.z = Math.sin(this.time * 24) * 0.22;
    } else if (this.mode === 'vacuum') {
      y = 0.55;
      const sw = this.vacuumTool.userData.swirl;
      sw.rotation.z -= dt * 8;
      const sPulse = 0.75 + (1 - ((this.time * 2.5) % 1)) * 0.65;
      sw.scale.setScalar(sPulse);
    } else if (this.state === 'down') {
      this.t += dt;
      const k = Math.min(1, this.t / DOWN);
      y = this.hoverY * (1 - k * k) + 0.02;
      follow = 40;
      if (k >= 1) {
        this.state = 'hold';
        this.t = 0;
        this.pos.x = this.slamPoint.x;
        this.pos.z = this.slamPoint.z;
        const wasMega = this.mega;
        this.mega = false;
        if (this.onImpact) this.onImpact(this.slamPoint.x, this.slamPoint.z, wasMega);
      }
    } else if (this.state === 'hold') {
      this.t += dt;
      y = 0.02;
      follow = 0;
      if (this.t >= HOLD) { this.state = 'up'; this.t = 0; }
    } else if (this.state === 'up') {
      this.t += dt;
      const k = Math.min(1, this.t / UP);
      y = 0.02 + (this.hoverY - 0.02) * (1 - (1 - k) * (1 - k));
      follow = 10;
      if (k >= 1) this.state = 'idle';
    }
    const f = Math.min(1, dt * follow);
    this.pos.x += (this.target.x - this.pos.x) * f;
    this.pos.z += (this.target.z - this.pos.z) * f;
    this.pos.y = y;
    this.root.position.set(this.pos.x, this.mode === 'blade' ? 0 : y * (0.7 + 0.3 * this.sizeMul), this.pos.z);
    const tilt = this.state === 'down' ? 0.12 : this.state === 'hold' ? 0.16 : 0;
    this.pivot.rotation.x += (tilt - this.pivot.rotation.x) * Math.min(1, dt * 15);

    // reticle
    this.reticle.position.x = this.target.x;
    this.reticle.position.z = this.target.z;
    this.reticle.scale.setScalar(effRadius);
    this.reticle.rotation.y += dt * (this.mode === 'blade' ? 4.5 : 0.8);
    const ready = this.cooldown <= 0;
    if (this.mode === 'fire') this.reticleMat.color.set('#ff6a1a');
    else if (this.mode === 'lemon') this.reticleMat.color.set('#b7eb34');
    else if (this.mode === 'blade') this.reticleMat.color.set('#b8d4e8');
    else if (this.mode === 'salt') this.reticleMat.color.set('#eef5ff');
    else if (this.mode === 'vacuum') this.reticleMat.color.set('#a882ff');
    else if (this.mega) this.reticleMat.color.set('#ffb300');
    else this.reticleMat.color.set(ready ? '#e8322b' : '#8f6b5a');
    this.reticleMat.opacity = (isTool || ready) ? 0.9 : 0.45;
    this.reticle.visible = this.visible;
    this.root.visible = this.visible;
  }
}
