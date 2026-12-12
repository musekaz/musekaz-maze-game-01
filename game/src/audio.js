// Lantern Maze — audio.js
// All sound is synthesized with the Web Audio API: no audio files, no
// network, just oscillators and a little noise. Created lazily on the first
// user gesture, so the page never needs autoplay permission up front.

const AudioFX = {
  ctx: null,
  muted: false,

  ensure() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctor();
      } catch (err) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  tone(freq, seconds, type, gainValue, when) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const start = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue || 0.12, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  },

  noise(seconds, gainValue) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = gainValue || 0.1;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  },

  step() {
    this.tone(190, 0.06, 'triangle', 0.05);
  },
  bump() {
    this.tone(90, 0.08, 'square', 0.06);
  },
  torch() {
    this.tone(660, 0.12, 'sine', 0.1);
    this.tone(990, 0.18, 'sine', 0.08, 0.07);
  },
  key() {
    this.tone(520, 0.1, 'triangle', 0.1);
    this.tone(780, 0.1, 'triangle', 0.1, 0.08);
    this.tone(1040, 0.16, 'triangle', 0.1, 0.16);
  },
  unlock() {
    this.tone(392, 0.12, 'triangle', 0.1);
    this.tone(523, 0.2, 'triangle', 0.1, 0.1);
  },
  spike() {
    this.noise(0.18, 0.14);
    this.tone(140, 0.22, 'sawtooth', 0.09);
  },
  breakWall() {
    this.noise(0.25, 0.16);
    this.tone(70, 0.25, 'square', 0.1);
  },
  levelClear() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => this.tone(freq, 0.22, 'triangle', 0.11, i * 0.11));
  },
  victory() {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((freq, i) => this.tone(freq, 0.3, 'triangle', 0.11, i * 0.13));
  },
};
