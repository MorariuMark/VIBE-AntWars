import { LEVELS } from '../data/levels.js';

const STORAGE_KEY = 'ant_wars_save_v2';

const DEFAULT_DATA = () => ({
  crumbs: 0,
  unlocked: 1,
  stars: {},
  upgrades: {},
  endlessBest: 0,
  christmasBest: 0,
  christmasBestScore: 0,
  bestScore: 0,
  bestStreak: 0,
  muted: false,
  uiStyle: 'pixel3d',
  // Persistent campaign run state
  runLevel: 1,
  lives: 3,
  donutSegments: null,
  defenses: [],
  runScore: 0,
  runSquashed: 0,
});

export class Save {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('ant_wars_save_v1');
      if (!raw) return DEFAULT_DATA();
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_DATA(),
        ...parsed,
        uiStyle: parsed.uiStyle === 'classic' ? 'classic' : 'pixel3d',
        lives: typeof parsed.lives === 'number' && parsed.lives >= 1 ? Math.min(3, Math.floor(parsed.lives)) : 3,
        stars: { ...(parsed.stars || {}) },
        upgrades: { ...(parsed.upgrades || {}) },
        defenses: Array.isArray(parsed.defenses) ? parsed.defenses : [],
      };
    } catch {
      return DEFAULT_DATA();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  reset() {
    this.data = DEFAULT_DATA();
    this.save();
  }

  addCrumbs(n) {
    if (n <= 0) return;
    this.data.crumbs += Math.round(n);
    this.save();
  }

  spendCrumbs(n) {
    if (n < 0 || this.data.crumbs < n) return false;
    this.data.crumbs -= n;
    this.save();
    return true;
  }

  recordWin(levelId, stars) {
    const prev = this.data.stars[levelId] || 0;
    this.data.stars[levelId] = Math.max(prev, stars);
    if (typeof levelId === 'number') {
      this.data.unlocked = Math.max(this.data.unlocked, Math.min(LEVELS.length, levelId + 1));
    }
    this.save();
  }

  saveRunState({ runLevel, lives, donutSegments, defenses, runScore, runSquashed, bestStreak }) {
    if (runLevel !== undefined) this.data.runLevel = runLevel;
    if (lives !== undefined) this.data.lives = lives;
    if (donutSegments !== undefined) this.data.donutSegments = donutSegments;
    if (defenses !== undefined) this.data.defenses = defenses;
    if (runScore !== undefined) {
      this.data.runScore = runScore;
      if (runScore > this.data.bestScore) this.data.bestScore = runScore;
    }
    if (runSquashed !== undefined) this.data.runSquashed = runSquashed;
    if (bestStreak !== undefined && bestStreak > this.data.bestStreak) {
      this.data.bestStreak = bestStreak;
    }
    this.save();
  }

  resetRun() {
    this.data.runLevel = 1;
    this.data.lives = 3;
    this.data.donutSegments = null;
    this.data.defenses = [];
    this.data.runScore = 0;
    this.data.runSquashed = 0;
    this.save();
  }

  fullGameOverReset() {
    const keepBestScore = this.data.bestScore || 0;
    const keepChristmasBest = this.data.christmasBest || 0;
    const keepChristmasScore = this.data.christmasBestScore || 0;
    const keepMuted = !!this.data.muted;
    const keepUiStyle = this.data.uiStyle === 'classic' ? 'classic' : 'pixel3d';
    this.data = {
      ...DEFAULT_DATA(),
      bestScore: keepBestScore,
      christmasBest: keepChristmasBest,
      christmasBestScore: keepChristmasScore,
      muted: keepMuted,
      uiStyle: keepUiStyle,
    };
    this.save();
  }

  recordEndless(sec) {
    if (sec > this.data.endlessBest) {
      this.data.endlessBest = Math.floor(sec);
      this.save();
      return true;
    }
    return false;
  }

  recordChristmas(sec, score = 0) {
    const s = Math.floor(sec);
    let newBest = false;
    if (s > (this.data.christmasBest || 0)) {
      this.data.christmasBest = s;
      newBest = true;
    }
    if (score > (this.data.christmasBestScore || 0)) {
      this.data.christmasBestScore = score;
    }
    this.save();
    return newBest;
  }

  getUpgrade(id) {
    return this.data.upgrades[id] || 0;
  }

  buyUpgrade(id, cost) {
    if (!this.spendCrumbs(cost)) return false;
    this.data.upgrades[id] = (this.data.upgrades[id] || 0) + 1;
    this.save();
    return true;
  }

  toggleMute() {
    this.data.muted = !this.data.muted;
    this.save();
    return this.data.muted;
  }

  setUiStyle(style) {
    this.data.uiStyle = style === 'classic' ? 'classic' : 'pixel3d';
    this.save();
    return this.data.uiStyle;
  }

  toggleUiStyle() {
    return this.setUiStyle(this.data.uiStyle === 'classic' ? 'pixel3d' : 'classic');
  }
}
