import * as THREE from 'three';
import { BUGS, BUG_TYPES } from '../data/bugs.js';
import { getBugGeometries, getBugMaterials } from '../models/bugModels.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export class BugManager {
  constructor(game) {
    this.game = game;
    const scene = game.stage.scene;
    const geos = getBugGeometries();
    const mats = getBugMaterials();
    this.meshes = {};
    for (const type of BUG_TYPES) {
      const cap = BUGS[type].cap;
      const geo = geos[type].clone();
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      anim.setUsage(THREE.DynamicDrawUsage);
      fx.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aAnim', anim);
      geo.setAttribute('aFx', fx);
      const mesh = new THREE.InstancedMesh(geo, mats[type], cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      this.meshes[type] = { mesh, anim, fx, cap };
    }
    this.bugs = [];
    this.time = 0;
    this.aliveCount = 0;
    this.grid = new Map();
    this.gridPool = [];
  }

  clear() {
    this.bugs.length = 0;
    this.aliveCount = 0;
    for (const t of BUG_TYPES) this.meshes[t].mesh.count = 0;
  }

  get bosses() { return this.bugs.filter((b) => b.def.boss && b.state !== 'dead'); }

  countType(type) {
    let n = 0;
    for (const b of this.bugs) if (b.type === type && b.state !== 'dead') n++;
    return n;
  }

  spawn(type, x, z, opts = {}) {
    const def = BUGS[type];
    if (!def || this.countType(type) >= (def.boss ? def.cap : def.cap - 4)) return null;
    const b = {
      type, def, x, z, y: def.flying ? 2.2 : 0,
      heading: Math.atan2(-z, -x),
      speed: def.speed * (0.9 + Math.random() * 0.2) * (opts.speedMul || 1),
      hp: def.hp * (opts.hpMul || 1), maxHp: def.hp * (opts.hpMul || 1),
      state: 'walk', phase: Math.random() * TAU, amp: 1,
      stun: 0, flash: 0, deadT: 0, kvx: 0, kvz: 0,
      seed: opts.seed ?? Math.random() * 100,
      wobAmp: opts.wobAmp ?? 0.35,
      biteT: Math.random() * def.biteInterval,
      defBiteT: 0.2,
      eatAngle: 0, dodgeCd: 0, leap: 0, leapT: 0, lfx: 0, lfz: 0, ltx: 0, ltz: 0,
      leapCd: 2.0 + Math.random() * 2.5,
      flyT: 1 + Math.random() * 2, flyHigh: true,
      sprintT: Math.random(), sprinting: true,
      spawnT: 3.0, abilityT: 2.5 + Math.random() * 1.5, dashT: 0,
      healPulseT: 2.0 + Math.random(),
      parryCharges: def.parry || 0,
      curledT: 0, enrageT: 0, rallyT: 0,
      poisonT: 0, poisonDps: 0, poisonSlow: 1,
      burnT: 0, drownT: 0,
      burned: false, drowned: false,
      avoidAcid: ((opts.seed ?? Math.random() * 100) % 1) < 0.55,
      rot: 0,
    };
    this.bugs.push(b);
    return b;
  }

  perimeterPoint(margin = 1.6) {
    const B = this.game.stage.bounds;
    const minX = B.minX - margin, maxX = B.maxX + margin, minZ = B.minZ - margin, maxZ = B.maxZ + margin;
    const w = maxX - minX, h = maxZ - minZ;
    let r = Math.random() * (2 * w + 2 * h);
    if (r < w) return { x: minX + r, z: minZ };
    r -= w;
    if (r < w) return { x: minX + r, z: maxZ };
    r -= w;
    if (r < h) return { x: minX, z: minZ + r };
    r -= h;
    return { x: maxX, z: minZ + r };
  }

  spawnTrail(type, n, opts = {}) {
    const p = this.perimeterPoint();
    const len = Math.hypot(p.x, p.z) || 1;
    const ox = p.x / len, oz = p.z / len;
    const spacing = BUGS[type].scale * 1.25;
    const seed = Math.random() * 100;
    let count = 0;
    for (let i = 0; i < n; i++) {
      const jitter = (Math.random() - 0.5) * 0.25;
      const b = this.spawn(type, p.x + ox * i * spacing - oz * jitter, p.z + oz * i * spacing + ox * jitter, { ...opts, seed: seed + i * 0.6, wobAmp: 0.18 });
      if (b) count++;
    }
    return count;
  }

  spawnSingle(type, opts = {}) {
    const p = this.perimeterPoint(BUGS[type]?.boss ? 2.6 : 1.5);
    return this.spawn(type, p.x, p.z, opts);
  }

  kill(b, { burned = false, drowned = false } = {}) {
    b.state = 'dead';
    b.deadT = 0;
    b.y = 0;
    b.flash = 0;
    b.burned = burned;
    b.drowned = drowned;
    b.rot = (Math.random() - 0.5) * 0.6;
  }

  damageBug(b, dmg, opts = {}) {
    if (b.state === 'dead' || b.state === 'gone') return 'dead';
    if (opts.fire && b.def.fireImmune) return 'immune';
    let effDmg = dmg;
    if (b.def.curlArmor && b.curledT > 0 && !opts.ignoreArmor) effDmg *= 0.45;
    b.hp -= effDmg;
    if (b.hp <= 0) {
      this.kill(b, { burned: !!opts.fire, drowned: !!opts.drown });
      return 'killed';
    }
    if (b.def.curlArmor && b.curledT <= 0 && !opts.dot) {
      b.curledT = 1.9;
    }
    if (!opts.dot) b.flash = Math.max(b.flash, 0.85);
    return 'hit';
  }

  /** Slam the area. Returns lists of killed / hit / dodged / missed / parried bugs */
  hitArea(x, z, radius, damage, mega = false) {
    const res = { killed: [], hit: [], dodged: [], missed: [], parried: [] };
    for (const b of this.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      const dx = b.x - x, dz = b.z - z;
      const d = Math.hypot(dx, dz);
      if (d > radius + b.def.radius * 0.6) continue;
      if (b.def.flying && b.y > 1.05 && !mega) { res.missed.push(b); continue; }
      if (b.def.leaper && b.leap > 0 && b.y > 0.65 && !mega) { res.missed.push(b); continue; }
      if (b.parryCharges > 0 && !mega) {
        b.parryCharges--;
        b.flash = 0.85;
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
        b.kvx = nx * 3.5; b.kvz = nz * 3.5;
        res.parried.push(b);
        continue;
      }
      if (b.def.dodge && b.dodgeCd <= 0 && b.leap <= 0 && !mega && Math.random() < b.def.dodge) {
        let nx = dx, nz = dz;
        if (d < 0.05) { const a = Math.random() * TAU; nx = Math.cos(a); nz = Math.sin(a); } else { nx /= d; nz /= d; }
        b.leap = 0.24; b.leapT = 0;
        b.lfx = b.x; b.lfz = b.z;
        b.ltx = x + nx * (radius + 1.0); b.ltz = z + nz * (radius + 1.0);
        b.dodgeCd = 2.6;
        res.dodged.push(b);
        continue;
      }
      const outcome = this.damageBug(b, damage, { ignoreArmor: mega });
      if (outcome === 'killed') {
        res.killed.push(b);
      } else if (outcome === 'hit') {
        b.flash = 1;
        const kb = b.def.boss ? 0.75 : 4;
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
        b.kvx = nx * kb; b.kvz = nz * kb;
        b.stun = b.def.boss ? 0.1 : 0.42;
        if (b.state === 'eat') b.state = 'walk';
        res.hit.push(b);
      }
    }
    return res;
  }

  shock(x, z, r0, r1, stun) {
    let n = 0;
    for (const b of this.bugs) {
      if (b.state === 'dead' || b.def.shielded) continue;
      if (b.def.flying && b.y > 1.5) continue;
      const dx = b.x - x, dz = b.z - z;
      const d = Math.hypot(dx, dz);
      if (d < r0 || d > r1) continue;
      const f = 1 - (d - r0) / (r1 - r0);
      b.kvx = (dx / d) * 4.5 * f * (b.def.boss ? 0.15 : 1);
      b.kvz = (dz / d) * 4.5 * f * (b.def.boss ? 0.15 : 1);
      b.stun = Math.max(b.stun, stun * (b.def.boss ? 0.2 : 1));
      b.flash = Math.max(b.flash, 0.4);
      if (b.state === 'eat') b.state = 'walk';
      n++;
    }
    return n;
  }

  stunArea(x, z, radius, duration) {
    let n = 0;
    for (const b of this.bugs) {
      if (b.state === 'dead') continue;
      if (Math.hypot(b.x - x, b.z - z) > radius + b.def.radius) continue;
      b.stun = Math.max(b.stun, duration * (b.def.boss ? 0.25 : 1));
      b.flash = Math.max(b.flash, 0.5);
      if (b.state === 'eat') b.state = 'walk';
      n++;
    }
    return n;
  }

  enrageArea(x, z, radius, duration) {
    for (const b of this.bugs) {
      if (b.state === 'dead') continue;
      if (Math.hypot(b.x - x, b.z - z) <= radius + b.def.radius) {
        b.enrageT = Math.max(b.enrageT, duration);
      }
    }
  }

  fleeAll() {
    for (const b of this.bugs) if (b.state !== 'dead') { b.state = 'flee'; b.stun = 0; }
  }

  /**
   * ctx: { donut, frozen, decoy, decoyRange, eatMult, zones, defenses, onBite, onZoneKill, onBossAction, allowBossAction }
   */
  update(dt, ctx) {
    this.time += dt;
    const { donut } = ctx;
    const B = this.game.stage.bounds;
    let alive = 0;
    for (let i = this.bugs.length - 1; i >= 0; i--) {
      const b = this.bugs[i];
      if (b.state === 'gone') { this.bugs.splice(i, 1); continue; }
      if (b.state === 'dead') {
        b.deadT += dt;
        if (b.deadT > 3.6) this.bugs.splice(i, 1);
        continue;
      }
      alive++;
      this.updateBug(b, dt, ctx, donut, B);
    }
    this.aliveCount = alive;
    this.separate();
    this.render(ctx.frozen > 0);
  }

  updateBug(b, dt, ctx, donut, B) {
    const def = b.def;
    b.flash = Math.max(0, b.flash - dt * 5);
    b.dodgeCd -= dt;
    b.curledT = Math.max(0, b.curledT - dt);
    b.enrageT = Math.max(0, b.enrageT - dt);
    b.rallyT = Math.max(0, b.rallyT - dt);
    b.dashT = Math.max(0, b.dashT - dt);
    b.burnT = Math.max(0, b.burnT - dt);

    // Poison DoT tick (from Lemon Squeeze / Acid traps / Salt)
    if (b.poisonT > 0) {
      b.poisonT = Math.max(0, b.poisonT - dt);
      if (this.damageBug(b, b.poisonDps * dt, { dot: true }) === 'killed') {
        ctx.onDotKill && ctx.onDotKill(b, 'poison');
        return;
      }
      if (b.poisonT <= 0) {
        b.poisonSlow = 1;
        b.poisonDps = 0;
      }
    }

    // Firefly periodic heal pulse
    if (def.healer && b.state !== 'flee' && ctx.allowBossAction) {
      b.healPulseT -= dt;
      if (b.healPulseT <= 0) {
        b.healPulseT = 3.2;
        for (const o of this.bugs) {
          if (o !== b && o.state !== 'dead' && o.hp < o.maxHp && Math.hypot(o.x - b.x, o.z - b.z) < 3.4) {
            o.hp = Math.min(o.maxHp, o.hp + 0.7);
            o.flash = Math.max(o.flash, 0.35);
          }
        }
        ctx.onBugHeal && ctx.onBugHeal(b);
      }
    }

    // Roach King slow regen
    if (def.bossAbility === 'sprint_regen' && b.hp < b.maxHp && b.state !== 'flee') {
      b.hp = Math.min(b.maxHp, b.hp + 0.55 * dt);
    }

    // Knockback velocity
    if (b.kvx || b.kvz) {
      b.x += b.kvx * dt; b.z += b.kvz * dt;
      const k = Math.pow(0.002, dt);
      b.kvx *= k; b.kvz *= k;
      if (Math.abs(b.kvx) + Math.abs(b.kvz) < 0.05) { b.kvx = 0; b.kvz = 0; }
    }

    if (def.flying) {
      b.flyT -= dt;
      if (b.flyT <= 0) {
        b.flyHigh = !b.flyHigh;
        b.flyT = b.flyHigh ? 1.3 + Math.random() * 1.1 : 1.5 + Math.random() * 1.0;
      }
      let ty = b.flyHigh ? 2.3 : 0.35;
      if (b.state === 'eat' && !b.flyHigh) ty = 0.5;
      if (ctx.frozen > 0) ty = b.y;
      b.y += (ty - b.y) * Math.min(1, dt * 3.2);
    }

    if (ctx.frozen > 0 && b.state !== 'flee') { b.amp = 0; return; }

    if (b.stun > 0) {
      b.stun -= dt;
      b.phase += dt * 35;
      b.amp = 1.4;
      return;
    }

    if (b.leap > 0) {
      b.leapT += dt;
      const k = Math.min(1, b.leapT / b.leap);
      b.x = b.lfx + (b.ltx - b.lfx) * k;
      b.z = b.lfz + (b.ltz - b.lfz) * k;
      b.y = Math.sin(k * Math.PI) * (def.boss ? 1.65 : 1.25);
      b.phase += dt * 40;
      if (k >= 1) { b.leap = 0; b.y = 0; if (b.state === 'eat') b.state = 'walk'; }
      return;
    }

    // Boss special abilities
    if (def.boss && ctx.allowBossAction && b.state !== 'flee') {
      b.spawnT -= dt;
      b.abilityT -= dt;
      const ab = def.bossAbility;
      if ((ab === 'spawn' || ab === 'spawn_spiders' || ab === 'spawn_wasps' || ab === 'spawn_fire' || ab === 'spawn_hornets' || ab === 'spawn_scorpions' || ab === 'overlord' || ab === 'emperor') && b.spawnT <= 0) {
        b.spawnT = ab === 'emperor' ? 3.5 : ab === 'overlord' ? 3.8 : 4.1;
        ctx.onBossAction && ctx.onBossAction(b, ab);
      }
      if (ab === 'rally' && b.abilityT <= 0) {
        b.abilityT = 4.6;
        for (const o of this.bugs) {
          if (o !== b && o.state !== 'dead' && Math.hypot(o.x - b.x, o.z - b.z) < 4.5) o.rallyT = 2.8;
        }
        ctx.onBossAction && ctx.onBossAction(b, 'rally');
      } else if (ab === 'dash' && b.abilityT <= 0) {
        b.abilityT = 4.5;
        b.dashT = 0.85;
      } else if (ab === 'acid_trail' && b.abilityT <= 0) {
        b.abilityT = 3.2;
        ctx.onBossAction && ctx.onBossAction(b, 'acid_trail');
      } else if (ab === 'heal_swarm' && b.abilityT <= 0) {
        b.abilityT = 4.2;
        b.hp = Math.min(b.maxHp, b.hp + 2.0);
        for (const o of this.bugs) {
          if (o !== b && o.state !== 'dead' && o.hp < o.maxHp && Math.hypot(o.x - b.x, o.z - b.z) < 4.8) {
            o.hp = Math.min(o.maxHp, o.hp + 1.2);
          }
        }
        ctx.onBugHeal && ctx.onBugHeal(b);
      } else if ((ab === 'overlord' || ab === 'emperor') && b.abilityT <= 0) {
        b.abilityT = 4.6;
        for (const o of this.bugs) {
          if (o !== b && o.state !== 'dead' && Math.hypot(o.x - b.x, o.z - b.z) < 5.2) {
            o.rallyT = 3.0;
            if (ab === 'emperor' && o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + 0.8);
          }
        }
        ctx.onBossAction && ctx.onBossAction(b, 'rally');
      }
    }

    // Periodic leap for Grasshopper & Hopper Titan
    if (def.leaper && b.state === 'walk' && Math.hypot(b.x, b.z) > 2.8) {
      b.leapCd -= dt;
      if (b.leapCd <= 0) {
        b.leapCd = def.boss ? 4.0 : 2.6 + Math.random() * 1.4;
        const ang = Math.atan2(-b.z, -b.x) + (Math.random() - 0.5) * 0.3;
        const jumpDist = Math.min(Math.hypot(b.x, b.z) - 2.1, def.boss ? 3.4 : 2.4);
        if (jumpDist > 0.8) {
          b.leap = 0.42;
          b.leapT = 0;
          b.lfx = b.x;
          b.lfz = b.z;
          b.ltx = b.x + Math.cos(ang) * jumpDist;
          b.ltz = b.z + Math.sin(ang) * jumpDist;
          return;
        }
      }
    }

    let speed = b.speed;
    let wob = b.wobAmp;
    const t = this.time;
    if (b.type === 'spider' || b.type === 'boss_widow') {
      speed *= 0.35 + 1.25 * Math.max(0, Math.sin(t * 4.2 + b.seed));
      wob = 0.6;
    } else if (b.type === 'roach' || b.type === 'boss_roach') {
      b.sprintT -= dt;
      if (b.sprintT <= 0) {
        b.sprinting = !b.sprinting;
        b.sprintT = b.sprinting ? 0.9 + Math.random() * 0.8 : 0.45 + Math.random() * 0.45;
      }
      if (!b.sprinting) speed = b.def.boss ? b.speed * 0.25 : 0;
      wob = 0.3;
    } else if (def.flying) {
      wob = 0.75;
    } else if (def.boss) {
      wob = 0.1;
    }

    if (b.curledT > 0) speed *= 1.45;
    if (b.enrageT > 0) speed *= 1.5;
    if (b.rallyT > 0) speed *= 1.35;
    if (b.dashT > 0) speed *= 2.8;
    if (b.poisonT > 0) {
      const slow = def.climbImmune ? Math.max(0.65, b.poisonSlow) : b.poisonSlow;
      speed *= slow;
    }

    // --- Ground zones (acid pools & rain puddles) ---
    let inPuddle = false;
    let puddleDrownTime = 2.6;
    let steerX = 0, steerZ = 0;
    if (!def.flying && b.state !== 'flee') {
      const zones = ctx.zones || [];
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const dx = b.x - z.x, dz = b.z - z.z;
        const d = Math.hypot(dx, dz);
        if (z.kind === 'acid') {
          if (d < z.radius + 0.55 && b.avoidAcid && !def.climbImmune) {
            const push = (z.radius + 0.75 - d) * 2.2;
            steerX += (dx / (d || 1)) * push;
            steerZ += (dz / (d || 1)) * push;
          }
          if (d < z.radius + b.def.radius * 0.4) {
            b.poisonT = Math.max(b.poisonT, 0.45);
            b.poisonDps = Math.max(b.poisonDps, z.dps);
            b.poisonSlow = Math.min(b.poisonSlow, z.slow);
          }
        } else if (z.kind === 'salt') {
          if (d < z.radius + 0.45 && !def.boss && !def.climbImmune) {
            const push = (z.radius + 0.65 - d) * 2.8;
            steerX += (dx / (d || 1)) * push;
            steerZ += (dz / (d || 1)) * push;
          }
          if (d < z.radius + b.def.radius * 0.4) {
            b.poisonT = Math.max(b.poisonT, 0.35);
            b.poisonDps = Math.max(b.poisonDps, z.dps);
            b.poisonSlow = Math.min(b.poisonSlow, z.slow);
          }
        } else if (z.kind === 'puddle') {
          if (d < z.radius + b.def.radius * 0.35) {
            inPuddle = true;
            puddleDrownTime = z.drownTime || 2.6;
            speed *= (def.boss || def.climbImmune) ? 0.55 : z.slow;
          }
        }
      }
      // Also check placed acid_trap defenses
      const defs = ctx.defenses ? ctx.defenses.list : [];
      for (let i = 0; i < defs.length; i++) {
        const df = defs[i];
        if (df.type !== 'acid_trap') continue;
        const dx = b.x - df.x, dz = b.z - df.z;
        const d = Math.hypot(dx, dz);
        if (d < df.def.radius + 0.55 && b.avoidAcid && !def.climbImmune) {
          const push = (df.def.radius + 0.75 - d) * 2.2;
          steerX += (dx / (d || 1)) * push;
          steerZ += (dz / (d || 1)) * push;
        }
        if (d < df.def.radius + b.def.radius * 0.4) {
          b.poisonT = Math.max(b.poisonT, 0.5);
          b.poisonDps = Math.max(b.poisonDps, 0.9);
          b.poisonSlow = Math.min(b.poisonSlow, 0.5);
          b.defBiteT -= dt;
          if (b.defBiteT <= 0) {
            b.defBiteT = 0.5;
            ctx.defenses.damage(df, 0.8);
          }
        }
      }
    }

    if (inPuddle) {
      b.drownT += dt;
      if (def.boss) {
        if (b.drownT >= 0.75) {
          b.drownT = 0;
          if (this.damageBug(b, 0.65, { dot: true, drown: true }) === 'killed') {
            ctx.onDotKill && ctx.onDotKill(b, 'drown');
            return;
          }
        }
      } else if (b.drownT >= puddleDrownTime) {
        this.kill(b, { drowned: true });
        ctx.onDotKill && ctx.onDotKill(b, 'drown');
        return;
      }
    } else {
      b.drownT = Math.max(0, b.drownT - dt * 1.4);
    }

    // --- Defense obstacles & baits ---
    let climbY = 0;
    if (!def.flying && b.state !== 'flee' && ctx.defenses) {
      const defs = ctx.defenses.list;
      let baitTarget = null;
      let baitDist = 4.2;
      for (let i = 0; i < defs.length; i++) {
        const df = defs[i];
        const dx = b.x - df.x, dz = b.z - df.z;
        const d = Math.hypot(dx, dz);
        if (df.type === 'sugar_trap' && d < baitDist) {
          baitDist = d;
          baitTarget = df;
        }
        if ((df.type === 'stick' || df.type === 'honey_trap') && !def.climbImmune) {
          const blockR = df.def.radius + def.radius * 0.75;
          if (d < blockR + 0.12) {
            // Stop and attack the wall
            if (d > 0.001 && d < blockR) {
              b.x = df.x + (dx / d) * blockR;
              b.z = df.z + (dz / d) * blockR;
            }
            b.heading += angDiff(b.heading, Math.atan2(df.z - b.z, df.x - b.x)) * Math.min(1, dt * 10);
            b.phase += dt * 10;
            b.amp = 0.45;
            b.defBiteT -= dt;
            if (b.defBiteT <= 0) {
              b.defBiteT = 0.65;
              const smashMult = (def.bossAbility === 'smash' || def.bossAbility === 'overlord' || def.bossAbility === 'emperor')
                ? 4.0
                : def.wallBuster
                  ? 2.5
                  : 1.0;
              ctx.defenses.damage(df, Math.max(0.8, def.bite * 0.9 * smashMult));
            }
            b.y = 0;
            return;
          }
        } else if (df.type === 'rock' && !def.climbImmune) {
          const rockR = df.def.radius + def.radius * 0.4;
          if (d < rockR) {
            // Climb slowly up and over the pebble mound
            const frac = 1 - d / rockR;
            climbY = Math.max(climbY, frac * 0.42);
            speed *= 0.34;
            b.defBiteT -= dt;
            if (b.defBiteT <= 0) {
              b.defBiteT = 0.7;
              const smashMult = (def.bossAbility === 'smash' || def.bossAbility === 'overlord' || def.bossAbility === 'emperor')
                ? 3.5
                : def.wallBuster
                  ? 2.2
                  : 0.75;
              ctx.defenses.damage(df, Math.max(0.5, def.bite * smashMult));
            }
          }
        }
      }

      if (baitTarget && !ctx.decoy) {
        const bd = Math.hypot(baitTarget.x - b.x, baitTarget.z - b.z);
        const stopR = baitTarget.def.radius + def.radius * 0.7;
        if (bd <= stopR + 0.15) {
          b.heading += angDiff(b.heading, Math.atan2(baitTarget.z - b.z, baitTarget.x - b.x)) * Math.min(1, dt * 10);
          b.phase += dt * 10;
          b.amp = 0.4;
          b.defBiteT -= dt;
          if (b.defBiteT <= 0) {
            b.defBiteT = 0.65;
            ctx.defenses.damage(baitTarget, Math.max(0.8, def.bite));
          }
          b.y = climbY;
          return;
        }
        // Walk toward sugar bait
        const want = Math.atan2(baitTarget.z - b.z, baitTarget.x - b.x);
        b.heading += angDiff(b.heading, want) * Math.min(1, dt * 7);
        const step = Math.min(speed * dt, bd - stopR);
        b.x += Math.cos(b.heading) * step;
        b.z += Math.sin(b.heading) * step;
        b.y = climbY;
        b.phase += dt * Math.max(speed, 0.1) * (11 / def.scale);
        b.amp = 1;
        return;
      }
    }
    if (!def.flying) b.y = climbY;

    // --- decide main target ---
    let tx = 0, tz = 0, arriveR = 0.15, mode = 'donut';
    const dist = Math.hypot(b.x, b.z);
    if (b.state === 'flee') {
      const a = Math.atan2(b.z, b.x);
      tx = Math.cos(a) * 60; tz = Math.sin(a) * 60;
      speed = b.speed * 1.6;
      mode = 'flee';
      if (b.x < B.minX - 3 || b.x > B.maxX + 3 || b.z < B.minZ - 3 || b.z > B.maxZ + 3) { b.state = 'gone'; return; }
    } else if (ctx.decoy && dist <= (ctx.decoyRange || 7.5)) {
      mode = 'decoy';
      const ang = (b.seed * 2.3) % TAU;
      const rr = 0.75 + def.radius * 0.8;
      tx = ctx.decoy.x + Math.cos(ang) * rr; tz = ctx.decoy.z + Math.sin(ang) * rr;
      arriveR = 0.2;
      if (b.state === 'eat') b.state = 'walk';
    } else {
      if (b.state === 'eat' || b.state === 'eatDecoy') {
        if (b.state === 'eatDecoy') { b.state = 'walk'; }
        else {
          const seg = donut.nearestAlive(b.eatAngle);
          if (!seg) { b.amp = 0.3; b.phase += dt * 10; return; }
          if (donut.segIndex(seg.angle) !== donut.segIndex(b.eatAngle)) {
            b.state = 'walk';
          } else {
            const rr = donut.rimRadius(b.eatAngle) + def.radius * 0.75;
            const ex = Math.cos(b.eatAngle) * rr, ez = Math.sin(b.eatAngle) * rr;
            b.x += (ex - b.x) * Math.min(1, dt * 4);
            b.z += (ez - b.z) * Math.min(1, dt * 4);
            const want = b.eatAngle + Math.PI;
            b.heading += angDiff(b.heading, want) * Math.min(1, dt * 8);
            b.phase += dt * 9;
            b.amp = 0.35;
            b.biteT -= dt;
            if (b.biteT <= 0) {
              b.biteT = def.biteInterval * (0.85 + Math.random() * 0.3);
              ctx.onBite && ctx.onBite(b, def.bite * ctx.eatMult, b.eatAngle);
            }
            return;
          }
        }
      }
      const ownA = Math.atan2(b.z, b.x);
      const rimNear = donut.rimRadius(ownA) + 2.6;
      if (dist < rimNear) {
        const seg = donut.nearestAlive(ownA);
        if (seg) {
          let a = ownA;
          if (donut.segIndex(ownA) !== donut.segIndex(seg.angle)) a = seg.angle + (((b.seed * 7.13) % 1) - 0.5) * 0.35;
          const rr = donut.rimRadius(a) + def.radius * 0.75;
          tx = Math.cos(a) * rr; tz = Math.sin(a) * rr;
          b.eatAngle = a;
          wob *= 0.3;
        }
      }
    }

    const dx = tx - b.x, dz = tz - b.z;
    const dTarget = Math.hypot(dx, dz);
    if (mode !== 'flee' && dTarget < arriveR + (mode === 'donut' ? 0.25 : 0.1)) {
      if (mode === 'donut' && donut.nearestAlive(b.eatAngle)) { b.state = 'eat'; return; }
      if (mode === 'decoy') {
        b.state = 'eatDecoy';
        b.heading += angDiff(b.heading, Math.atan2(ctx.decoy.z - b.z, ctx.decoy.x - b.x)) * Math.min(1, dt * 8);
        b.phase += dt * 9; b.amp = 0.35;
        return;
      }
    }
    if (b.state === 'eatDecoy' && mode === 'decoy') { b.phase += dt * 9; b.amp = 0.35; return; }

    let desired = Math.atan2(dz + steerZ, dx + steerX);
    desired += Math.sin(t * 2.1 + b.seed) * wob * Math.min(1, dTarget / 3);
    const turn = (b.type === 'roach' || b.type === 'spider') ? 10 : 6;
    b.heading += angDiff(b.heading, desired) * Math.min(1, dt * turn);
    const step = Math.min(speed * dt, dTarget);
    b.x += Math.cos(b.heading) * step;
    b.z += Math.sin(b.heading) * step;
    b.phase += dt * (def.flying ? 26 : Math.max(speed, 0.0) * (11 / def.scale));
    b.amp = def.flying ? 1 : (speed > 0.01 ? 1 : 0.15);

    if (mode !== 'flee' && ctx.domeActive) {
      if (b.state === 'eat') b.state = 'walk';
      const d2 = Math.hypot(b.x, b.z);
      const domeR = 2.45 + def.radius * 0.5;
      if (d2 < domeR && d2 > 0.001) {
        const nx = b.x / d2, nz = b.z / d2;
        b.x = nx * domeR;
        b.z = nz * domeR;
        b.kvx = nx * (def.boss ? 1.5 : 3.2);
        b.kvz = nz * (def.boss ? 1.5 : 3.2);
      }
    } else if (mode !== 'flee' && !def.flying) {
      const d2 = Math.hypot(b.x, b.z);
      const a2 = Math.atan2(b.z, b.x);
      const minR = donut.rimRadius(a2) + def.radius * 0.55;
      if (d2 < minR && d2 > 0.001) { b.x = (b.x / d2) * minR; b.z = (b.z / d2) * minR; }
    }
  }

  separate() {
    const grid = this.grid;
    const pool = this.gridPool;
    for (const arr of grid.values()) {
      arr.length = 0;
      pool.push(arr);
    }
    grid.clear();
    const CELL = 0.9;
    const bugs = this.bugs;
    for (let i = 0; i < bugs.length; i++) {
      const b = bugs[i];
      if (b.state === 'dead' || b.def.flying || b.leap > 0) continue;
      const key = (Math.floor(b.x / CELL) + 500) * 1000 + (Math.floor(b.z / CELL) + 500);
      let cell = grid.get(key);
      if (!cell) {
        cell = pool.length > 0 ? pool.pop() : [];
        grid.set(key, cell);
      }
      cell.push(b);
    }
    for (const b of bugs) {
      if (b.state === 'dead' || b.def.flying || b.leap > 0) continue;
      const cx = Math.floor(b.x / CELL), cz = Math.floor(b.z / CELL);
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const cell = grid.get((cx + ix + 500) * 1000 + (cz + iz + 500));
          if (!cell) continue;
          for (const o of cell) {
            if (o === b) continue;
            const dx = b.x - o.x, dz = b.z - o.z;
            const minD = (b.def.radius + o.def.radius) * 0.85;
            const d2 = dx * dx + dz * dz;
            if (d2 >= minD * minD || d2 < 1e-6) continue;
            const d = Math.sqrt(d2);
            const push = (minD - d) * 0.5;
            const wb = o.def.radius / (b.def.radius + o.def.radius);
            const k = push * wb * (b.state === 'eat' ? 0.4 : 1);
            b.x += (dx / d) * k;
            b.z += (dz / d) * k;
          }
        }
      }
    }
  }

  render(frozen) {
    const counts = {};
    for (const t of BUG_TYPES) counts[t] = 0;
    for (const b of this.bugs) {
      const M = this.meshes[b.type];
      if (!M) continue;
      const i = counts[b.type];
      if (i >= M.cap) continue;
      counts[b.type]++;
      const s = b.def.scale;
      let y = b.y;
      _q.setFromAxisAngle(UP, -b.heading + (b.state === 'dead' ? b.rot : 0));
      if (b.state === 'dead') {
        const fade = b.deadT > 2.6 ? Math.max(0, 1 - (b.deadT - 2.6)) : 1;
        if (b.burned) {
          _s.set(s * 0.85 * fade, s * 0.14 * fade, s * 0.85 * fade);
        } else if (b.drowned) {
          _s.set(s * 0.75 * fade, s * 0.25 * fade, s * 0.75 * fade);
        } else {
          _s.set(s * 1.3 * fade, s * 0.16 * fade, s * 1.3 * fade);
        }
        y = 0.058;
      } else {
        const bob = b.def.flying ? Math.sin(this.time * 6 + b.seed) * 0.06 : 0;
        y += bob + (b.def.flying ? 0 : 0.025);
        if (b.curledT > 0) {
          _s.set(s * 0.75, s * 1.2, s * 0.9);
        } else {
          _s.set(s, s, s);
        }
      }
      _p.set(b.x, y, b.z);
      _m.compose(_p, _q, _s);
      M.mesh.setMatrixAt(i, _m);
      M.anim.array[i * 2] = b.phase;
      M.anim.array[i * 2 + 1] = b.state === 'dead' ? 0 : b.amp;
      M.fx.array[i * 4] = b.flash;
      M.fx.array[i * 4 + 1] = frozen && b.state !== 'dead' ? 1 : 0;
      M.fx.array[i * 4 + 2] = b.state === 'dead' ? (b.burned ? 1.0 : 0.55) : (b.burnT > 0 ? 0.75 : 0);
      M.fx.array[i * 4 + 3] = b.state !== 'dead' && b.poisonT > 0 ? 1 : 0;
    }
    for (const t of BUG_TYPES) {
      const M = this.meshes[t];
      M.mesh.count = counts[t];
      M.mesh.instanceMatrix.needsUpdate = true;
      M.anim.needsUpdate = true;
      M.fx.needsUpdate = true;
    }
  }
}
