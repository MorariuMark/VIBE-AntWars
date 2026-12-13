import * as THREE from 'three';
import { LEVELS, ENDLESS, CHRISTMAS_ENDLESS, DEMO } from '../data/levels.js';
import { DEFENSES, POWERUPS, POWERUP_TYPES, computeStats, healCost } from '../data/upgrades.js';
import { Save } from './Save.js';
import { Audio } from './Audio.js';
import { Platform } from './Platform.js';
import { Stage } from '../world/Stage.js';
import { Environment } from '../world/Environment.js';
import { WinterFX } from '../world/WinterFX.js';
import { Donut, DONUT_R, DONUT_T } from '../models/Donut.js';
import { Hand } from '../models/Hand.js';
import { Particles, Splats, Rings } from '../systems/Particles.js';
import { BugManager } from '../systems/BugManager.js';
import { PowerUps } from '../systems/PowerUps.js';
import { Defenses } from '../systems/Defenses.js';
import { Waves } from '../systems/Waves.js';
import { UI } from '../ui/UI.js';

export class Game {
  constructor(container, uiRoot, platform = null) {
    this.platform = platform || new Platform();
    this.save = new Save(this.platform);
    this.audio = new Audio(this.save);
    if (this.platform.portalMuted) this.audio.setPortalMuted(true);
    this.stage = new Stage(container, this.save.data.quality);
    this.env = new Environment(this.stage.scene);
    this.winterFX = new WinterFX(this);
    this.donut = new Donut(this.stage.scene);
    this.hand = new Hand(this.stage.scene);
    this.particles = new Particles(this.stage.scene);
    this.splats = new Splats(this.stage.scene);
    this.rings = new Rings(this.stage.scene);
    this.bugs = new BugManager(this);
    this.powerUps = new PowerUps(this);
    this.defenses = new Defenses(this);
    this.waves = new Waves(this.bugs);

    this.state = 'menu'; // menu | playing | paused | won | lost | build
    this.currentLevel = DEMO;
    this.pendingNextLevel = this.save.data.runLevel || 1;
    this.selectedDefense = 'stick';
    this._levelStartDefenses = [];
    this._pendingBuildPalette = null;
    this._adActive = false;
    this._revivedThisLevel = false;
    this._doubledThisResult = false;
    this._healedViaAdThisShop = false;
    this._levelsSinceAd = 0;
    this._pendingGameOverReset = false;
    this.squashedCount = 0;
    this.levelCrumbs = 0;
    this.streak = 0;
    this.bestRunStreak = this.save.data.bestStreak || 0;
    this.score = this.save.data.runScore || 0;
    this.stats = computeStats(this.save.data.upgrades);
    this._lastTime = performance.now();
    this._target = new THREE.Vector3(3, 0, 3);

    this.ui = new UI(uiRoot, this);

    this.platform.onMuteChange = (muted) => {
      if (!this._adActive) {
        this.audio.setPortalMuted(muted);
        this.ui.refreshMute();
        this.ui.refreshMenu();
      }
    };

    this.hand.onImpact = (x, z, mega) => this._handleImpact(x, z, mega);
    this.waves.onBossSpawn = (boss) => {
      this.audio.boss();
      this.stage.shake(0.38);
      this.ui.showTip(`⚠️ ${boss.def.name.toUpperCase()} APPROACHING! ${boss.def.desc}`);
    };

    this._bindInput();
    this._enterMenuDemo();
    this._loop(this._lastTime);
  }

  get streakMultiplier() {
    return 1 + Math.min(2.0, this.streak * 0.08);
  }

