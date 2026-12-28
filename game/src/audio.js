// Synthesized rink sounds: granite clicks, brush hiss, crowd-ish swells.
// No audio files; everything is WebAudio oscillators and filtered noise.
export class RinkAudio {
  constructor() { this.ctx = null; this.enabled = true; }
  ensure() {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      try { this.ctx = new AudioContext(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  toggle() { this.enabled = !this.enabled; return this.enabled; }
  tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
    if (!this.enabled || !this.ensure()) return;
    const t = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  noise(dur, gain = 0.05, freq = 1800) {
    if (!this.enabled || !this.ensure()) return;
    const t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
  }
  release() { this.noise(0.35, 0.04, 700); this.tone(190, 0.18, 'triangle', 0.05, 120); }
  click(strength = 1) { this.noise(0.07, Math.min(0.16, 0.05 * strength), 3200); this.tone(880 + strength * 160, 0.09, 'square', 0.03); }
  sweepTick() { this.noise(0.09, 0.028, 2400); }
  hog() { this.tone(220, 0.35, 'sawtooth', 0.05, 140); }
  score(points) { [523, 659, 784].slice(0, 1 + Math.min(2, points)).forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'triangle', 0.09), i * 130)); }
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.1), i * 170)); }
  ui() { this.tone(660, 0.07, 'triangle', 0.045); }
}
