import { BUGS } from '../data/bugs.js';

export class Waves {
  constructor(bugManager) {
    this.bugs = bugManager;
    this.level = null;
    this.elapsed = 0;
    this.budget = 0;
    this.spawnedBosses = new Set();
    this.nextEndlessBoss = 75;
    this.onBossSpawn = null;
  }

  start(level) {
    this.level = level;
    this.elapsed = 0;
    this.budget = 1.5;
    this.spawnedBosses.clear();
    this.nextEndlessBoss = 75;
  }

  _pickWeighted(mix) {
    let total = 0;
    for (const k in mix) total += mix[k];
    let r = Math.random() * total;
    for (const k in mix) {
      r -= mix[k];
      if (r <= 0) return k;
    }
    return Object.keys(mix)[0];
  }

  _endlessMix() {
    const t = this.elapsed;
    const mix = { ant: 4, fire: 2.2 };
    if (t > 10) mix.sugar = 0.8;
    if (t > 20) mix.soldier = 1.1;
    if (t > 30) mix.leafcutter = 0.9;
    if (t > 45) mix.beetle = 0.7;
    if (t > 55) mix.honeypot = 0.65;
    if (t > 70) { mix.spider = 0.8; mix.army = 1.6; }
    if (t > 85) { mix.wasp = 0.8; mix.acid = 0.95; mix.pillbug = 0.6; }
    if (t > 105) { mix.hopper = 0.85; mix.stinkbug = 0.6; mix.termite = 0.9; }
    if (t > 125) { mix.roach = 0.85; mix.carpenter = 0.75; mix.dragonfly = 0.75; }
    if (t > 150) { mix.centipede = 0.7; mix.hornet = 0.75; mix.mantis = 0.7; }
    if (t > 180) { mix.scorpion = 0.7; mix.firefly = 0.75; mix.bumblebee = 0.65; }
    return mix;
  }

  update(dt) {
    if (!this.level) return;
    this.elapsed += dt;
    const lvl = this.level;
    const isEndless = lvl.id === 'endless' || lvl.id === 'christmas';
    const isDemo = lvl.id === 'demo';
    const isFinite = Number.isFinite(lvl.duration);

    // Check scheduled bosses for standard levels
    if (lvl.bosses) {
      for (let i = 0; i < lvl.bosses.length; i++) {
        const b = lvl.bosses[i];
        if (!this.spawnedBosses.has(i) && this.elapsed >= b.at) {
          this.spawnedBosses.add(i);
          const boss = this.bugs.spawnSingle(b.type);
          if (boss && this.onBossSpawn) this.onBossSpawn(boss);
        }
      }
    }

    // Endless boss every 70s, cycling through all 18 bosses
    if (isEndless && this.elapsed >= this.nextEndlessBoss) {
      const bossPool = [
        'boss_captain', 'boss_stag', 'queen', 'boss_widow', 'boss_acid',
        'boss_wasp', 'boss_rhino', 'boss_roach', 'boss_firelord', 'boss_hopper',
        'boss_centipede', 'boss_hornet', 'boss_overlord', 'boss_mantis',
        'boss_scorpion', 'boss_moth', 'boss_goliath', 'boss_emperor',
      ];
      const idx = Math.floor(this.elapsed / 70) - 1;
      const bType = bossPool[Math.min(bossPool.length - 1, Math.max(0, idx))];
      const hpMul = 1 + Math.floor(this.elapsed / 180) * 0.35;
      const boss = this.bugs.spawnSingle(bType, { hpMul });
      this.nextEndlessBoss += 70;
      if (boss && this.onBossSpawn) this.onBossSpawn(boss);
    }

    // Stop regular spawning once finite level duration ends
    if (isFinite && this.elapsed >= lvl.duration) return;

    let rate;
    let mix;
    let speedMul = 1;
    if (isEndless) {
      rate = Math.min(6.0, 1.0 + this.elapsed * 0.025);
      mix = this._endlessMix();
      speedMul = 1 + Math.min(0.4, this.elapsed * 0.0012);
    } else if (isDemo) {
      rate = lvl.rate[0];
      mix = lvl.mix;
    } else {
      const t = Math.min(1, this.elapsed / lvl.duration);
      rate = lvl.rate[0] + (lvl.rate[1] - lvl.rate[0]) * t;
      mix = lvl.mix;
    }

    this.budget += rate * dt;

    let safety = 0;
    while (this.budget >= 1 && safety < 6) {
      safety++;
      const type = this._pickWeighted(mix);
      if (BUGS[type]?.trail && Math.random() < 0.65 && this.budget >= 3) {
        const maxLen = type === 'army' ? 5 + Math.floor(Math.random() * 4) : 4 + Math.floor(Math.random() * 5);
        const count = Math.min(Math.floor(this.budget), maxLen);
        const spawned = this.bugs.spawnTrail(type, count, { speedMul });
        this.budget -= Math.max(1, spawned * 0.72);
      } else {
        this.bugs.spawnSingle(type, { speedMul });
        this.budget -= 1;
      }
    }
  }

  isComplete() {
    if (!this.level || !Number.isFinite(this.level.duration)) return false;
    if (this.elapsed < this.level.duration) return false;
    if (this.level.bosses && this.spawnedBosses.size < this.level.bosses.length) return false;
    if (this.bugs.bosses.length > 0) return false;
    return true;
  }

  timeRemaining() {
    if (!this.level || !Number.isFinite(this.level.duration)) return this.elapsed;
    return Math.max(0, this.level.duration - this.elapsed);
  }
}
