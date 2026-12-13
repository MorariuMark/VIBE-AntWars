import * as THREE from 'three';

const THEMES = {
  day: { bg: '#8fcf6a', hemiSky: '#fff6e5', hemiGround: '#6f9a55', hemi: 1.15, sun: '#fff0d2', sunI: 2.4, lamp: 0 },
  sunset: { bg: '#a9b85a', hemiSky: '#ffd9b0', hemiGround: '#7a6a50', hemi: 1.0, sun: '#ffb070', sunI: 2.3, lamp: 0 },
  night: { bg: '#1c2a3a', hemiSky: '#6f86c9', hemiGround: '#1d2533', hemi: 0.55, sun: '#a9c0ff', sunI: 0.9, lamp: 28 },
  winter: { bg: '#1b2d47', hemiSky: '#cfe8ff', hemiGround: '#88a4c4', hemi: 0.95, sun: '#dceeff', sunI: 1.45, lamp: 24 },
};

export class Stage {
  constructor(container, quality = 'auto') {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(THEMES.day.bg);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
    this.camTarget = new THREE.Vector3(0, 0, 0.4);
    this.camBase = new THREE.Vector3();
    this.elevation = THREE.MathUtils.degToRad(60);

    this.hemi = new THREE.HemisphereLight(THEMES.day.hemiSky, THEMES.day.hemiGround, THEMES.day.hemi);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(THEMES.day.sun, THEMES.day.sunI);
    this.sun.position.set(-11, 26, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    const sc = this.sun.shadow.camera;
    sc.left = -28; sc.right = 28; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 70;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.lamp = new THREE.PointLight('#ffc477', 0, 22, 1.5);
    this.lamp.position.set(0, 6, 0);
    this.scene.add(this.lamp);

    this.qualitySetting = 'auto';
    this.effectiveQuality = 'high';
    this._perfTime = 0;
    this._perfFrames = 0;
    this._perfSlowStreak = 0;
    this._autoStepped = false;
    this.zoomFactor = 1;
    this.shakeAmt = 0;
    this.shakeT = 0;
    this.bounds = { minX: -12, maxX: 12, minZ: -8, maxZ: 8 };
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._v = new THREE.Vector3();
    this._ndc = new THREE.Vector2();

    this.applyQuality(quality);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
    this.resize();
  }

  _resolveAutoQuality() {
    const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
    const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    const touchOnly = navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches;
    return (lowMem || lowCores || touchOnly) ? 'medium' : 'high';
  }

  applyQuality(quality = 'auto') {
    this.qualitySetting = ['auto', 'high', 'medium', 'low'].includes(quality) ? quality : 'auto';
    const target = this.qualitySetting === 'auto' ? this._resolveAutoQuality() : this.qualitySetting;
    this._applyEffectiveQuality(target);
    this._perfTime = 0;
    this._perfFrames = 0;
    this._perfSlowStreak = 0;
    this._autoStepped = false;
  }

  _applyEffectiveQuality(tier) {
    this.effectiveQuality = tier;
    const dpr = window.devicePixelRatio || 1;
    if (tier === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    } else if (tier === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sun.castShadow = true;
      if (this.sun.shadow.mapSize.x !== 1024) {
        this.sun.shadow.mapSize.set(1024, 1024);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.sun.castShadow = true;
      if (this.sun.shadow.mapSize.x !== 1536) {
        this.sun.shadow.mapSize.set(1536, 1536);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  monitorPerformance(dt, active) {
    if (!active || this.qualitySetting !== 'auto' || this._autoStepped || this.effectiveQuality === 'low') return;
    this._perfTime += dt;
    this._perfFrames++;
    if (this._perfTime < 1.0) return;
    const avgDt = this._perfTime / Math.max(1, this._perfFrames);
    this._perfTime = 0;
    this._perfFrames = 0;
    if (avgDt > 0.032) {
      this._perfSlowStreak++;
      if (this._perfSlowStreak >= 3) {
        const next = this.effectiveQuality === 'high' ? 'medium' : 'low';
        this._applyEffectiveQuality(next);
        this._autoStepped = true;
        this._perfSlowStreak = 0;
      }
    } else {
      this._perfSlowStreak = 0;
    }
  }

  setTheme(name) {
    const t = THEMES[name] || THEMES.day;
    this.scene.background.set(t.bg);
    this.hemi.color.set(t.hemiSky);
    this.hemi.groundColor.set(t.hemiGround);
    this.hemi.intensity = t.hemi;
    this.sun.color.set(t.sun);
    this.sun.intensity = t.sunI;
    this.lamp.intensity = t.lamp;
    this.theme = name;
  }

  setZoom(levelNum) {
    const lv = typeof levelNum === 'number' ? levelNum : 12;
    this.zoomFactor = 1 + Math.min(0.76, Math.max(0, lv - 1) * 0.04);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // fit a play area that scales outward with level zoomFactor
    const zf = this.zoomFactor || 1;
    const portraitT = THREE.MathUtils.clamp((1.15 - this.camera.aspect) / (1.15 - 0.6), 0, 1);
    const portraitZf = 1 + (zf - 1) * 0.6;
    const W = THREE.MathUtils.lerp(21.5 * zf, 14.0 * portraitZf, portraitT);
    const D = 14.5 * zf;
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const tanV = Math.tan(vfov / 2);
    const distV = (D * Math.sin(this.elevation) * 0.5) / tanV + D * 0.5 * Math.cos(this.elevation);
    const distH = (W * 0.5) / (tanV * this.camera.aspect);
    const dist = Math.max(distV, distH);
    this.camBase.set(0, Math.sin(this.elevation) * dist, Math.cos(this.elevation) * dist).add(this.camTarget);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
    this.computeBounds();
  }

  computeBounds() {
    this.camera.updateMatrixWorld();
    const pts = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = this.ndcToGround(x, y);
      if (p) pts.push(p);
    }
    if (pts.length < 4) return;
    const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const p of pts) {
      b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x);
      b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
    }
    // bottom edge is narrower (perspective). Store the narrow width too
    b.nearHalfW = Math.abs(pts[1].x - pts[0].x) / 2;
    b.farHalfW = Math.abs(pts[2].x - pts[3].x) / 2;
    this.bounds = b;
  }

  ndcToGround(x, y) {
    this._ndc.set(x, y);
    this.raycaster.setFromCamera(this._ndc, this.camera);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, out) ? out : null;
  }

  screenToGround(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return this.ndcToGround(x, y);
  }

  worldToScreen(v) {
    this._v.copy(v).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: ((this._v.x + 1) / 2) * rect.width + rect.left, y: ((1 - this._v.y) / 2) * rect.height + rect.top, z: this._v.z };
  }

  shake(amount) { this.shakeAmt = Math.min(0.6, Math.max(this.shakeAmt, amount)); }

  update(dt) {
    if (this.shakeAmt > 0.001) {
      this.shakeT += dt * 60;
      const a = this.shakeAmt;
      this.camera.position.set(
        this.camBase.x + (Math.random() - 0.5) * a,
        this.camBase.y + (Math.random() - 0.5) * a * 0.6,
        this.camBase.z + (Math.random() - 0.5) * a,
      );
      this.shakeAmt *= Math.pow(0.0008, dt);
    } else {
      this.camera.position.copy(this.camBase);
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
