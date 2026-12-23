// 音效全部即時合成，不需要音檔，也沒有授權問題
export class Sound {
  constructor(muted) {
    this.muted = muted;
    this.lastHit = 0;
  }

  start() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);

      const length = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.wind = this.loop(520, 0.7);
      this.roll = this.loop(190, 2.5);
    }
    this.ctx.resume();
  }

  loop(frequency, resonance) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.out);
    source.start();
    return gain.gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.03);
  }

  setWind(level) {
    if (this.ctx) this.wind.setTargetAtTime(level * 0.28, this.ctx.currentTime, 0.1);
  }

  setRoll(level) {
    if (this.ctx) this.roll.setTargetAtTime(level * 0.9, this.ctx.currentTime, 0.04);
  }

  tone(frequency, delay, length, volume, type = 'triangle', slideTo) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(this.out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  hit(speed) {
    if (!this.ctx || this.ctx.currentTime - this.lastHit < 0.028) return;
    this.lastHit = this.ctx.currentTime;
    this.tone(1300 + Math.random() * 1300, 0, 0.045, Math.min(0.14, speed * 0.014), 'sine', 800);
  }

  press() {
    this.tone(240, 0, 0.12, 0.6, 'sine', 120);
    this.tone(330, 0.09, 0.22, 0.4, 'sine', 990);
  }

  pop() {
    this.tone(260, 0, 0.16, 0.5, 'sine', 900);
  }

  reveal(index) {
    const root = 523.25 * 2 ** (index / 12);
    [1, 1.26, 1.5, 2].forEach((r, i) => {
      this.tone(root * r, i * 0.075, 0.8, 0.26);
      this.tone(root * r * 2, i * 0.075, 0.5, 0.07, 'sine');
    });
  }

  fanfare() {
    const notes = [[523, 0, 0.18], [523, 0.16, 0.18], [523, 0.32, 0.18], [698, 0.48, 0.5], [880, 0.86, 0.3], [1047, 1.12, 1.6]];
    notes.forEach(([f, t, l]) => {
      this.tone(f, t, l, 0.3);
      this.tone(f * 2, t, l * 0.7, 0.1, 'sine');
      this.tone(f / 2, t, l, 0.18);
    });
    [698, 880].forEach((f) => this.tone(f, 1.12, 1.8, 0.14));
  }
}