  _bindInput() {
    const dom = this.stage.renderer.domElement;

    const updatePointer = (clientX, clientY, isTouch = false) => {
      const targetY = isTouch ? Math.max(0, clientY - 28) : clientY;
      const p = this.stage.screenToGround(clientX, targetY);
      if (!p) return null;
      const B = this.stage.bounds;
      p.x = THREE.MathUtils.clamp(p.x, B.minX + 0.5, B.maxX - 0.5);
      p.z = THREE.MathUtils.clamp(p.z, B.minZ + 0.5, B.maxZ - 0.5);
      this._target.copy(p);
      if (this.state === 'playing') {
        this.hand.setTarget(p.x, p.z);
      } else if (this.state === 'build') {
        this.defenses.setGhost(true, this.selectedDefense, p.x, p.z);
      }
      return p;
    };

    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.addEventListener('pointermove', (e) => {
      if (this._adActive) return;
      if (this.state === 'playing' || this.state === 'build') {
        updatePointer(e.clientX, e.clientY, e.pointerType === 'touch');
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      if (this._adActive) return;
      this.audio.unlock();
      if (this.state === 'playing') {
        const p = updatePointer(e.clientX, e.clientY, e.pointerType === 'touch') || this._target;
        this.hand.slam(p.x, p.z);
      } else if (this.state === 'build') {
        const p = updatePointer(e.clientX, e.clientY, e.pointerType === 'touch') || this._target;
        this._handleBuildClick(p.x, p.z);
      }
    });

    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
        }
      }
      if (this._adActive) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (this.state === 'playing' || this.state === 'paused') this.togglePause();
      } else if (e.key === 'm' || e.key === 'M') {
        this.save.toggleMute();
        this.audio.refreshMusicState();
        this.ui.refreshMute();
        this.ui.refreshMenu();
      } else if (this.state === 'playing') {
        if (e.key === ' ') {
          this.audio.unlock();
          this.hand.slam(this._target.x, this._target.z);
        } else {
          let key = null;
          if (/^(Digit|Numpad)([0-9])$/.test(e.code)) {
            key = RegExp.$2;
          } else if (e.code === 'Minus' || e.key === '-') {
            key = '-';
          } else if (e.code === 'Equal' || e.key === '=') {
            key = '=';
          }
          if (key) {
            const match = this.powerUps.getTypeForHotkey(key);
            if (match) this.usePowerUp(match);
          }
        }
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'playing') this.togglePause();
        this.audio.suspend();
      } else if (!this._adActive) {
        this.audio.resume();
      }
    });

    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.togglePause();
      this.audio.suspend();
    });

    window.addEventListener('focus', () => {
      if (!this._adActive && !document.hidden) {
        this.audio.resume();
      }
    });
  }

  _enterMenuDemo() {
    this._commitPendingGameOverReset();
    this.state = 'menu';
    this.platform.gameplayStop();
    this.audio.setMusicMode('menu');
    this.currentLevel = DEMO;
    this._pendingBuildPalette = null;
    this.stage.setZoom(1);
    this.stage.setTheme(DEMO.theme);
    this.env.setWinter(false);
    this.env.setBlanket(DEMO.blanket);
    this.winterFX.setActive(false);
    this.ui.setChristmasMode(false);
    this.donut.reset(100, DEMO.frosting);
    this.bugs.clear();
    this.splats.clear();
    this.particles.clear();
    this.defenses.clear();
    this.defenses.setGhost(false);
    this.powerUps.reset('demo');
    this.waves.start(DEMO);
    this.hand.visible = false;
    this.ui.showHUD(false);
    this.ui.showBuildBar(false);
    this.ui.showModal('menu');
  }

  _commitPendingGameOverReset() {
    if (!this._pendingGameOverReset) return;
    this._pendingGameOverReset = false;
    this.save.fullGameOverReset();
    this.score = 0;
    this.bestRunStreak = 0;
    this.stats = computeStats(this.save.data.upgrades);
    this.defenses.clear();
    this.pendingNextLevel = 1;
  }

  goToMenu() {
    this._enterMenuDemo();
  }

  startNewRun() {
    this._pendingGameOverReset = false;
    this.save.resetRun();
    this.score = 0;
    this.streak = 0;
    this.startLevel(1, { freshRun: true });
  }

  async _runWithAd(fn) {
    this._adActive = true;
    const prevState = this.state;
    this.platform.gameplayStop();
    this.audio.setPortalMuted(true);
    try {
      return await fn();
    } finally {
      this._adActive = false;
      this.audio.setPortalMuted(this.platform.portalMuted);
      this.ui.refreshMute();
      if (prevState === 'playing' && this.state === 'playing') {
        this.platform.gameplayStart();
      }
    }
  }

  async maybeShowMidgameAd() {
    if (this._levelsSinceAd < 2 || !this.platform.canShowMidgame()) return false;
    this._levelsSinceAd = 0;
    return this._runWithAd(() => this.platform.showMidgameAd());
  }

  async startLevelWithAd(id, opts = {}) {
    await this.maybeShowMidgameAd();
    this.startLevel(id, opts);
  }

  async enterBuildModeWithAd(nextLevelId) {
    await this.maybeShowMidgameAd();
    this.enterBuildMode(nextLevelId);
  }

  async tryRewardedDoubleCrumbs() {
    if (this._doubledThisResult || this.levelCrumbs <= 0 || !this.platform.supportsAds()) return false;
    const ok = await this._runWithAd(() => this.platform.showRewardedAd());
    if (!ok) return false;
    this._doubledThisResult = true;
    this.save.addCrumbs(this.levelCrumbs);
    this.levelCrumbs *= 2;
    this.audio.buy();
    return true;
  }

  async tryRewardedHeal() {
    if (this._healedViaAdThisShop || !this.platform.supportsAds()) return false;
    const info = this.getCampaignDonutInfo();
    if (info.fraction >= 0.999) return false;
    const ok = await this._runWithAd(() => this.platform.showRewardedAd());
    if (!ok) return false;
    this._healedViaAdThisShop = true;
    this._applyHealFraction(0.5);
    return true;
  }

  async tryRewardedRevive() {
    if (this._revivedThisLevel || !this.platform.supportsAds()) return false;
    const ok = await this._runWithAd(() => this.platform.showRewardedAd());
    if (!ok) return false;
    this._pendingGameOverReset = false;
    this._revivedThisLevel = true;
    const levelId = this.currentLevel?.id || 1;
    this.save.saveRunState({
      runLevel: levelId,
      lives: 3,
      donutSegments: null,
      defenses: this._levelStartDefenses || [],
      runScore: this.score,
      bestStreak: this.bestRunStreak,
    });
    this.startLevel(levelId, { preserveRevive: true });
    this.ui.showTip('💖 REVIVED! All 3 Lives & Full Donut restored — crush the swarm!');
    return true;
  }

  startLevel(id, opts = {}) {
    this._commitPendingGameOverReset();
    const isChristmas = id === 'christmas';
    const isEndless = id === 'endless' || isChristmas;
    const lvl = isChristmas ? CHRISTMAS_ENDLESS : isEndless ? ENDLESS : (LEVELS.find((l) => l.id === id) || LEVELS[0]);
    this.currentLevel = lvl;
    this.stats = computeStats(this.save.data.upgrades);
    this.squashedCount = 0;
    this.levelCrumbs = 0;
    this.streak = 0;
    this.levelBestStreak = 0;
    this._doubledThisResult = false;
    this._healedViaAdThisShop = false;
    if (!opts.preserveRevive) this._revivedThisLevel = false;
    if (opts.freshRun) {
      this.score = 0;
      if (!isEndless) {
        this.save.data.lives = 3;
        this.save.save();
      }
    }

    this.stage.setZoom(isEndless ? 12 : lvl.id);
    this.stage.setTheme(lvl.theme);
    this.env.setWinter(isChristmas);
    if (!isChristmas && !isEndless && this.state === 'build' && !opts.freshRun && this._pendingBuildPalette?.levelId === lvl.id) {
      this.env.setBlanket(this._pendingBuildPalette.palette);
    } else {
      this.env.randomizeBlanket({ christmas: isChristmas });
    }
    this._pendingBuildPalette = null;
    this.winterFX.setActive(isChristmas);
    this.ui.setChristmasMode(isChristmas);
    if (isChristmas) {
      this.winterFX.reset();
      this.audio.jingle();
    }

    if (!isEndless && !opts.freshRun && this.save.data.donutSegments) {
      this.donut.loadSegments(this.stats.donutHP, this.save.data.donutSegments, lvl.frosting);
      if (this.donut.hp <= 0.1) {
        this.donut.reset(this.stats.donutHP, lvl.frosting);
      }
    } else {
      this.donut.reset(this.stats.donutHP, lvl.frosting);
    }

    if (!isEndless && !opts.freshRun) {
      this.defenses.loadList(this.save.data.defenses);
    } else {
      this.defenses.clear();
    }
    this._levelStartDefenses = isEndless ? [] : this.defenses.exportList();
    this.defenses.setGhost(false);

    this.hand.setStats(this.stats.radius, this.stats.cooldown);
    this.hand.megaMul = this.stats.spells.megaRadiusMul;
    this.hand.mega = false;
    this.hand.setMode('thumb');
    this.hand.visible = true;

    this.bugs.clear();
    this.splats.clear();
    this.particles.clear();
    this.powerUps.reset(lvl.id);
    this.waves.start(lvl);

    this.state = 'playing';
    this.platform.gameplayStart();
    this.audio.setMusicMode(isChristmas ? 'christmas' : 'play');
    this.ui.showModal(null);
    this.ui.showBuildBar(false);
    this.ui.showHUD(true);
    if (lvl.id === 1) {
      const isTouch = document.body.classList.contains('touch-device');
      this.ui.showTip(
        isTouch
          ? 'Tap ants to squash! Collect crystals to auto-cast spells.'
          : 'Click ants to squash! Collect crystals to auto-cast spells · 1-9 for inventory.',
      );
    } else if (lvl.tip) {
      this.ui.showTip(lvl.tip);
    }
  }

  restartLevel() {
    this.startLevel(this.currentLevel.id);
  }

  enterBuildMode(nextLevelId) {
    const id = Math.min(LEVELS.length, Math.max(1, nextLevelId || this.save.data.runLevel || 1));
    const lvl = LEVELS.find((l) => l.id === id) || LEVELS[0];
    this.pendingNextLevel = id;
    this.stats = computeStats(this.save.data.upgrades);
    this.stage.setZoom(lvl.id);
    this.stage.setTheme(lvl.theme);
    this.env.setWinter(false);
    const buildPalette = this.env.randomizeBlanket({ christmas: false });
    this._pendingBuildPalette = { levelId: id, palette: buildPalette };
    this.winterFX.setActive(false);
    this.ui.setChristmasMode(false);

    if (this.save.data.donutSegments) {
      this.donut.loadSegments(this.stats.donutHP, this.save.data.donutSegments, lvl.frosting);
    } else {
      this.donut.reset(this.stats.donutHP, lvl.frosting);
    }
    this.defenses.loadList(this.save.data.defenses);
    this.defenses.setGhost(true, this.selectedDefense, this._target.x, this._target.z);

    this.bugs.clear();
    this.splats.clear();
    this.particles.clear();
    this.powerUps.clearPickups();
    this.powerUps.clearZones();
    this.hand.visible = false;

    this.state = 'build';
    this.platform.gameplayStop();
    this.audio.setMusicMode('menu');
    this.ui.showModal(null);
    this.ui.showHUD(false);
    this.ui.showBuildBar(true);
    this.ui.refreshBuildBar();
  }

  _handleBuildClick(x, z) {
    if (this.selectedDefense === 'remove') {
      const target = this.defenses.findAt(x, z);
      if (target) {
        const refund = this.defenses.remove(target);
        this.save.addCrumbs(refund);
        this.save.saveRunState({ defenses: this.defenses.exportList() });
        this.audio.click();
        this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(x, 0.7, z)), `+${refund} 🍪`, '#ffe28a');
        this.ui.refreshBuildBar();
      }
      return;
    }

    const def = DEFENSES[this.selectedDefense];
    if (!def) return;
    if (!this.defenses.canPlace(x, z, this.selectedDefense)) {
      this.audio.miss();
      this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(x, 0.7, z)), 'CAN\'T PLACE HERE', '#ff6b6b');
      return;
    }
    if (!this.save.spendCrumbs(def.cost)) {
      this.audio.miss();
      this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(x, 0.7, z)), 'NEED MORE CRUMBS!', '#ff6b6b');
      return;
    }
    this.defenses.add(this.selectedDefense, x, z, null, this.defenses.ghostSeed);
    this.defenses.cycleGhostSeed();
    this.defenses.setGhost(true, this.selectedDefense, x, z);
    this.save.saveRunState({ defenses: this.defenses.exportList() });
    this.audio.place();
    this.particles.burst(x, z, { count: 8, color: '#fff2d6', speed: 3, up: 2.5, size: 0.08 });
    this.ui.refreshBuildBar();
  }

  getCampaignDonutInfo() {
    if (this.state !== 'menu') {
      return { fraction: this.donut.fraction, hp: this.donut.hp, maxHP: this.donut.maxHP };
    }
    const maxHP = computeStats(this.save.data.upgrades).donutHP;
    const segs = this.save.data.donutSegments;
    if (!segs || !segs.length) return { fraction: 1, hp: maxHP, maxHP };
    const frac = segs.reduce((a, b) => a + b, 0) / segs.length;
    return { fraction: frac, hp: maxHP * frac, maxHP };
  }

  _applyHealFraction(amount) {
    if (this.state === 'menu') {
      const segs = [...(this.save.data.donutSegments || Array(14).fill(1))];
      let pool = Math.min(segs.length - segs.reduce((a, b) => a + b, 0), segs.length * amount);
      const order = segs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
      while (pool > 0.001) {
        let any = false;
        for (const o of order) {
          if (segs[o.i] < 1) {
            const add = Math.min(1 - segs[o.i], pool / order.length + 0.05);
            segs[o.i] += add;
            pool -= add;
            any = true;
            if (pool <= 0.001) break;
          }
        }
        if (!any) break;
      }
      this.save.saveRunState({ donutSegments: segs });
    } else {
      this.donut.heal(amount);
      this.save.saveRunState({ donutSegments: this.donut.exportSegments() });
      this.particles.burst(0, 0, {
        count: 18,
        colors: ['#ff85b3', '#ffe28a', '#7ee07e'],
        speed: 4.5,
        up: 4.5,
        size: 0.11,
        y: 0.9,
      });
    }
    this.audio.heal();
  }

  healDonut() {
    const lv = typeof this.currentLevel?.id === 'number' ? this.currentLevel.id : (this.save.data.runLevel || 1);
    const cost = healCost(lv);
    const info = this.getCampaignDonutInfo();
    if (info.fraction >= 0.999) return false;
    if (!this.save.spendCrumbs(cost)) return false;
    this._applyHealFraction(0.25);
    return true;
  }

  onCoreUpgradeBought(id) {
    this.stats = computeStats(this.save.data.upgrades);
    if (id === 'donut' && this.state !== 'menu') {
      this.donut.addMaxHP(this.stats.donutHP);
      this.save.saveRunState({ donutSegments: this.donut.exportSegments() });
    }
  }

  _syncPlayMusic() {
    if (this.currentLevel?.id === 'christmas') {
      this.audio.setMusicMode('christmas');
    } else if (this.bugs.bosses.length > 0) {
      this.audio.setMusicMode('boss');
    } else {
      this.audio.setMusicMode('play');
    }
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.platform.gameplayStop();
      this.audio.setMusicMode('menu');
      this.ui.showModal('pause');
    } else if (this.state === 'paused' && !this._adActive) {
      this.state = 'playing';
      this.platform.gameplayStart();
      this._syncPlayMusic();
      this.ui.showModal(null);
    }
  }

  usePowerUp(type) {
    if (this.state !== 'playing') return;
    if (this.powerUps.activate(type)) {
      const msg = POWERUPS[type].name.toUpperCase() + '!';
      const p = this.powerUps.decoyPos || this._target;
      this.ui.spawnWorldFloat(
        this.stage.worldToScreen(new THREE.Vector3(p.x, 0.8, p.z)),
        msg,
        POWERUPS[type].color,
      );
    }
  }

  _rewardKill(b, { burned = false, drowned = false, poison = false, showPopup = true } = {}) {
    this.squashedCount++;
    const mult = this.stats.crumbMult * this.streakMultiplier;
    const earned = Math.max(1, Math.round(b.def.crumbs * mult));
    this.save.addCrumbs(earned);
    this.levelCrumbs += earned;
    this.score += Math.round((b.def.crumbs * 15) * this.streakMultiplier);

    if (burned) {
      this.particles.burst(b.x, b.z, { count: 7, colors: ['#1f1c1a', '#ff5226', '#4a433f'], speed: 3, up: 3, size: 0.09 });
    } else if (drowned) {
      this.audio.drown();
      this.particles.burst(b.x, b.z, { count: 8, colors: ['#5bd6ff', '#bfe8ff'], speed: 3.2, up: 3.5, size: 0.08 });
    } else {
      this.splats.add(b.x, b.z, b.def.scale * 0.9, poison ? '#88d424' : b.def.splat);
      this.particles.burst(b.x, b.z, {
        count: b.def.boss ? 28 : 6,
        color: poison ? '#a8eb34' : b.def.splat,
        speed: b.def.boss ? 6 : 3.2,
        up: b.def.boss ? 5 : 2.5,
        size: b.def.boss ? 0.18 : 0.08,
      });
    }

    if (b.def.honeyBurst) {
      this.bugs.stunArea(b.x, b.z, 2.7, 2.0);
      this.rings.spawn(b.x, b.z, 2.7, '#ffbe2e', 0.45);
      this.particles.burst(b.x, b.z, { count: 16, colors: ['#ffbe2e', '#ffd966', '#ffe89e'], speed: 5, up: 3.8, size: 0.12 });
      this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(b.x, 0.9, b.z)), 'HONEY SPLASH!', '#ffbe2e');
    }

    if (b.def.stinkCloud) {
      this.bugs.enrageArea(b.x, b.z, 2.8, 3.0);
      this.rings.spawn(b.x, b.z, 2.8, '#8ab832', 0.45);
      this.particles.burst(b.x, b.z, { count: 14, colors: ['#78993a', '#a3c94f'], speed: 4, up: 3, size: 0.12 });
      this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(b.x, 0.9, b.z)), 'STINK ENRAGE!', '#b8e048');
    }

    if (showPopup) {
      this.ui.addCrumbToast(earned);
    }
    return earned;
  }

  onFireTick(hx, hz, radius, dmg) {
    let totalEarned = 0;
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      if (Math.hypot(b.x - hx, b.z - hz) <= radius + b.def.radius * 0.5) {
        if (b.def.fireImmune) continue;
        b.burnT = 0.35;
        if (this.bugs.damageBug(b, dmg, { fire: true, dot: true }) === 'killed') {
          totalEarned += this._rewardKill(b, { burned: true, showPopup: false });
        }
      }
    }
    if (totalEarned > 0) this.ui.addCrumbToast(totalEarned);
  }

  onLemonTick(hx, hz, radius, dmg, slow) {
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      if (Math.hypot(b.x - hx, b.z - hz) <= radius + b.def.radius * 0.5) {
        b.poisonT = Math.max(b.poisonT, 2.2);
        b.poisonDps = Math.max(b.poisonDps, this.stats.spells.lemonDps * 1.45);
        b.poisonSlow = Math.min(b.poisonSlow, slow);
        if (this.bugs.damageBug(b, dmg, { dot: true }) === 'killed') {
          this._rewardKill(b, { poison: true });
        }
      }
    }
  }

  onBladeTick(hx, hz, radius, dmg) {
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      const dx = b.x - hx, dz = b.z - hz;
      const d = Math.hypot(dx, dz);
      if (d <= radius + b.def.radius * 0.5) {
        // Tangential + outward fling from spinning fan
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
        const tx = -nz, tz = nx;
        const kb = b.def.boss ? 0.6 : 4.2;
        b.kvx = (nx * 0.65 + tx * 0.75) * kb;
        b.kvz = (nz * 0.65 + tz * 0.75) * kb;
        const outcome = this.bugs.damageBug(b, dmg, { dot: true });
        if (outcome === 'killed') {
          this._rewardKill(b);
        } else if (outcome === 'hit') {
          b.flash = 0.6;
        }
      }
    }
  }

  onZapTick(zx, zz, range, dmg) {
    // Pick nearest flying bug first, otherwise nearest ground bug
    let target = null;
    let bestScore = Infinity;
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      const d = Math.hypot(b.x - zx, b.z - zz);
      if (d > range + b.def.radius) continue;
      const score = b.def.flying ? d * 0.45 : d;
      if (score < bestScore) {
        bestScore = score;
        target = b;
      }
    }
    if (!target) return;
    this.powerUps.flashZapBolt(target.x, target.z);
    this.audio.zap();
    const effDmg = target.def.flying ? dmg * 2.0 : dmg;
    const outcome = this.bugs.damageBug(target, effDmg, { ignoreArmor: true });
    this.particles.burst(target.x, target.z, { count: 6, color: '#6ce5ff', speed: 3.5, up: 3, size: 0.08 });
    if (outcome === 'killed') {
      this._rewardKill(target);
    } else if (outcome === 'hit') {
      target.stun = Math.max(target.stun, target.def.boss ? 0.08 : 0.35);
    }
  }

  onSaltTick(hx, hz, radius, dmg) {
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone' || b.def.flying) continue;
      if (Math.hypot(b.x - hx, b.z - hz) <= radius + b.def.radius * 0.5) {
        if (this.bugs.damageBug(b, dmg, { dot: true }) === 'killed') {
          this._rewardKill(b);
        }
      }
    }
  }

  onVacuumTick(hx, hz, radius, dmg, pull) {
    let earned = 0;
    for (const b of this.bugs.bugs) {
      if (b.state === 'dead' || b.state === 'gone') continue;
      const dx = hx - b.x, dz = hz - b.z;
      const d = Math.hypot(dx, dz);
      if (d > radius + b.def.radius * 0.5) continue;
      if (d > 0.15) {
        const str = pull * (b.def.boss ? 0.18 : 1.0);
        b.kvx += (dx / d) * str * 0.15;
        b.kvz += (dz / d) * str * 0.15;
      }
      if (d < radius * 0.72) {
        const outcome = this.bugs.damageBug(b, dmg * (b.def.flying ? 1.4 : 1), { dot: true });
        if (outcome === 'killed') {
          earned += this._rewardKill(b, { showPopup: false });
        }
      }
    }
    if (earned > 0) this.ui.addCrumbToast(earned);
  }

  _handleImpact(x, z, mega) {
    this.stats = computeStats(this.save.data.upgrades);
    const sp = this.stats.spells;
    const radius = this.stats.radius * (mega ? sp.megaRadiusMul : 1);
    const damage = this.stats.damage * (mega ? sp.megaDmgMul : 1);

    this.audio.slam(mega);
    this.stage.shake(mega ? 0.5 : 0.16);
    this.rings.spawn(x, z, radius, mega ? '#ffb300' : '#ffffff', mega ? 0.45 : 0.3);
    this.particles.burst(x, z, {
      count: mega ? 26 : 10,
      colors: ['#f5e6cc', '#d7be98', '#ffffff'],
      speed: mega ? 7 : 3.8,
      up: mega ? 5.5 : 3.2,
      size: mega ? 0.16 : 0.09,
    });

    const hitDonut = Math.hypot(x, z) < DONUT_R + DONUT_T + radius * 0.6;
    if (hitDonut) {
      this.donut.impact();
      const tapCoins = this.stats.donutTapCoins || 1;
      this.save.addCrumbs(tapCoins);
      this.levelCrumbs += tapCoins;
      this.ui.spawnWorldFloat(
        this.stage.worldToScreen(new THREE.Vector3(x, 0.75, z)),
        `+${tapCoins} 🪙`,
        '#ffe28a',
      );
    }

    // Collect nearby pickups
    const isChristmas = this.currentLevel?.id === 'christmas';
    const giftsHit = isChristmas && this.winterFX.checkCollect(x, z, radius).length > 0;
    const picked = this.powerUps.checkCollect(x, z, radius);
    for (const pk of picked) {
      if (pk.type === 'heal') {
        this.donut.heal(0.08);
        if (typeof this.currentLevel?.id === 'number') {
          this.save.saveRunState({ donutSegments: this.donut.exportSegments() });
        }
        this.audio.heal();
        this.particles.burst(pk.x, pk.z, { count: 16, colors: ['#ff5c93', '#ffe28a', '#ffffff'], speed: 5, up: 4.5, size: 0.12 });
        this.particles.burst(0, 0, { count: 10, colors: ['#ff85b3', '#7ee07e'], speed: 3.5, up: 4, size: 0.1, y: 0.8 });
        this.ui.spawnWorldFloat(
          this.stage.worldToScreen(new THREE.Vector3(pk.x, 0.85, pk.z)),
          isChristmas ? '+8% COOKIE HP!' : '+8% DONUT HP!',
          '#ff7eb0',
        );
      } else if (!this.powerUps.hasActiveSpell() && this.powerUps.activate(pk.type)) {
        this.particles.burst(pk.x, pk.z, { count: 14, color: pk.color, speed: 5, up: 4.5, size: 0.12 });
        this.ui.spawnWorldFloat(
          this.stage.worldToScreen(new THREE.Vector3(pk.x, 0.8, pk.z)),
          `${POWERUPS[pk.type].name.toUpperCase()}!`,
          pk.color,
        );
      } else {
        this.audio.pickup();
        this.particles.burst(pk.x, pk.z, { count: 14, color: pk.color, speed: 5, up: 4.5, size: 0.12 });
        this.ui.spawnWorldFloat(
          this.stage.worldToScreen(new THREE.Vector3(pk.x, 0.8, pk.z)),
          `+1 ${POWERUPS[pk.type].name}!`,
          pk.color,
        );
      }
    }

    // Hit bugs
    const res = this.bugs.hitArea(x, z, radius, damage, mega);

    if (this.stats.shockRange > 0) {
      this.bugs.shock(x, z, radius, radius + this.stats.shockRange, this.stats.shockStun);
      this.rings.spawn(x, z, radius + this.stats.shockRange, '#ffd56b', 0.35);
    }

    const hitDefense = this.defenses.list.some(
      (df) => Math.hypot(df.x - x, df.z - z) <= radius + (df.def?.radius || 0.7),
    );
    const hitObstacle = (this.env?.getObstacles?.() || []).some(
      (o) => Math.hypot(o.x - x, o.z - z) <= radius + (o.radius || 0.5),
    );
    const hitGadget =
      (this.powerUps.decoyPos && Math.hypot(this.powerUps.decoyPos.x - x, this.powerUps.decoyPos.z - z) <= radius + 0.5) ||
      (this.powerUps.zapPos && Math.hypot(this.powerUps.zapPos.x - x, this.powerUps.zapPos.z - z) <= radius + 0.5);

    // Accuracy Streak evaluation (per level run)
    const hitBug = res.killed.length > 0 || res.hit.length > 0;
    const hitSomethingElse =
      hitDonut ||
      picked.length > 0 ||
      giftsHit ||
      res.dodged.length > 0 ||
      res.missed.length > 0 ||
      res.parried.length > 0 ||
      hitDefense ||
      hitObstacle ||
      hitGadget;
    if (hitBug) {
      this.streak++;
      if (this.streak > this.levelBestStreak) this.levelBestStreak = this.streak;
      if (this.streak > this.bestRunStreak) this.bestRunStreak = this.streak;
      if (this.streak >= 2) {
        this.ui.showStreakPop(this.streak, this.streakMultiplier, false);
      }
    } else if (!hitSomethingElse) {
      if (this.streak >= 2) {
        this.ui.showStreakPop(this.streak, 1, true);
      }
      if (this.streak > 0) this.audio.miss();
      this.streak = 0;
    }

    if (res.parried.length > 0) {
      this.audio.parry();
      for (const b of res.parried) {
        this.particles.burst(b.x, b.z, { count: 10, colors: ['#ffe28a', '#ffffff'], speed: 4.5, up: 3.5, size: 0.09 });
        this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(b.x, 0.85, b.z)), 'PARRY!', '#a3ff57');
      }
    }
    if (res.hit.length > 0) this.audio.armor();
    if (res.dodged.length > 0) {
      this.audio.dodge();
      for (const b of res.dodged) {
        this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(b.x, 0.6, b.z)), 'DODGE!', '#ff77bb');
      }
    }
    if (res.missed.length > 0) {
      const b = res.missed[0];
      this.ui.spawnWorldFloat(this.stage.worldToScreen(new THREE.Vector3(b.x, b.y, b.z)), 'TOO HIGH!', '#ffdf6b');
    }

    if (res.killed.length > 0) {
      this.audio.squash(res.killed.length);
      let totalEarned = 0;
      for (const b of res.killed) {
        totalEarned += this._rewardKill(b, { showPopup: false });
      }

      const comboBonus = res.killed.length >= 2
        ? Math.round(res.killed.length * (res.killed.length - 1) * this.stats.crumbMult * this.streakMultiplier)
        : 0;
      if (comboBonus > 0) {
        this.save.addCrumbs(comboBonus);
        this.levelCrumbs += comboBonus;
        this.score += comboBonus * 10;
        totalEarned += comboBonus;
      }
      this.ui.addCrumbToast(totalEarned);

      if (res.killed.length >= 2) {
        this.ui.spawnWorldFloat(
          this.stage.worldToScreen(new THREE.Vector3(x, 0.9, z)),
          `COMBO x${res.killed.length}! +${totalEarned}`,
          '#ffe28a',
        );
      }
    }
  }

  _finishWin() {
    this.state = 'won';
    this.platform.gameplayStop();
    this.audio.setMusicMode('menu');
    this._levelsSinceAd++;
    this.hand.setMode('thumb');
    this.hand.visible = false;
    this.bugs.fleeAll();
    this.audio.win();

    if (typeof this.currentLevel.id === 'number' && [5, 10, 15, 20].includes(this.currentLevel.id)) {
      this.platform.happytime();
    }

    const pct = this.donut.fraction * 100;
    const stars = pct >= 75 ? 3 : pct >= 40 ? 2 : 1;
    this.save.recordWin(this.currentLevel.id, stars);

    const maxLv = LEVELS.length;
    const nextLv = typeof this.currentLevel.id === 'number'
      ? Math.min(maxLv, this.currentLevel.id + 1)
      : 1;
    this.pendingNextLevel = nextLv;

    if (typeof this.currentLevel.id === 'number') {
      const clearSegments = this.currentLevel.id === maxLv ? null : this.donut.exportSegments();
      const clearDefenses = this.currentLevel.id === maxLv ? [] : this.defenses.exportList();
      this.save.saveRunState({
        runLevel: this.currentLevel.id === maxLv ? 1 : nextLv,
        donutSegments: clearSegments,
        defenses: clearDefenses,
        runScore: this.score,
        runSquashed: (this.save.data.runSquashed || 0) + this.squashedCount,
        bestStreak: this.bestRunStreak,
      });
    }

    this.particles.burst(0, 0, {
      count: 60,
      colors: ['#ff4f6d', '#ffd93b', '#4fc3ff', '#7ee07e', '#ff9a3b'],
      speed: 8,
      up: 9,
      size: 0.16,
      life: 1.6,
      y: 1.2,
    });

    const levelStreak = this.levelBestStreak;
    this.streak = 0;

    this.ui.showResult({
      won: true,
      levelId: this.currentLevel.id,
      stars,
      squashed: this.squashedCount,
      crumbsEarned: this.levelCrumbs,
      donutPct: pct,
      score: this.score,
      bestStreak: levelStreak,
      timeSurvived: this.waves.elapsed,
    });
  }

  _finishLose() {
    this.state = 'lost';
    this.platform.gameplayStop();
    this.audio.setMusicMode('menu');
    this._levelsSinceAd++;
    this.hand.setMode('thumb');
    this.hand.visible = false;
    this.audio.lose();
    const levelStreak = this.levelBestStreak;
    this.streak = 0;
    if (this.currentLevel.id === 'endless' || this.currentLevel.id === 'christmas') {
      const isChristmas = this.currentLevel.id === 'christmas';
      const newBest = isChristmas
        ? this.save.recordChristmas(this.waves.elapsed, this.score)
        : this.save.recordEndless(this.waves.elapsed);
      if (newBest) this.platform.happytime();
      this.ui.showResult({
        won: false,
        gameOver: false,
        livesLeft: this.save.data.lives ?? 3,
        levelId: this.currentLevel.id,
        stars: 0,
        squashed: this.squashedCount,
        crumbsEarned: this.levelCrumbs,
        donutPct: 0,
        score: this.score,
        highScore: isChristmas ? (this.save.data.christmasBestScore || 0) : (this.save.data.bestScore || 0),
        newHighScore: false,
        bestStreak: levelStreak,
        timeSurvived: this.waves.elapsed,
        newBest,
      });
      return;
    }

    const finalScore = this.score;
    const prevBest = this.save.data.bestScore || 0;
    const newHighScore = finalScore > prevBest;
    if (newHighScore) {
      this.save.data.bestScore = finalScore;
      this.save.save();
      this.platform.happytime();
    }

    const livesLeft = Math.max(0, (this.save.data.lives ?? 3) - 1);
    if (livesLeft > 0) {
      // Lost a life: allow retrying the same level with a fresh donut and pre-attempt defenses
      this.save.saveRunState({
        runLevel: this.currentLevel.id,
        lives: livesLeft,
        donutSegments: null,
        defenses: this._levelStartDefenses || [],
        runScore: this.score,
        bestStreak: this.bestRunStreak,
      });
      this.ui.showResult({
        won: false,
        gameOver: false,
        livesLeft,
        levelId: this.currentLevel.id,
        stars: 0,
        squashed: this.squashedCount,
        crumbsEarned: this.levelCrumbs,
        donutPct: 0,
        score: finalScore,
        highScore: this.save.data.bestScore || 0,
        newHighScore,
        bestStreak: levelStreak,
        timeSurvived: this.waves.elapsed,
        newBest: false,
      });
    } else {
      // Out of all 3 lives -> Offer rewarded revive if supported, otherwise reset run (permanent upgrades kept)
      const highScore = this.save.data.bestScore || 0;
      const canRevive = this.platform.supportsAds() && !this._revivedThisLevel;
      if (canRevive) {
        this._pendingGameOverReset = true;
      } else {
        this.save.fullGameOverReset();
        this.score = 0;
        this.bestRunStreak = 0;
        this.stats = computeStats(this.save.data.upgrades);
        this.defenses.clear();
        this.pendingNextLevel = 1;
      }
      this.ui.showResult({
        won: false,
        gameOver: true,
        canRevive,
        livesLeft: 0,
        levelId: this.currentLevel.id,
        stars: 0,
        squashed: this.squashedCount,
        crumbsEarned: this.levelCrumbs,
        donutPct: 0,
        score: finalScore,
        highScore,
        newHighScore,
        bestStreak: levelStreak,
        timeSurvived: this.waves.elapsed,
        newBest: false,
      });
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;

    if (this.state === 'playing' || this.state === 'menu') {
      const isPlaying = this.state === 'playing';
      const isChristmas = isPlaying && this.currentLevel?.id === 'christmas';
      if (isPlaying) {
        this.waves.update(dt);
        this.powerUps.update(dt, true);
        this.defenses.update(dt, true);
        this.hand.update(dt, this.powerUps.rapid > 0);
        if (isChristmas) this.winterFX.update(dt, true);
      } else {
        this.waves.update(dt);
        if (this.donut.fraction < 0.65) {
          this.donut.reset(100, DEMO.frosting);
        }
      }

      this.bugs.update(dt, {
        donut: this.donut,
        env: this.env,
        frozen: this.powerUps.frozen,
        decoy: this.powerUps.decoyPos,
        decoyRange: this.powerUps.decoyRange,
        domeActive: this.powerUps.domeTimer > 0,
        zapper: this.powerUps.zapTimer > 0 ? this.powerUps.zapPos : null,
        gifts: isChristmas ? this.winterFX.gifts : [],
        chillMult: isChristmas ? this.winterFX.chillFactor : 1,
        rainActive: isPlaying && this.powerUps.rainTimer > 0,
        demoMode: !isPlaying,
        eatMult: isPlaying ? this.stats.eatMult : 0.4,
        zones: isPlaying ? this.powerUps.zones : [],
        defenses: this.defenses,
        allowBossAction: isPlaying,
        onBite: (b, dmg, angle) => {
          if (this.powerUps.domeTimer > 0) return;
          this.donut.damage(dmg, angle);
          if (isPlaying) this.audio.bite();
          const rx = Math.cos(angle) * (DONUT_R + DONUT_T * 0.8);
          const rz = Math.sin(angle) * (DONUT_R + DONUT_T * 0.8);
          this.particles.burst(rx, rz, { count: 2, colors: ['#e0a35a', '#f58fb6'], speed: 2.2, up: 2, size: 0.06, y: 0.45, life: 0.45 });
        },
        onDotKill: (b, kind) => {
          this._rewardKill(b, { drowned: kind === 'drown', poison: kind === 'poison' });
        },
        onBugHeal: (b) => {
          this.audio.bugHeal();
          this.rings.spawn(b.x, b.z, 3.2, '#b8ff4d', 0.4);
          this.particles.burst(b.x, b.z, { count: 6, color: '#d9ff4d', speed: 2.5, up: 2.5, size: 0.08 });
        },
        onBossAction: (q, ab) => {
          if (ab === 'rally') {
            this.audio.rally();
            this.rings.spawn(q.x, q.z, 4.5, '#ff8f3a', 0.45);
          } else if (ab === 'acid_trail') {
            // Corrode nearby player defenses and drop a visual green splat
            this.splats.add(q.x, q.z, 1.35, '#59b81d');
            this.rings.spawn(q.x, q.z, 2.4, '#8ee835', 0.38);
            for (let i = this.defenses.list.length - 1; i >= 0; i--) {
              const df = this.defenses.list[i];
              if (Math.hypot(df.x - q.x, df.z - q.z) <= 2.6 + df.def.radius) {
                this.defenses.damage(df, 4.5);
              }
            }
          } else {
            const map = {
              spawn: ['ant'],
              spawn_spiders: ['spider'],
              spawn_wasps: ['wasp'],
              spawn_fire: ['fire'],
              spawn_hornets: ['hornet', 'wasp'],
              spawn_scorpions: ['scorpion', 'termite'],
              overlord: ['fire', 'army', 'soldier'],
              emperor: ['army', 'mantis', 'hornet', 'firefly'],
            };
            const pool = map[ab] || ['ant'];
            for (let k = 0; k < 2; k++) {
              const a = Math.random() * Math.PI * 2;
              const kind = pool[Math.floor(Math.random() * pool.length)];
              const b = this.bugs.spawn(kind, q.x + Math.cos(a) * 1.15, q.z + Math.sin(a) * 1.15);
              if (b) {
                this.particles.burst(b.x, b.z, { count: 4, color: q.def.splat, speed: 2, up: 2, size: 0.07 });
              }
            }
          }
        },
      });

      this.donut.update(dt, now / 1000);
      this.particles.update(dt);
      this.splats.update(dt);
      this.rings.update(dt);

      if (isPlaying) {
        this._syncPlayMusic();
        this.stage.monitorPerformance(dt, true);
        this.ui.updateHUD({
          ants: this.bugs.aliveCount,
          timeSec: this.waves.timeRemaining(),
          isEndless: this.currentLevel.id === 'endless' || isChristmas,
          isChristmas,
          blizzardActive: isChristmas && this.winterFX.blizzardTimer > 0,
          donutFraction: this.donut.fraction,
          crumbs: this.save.data.crumbs,
          lives: this.save.data.lives ?? 3,
          streak: this.streak,
          multiplier: this.streakMultiplier,
          score: this.score,
          levelName: `Lv.${this.currentLevel.id} ${this.currentLevel.name}`,
          powerUps: this.powerUps,
          handMega: this.hand.mega,
          bosses: this.bugs.bosses,
        });

        if (this.donut.hp <= 0) {
          this._finishLose();
        } else if (this.waves.isComplete()) {
          this._finishWin();
        }
      }
    } else if (this.state === 'build') {
      this.donut.update(dt, now / 1000);
      this.particles.update(dt);
      this.defenses.update(dt, false);
    } else if (this.state === 'won' || this.state === 'lost') {
      const isChristmas = this.currentLevel?.id === 'christmas';
      if (isChristmas) this.winterFX.update(dt, false);
      this.bugs.update(dt, {
        donut: this.donut,
        env: this.env,
        frozen: 0,
        decoy: null,
        domeActive: this.powerUps.domeTimer > 0,
        zapper: this.powerUps.zapTimer > 0 ? this.powerUps.zapPos : null,
        gifts: isChristmas ? this.winterFX.gifts : [],
        eatMult: 0,
        zones: [],
        defenses: this.defenses,
        allowBossAction: false,
      });
      this.donut.update(dt, now / 1000);
      this.particles.update(dt);
      this.splats.update(dt);
      this.rings.update(dt);
    }

    this.env.update(dt, now / 1000);
    this.stage.update(dt);
    this.stage.render();
  }
}
