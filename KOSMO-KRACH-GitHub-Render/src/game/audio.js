// Tiny synthesizer for all game sounds. No external audio files needed.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.jetGain = null;
    this.jetFilter = null;
    this.jetActive = false;
    this.ambientGain = null;
    this.ambientOsc = null;
    this.volume = 0.55;
    try {
      this.muted = localStorage.getItem('kosmo-krach-muted') === '1';
    } catch { /* ignore */ }
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      this._createJetLoop();
      this._createAmbient();
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    try { localStorage.setItem('kosmo-krach-muted', this.muted ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createJetLoop() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    this.jetFilter = filter;
    this.jetGain = gain;
  }

  _createAmbient() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 52;
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 78.5;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g).connect(this.master);
    osc.start();
    osc2.start();
    this.ambientGain = g;
    this.ambientOsc = osc;
  }

  setAmbient(worldId) {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const freqs = { basis: 55, lumen: 46, ignis: 38, cryon: 64, morvex: 33, ferro: 44, thalassa: 48, nyx: 60, space: 30 };
    const f = freqs[worldId] || 50;
    this.ambientOsc.frequency.setTargetAtTime(f, now, 0.6);
    this.ambientGain.gain.setTargetAtTime(0.07, now, 1.2);
  }

  setJet(active, level = 1) {
    if (!this.ctx || !this.jetGain) return;
    if (active && !this.jetActive) {
      this.jetActive = true;
    } else if (!active && this.jetActive) {
      this.jetActive = false;
    }
    const now = this.ctx.currentTime;
    const target = active ? 0.16 * Math.max(0.2, Math.min(1.4, level)) : 0;
    this.jetGain.gain.setTargetAtTime(target, now, active ? 0.04 : 0.08);
    if (this.jetFilter) this.jetFilter.frequency.setTargetAtTime(active ? 380 + level * 160 : 300, now, 0.08);
  }

  _tone({ freq = 440, endFreq = null, dur = 0.15, type = 'sine', gain = 0.15, delay = 0, attack = 0.005 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise({ dur = 0.2, gain = 0.15, freq = 800, q = 0.7, type = 'lowpass', delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  click() { this.ensure(); this._tone({ freq: 720, endFreq: 980, dur: 0.07, type: 'triangle', gain: 0.08 }); }
  open() { this.ensure(); this._tone({ freq: 360, endFreq: 720, dur: 0.16, type: 'sine', gain: 0.09 }); this._tone({ freq: 540, endFreq: 1080, dur: 0.18, type: 'triangle', gain: 0.05, delay: 0.05 }); }
  close() { this.ensure(); this._tone({ freq: 640, endFreq: 320, dur: 0.14, type: 'sine', gain: 0.08 }); }
  deny() { this.ensure(); this._tone({ freq: 180, endFreq: 120, dur: 0.16, type: 'square', gain: 0.05 }); }

  weaponShot(id) {
    if (!this.ctx) return;
    switch (id) {
      case 'scatter':
        this._tone({ freq: 180, endFreq: 55, dur: 0.22, type: 'sawtooth', gain: 0.2 });
        this._noise({ dur: 0.22, gain: 0.24, freq: 1400, q: 0.6 });
        break;
      case 'needle':
        this._tone({ freq: 1250, endFreq: 640, dur: 0.07, type: 'square', gain: 0.055 });
        break;
      case 'torch':
        this._noise({ dur: 0.2, gain: 0.07, freq: 2200, q: 0.5, type: 'bandpass' });
        break;
      case 'hammer':
        this._tone({ freq: 110, endFreq: 42, dur: 0.3, type: 'sawtooth', gain: 0.22 });
        this._noise({ dur: 0.25, gain: 0.18, freq: 320, q: 0.8 });
        break;
      default:
        this._tone({ freq: 920, endFreq: 260, dur: 0.14, type: 'sawtooth', gain: 0.09 });
        this._tone({ freq: 1600, endFreq: 500, dur: 0.1, type: 'square', gain: 0.035 });
    }
  }

  shipLaser() {
    if (!this.ctx) return;
    this._tone({ freq: 640, endFreq: 140, dur: 0.2, type: 'sawtooth', gain: 0.11 });
    this._tone({ freq: 1320, endFreq: 360, dur: 0.13, type: 'square', gain: 0.035 });
  }

  hit(kill = false) {
    if (!this.ctx) return;
    this._tone({ freq: kill ? 520 : 880, endFreq: kill ? 1100 : 660, dur: kill ? 0.18 : 0.06, type: 'triangle', gain: 0.12 });
    if (kill) this._tone({ freq: 1320, dur: 0.22, type: 'sine', gain: 0.1, delay: 0.08 });
  }

  enemyHit() {
    if (!this.ctx) return;
    this._tone({ freq: 1500, endFreq: 1100, dur: 0.045, type: 'square', gain: 0.045 });
  }

  explosion(big = false) {
    if (!this.ctx) return;
    const d = big ? 0.8 : 0.45;
    this._noise({ dur: d, gain: big ? 0.38 : 0.24, freq: big ? 380 : 620, q: 0.7 });
    this._tone({ freq: big ? 95 : 130, endFreq: 32, dur: big ? 0.65 : 0.35, type: 'sine', gain: big ? 0.3 : 0.18 });
    if (big) this._tone({ freq: 52, endFreq: 24, dur: 0.9, type: 'triangle', gain: 0.2, delay: 0.05 });
  }

  pickup() {
    if (!this.ctx) return;
    [660, 880, 1320].forEach((f, i) => this._tone({ freq: f, dur: 0.16, type: 'triangle', gain: 0.1, delay: i * 0.07 }));
  }

  jump() { if (this.ctx) this._tone({ freq: 260, endFreq: 480, dur: 0.14, type: 'sine', gain: 0.07 }); }
  land() { if (this.ctx) this._noise({ dur: 0.09, gain: 0.06, freq: 240, q: 0.7 }); }

  damage() {
    if (!this.ctx) return;
    this._noise({ dur: 0.16, gain: 0.18, freq: 520, q: 0.8 });
    this._tone({ freq: 140, endFreq: 70, dur: 0.18, type: 'sawtooth', gain: 0.1 });
  }

  death() {
    if (!this.ctx) return;
    [440, 330, 262, 196].forEach((f, i) => this._tone({ freq: f, dur: 0.24, type: 'triangle', gain: 0.11, delay: i * 0.16 }));
  }

  warp() {
    if (!this.ctx) return;
    this._noise({ dur: 1.5, gain: 0.2, freq: 260, q: 1.2, type: 'bandpass' });
    this._tone({ freq: 90, endFreq: 900, dur: 1.25, type: 'sawtooth', gain: 0.07 });
    this._tone({ freq: 1400, endFreq: 180, dur: 1.3, type: 'sine', gain: 0.08, delay: 0.25 });
  }

  mission() {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this._tone({ freq: f, dur: 0.38, type: 'triangle', gain: 0.11, delay: i * 0.1 });
      this._tone({ freq: f / 2, dur: 0.3, type: 'sine', gain: 0.05, delay: i * 0.1 });
    });
  }

  unlock() {
    if (!this.ctx) return;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone({ freq: f, dur: 0.3, type: 'square', gain: 0.045, delay: i * 0.08 }));
  }

  emote() {
    if (!this.ctx) return;
    this._tone({ freq: 300, endFreq: 900, dur: 0.22, type: 'sine', gain: 0.1 });
    this._tone({ freq: 900, endFreq: 420, dur: 0.26, type: 'triangle', gain: 0.08, delay: 0.16 });
  }

  beep(high = false) {
    if (!this.ctx) return;
    this._tone({ freq: high ? 880 : 440, dur: 0.12, type: 'square', gain: 0.08 });
  }

  chat() { if (this.ctx) this._tone({ freq: 980, endFreq: 1180, dur: 0.06, type: 'sine', gain: 0.045 }); }
}
