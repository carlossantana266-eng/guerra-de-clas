// Guerra de Clãs — Procedural Web Audio Synthesizer (100% Offline)
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = !!val;
    }

    _createNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = sr * 0.6;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0, slideTo = null) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _noise(dur, filterFreq = 900, gainVal = 0.08, delay = 0, type = 'bandpass') {
      if (!this.enabled || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(filterFreq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    playSelect() {
      this._tone(520, 0.07, 'triangle', 0.06, 0, 660);
    }

    playDeploy() {
      this._tone(160, 0.14, 'sine', 0.12, 0, 75);
      this._noise(0.09, 520, 0.05, 0, 'lowpass');
    }

    playSword() {
      this._noise(0.06, 2800, 0.032, 0, 'highpass');
      this._tone(980, 0.05, 'triangle', 0.025, 0, 420);
    }

    playBow() {
      this._tone(740, 0.07, 'sawtooth', 0.022, 0, 290);
    }

    playMagic() {
      this._tone(420, 0.14, 'sine', 0.045, 0, 220);
      this._noise(0.12, 1300, 0.035, 0, 'bandpass');
    }

    playFireballLaunch() {
      this._noise(0.28, 700, 0.07, 0, 'bandpass');
      this._tone(340, 0.25, 'sawtooth', 0.04, 0, 120);
    }

    playExplosion() {
      this._noise(0.42, 360, 0.16, 0, 'lowpass');
      this._tone(110, 0.35, 'sawtooth', 0.11, 0, 38);
    }

    playArrows() {
      for (let i = 0; i < 4; i++) {
        this._noise(0.08, 2400 + i * 260, 0.035, i * 0.05, 'bandpass');
      }
    }

    playTowerFall() {
      this._noise(0.55, 280, 0.18, 0, 'lowpass');
      this._tone(95, 0.45, 'square', 0.07, 0, 34);
      // Crown chime
      this._tone(587.33, 0.22, 'triangle', 0.09, 0.12);
      this._tone(880, 0.34, 'triangle', 0.1, 0.24);
    }

    playBattleStart() {
      // Brass horn fanfare
      this._tone(196, 0.28, 'sawtooth', 0.06, 0, 196);
      this._tone(261.63, 0.22, 'sawtooth', 0.06, 0.18);
      this._tone(329.63, 0.48, 'sawtooth', 0.07, 0.34);
    }

    playDoubleElixir() {
      this._tone(392, 0.16, 'triangle', 0.09, 0);
      this._tone(523.25, 0.16, 'triangle', 0.09, 0.11);
      this._tone(659.25, 0.34, 'triangle', 0.1, 0.22);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone(n, idx === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.09, idx * 0.11);
      });
    }

    playDefeat() {
      const notes = [329.63, 293.66, 261.63, 196.0];
      notes.forEach((n, idx) => {
        this._tone(n, idx === notes.length - 1 ? 0.55 : 0.19, 'sawtooth', 0.055, idx * 0.14);
      });
    }

    playUpgrade() {
      this._tone(523.25, 0.12, 'triangle', 0.08, 0);
      this._tone(659.25, 0.12, 'triangle', 0.08, 0.08);
      this._tone(783.99, 0.22, 'triangle', 0.09, 0.16);
    }
  }

  global.SoundEngine = SoundEngine;
})(window);
