// Emberwild: all sound is synthesized with WebAudio. No audio files.
(function (global) {
  'use strict';

  const Sfx = {
    ctx: null,
    muted: false,
    ensure: function () {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone: function (freq, dur, type, vol, slideTo) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise: function (dur, vol, low) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low || 900;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
    },
    chop: function () { this.noise(0.09, 0.22, 1400); this.tone(180, 0.07, 'triangle', 0.10, 90); },
    hit: function () { this.tone(220, 0.08, 'square', 0.08, 110); this.noise(0.06, 0.12, 2000); },
    hurt: function () { this.tone(160, 0.25, 'sawtooth', 0.14, 60); },
    pickup: function () { this.tone(660, 0.09, 'sine', 0.10, 990); },
    eat: function () { this.tone(420, 0.10, 'sine', 0.10, 300); this.tone(520, 0.10, 'sine', 0.08, 340); },
    craft: function () {
      const self = this;
      [523, 659, 784].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.14, 'triangle', 0.10); }, i * 90);
      });
    },
    craftFail: function () { this.tone(140, 0.18, 'square', 0.08, 90); },
    enemyDie: function () { this.tone(320, 0.3, 'sawtooth', 0.10, 50); this.noise(0.2, 0.10, 700); },
    nightSting: function () {
      const self = this;
      [196, 185, 147].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.5, 'triangle', 0.09); }, i * 160);
      });
    },
    dawn: function () {
      const self = this;
      [392, 494, 587].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.4, 'sine', 0.08); }, i * 140);
      });
    },
    win: function () {
      const self = this;
      [523, 659, 784, 1047].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.5, 'triangle', 0.11); }, i * 170);
      });
    },
    lose: function () {
      const self = this;
      [330, 262, 196, 131].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.55, 'sawtooth', 0.08); }, i * 200);
      });
    },
    toggleMute: function () {
      this.muted = !this.muted;
      return this.muted;
    },
  };

  global.EW = global.EW || {};
  global.EW.Sfx = Sfx;
})(typeof window !== 'undefined' ? window : globalThis);
