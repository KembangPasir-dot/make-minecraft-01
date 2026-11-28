// UPFALL's sound is synthesized at run time: no samples, no files. A small
// WebAudio graph makes mining thuds, flips, gem chimes, landings and fanfares.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.drone = null;
    this.ambientNodes = [];
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone({ freq = 440, endFreq = freq, duration = 0.12, type = 'sine', volume = 0.2, delay = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  noise({ duration = 0.15, volume = 0.2, filter = 900, endFilter = filter, delay = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const biquad = ctx.createBiquadFilter();
    biquad.type = 'lowpass';
    biquad.frequency.setValueAtTime(filter, ctx.currentTime + delay);
    biquad.frequency.exponentialRampToValueAtTime(Math.max(80, endFilter), ctx.currentTime + delay + duration);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(biquad).connect(gain).connect(this.master);
    source.start(ctx.currentTime + delay);
  }

  mine(blockName = '') {
    if (blockName === 'Prism') {
      this.tone({ freq: 720, endFreq: 1180, duration: 0.16, type: 'triangle', volume: 0.16 });
      this.noise({ duration: 0.08, volume: 0.1, filter: 2600 });
      return;
    }
    this.noise({ duration: 0.12, volume: 0.2, filter: 700, endFilter: 220 });
    this.tone({ freq: 150, endFreq: 74, duration: 0.1, type: 'square', volume: 0.09 });
  }

  place() {
    this.noise({ duration: 0.07, volume: 0.14, filter: 420, endFilter: 180 });
    this.tone({ freq: 185, endFreq: 140, duration: 0.09, type: 'triangle', volume: 0.15 });
  }

  gem() {
    const notes = [740, 988, 1319, 1976];
    notes.forEach((freq, index) => {
      this.tone({ freq, duration: 0.34, type: 'sine', volume: 0.16, delay: index * 0.075 });
      this.tone({ freq: freq * 2, duration: 0.2, type: 'triangle', volume: 0.05, delay: index * 0.075 });
    });
  }

  flip(power = true) {
    if (!power) {
      this.tone({ freq: 180, endFreq: 90, duration: 0.16, type: 'sawtooth', volume: 0.1 });
      return;
    }
    this.noise({ duration: 0.55, volume: 0.22, filter: 220, endFilter: 3200 });
    this.tone({ freq: 160, endFreq: 880, duration: 0.5, type: 'triangle', volume: 0.17 });
    this.tone({ freq: 80, endFreq: 300, duration: 0.55, type: 'sine', volume: 0.23 });
  }

  jump() {
    this.tone({ freq: 300, endFreq: 470, duration: 0.1, type: 'triangle', volume: 0.1 });
  }

  land(speed = 6) {
    const amount = Math.min(1, speed / 20);
    this.noise({ duration: 0.12, volume: 0.1 + amount * 0.12, filter: 260, endFilter: 80 });
    this.tone({ freq: 95, endFreq: 55, duration: 0.14, type: 'sine', volume: 0.08 + amount * 0.12 });
  }

  deny() {
    this.tone({ freq: 210, endFreq: 140, duration: 0.18, type: 'square', volume: 0.08 });
  }

  select() {
    this.tone({ freq: 620, endFreq: 780, duration: 0.06, type: 'sine', volume: 0.08 });
  }

  click() {
    this.tone({ freq: 420, endFreq: 620, duration: 0.08, type: 'triangle', volume: 0.12 });
  }

  fail() {
    [440, 330, 247, 165].forEach((freq, index) => {
      this.tone({ freq, duration: 0.55, type: 'sawtooth', volume: 0.09, delay: index * 0.16 });
      this.tone({ freq: freq / 2, duration: 0.5, type: 'sine', volume: 0.08, delay: index * 0.16 });
    });
  }

  win() {
    [523, 659, 784, 1047, 1319].forEach((freq, index) => {
      this.tone({ freq, duration: 0.7, type: 'triangle', volume: 0.12, delay: index * 0.12 });
      this.tone({ freq: freq * 2, duration: 0.4, type: 'sine', volume: 0.05, delay: index * 0.12 });
    });
    [523, 659, 784].forEach((freq) => {
      this.tone({ freq, duration: 1.6, type: 'sine', volume: 0.05, delay: 0.6 });
    });
  }

  startAmbient() {
    const ctx = this.ensure();
    if (!ctx || this.drone) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.028;
    gain.connect(this.master);
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.value = 55;
    oscB.frequency.value = 82.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    oscA.start();
    oscB.start();
    this.drone = { oscA, oscB, gain };
    this.ambientNodes = [oscA, oscB, gain, filter];
  }
}
