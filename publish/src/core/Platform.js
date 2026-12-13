const MIDGAME_COOLDOWN_MS = 90000;

export class Platform {
  constructor() {
    this.portal = this._detectPortal();
    this.initialized = false;
    this.portalMuted = false;
    this.onMuteChange = null;
    this._gameplayActive = false;
    this._loadingStopped = false;
    this._lastAdAt = 0;
    this._adBusy = false;
  }

  _detectPortal() {
    if (typeof window === 'undefined') return 'standalone';
    if (window.CrazyGames?.SDK) return 'crazygames';
    if (window.PokiSDK) return 'poki';
    return 'standalone';
  }

  _refreshPortal() {
    this.portal = this._detectPortal();
    return this.portal;
  }

  async init() {
    this._refreshPortal();
    if (this.initialized) return;

    if (this.portal === 'crazygames') {
      try {
        await window.CrazyGames.SDK.init();
        this.initialized = true;
        try {
          const settings = window.CrazyGames.SDK.game?.settings;
          if (settings && typeof settings.muteAudio === 'boolean') {
            this.portalMuted = settings.muteAudio;
          }
          window.CrazyGames.SDK.game?.addSettingsChangeListener?.((newSettings) => {
            if (newSettings && typeof newSettings.muteAudio === 'boolean') {
              this.portalMuted = newSettings.muteAudio;
              if (this.onMuteChange) this.onMuteChange(this.portalMuted);
            }
          });
        } catch {
          // Settings listener may be unavailable in older SDK mocks
        }
      } catch {
        this.portal = 'standalone';
      }
      return;
    }

    if (this.portal === 'poki') {
      try {
        await window.PokiSDK.init();
        this.initialized = true;
      } catch {
        this.portal = 'standalone';
      }
      return;
    }

    this.initialized = true;
  }

  loadingStart() {
    this._refreshPortal();
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.game?.loadingStart?.();
      } catch {}
    }
  }

  loadingStop() {
    if (this._loadingStopped) return;
    this._loadingStopped = true;
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.game?.loadingStop?.();
      } catch {}
    } else if (this.portal === 'poki') {
      try {
        window.PokiSDK.gameLoadingFinished?.();
      } catch {}
    }
  }

  gameplayStart() {
    if (this._gameplayActive) return;
    this._gameplayActive = true;
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.game?.gameplayStart?.();
      } catch {}
    } else if (this.portal === 'poki') {
      try {
        window.PokiSDK.gameplayStart?.();
      } catch {}
    }
  }

  gameplayStop() {
    if (!this._gameplayActive) return;
    this._gameplayActive = false;
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.game?.gameplayStop?.();
      } catch {}
    } else if (this.portal === 'poki') {
      try {
        window.PokiSDK.gameplayStop?.();
      } catch {}
    }
  }

  happytime() {
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.game?.happytime?.();
      } catch {}
    }
  }

  supportsAds() {
    return this.portal === 'crazygames' || this.portal === 'poki';
  }

  canShowMidgame() {
    if (!this.supportsAds() || this._adBusy) return false;
    if (this._lastAdAt <= 0) return true;
    return Date.now() - this._lastAdAt >= MIDGAME_COOLDOWN_MS;
  }

  async showMidgameAd({ onPause, onResume } = {}) {
    if (!this.canShowMidgame()) return false;
    this._adBusy = true;
    let paused = false;
    const pause = () => {
      if (paused) return;
      paused = true;
      this.gameplayStop();
      if (onPause) onPause();
    };
    const resume = () => {
      if (!paused) return;
      paused = false;
      if (onResume) onResume();
    };

    try {
      if (this.portal === 'crazygames') {
        await new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            this._lastAdAt = Date.now();
            resolve();
          };
          try {
            window.CrazyGames.SDK.ad.requestAd('midgame', {
              adStarted: () => pause(),
              adFinished: () => finish(),
              adError: () => finish(),
            });
          } catch {
            finish();
          }
        });
        return true;
      }

      if (this.portal === 'poki') {
        pause();
        try {
          await window.PokiSDK.commercialBreak();
          this._lastAdAt = Date.now();
          return true;
        } catch {
          return false;
        }
      }
      return false;
    } finally {
      resume();
      this._adBusy = false;
    }
  }

  async showRewardedAd({ onPause, onResume } = {}) {
    if (!this.supportsAds() || this._adBusy) return false;
    this._adBusy = true;
    let paused = false;
    const pause = () => {
      if (paused) return;
      paused = true;
      this.gameplayStop();
      if (onPause) onPause();
    };
    const resume = () => {
      if (!paused) return;
      paused = false;
      if (onResume) onResume();
    };

    try {
      if (this.portal === 'crazygames') {
        return await new Promise((resolve) => {
          let settled = false;
          const finish = (ok) => {
            if (settled) return;
            settled = true;
            if (ok) this._lastAdAt = Date.now();
            resolve(ok);
          };
          try {
            window.CrazyGames.SDK.ad.requestAd('rewarded', {
              adStarted: () => pause(),
              adFinished: () => finish(true),
              adError: () => finish(false),
            });
          } catch {
            finish(false);
          }
        });
      }

      if (this.portal === 'poki') {
        pause();
        try {
          const ok = await window.PokiSDK.rewardedBreak();
          if (ok) this._lastAdAt = Date.now();
          return !!ok;
        } catch {
          return false;
        }
      }
      return false;
    } finally {
      resume();
      this._adBusy = false;
    }
  }

  getItem(key) {
    if (this.portal === 'crazygames') {
      try {
        const v = window.CrazyGames.SDK.data?.getItem?.(key);
        if (v !== undefined && v !== null) return v;
      } catch {
        // Fallback to localStorage if dataModuleDisabled or unavailable
      }
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key, val) {
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.data?.setItem?.(key, val);
      } catch {
        // Fallback to localStorage below
      }
    }
    try {
      localStorage.setItem(key, val);
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  removeItem(key) {
    if (this.portal === 'crazygames') {
      try {
        window.CrazyGames.SDK.data?.removeItem?.(key);
      } catch {}
    }
    try {
      localStorage.removeItem(key);
    } catch {}
  }
}
