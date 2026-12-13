const MUSIC_PATTERNS = {
  menu: {
    stepDur: 0.28,
    leadType: 'sine',
    leadVol: 0.042,
    bassVol: 0.036,
    lead: [523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25, 440, 0, 523.25, 659.25, 587.33, 0, 493.88, 0],
    bass: [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0, 110.0, 0, 164.81, 0, 146.83, 0, 196.0, 0],
  },
  play: {
    stepDur: 0.21,
    leadType: 'triangle',
    leadVol: 0.04,
    bassVol: 0.038,
    lead: [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 523.25, 587.33, 0],
    bass: [130.81, 0, 196.0, 130.81, 174.61, 0, 196.0, 146.83, 130.81, 0, 164.81, 0, 146.83, 196.0, 130.81, 0],
  },
  boss: {
    stepDur: 0.165,
    leadType: 'sawtooth',
    leadVol: 0.028,
    bassVol: 0.045,
    lead: [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 349.23, 0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0],
    bass: [110.0, 110.0, 164.81, 110.0, 130.81, 130.81, 164.81, 130.81, 116.54, 116.54, 174.61, 116.54, 130.81, 146.83, 164.81, 0],
  },
  christmas: {
    stepDur: 0.24,
    leadType: 'sine',
    leadVol: 0.046,
    bassVol: 0.036,
    lead: [659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0, 659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0],
    bass: [130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0, 174.61, 0, 130.81, 146.83, 130.81, 0, 196.0, 0],
  },
};

export class Audio {
  constructor(save) {
    this.save = save;
    this.ctx = null;
    this.noiseBuf = null;
    this._lastBite = 0;
    this.portalMuted = false;
    this.musicMode = 'menu';
    this._musicTimer = null;
    this._musicNextTime = 0;
    this._musicStep = 0;
    this._musicWanted = true;
  }

  get muted() {
    return this.portalMuted || !!this.save?.data?.muted;
  }

  get musicMuted() {
    return this.muted || !!this.save?.data?.musicMuted;
  }

  setPortalMuted(flag) {
    this.portalMuted = !!flag;
    if (this.portalMuted) {
      this.suspend();
    } else {
      this.resume();
    }
  }

