class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = !!m;
  }

  tone(freq, endFreq, dur = 0.08, type = 'square', vol = 0.06, delay = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  click() { this.tone(420, 560, 0.045, 'square', 0.035); }
  tick() { this.tone(760, 540, 0.025, 'triangle', 0.032); }
  swing() { this.tone(240, 110, 0.07, 'triangle', 0.05); }
  hit() { this.tone(170, 75, 0.065, 'sawtooth', 0.055); }
  crit() {
    this.tone(520, 780, 0.06, 'square', 0.06);
    this.tone(780, 320, 0.09, 'triangle', 0.05, 0.04);
  }
  xp() {
    const pitch = 520 + Math.random() * 140;
    this.tone(pitch, pitch + 240, 0.06, 'sine', 0.032);
  }
  emerald() {
    this.tone(660, 990, 0.07, 'triangle', 0.055);
    this.tone(990, 1320, 0.09, 'sine', 0.045, 0.055);
  }
  bow() { this.tone(360, 180, 0.08, 'triangle', 0.04); }
  dash() {
    this.tone(520, 190, 0.14, 'triangle', 0.07);
    this.tone(860, 420, 0.09, 'sine', 0.045, 0.02);
  }
  fury() {
    [330, 440, 554, 659].forEach((f, i) => this.tone(f, f * 1.1, 0.12, 'sawtooth', 0.05, i * 0.05));
  }
  bossHorn() {
    this.tone(130, 118, 0.42, 'sawtooth', 0.09, 0);
    this.tone(165, 148, 0.48, 'square', 0.055, 0.05);
  }
  boom() {
    this.tone(130, 38, 0.24, 'sawtooth', 0.11);
    this.tone(90, 30, 0.28, 'square', 0.07, 0.03);
  }
  tnt() {
    this.tone(160, 30, 0.38, 'sawtooth', 0.14);
    this.tone(85, 25, 0.42, 'square', 0.09, 0.02);
  }
  blockBreak() {
    this.tone(220, 95, 0.09, 'square', 0.07);
    this.tone(320, 120, 0.06, 'triangle', 0.05, 0.03);
  }
  levelUp() {
    this.tone(440, 440, 0.09, 'square', 0.05, 0);
    this.tone(554, 554, 0.09, 'square', 0.05, 0.08);
    this.tone(659, 659, 0.09, 'square', 0.05, 0.16);
    this.tone(880, 880, 0.2, 'square', 0.06, 0.24);
  }
  chest() {
    this.tone(523, 523, 0.08, 'triangle', 0.06, 0);
    this.tone(659, 659, 0.08, 'triangle', 0.06, 0.07);
    this.tone(784, 784, 0.09, 'triangle', 0.06, 0.14);
    this.tone(1046, 1046, 0.22, 'triangle', 0.07, 0.21);
  }
  legendary() {
    [523, 659, 784, 1046, 1318].forEach((n, i) => this.tone(n, n, 0.16, 'triangle', 0.075, i * 0.075));
  }
  hurt() { this.tone(180, 90, 0.11, 'sawtooth', 0.07); }
  victory() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, n, 0.16, 'square', 0.06, i * 0.1));
  }
  evolution() {
    [440, 554, 659, 880, 1108].forEach((n, i) => this.tone(n, n * 1.04, 0.18, 'sawtooth', 0.055, i * 0.06));
  }
  elite() {
    this.tone(392, 523, 0.12, 'square', 0.065, 0);
    this.tone(523, 784, 0.18, 'square', 0.07, 0.1);
  }
  teleport() {
    this.tone(680, 220, 0.09, 'sine', 0.055);
    this.tone(240, 720, 0.09, 'triangle', 0.04, 0.05);
  }
  questClaim() {
    [587, 784, 987, 1174].forEach((n, i) => this.tone(n, n, 0.11, 'triangle', 0.07, i * 0.065));
  }
  shieldBreak() {
    this.tone(620, 260, 0.16, 'triangle', 0.08);
    this.tone(880, 440, 0.12, 'sine', 0.05, 0.02);
  }
  cometImpact() {
    this.tone(180, 42, 0.34, 'sawtooth', 0.12);
    this.tone(110, 35, 0.3, 'square', 0.08, 0.03);
  }
  freeze() {
    this.tone(980, 1480, 0.12, 'sine', 0.06);
    this.tone(1320, 780, 0.14, 'triangle', 0.05, 0.04);
  }
  summon() {
    this.tone(330, 523, 0.12, 'triangle', 0.065);
    this.tone(523, 659, 0.14, 'triangle', 0.06, 0.06);
  }
}

export const sound = new SoundEngine();
