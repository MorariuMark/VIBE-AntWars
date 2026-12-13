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
  musicMuted: false,
  quality: 'auto',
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
  constructor(platform = null) {
    this.platform = platform;
    this.data = this.load();
  }

  _getItem(key) {
    if (this.platform) return this.platform.getItem(key);
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  _setItem(key, val) {
    if (this.platform) {
      this.platform.setItem(key, val);
      return;
    }
    try {
      localStorage.setItem(key, val);
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  load() {
    try {
      const raw = this._getItem(STORAGE_KEY) || this._getItem('ant_wars_save_v1');
      if (!raw) return DEFAULT_DATA();
      const parsed = JSON.parse(raw);
      const validQuality = ['auto', 'high', 'medium', 'low'].includes(parsed.quality) ? parsed.quality : 'auto';
      return {
        ...DEFAULT_DATA(),
        ...parsed,
        uiStyle: parsed.uiStyle === 'classic' ? 'classic' : 'pixel3d',
        quality: validQuality,
        musicMuted: !!parsed.musicMuted,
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
    this._setItem(STORAGE_KEY, JSON.stringify(this.data));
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
    // Preserve permanent meta-progression while resetting the active 3-life run
    this.data.runLevel = 1;
    this.data.lives = 3;
    this.data.donutSegments = null;
    this.data.defenses = [];
    this.data.runScore = 0;
    this.data.runSquashed = 0;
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

  toggleMusicMute() {
    this.data.musicMuted = !this.data.musicMuted;
    this.save();
    return this.data.musicMuted;
  }

  setQuality(q) {
    this.data.quality = ['auto', 'high', 'medium', 'low'].includes(q) ? q : 'auto';
    this.save();
    return this.data.quality;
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
