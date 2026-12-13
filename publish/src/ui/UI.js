import { LEVELS } from '../data/levels.js';
import { BUGS, BUG_TYPES } from '../data/bugs.js';
import {
  UPGRADES,
  SPELL_UPGRADES,
  POWERUPS,
  POWERUP_TYPES,
  DEFENSES,
  DEFENSE_TYPES,
  healCost,
  computeStats,
} from '../data/upgrades.js';
import { MAX_DEFENSES } from '../systems/Defenses.js';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export class UI {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.activeModal = 'menu';
    this.shopReturnTo = 'menu';
    this.settingsReturnTo = 'menu';
    this.shopTab = 'core'; // core | spells
    this._renderSkeleton();
    this.applyUiStyle();
  }

  _renderSkeleton() {
    this.root.innerHTML = `
      <div class="freeze-vignette" id="freeze-vignette"></div>
      <div class="rain-vignette" id="rain-vignette"></div>
      <div class="snow-vignette" id="snow-vignette"></div>
      <div class="world-float-layer" id="world-floats"></div>
      <div class="streak-pop-layer" id="streak-pop-layer"></div>

      <div class="hud" id="hud">
        <div class="hud-top-left">
          <div class="ants-counter outlined">
            <span>🐜</span>
            <span id="hud-ants">ANTS: 0</span>
          </div>
          <div class="lives-badge outlined" id="hud-lives">❤️❤️❤️</div>
          <div class="hud-controls">
            <button class="icon-btn" id="btn-pause" title="Pause (Esc)">⏸ Pause</button>
            <button class="icon-btn" id="btn-mute" title="Mute (M)">🔊</button>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="timer-text outlined" id="hud-timer">00:00</div>
          <div class="donut-label outlined" id="hud-donut-pct">DONUT: 100%</div>
          <div class="hp-bar-wrap">
            <div class="hp-bar-fill" id="hud-hp-bar"></div>
          </div>
          <div class="boss-bar-wrap" id="boss-bar-wrap">
            <div class="boss-label outlined" id="boss-label">👑 BOSS</div>
            <div class="boss-hp-outer"><div class="boss-hp-fill" id="boss-hp-fill"></div></div>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="crumbs-badge">🍪 <span id="hud-crumbs">0</span></div>
          <div class="score-badge outlined" id="hud-score">Score: 0</div>
          <div class="level-badge outlined" id="hud-level">Level 1</div>
        </div>

        <div class="tip-banner" id="tip-banner"></div>

        <div class="powerup-bar" id="powerup-bar">
          ${POWERUP_TYPES.map((t) => {
            const p = POWERUPS[t];
            return `
              <button class="pu-btn hidden" data-pu="${t}" title="${p.name}: ${p.desc} (Key ${p.key})">
                <span class="pu-key">${p.key}</span>
                <span class="pu-count" id="pu-count-${t}">0</span>
                <span class="pu-icon">${p.icon}</span>
                <span class="pu-name">${p.short}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="crumb-toasts" id="crumb-toasts"></div>
      </div>

      <div class="build-bar" id="build-bar">
        <div class="build-top">
          <span class="build-title" id="build-title">Prepare Defenses for Lv.2</span>
          <span class="build-meta" id="build-lives">❤️❤️❤️</span>
          <span class="build-meta" id="build-donut">Donut: 100%</span>
          <span class="build-meta" id="build-count">Defenses: 0/12</span>
          <span class="crumbs-pill">🍪 <span id="build-crumbs">0</span></span>
        </div>
        <div class="build-bottom">
          ${DEFENSE_TYPES.map((t) => {
            const d = DEFENSES[t];
            return `
              <button class="def-btn" data-def="${t}" title="${d.name}: ${d.desc}">
                <span class="def-icon">${d.icon}</span>
                <span class="def-name">${d.name}</span>
                <span class="def-cost">${d.cost} 🍪</span>
              </button>
            `;
          }).join('')}
          <button class="def-btn remove" data-def="remove" title="Click a defense to remove it (50% refund)">
            <span class="def-icon">🗑️</span>
            <span class="def-name">Remove</span>
            <span class="def-cost">Refund</span>
          </button>
          <button class="btn sm pink" id="build-shop">Shop & Heal</button>
          <button class="btn sm green" id="build-start">Start Level ▶</button>
        </div>
      </div>

      <div class="modal-backdrop transparent-bg active" id="modal-menu">
        <div class="panel compact">
          <h1 class="title-logo">ANT WARS</h1>
          <p class="subtitle">Donut Defense — Precision thumb crushes, spells & defenses!</p>
          <div class="menu-meta-row">
            <span class="meta-pill gold">🏆 High Score: <strong id="menu-highscore">0</strong></span>
            <span class="meta-pill lives" id="menu-lives">❤️❤️❤️</span>
          </div>
          <div class="btn-stack">
            <button class="btn pink" id="menu-play">Play Level 1</button>
            <button class="btn sm secondary" id="menu-new-run" style="display:none">Start Fresh Run (Lv.1)</button>
            <button class="btn" id="menu-levels">Level Select</button>
            <button class="btn green" id="menu-shop">Upgrades & Heal (<span id="menu-crumbs">0</span> 🍪)</button>
            <button class="btn secondary" id="menu-endless" disabled>Endless Swarm (Beat Lv.5)</button>
            <button class="btn christmas" id="menu-christmas">🎄 Christmas Endless</button>
          </div>
          <div class="btn-row">
            <button class="btn sm" id="menu-guide">📖 Bug Guide</button>
            <button class="btn sm blue" id="menu-settings">⚙️ Settings</button>
            <button class="btn sm secondary" id="menu-mute">🔊 Sound: ON</button>
            <button class="btn sm danger" id="menu-reset">🗑️ Reset All</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-guide">
        <div class="panel">
          <div class="panel-header">
            <h2>Picnic Bug & Boss Guide</h2>
            <div class="crumbs-pill">${BUG_TYPES.length} Species</div>
          </div>
          <div class="guide-grid" id="guide-grid"></div>
          <div class="btn-row">
            <button class="btn secondary" id="guide-back">Back</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-levels">
        <div class="panel">
          <div class="panel-header">
            <h2>Select Level (1–${LEVELS.length})</h2>
            <div class="crumbs-pill">🍪 <span id="levels-crumbs">0</span></div>
          </div>
          <div class="level-grid" id="level-grid"></div>
          <div class="btn-row">
            <button class="btn secondary" id="levels-back">Back</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-shop">
        <div class="panel">
          <div class="panel-header">
            <h2>Picnic Shop</h2>
            <div class="crumbs-pill">🍪 <span id="shop-crumbs">0</span></div>
          </div>
          <div class="heal-banner">
            <div class="heal-info">
              <div class="heal-title" id="shop-heal-title">Donut Health: 100%</div>
              <div class="heal-sub">Damage persists across levels! Repair +25% HP (cost rises each level).</div>
            </div>
            <div class="heal-actions">
              <button class="btn sm pink" id="shop-heal">Heal +25% (50 🍪)</button>
              <button class="btn sm blue" id="shop-heal-ad" style="display:none">🎬 Free +50%</button>
            </div>
          </div>
          <div class="tab-row">
            <button class="tab-btn active" id="tab-core">👍 Thumb & Donut</button>
            <button class="tab-btn" id="tab-spells">✨ Spell Upgrades</button>
          </div>
          <div class="shop-grid" id="shop-grid"></div>
          <div class="btn-row">
            <button class="btn secondary" id="shop-back">Back</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-pause">
        <div class="panel compact">
          <h2>Game Paused</h2>
          <p class="subtitle" id="pause-subtitle">Take a breather!</p>
          <div class="btn-stack">
            <button class="btn green" id="pause-resume">Resume</button>
            <button class="btn blue" id="pause-settings">⚙️ Settings</button>
            <button class="btn" id="pause-restart">Restart Level</button>
            <button class="btn secondary" id="pause-menu">Main Menu</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-settings">
        <div class="panel compact settings-panel">
          <div class="panel-header">
            <h2>⚙️ Settings</h2>
            <div class="crumbs-pill" id="settings-style-badge">3D Pixel-Art</div>
          </div>
          <p class="subtitle">Choose your visual style & audio preferences.</p>

          <div class="settings-section">
            <div class="settings-label">Interface Theme</div>
            <div class="style-choice-grid">
              <button class="style-card active" id="settings-ui-pixel3d" type="button" aria-pressed="true">
                <span class="style-card-badge">DEFAULT</span>
                <span class="style-card-title">🧱 3D Pixel-Art UI</span>
                <span class="style-card-desc">Chunky extruded pixel panels &amp; bold arcade pop.</span>
              </button>
              <button class="style-card" id="settings-ui-classic" type="button" aria-pressed="false">
                <span class="style-card-badge">RETRO</span>
                <span class="style-card-title">🪵 Classic UI</span>
                <span class="style-card-desc">Original rounded parchment &amp; glass picnic interface.</span>
              </button>
            </div>
          </div>

          <div class="settings-section">
            <div class="settings-label">Graphics Quality</div>
            <div class="quality-row">
              <button class="btn sm secondary quality-btn" data-q="auto" type="button">Auto</button>
              <button class="btn sm secondary quality-btn" data-q="high" type="button">High</button>
              <button class="btn sm secondary quality-btn" data-q="medium" type="button">Med</button>
              <button class="btn sm secondary quality-btn" data-q="low" type="button">Low</button>
            </div>
          </div>

          <div class="settings-section">
            <div class="settings-label">Audio</div>
            <div class="audio-row">
              <button class="btn sm secondary settings-mute-btn" id="settings-mute" type="button">🔊 Sound: ON</button>
              <button class="btn sm secondary settings-mute-btn" id="settings-music" type="button">🎵 Music: ON</button>
            </div>
          </div>

          <div class="btn-row">
            <button class="btn green" id="settings-back" type="button">Back</button>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="modal-result">
        <div class="panel compact">
          <h2 id="result-title">Level Complete!</h2>
          <div class="big-stars" id="result-stars">⭐⭐⭐</div>
          <p class="subtitle" id="result-msg"></p>
          <div class="stats-box">
            <div><div class="stat-val" id="res-squashed">0</div><div class="stat-lbl">Squashed</div></div>
            <div><div class="stat-val" id="res-crumbs">0</div><div class="stat-lbl">Crumbs Earned</div></div>
            <div><div class="stat-val" id="res-donut">100%</div><div class="stat-lbl">Donut Left</div></div>
          </div>
          <div class="btn-row" id="result-actions"></div>
        </div>
      </div>
    `;

    this.el = {
      freeze: this.root.querySelector('#freeze-vignette'),
      rain: this.root.querySelector('#rain-vignette'),
      snow: this.root.querySelector('#snow-vignette'),
      worldFloats: this.root.querySelector('#world-floats'),
      streakLayer: this.root.querySelector('#streak-pop-layer'),
      hud: this.root.querySelector('#hud'),
      buildBar: this.root.querySelector('#build-bar'),
      ants: this.root.querySelector('#hud-ants'),
      lives: this.root.querySelector('#hud-lives'),
      timer: this.root.querySelector('#hud-timer'),
      donutPct: this.root.querySelector('#hud-donut-pct'),
      hpBar: this.root.querySelector('#hud-hp-bar'),
      bossWrap: this.root.querySelector('#boss-bar-wrap'),
      bossLabel: this.root.querySelector('#boss-label'),
      bossFill: this.root.querySelector('#boss-hp-fill'),
      crumbs: this.root.querySelector('#hud-crumbs'),
      score: this.root.querySelector('#hud-score'),
      level: this.root.querySelector('#hud-level'),
      tip: this.root.querySelector('#tip-banner'),
      toasts: this.root.querySelector('#crumb-toasts'),
      modals: {
        menu: this.root.querySelector('#modal-menu'),
        guide: this.root.querySelector('#modal-guide'),
        levels: this.root.querySelector('#modal-levels'),
        shop: this.root.querySelector('#modal-shop'),
        pause: this.root.querySelector('#modal-pause'),
        result: this.root.querySelector('#modal-result'),
        settings: this.root.querySelector('#modal-settings'),
      },
    };

    this._bindEvents();
    this.refreshMenu();
  }

  _bindEvents() {
    const g = this.game;
    const click = (id, fn) => {
      this.root.querySelector(id).addEventListener('click', () => {
        g.audio.unlock();
        g.audio.click();
        fn();
      });
    };

    click('#menu-play', () => {
      const lv = g.save.data.runLevel || 1;
      const hasDefenses = Array.isArray(g.save.data.defenses) && g.save.data.defenses.length > 0;
      if (lv > 1 || g.save.data.donutSegments || hasDefenses) {
        g.enterBuildMode(lv);
      } else if ((g.save.data.lives ?? 3) < 3) {
        g.startLevel(1);
      } else {
        g.startLevel(1, { freshRun: true });
      }
    });
    click('#menu-new-run', () => g.startNewRun());
    click('#menu-levels', () => this.showModal('levels'));
    click('#menu-shop', () => { this.shopReturnTo = 'menu'; this.showModal('shop'); });
    click('#menu-endless', () => g.startLevel('endless'));
    click('#menu-christmas', () => g.startLevel('christmas'));
    click('#menu-guide', () => this.showModal('guide'));
    click('#menu-settings', () => { this.settingsReturnTo = 'menu'; this.showModal('settings'); });
    click('#menu-mute', () => { g.save.toggleMute(); g.audio.refreshMusicState(); this.refreshMenu(); this.refreshMute(); });
    {
      const resetBtn = this.root.querySelector('#menu-reset');
      let armed = false;
      let timer = null;
      resetBtn.addEventListener('click', () => {
        g.audio.unlock();
        g.audio.click();
        if (!armed) {
          armed = true;
          resetBtn.textContent = '⚠️ Confirm Reset?';
          clearTimeout(timer);
          timer = setTimeout(() => {
            armed = false;
            resetBtn.textContent = '🗑️ Reset All';
          }, 3000);
        } else {
          armed = false;
          clearTimeout(timer);
          resetBtn.textContent = '🗑️ Reset All';
          g.save.reset();
          g.score = 0;
          g.bestRunStreak = 0;
          g.pendingNextLevel = 1;
          g.stats = computeStats(g.save.data.upgrades);
          g.stage.applyQuality(g.save.data.quality);
          g.audio.refreshMusicState();
          g.goToMenu();
        }
      });
    }

    click('#guide-back', () => this.showModal('menu'));
    click('#levels-back', () => this.showModal('menu'));
    click('#shop-back', () => {
      if (this.shopReturnTo === 'build') {
        this.showModal(null);
        this.refreshBuildBar();
      } else {
        this.showModal(this.shopReturnTo);
      }
    });

    click('#shop-heal', () => {
      if (g.healDonut()) this.refreshShop();
    });
    click('#shop-heal-ad', async () => {
      const btn = this.root.querySelector('#shop-heal-ad');
      if (btn) btn.disabled = true;
      const ok = await g.tryRewardedHeal();
      if (ok || btn) this.refreshShop();
    });
    click('#tab-core', () => { this.shopTab = 'core'; this.refreshShop(); });
    click('#tab-spells', () => { this.shopTab = 'spells'; this.refreshShop(); });

    click('#btn-pause', () => g.togglePause());
    click('#btn-mute', () => { g.save.toggleMute(); g.audio.refreshMusicState(); this.refreshMute(); this.refreshMenu(); });

    click('#pause-resume', () => g.togglePause());
    click('#pause-settings', () => { this.settingsReturnTo = 'pause'; this.showModal('settings'); });
    click('#pause-restart', () => g.restartLevel());
    click('#pause-menu', () => g.goToMenu());

    click('#settings-ui-pixel3d', () => {
      g.save.setUiStyle('pixel3d');
      this.applyUiStyle();
      this.refreshSettings();
    });
    click('#settings-ui-classic', () => {
      g.save.setUiStyle('classic');
      this.applyUiStyle();
      this.refreshSettings();
    });
    this.root.querySelectorAll('.quality-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        g.audio.click();
        const q = g.save.setQuality(btn.dataset.q);
        g.stage.applyQuality(q);
        this.refreshSettings();
      });
    });
    click('#settings-mute', () => {
      g.save.toggleMute();
      g.audio.refreshMusicState();
      this.refreshMute();
      this.refreshMenu();
      this.refreshSettings();
    });
    click('#settings-music', () => {
      g.save.toggleMusicMute();
      g.audio.refreshMusicState();
      this.refreshMute();
      this.refreshSettings();
    });
    click('#settings-back', () => this.showModal(this.settingsReturnTo || 'menu'));

    window.addEventListener('keydown', (e) => {
      if (this.activeModal === 'settings' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.showModal(this.settingsReturnTo || 'menu');
      }
    }, true);

    click('#build-shop', () => { this.shopReturnTo = 'build'; this.showModal('shop'); });
    click('#build-start', () => g.startLevel(g.pendingNextLevel));

    this.root.querySelectorAll('.def-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        g.audio.click();
        g.selectedDefense = btn.dataset.def;
        this.refreshBuildBar();
      });
    });

    this.root.querySelectorAll('.pu-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        g.audio.unlock();
        g.usePowerUp(btn.dataset.pu);
      });
    });
  }

  showHUD(visible) {
    this.el.hud.classList.toggle('active', visible);
  }

  showBuildBar(visible) {
    this.el.buildBar.classList.toggle('active', visible);
  }

  setChristmasMode(active) {
    document.body.classList.toggle('christmas-ui', !!active);
    if (!this.el.snow) return;
    this.el.snow.classList.toggle('active', !!active);
    if (!active) this.el.snow.classList.remove('blizzard');
  }

  applyUiStyle() {
    const style = this.game?.save?.data?.uiStyle === 'classic' ? 'classic' : 'pixel3d';
    document.body.classList.toggle('ui-pixel3d', style === 'pixel3d');
    document.body.classList.toggle('ui-classic', style === 'classic');
    this.refreshSettings();
  }

  refreshSettings() {
    const style = this.game?.save?.data?.uiStyle === 'classic' ? 'classic' : 'pixel3d';
    const pxBtn = this.root.querySelector('#settings-ui-pixel3d');
    const clBtn = this.root.querySelector('#settings-ui-classic');
    const badge = this.root.querySelector('#settings-style-badge');
    const muteBtn = this.root.querySelector('#settings-mute');
    const musicBtn = this.root.querySelector('#settings-music');
    const quality = this.game?.save?.data?.quality || 'auto';
    if (pxBtn) {
      pxBtn.classList.toggle('active', style === 'pixel3d');
      pxBtn.setAttribute('aria-pressed', style === 'pixel3d' ? 'true' : 'false');
    }
    if (clBtn) {
      clBtn.classList.toggle('active', style === 'classic');
      clBtn.setAttribute('aria-pressed', style === 'classic' ? 'true' : 'false');
    }
    if (badge) {
      badge.textContent = style === 'pixel3d' ? '3D Pixel-Art' : 'Classic UI';
    }
    if (muteBtn) {
      const muted = !!this.game?.audio?.muted;
      muteBtn.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
    }
    if (musicBtn) {
      const mMuted = !!this.game?.audio?.musicMuted;
      musicBtn.textContent = mMuted ? '🔇 Music: OFF' : '🎵 Music: ON';
    }
    this.root.querySelectorAll('.quality-btn').forEach((btn) => {
      const on = btn.dataset.q === quality;
      btn.classList.toggle('green', on);
      btn.classList.toggle('secondary', !on);
    });
  }

  showModal(name) {
    this.activeModal = name;
    for (const [k, m] of Object.entries(this.el.modals)) {
      m.classList.toggle('active', k === name);
    }
    if (name === 'menu') this.refreshMenu();
    if (name === 'guide') this.refreshGuide();
    if (name === 'levels') this.refreshLevels();
    if (name === 'shop') this.refreshShop();
    if (name === 'settings') this.refreshSettings();
  }

  refreshMute() {
    const muted = !!this.game.audio?.muted;
    const musicMuted = !!this.game.audio?.musicMuted;
    this.root.querySelector('#btn-mute').textContent = muted ? '🔇' : '🔊';
    this.root.querySelector('#menu-mute').textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
    const settingsMute = this.root.querySelector('#settings-mute');
    if (settingsMute) settingsMute.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
    const settingsMusic = this.root.querySelector('#settings-music');
    if (settingsMusic) settingsMusic.textContent = musicMuted ? '🔇 Music: OFF' : '🎵 Music: ON';
  }

  refreshMenu() {
    this.applyUiStyle();
    const d = this.game.save.data;
    const runLv = d.runLevel || 1;
    const lives = d.lives ?? 3;
    const hasDefenses = Array.isArray(d.defenses) && d.defenses.length > 0;
    const hasRun = runLv > 1 || !!d.donutSegments || hasDefenses || lives < 3;
    this.root.querySelector('#menu-play').textContent = hasRun
      ? `Continue Run (Lv.${runLv})`
      : 'Play Level 1';
    const newRunBtn = this.root.querySelector('#menu-new-run');
    newRunBtn.style.display = hasRun ? 'block' : 'none';
    this.root.querySelector('#menu-crumbs').textContent = d.crumbs;
    this.root.querySelector('#menu-highscore').textContent = d.bestScore || 0;
    this.root.querySelector('#menu-lives').textContent = '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));

    const endBtn = this.root.querySelector('#menu-endless');
    const endlessUnlocked = (d.stars[5] || 0) > 0 || d.unlocked > 5;
    endBtn.disabled = !endlessUnlocked;
    endBtn.textContent = endlessUnlocked
      ? `Endless Swarm${d.endlessBest ? ` (Best ${formatTime(d.endlessBest)})` : ''}`
      : 'Endless Swarm (Beat Lv.5)';

    const xmasBtn = this.root.querySelector('#menu-christmas');
    if (xmasBtn) {
      xmasBtn.textContent = d.christmasBest
        ? `🎄 Christmas Endless (Best ${formatTime(d.christmasBest)})`
        : '🎄 Christmas Endless';
    }
    this.refreshMute();
  }

  refreshBuildBar() {
    const g = this.game;
    const lv = g.pendingNextLevel || 1;
    const lives = g.save.data.lives ?? 3;
    this.root.querySelector('#build-title').textContent = `Prepare Defenses for Lv.${lv}`;
    this.root.querySelector('#build-lives').textContent = '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));
    this.root.querySelector('#build-donut').textContent = `Donut: ${Math.round(g.donut.fraction * 100)}%`;
    this.root.querySelector('#build-count').textContent = `Defenses: ${g.defenses.list.length}/${MAX_DEFENSES}`;
    this.root.querySelector('#build-crumbs').textContent = g.save.data.crumbs;
    this.root.querySelector('#build-start').textContent = `Start Level ${lv} ▶`;
    this.root.querySelectorAll('.def-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.def === g.selectedDefense);
    });
  }

  refreshGuide() {
    const grid = this.root.querySelector('#guide-grid');
    grid.innerHTML = '';
    for (const id of BUG_TYPES) {
      const b = BUGS[id];
      const spd = b.speed >= 2.3 ? 'Fast' : b.speed >= 1.45 ? 'Medium' : 'Slow';
      const card = document.createElement('div');
      card.className = `guide-card${b.boss ? ' boss' : ''}`;
      card.innerHTML = `
        <div class="guide-top">
          <span class="guide-dot" style="background:${b.splat}"></span>
          <span class="guide-name">${b.boss ? '👑 ' : ''}${b.name}</span>
        </div>
        <div class="guide-stats">❤️ ${b.hp} HP · ⚡ ${spd} · 🍪 ${b.crumbs}</div>
        <div class="guide-desc">${b.desc}</div>
      `;
      grid.appendChild(card);
    }
  }

  refreshLevels() {
    const d = this.game.save.data;
    this.root.querySelector('#levels-crumbs').textContent = d.crumbs;
    const grid = this.root.querySelector('#level-grid');
    grid.innerHTML = '';

    for (const lvl of LEVELS) {
      const unlocked = lvl.id <= d.unlocked;
      const stars = d.stars[lvl.id] || 0;
      const card = document.createElement('button');
      card.className = 'level-card';
      card.disabled = !unlocked;
      const starStr = unlocked ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '🔒';
      const newList = lvl.newBugs || (lvl.newBug ? [lvl.newBug] : []);
      const newBadge = newList.length
        ? `<span class="lvl-badge">New: ${newList.map((id) => BUGS[id]?.name || id).join(' + ')}</span>`
        : '';
      card.innerHTML = `
        <div class="lvl-num">Lv.${lvl.id}</div>
        <div class="lvl-name">${lvl.name}</div>
        <div class="lvl-stars">${starStr}</div>
        ${newBadge}
      `;
      card.addEventListener('click', () => {
        this.game.audio.click();
        this.game.startLevel(lvl.id);
      });
      grid.appendChild(card);
    }

    const endlessUnlocked = (d.stars[5] || 0) > 0 || d.unlocked > 5;
    const eCard = document.createElement('button');
    eCard.className = 'level-card endless';
    eCard.disabled = !endlessUnlocked;
    eCard.innerHTML = `
      <div>
        <div class="lvl-num">♾️ Endless Swarm</div>
        <div class="lvl-name">${endlessUnlocked ? 'Survive as long as possible!' : 'Beat Level 5 to unlock'}</div>
      </div>
      <div class="lvl-stars">${d.endlessBest ? `Best: ${formatTime(d.endlessBest)}` : (endlessUnlocked ? 'Ready' : '🔒')}</div>
    `;
    eCard.addEventListener('click', () => {
      this.game.audio.click();
      this.game.startLevel('endless');
    });
    grid.appendChild(eCard);

    const xCard = document.createElement('button');
    xCard.className = 'level-card christmas';
    xCard.innerHTML = `
      <div>
        <div class="lvl-num">🎄 Winter Cookie Siege</div>
        <div class="lvl-name">Separate Christmas Endless — Snow, Blizzards & Santa's Gifts!</div>
      </div>
      <div class="lvl-stars">${d.christmasBest ? `Best: ${formatTime(d.christmasBest)}` : '❄️ Play Now'}</div>
    `;
    xCard.addEventListener('click', () => {
      this.game.audio.click();
      this.game.startLevel('christmas');
    });
    grid.appendChild(xCard);
  }

  refreshShop() {
    const g = this.game;
    const d = g.save.data;
    this.root.querySelector('#shop-crumbs').textContent = d.crumbs;

    // Heal Donut Banner
    const info = g.getCampaignDonutInfo();
    const pct = Math.round(info.fraction * 100);
    const lv = typeof g.currentLevel?.id === 'number' ? g.currentLevel.id : (d.runLevel || 1);
    const hCost = healCost(lv);
    const healBtn = this.root.querySelector('#shop-heal');
    const healAdBtn = this.root.querySelector('#shop-heal-ad');
    this.root.querySelector('#shop-heal-title').textContent = `Donut Health: ${pct}% (${Math.round(info.hp)}/${Math.round(info.maxHP)})`;
    healBtn.textContent = pct >= 100 ? 'Donut Full' : `Heal +25% (${hCost} 🍪)`;
    healBtn.disabled = pct >= 100 || d.crumbs < hCost;
    if (healAdBtn) {
      const showAdHeal = g.platform?.supportsAds() && pct < 100 && !g._healedViaAdThisShop;
      healAdBtn.style.display = showAdHeal ? 'inline-flex' : 'none';
      healAdBtn.disabled = !showAdHeal;
    }

    this.root.querySelector('#tab-core').classList.toggle('active', this.shopTab === 'core');
    this.root.querySelector('#tab-spells').classList.toggle('active', this.shopTab === 'spells');

    const list = this.shopTab === 'core' ? UPGRADES : SPELL_UPGRADES;
    const grid = this.root.querySelector('#shop-grid');
    grid.innerHTML = '';

    for (const u of list) {
      const lvU = d.upgrades[u.id] || 0;
      const max = u.costs.length;
      const isMax = lvU >= max;
      const cost = isMax ? 0 : u.costs[lvU];
      const canBuy = !isMax && d.crumbs >= cost;

      const pips = Array.from({ length: max }, (_, i) => `<div class="pip ${i < lvU ? 'filled' : ''}"></div>`).join('');
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div>
          <div class="shop-top">
            <span class="shop-icon">${u.icon}</span>
            <span class="shop-name">${u.name}</span>
            <span class="shop-lv">${lvU}/${max}</span>
          </div>
          <div class="shop-desc">${u.desc}</div>
        </div>
        <div class="pips">${pips}</div>
        <button class="btn sm ${isMax ? 'secondary' : 'green'}" ${canBuy ? '' : 'disabled'}>
          ${isMax ? 'MAXED' : `Upgrade (${cost} 🍪)`}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (g.save.buyUpgrade(u.id, cost)) {
          g.audio.buy();
          g.onCoreUpgradeBought(u.id);
          this.refreshShop();
          this.refreshMenu();
        }
      });
      grid.appendChild(card);
    }
  }

  showTip(text) {
    if (!text) return;
    this.el.tip.textContent = text;
    this.el.tip.classList.add('show');
    clearTimeout(this._tipTimer);
    this._tipTimer = setTimeout(() => this.el.tip.classList.remove('show'), 6000);
  }

  updateHUD({ ants, timeSec, isEndless, isChristmas = false, blizzardActive = false, donutFraction, crumbs, lives = 3, score, levelName, powerUps, handMega, bosses }) {
    this.el.ants.textContent = `ANTS: ${ants}`;
    if (this.el.lives) {
      this.el.lives.style.display = isEndless ? 'none' : 'block';
      this.el.lives.textContent = '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));
    }
    this.el.timer.textContent = formatTime(timeSec);
    const pct = Math.max(0, Math.round(donutFraction * 100));
    this.el.donutPct.textContent = isChristmas ? `🍪 COOKIES: ${pct}%` : `DONUT: ${pct}%`;
    this.el.hpBar.style.width = `${pct}%`;
    this.el.hpBar.classList.toggle('low', pct <= 25);
    this.el.crumbs.textContent = crumbs;
    this.el.score.textContent = `Score: ${score}`;
    this.el.level.textContent = isChristmas ? '🎄 Winter Siege' : isEndless ? 'Endless Swarm' : levelName;

    this.el.freeze.classList.toggle('active', powerUps.frozen > 0);
    this.el.rain.classList.toggle('active', powerUps.rainTimer > 0);
    if (this.el.snow) {
      this.el.snow.classList.toggle('active', isChristmas);
      this.el.snow.classList.toggle('blizzard', isChristmas && blizzardActive);
    }

    const hotkeys = powerUps.getHotkeyMap();
    for (const t of POWERUP_TYPES) {
      const cnt = powerUps.inventory[t] || 0;
      const btn = this.root.querySelector(`.pu-btn[data-pu="${t}"]`);
      const badge = this.root.querySelector(`#pu-count-${t}`);
      const keyEl = btn.querySelector('.pu-key');
      badge.textContent = cnt;
      const hk = hotkeys[t] || '';
      if (keyEl) keyEl.textContent = hk;
      btn.title = hk
        ? `${POWERUPS[t].name}: ${POWERUPS[t].desc} (Key ${hk})`
        : `${POWERUPS[t].name}: ${POWERUPS[t].desc}`;
      const active =
        (t === 'mega' && handMega) ||
        (t === 'freeze' && powerUps.frozen > 0) ||
        (t === 'decoy' && powerUps.decoyTimer > 0) ||
        (t === 'rapid' && powerUps.rapid > 0) ||
        (t === 'rain' && powerUps.rainTimer > 0) ||
        (t === 'zap' && powerUps.zapTimer > 0) ||
        (t === 'dome' && powerUps.domeTimer > 0) ||
        (powerUps.activeTool === t);
      const show = cnt > 0 || active;
      btn.classList.toggle('hidden', !show);
      btn.disabled = cnt <= 0;
      btn.classList.toggle('active-buff', active);
    }

    if (bosses && bosses.length > 0) {
      let hp = 0;
      let max = 0;
      for (const b of bosses) { hp += Math.max(0, b.hp); max += b.maxHp; }
      this.el.bossWrap.classList.add('active');
      this.el.bossLabel.textContent = bosses.length > 1
        ? `👑 ${bosses[0].def.name.toUpperCase()} (+${bosses.length - 1})`
        : `👑 ${bosses[0].def.name.toUpperCase()}`;
      this.el.bossFill.style.width = `${Math.max(0, (hp / Math.max(1, max)) * 100)}%`;
    } else {
      this.el.bossWrap.classList.remove('active');
    }
  }

  showStreakPop(streak, mult, broken = false) {
    const layer = this.el.streakLayer;
    if (!layer) return;
    // Place in safe left/right outer margins so it never obscures the donut or blocks clicks
    const onLeft = Math.random() < 0.5;
    const xPct = onLeft ? (12 + Math.random() * 10) : (78 + Math.random() * 10);
    const yPct = 24 + Math.random() * 42;
    const tilt = (onLeft ? -1 : 1) * (5 + Math.random() * 7);

    const div = document.createElement('div');
    div.className = `streak-3d ${broken ? 'broken' : streak >= 10 ? 'mega' : streak >= 5 ? 'hot' : ''}`;
    div.style.left = `${xPct}%`;
    div.style.top = `${yPct}%`;
    div.style.setProperty('--tilt', `${tilt}deg`);

    if (broken) {
      div.innerHTML = `<div class="s3d-main">STREAK LOST!</div><div class="s3d-sub">Missed!</div>`;
    } else {
      div.innerHTML = `<div class="s3d-main">🔥 ${streak}x STREAK</div><div class="s3d-sub">${mult.toFixed(2).replace(/0$/, '')}x REWARD</div>`;
    }
    layer.appendChild(div);
    while (layer.children.length > 3) {
      layer.removeChild(layer.firstChild);
    }
    setTimeout(() => div.remove(), 1150);
  }

  addCrumbToast(amount) {
    if (amount <= 0) return;
    const div = document.createElement('div');
    const tier = amount >= 40 ? 'mega' : amount >= 15 ? 'big' : '';
    const tilt = (Math.random() * 2 - 1) * 7;
    const jx = (Math.random() * 2 - 1) * 18;
    div.className = `crumb-3d ${tier}`;
    div.style.setProperty('--tilt', `${tilt.toFixed(1)}deg`);
    div.style.setProperty('--jx', `${jx.toFixed(1)}px`);
    div.innerHTML = `<div class="c3d-main">🍪 +${amount}</div><div class="c3d-sub">CRUMBS</div>`;
    this.el.toasts.appendChild(div);
    while (this.el.toasts.children.length > 4) {
      this.el.toasts.removeChild(this.el.toasts.firstChild);
    }
    setTimeout(() => div.remove(), 1250);
  }

  spawnWorldFloat(screenPos, text, color = '#ffe28a') {
    if (!screenPos || screenPos.z > 1) return;
    const div = document.createElement('div');
    div.className = 'world-float outlined';
    div.style.left = `${screenPos.x}px`;
    div.style.top = `${screenPos.y}px`;
    div.style.color = color;
    div.textContent = text;
    this.el.worldFloats.appendChild(div);
    while (this.el.worldFloats.children.length > 24) {
      this.el.worldFloats.removeChild(this.el.worldFloats.firstChild);
    }
    setTimeout(() => div.remove(), 920);
  }

  showResult({
    won,
    gameOver = false,
    canRevive = false,
    livesLeft = 3,
    levelId,
    stars,
    squashed,
    crumbsEarned,
    donutPct,
    score,
    highScore = 0,
    newHighScore = false,
    bestStreak,
    timeSurvived,
    newBest,
  }) {
    const title = this.root.querySelector('#result-title');
    const starEl = this.root.querySelector('#result-stars');
    const msg = this.root.querySelector('#result-msg');
    const actions = this.root.querySelector('#result-actions');

    this.root.querySelector('#res-squashed').textContent = squashed;
    this.root.querySelector('#res-crumbs').textContent = crumbsEarned;
    this.root.querySelector('#res-donut').textContent = `${Math.round(donutPct)}%`;

    const maxLv = LEVELS.length;
    if (won) {
      title.textContent = levelId === maxLv ? 'Feast Saved! 🏆' : `Level ${levelId} Cleared!`;
      starEl.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
      msg.textContent = `Score: ${score} · Best Streak: ${bestStreak}x — Donut damage carries over!`;
    } else if (levelId === 'christmas') {
      title.textContent = "Santa's Cookies Eaten! 🎄";
      starEl.textContent = newBest ? '🏆 NEW WINTER BEST!' : '🎄❄️';
      msg.textContent = `You defended the cookies for ${formatTime(timeSurvived)}! Score: ${score}`;
      const donutLbl = this.root.querySelector('#res-donut')?.parentElement?.querySelector('.stat-lbl');
      if (donutLbl) donutLbl.textContent = 'Cookies Left';
    } else if (levelId === 'endless') {
      title.textContent = 'Swarm Overwhelmed!';
      starEl.textContent = newBest ? '🏆 NEW BEST!' : '♾️';
      msg.textContent = `You survived ${formatTime(timeSurvived)}! Score: ${score}`;
    } else if (gameOver) {
      title.textContent = 'RUN OVER — Out of Lives!';
      starEl.textContent = newHighScore ? '🏆 NEW HIGH SCORE!' : '💔💔💔';
      msg.textContent = `Final Score: ${score} · High Score: ${highScore}. Your upgrades & unlocked levels are kept!`;
    } else {
      title.textContent = `Donut Eaten! (${livesLeft} ${livesLeft === 1 ? 'Life' : 'Lives'} Left)`;
      starEl.textContent = '❤️'.repeat(livesLeft) + '🖤'.repeat(Math.max(0, 3 - livesLeft));
      msg.textContent = `Score: ${score} · High Score: ${highScore}. Retry Level ${levelId} with a fresh donut!`;
    }

    actions.innerHTML = '';
    const addBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.className = `btn ${cls}`;
      b.textContent = label;
      b.addEventListener('click', () => {
        this.game.audio.click();
        fn(b);
      });
      actions.appendChild(b);
      return b;
    };

    if (levelId !== 'christmas') {
      const donutLbl = this.root.querySelector('#res-donut')?.parentElement?.querySelector('.stat-lbl');
      if (donutLbl) donutLbl.textContent = 'Donut Left';
    }
    if (won && typeof levelId === 'number' && levelId < maxLv) {
      if (this.game.platform?.supportsAds() && crumbsEarned > 0 && !this.game._doubledThisResult) {
        addBtn(`🎬 2× Crumbs (+${crumbsEarned} 🍪)`, 'pink', async (btn) => {
          btn.disabled = true;
          const ok = await this.game.tryRewardedDoubleCrumbs();
          if (ok) {
            this.root.querySelector('#res-crumbs').textContent = this.game.levelCrumbs;
            btn.textContent = '✅ Crumbs Doubled!';
          } else {
            btn.disabled = false;
          }
        });
      }
      addBtn(`Prepare Defenses (Lv.${levelId + 1})`, 'blue', () => this.game.enterBuildModeWithAd(levelId + 1));
      addBtn(`Next: Level ${levelId + 1}`, 'green', () => this.game.startLevelWithAd(levelId + 1));
      addBtn('Shop & Heal', 'pink', () => { this.shopReturnTo = 'result'; this.showModal('shop'); });
      addBtn('Menu', 'secondary', () => this.game.goToMenu());
    } else if (won && levelId === maxLv) {
      if (this.game.platform?.supportsAds() && crumbsEarned > 0 && !this.game._doubledThisResult) {
        addBtn(`🎬 2× Crumbs (+${crumbsEarned} 🍪)`, 'pink', async (btn) => {
          btn.disabled = true;
          const ok = await this.game.tryRewardedDoubleCrumbs();
          if (ok) {
            this.root.querySelector('#res-crumbs').textContent = this.game.levelCrumbs;
            btn.textContent = '✅ Crumbs Doubled!';
          } else {
            btn.disabled = false;
          }
        });
      }
      addBtn('Start New Run', 'green', () => this.game.startNewRun());
      addBtn('Shop', 'pink', () => { this.shopReturnTo = 'result'; this.showModal('shop'); });
      addBtn('Menu', 'secondary', () => this.game.goToMenu());
    } else if (levelId === 'endless' || levelId === 'christmas') {
      addBtn('Play Again', levelId === 'christmas' ? 'christmas' : 'green', () => this.game.startLevelWithAd(this.game.currentLevel.id));
      addBtn('Shop', 'pink', () => { this.shopReturnTo = 'result'; this.showModal('shop'); });
      addBtn('Menu', 'secondary', () => this.game.goToMenu());
    } else if (gameOver) {
      if (canRevive && this.game.platform?.supportsAds()) {
        addBtn('🎬 Revive (+3 Lives)', 'pink', async (btn) => {
          btn.disabled = true;
          const ok = await this.game.tryRewardedRevive();
          if (!ok) btn.disabled = false;
        });
      }
      addBtn('Start New Run (Lv.1)', 'green', () => this.game.startNewRun());
      addBtn('Main Menu', 'secondary', () => this.game.goToMenu());
    } else {
      addBtn(`Retry Level ${levelId}`, 'green', () => this.game.startLevelWithAd(levelId));
      addBtn('Prepare Defenses', 'blue', () => this.game.enterBuildModeWithAd(levelId));
      addBtn('Shop & Upgrades', 'pink', () => { this.shopReturnTo = 'result'; this.showModal('shop'); });
      addBtn('Menu', 'secondary', () => this.game.goToMenu());
    }

    this.showModal('result');
  }
}