  suspend() {
    this._stopMusicLoop();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this._musicWanted && !this.musicMuted) this._ensureMusicLoop();
      }).catch(() => {});
    } else if (this._musicWanted && !this.musicMuted && this.ctx?.state === 'running') {
      this._ensureMusicLoop();
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._buildNoise();
    }
    if (this.ctx.state === 'suspended' && !this.portalMuted) {
      this.ctx.resume().then(() => {
        if (this._musicWanted && !this.musicMuted) this._ensureMusicLoop();
      }).catch(() => {});
    } else if (this._musicWanted && !this.musicMuted && this.ctx.state === 'running') {
      this._ensureMusicLoop();
    }
  }

  setMusicMode(mode) {
    const valid = MUSIC_PATTERNS[mode] ? mode : 'menu';
    if (this.musicMode !== valid) {
      this.musicMode = valid;
      this._musicStep = 0;
    }
    this._musicWanted = true;
    if (!this.musicMuted && this.ctx?.state === 'running') {
      this._ensureMusicLoop();
    }
  }

  refreshMusicState() {
    if (this.musicMuted) {
      this._stopMusicLoop();
    } else if (this._musicWanted && this.ctx?.state === 'running') {
      this._ensureMusicLoop();
    }
  }

  _ensureMusicLoop() {
    if (this._musicTimer || !this.ctx || this.musicMuted) return;
    this._musicNextTime = Math.max(this.ctx.currentTime + 0.05, this._musicNextTime || 0);
    this._musicTimer = setInterval(() => this._scheduleMusic(), 120);
  }

  _stopMusicLoop() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
    this._musicNextTime = 0;
  }

  _scheduleMusic() {
    if (this.musicMuted || !this.ctx || this.ctx.state !== 'running') {
      this._stopMusicLoop();
      return;
    }
    const pat = MUSIC_PATTERNS[this.musicMode] || MUSIC_PATTERNS.menu;
    const lookahead = this.ctx.currentTime + 0.25;
    while (this._musicNextTime < lookahead) {
      const idx = this._musicStep % pat.lead.length;
      const lf = pat.lead[idx];
      const bf = pat.bass[idx];
      if (lf > 0) this._musicNote(lf, pat.stepDur * 0.78, pat.leadType, pat.leadVol, this._musicNextTime);
      if (bf > 0) this._musicNote(bf, pat.stepDur * 0.85, 'triangle', pat.bassVol, this._musicNextTime);
      this._musicNextTime += pat.stepDur;
      this._musicStep = (this._musicStep + 1) % pat.lead.length;
    }
  }

  _musicNote(freq, dur, type, vol, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  _buildNoise() {
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    return !!this.ctx && this.ctx.state === 'running';
  }

  _tone(freq, endFreq, dur, type = 'sine', vol = 0.2, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, filterFreq, vol = 0.15, type = 'lowpass', delay = 0) {
    if (!this._ready() || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(filterFreq, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  slam(mega = false) {
    if (mega) {
      this._tone(130, 32, 0.35, 'triangle', 0.42);
      this._tone(80, 28, 0.4, 'sine', 0.35);
      this._noise(0.28, 650, 0.35, 'lowpass');
    } else {
      this._tone(145, 42, 0.14, 'triangle', 0.28);
      this._noise(0.11, 800, 0.18, 'lowpass');
    }
  }

  squash(comboCount = 1) {
    const pitch = Math.min(2.0, 1 + Math.max(0, comboCount - 1) * 0.08);
    this._tone(280 * pitch, 95 * pitch, 0.09, 'sawtooth', 0.12);
    this._noise(0.06, 1800, 0.11, 'bandpass');
    if (comboCount >= 3) {
      this._tone(520 * Math.min(1.5, pitch), 780 * Math.min(1.5, pitch), 0.12, 'triangle', 0.1, 0.03);
    }
  }

  armor() {
    this._tone(420, 260, 0.08, 'square', 0.12);
    this._tone(680, 520, 0.09, 'triangle', 0.1, 0.015);
  }

  dodge() {
    this._tone(360, 740, 0.11, 'sine', 0.13);
  }

  bite() {
    const now = performance.now();
    if (now - this._lastBite < 160) return;
    this._lastBite = now;
    this._noise(0.055, 1400, 0.07, 'bandpass');
    this._tone(210, 140, 0.05, 'triangle', 0.06);
  }

  pickup() {
    this._tone(523, 659, 0.09, 'sine', 0.16, 0);
    this._tone(659, 880, 0.12, 'sine', 0.16, 0.07);
  }

  powerup(type) {
    if (type === 'freeze') {
      this._tone(880, 1320, 0.18, 'sine', 0.18, 0);
      this._noise(0.3, 3200, 0.12, 'highpass', 0.02);
    } else if (type === 'decoy') {
      this._tone(440, 660, 0.12, 'triangle', 0.18, 0);
      this._tone(660, 880, 0.16, 'triangle', 0.16, 0.08);
    } else if (type === 'rapid') {
      this._tone(320, 960, 0.2, 'sawtooth', 0.14, 0);
    } else if (type === 'fire') {
      this._noise(0.35, 950, 0.2, 'bandpass', 0);
      this._tone(240, 160, 0.22, 'sawtooth', 0.12, 0);
    } else if (type === 'lemon') {
      this._tone(620, 420, 0.18, 'sine', 0.16, 0);
      this._noise(0.24, 2400, 0.1, 'bandpass', 0.03);
    } else if (type === 'blade') {
      this._tone(180, 560, 0.22, 'sawtooth', 0.15, 0);
    } else if (type === 'rain') {
      this._noise(0.45, 2200, 0.14, 'lowpass', 0);
      this._tone(520, 340, 0.25, 'sine', 0.1, 0.05);
    } else if (type === 'zap') {
      this._tone(960, 420, 0.14, 'square', 0.14, 0);
    } else if (type === 'salt') {
      this._noise(0.22, 3400, 0.12, 'highpass', 0);
    } else if (type === 'vacuum') {
      this._tone(160, 340, 0.28, 'sawtooth', 0.13, 0);
    } else if (type === 'dome') {
      this._tone(520, 1040, 0.24, 'sine', 0.18, 0);
    } else {
      this._tone(392, 784, 0.16, 'triangle', 0.2, 0);
    }
  }

  zap() {
    this._tone(1100, 380, 0.09, 'square', 0.11);
    this._noise(0.06, 2800, 0.07, 'bandpass');
  }

  saltTick() {
    this._noise(0.06, 3800, 0.05, 'highpass');
  }

  vacuumTick() {
    this._tone(210, 250, 0.08, 'triangle', 0.06);
  }

  parry() {
    this._tone(980, 1480, 0.09, 'triangle', 0.16, 0);
    this._tone(1480, 720, 0.12, 'square', 0.1, 0.03);
  }

  bugHeal() {
    this._tone(520, 780, 0.14, 'sine', 0.09);
  }

  miss() {
    this._tone(180, 120, 0.1, 'sine', 0.1);
  }

  fireTick() {
    this._noise(0.09, 1100, 0.07, 'bandpass');
  }

  lemonTick() {
    this._noise(0.07, 2600, 0.05, 'bandpass');
  }

  bladeTick() {
    this._tone(480, 420, 0.05, 'sawtooth', 0.06);
  }

  drown() {
    this._tone(340, 560, 0.11, 'sine', 0.11);
  }

  place() {
    this._tone(280, 440, 0.08, 'triangle', 0.16);
  }

  heal() {
    this._tone(440, 660, 0.12, 'sine', 0.18, 0);
    this._tone(660, 990, 0.18, 'sine', 0.16, 0.08);
  }

  defenseBreak() {
    this._noise(0.18, 700, 0.18, 'lowpass');
    this._tone(190, 75, 0.18, 'sawtooth', 0.14);
  }

  rally() {
    this._tone(260, 480, 0.18, 'triangle', 0.14, 0);
    this._tone(390, 620, 0.22, 'triangle', 0.12, 0.08);
  }

  boss() {
    this._tone(110, 82, 0.35, 'sawtooth', 0.2, 0);
    this._tone(165, 110, 0.45, 'sawtooth', 0.18, 0.18);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this._tone(f, f * 1.01, 0.22, 'triangle', 0.2, i * 0.09));
  }

  lose() {
    const notes = [392, 349, 311, 246];
    notes.forEach((f, i) => this._tone(f, f * 0.96, 0.26, 'sawtooth', 0.14, i * 0.12));
  }

  buy() {
    this._tone(587, 880, 0.1, 'sine', 0.18, 0);
    this._tone(880, 1175, 0.14, 'sine', 0.18, 0.08);
  }

  click() {
    this._tone(520, 420, 0.04, 'sine', 0.1);
  }

  jingle() {
    const notes = [1046, 1318, 1568, 2093];
    notes.forEach((f, i) => {
      this._tone(f, f * 1.01, 0.16, 'triangle', 0.12, i * 0.055);
      this._tone(f * 2, f * 2, 0.12, 'sine', 0.05, i * 0.055);
    });
  }

  blizzard() {
    this._noise(0.85, 900, 0.14, 'bandpass', 0);
    this._tone(740, 420, 0.55, 'sine', 0.07, 0.05);
  }
}
