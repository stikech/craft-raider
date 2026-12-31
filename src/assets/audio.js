class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicGain = null;
    this.musicSource = null;
    this.musicBuffers = { menu: null, battle: null };
    this.desiredTrack = 'menu';
    this.playingTrack = null;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.34;
        this.musicGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => this._ensureMusic()).catch(() => {});
    } else {
      this._ensureMusic();
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.muted) {
      this._stopMusicNode();
    } else {
      this.unlock();
      this._ensureMusic(true);
    }
  }

  playMenuMusic() {
    this.desiredTrack = 'menu';
    this._ensureMusic(false);
  }

  playBattleMusic() {
    this.desiredTrack = 'battle';
    this._ensureMusic(false);
  }

  stopMusic() {
    this.desiredTrack = null;
    this._stopMusicNode();
  }

  _stopMusicNode() {
    if (this.musicSource) {
      try { this.musicSource.stop(); } catch { /* ignore */ }
      try { this.musicSource.disconnect(); } catch { /* ignore */ }
      this.musicSource = null;
    }
    this.playingTrack = null;
  }

  _ensureMusic(force = false) {
    if (this.muted || !this.desiredTrack || !this.ctx || !this.musicGain) return;
    if (this.ctx.state === 'suspended') return;
    if (!force && this.playingTrack === this.desiredTrack && this.musicSource) return;

    this._stopMusicNode();
    const track = this.desiredTrack;
    let buf = this.musicBuffers[track];
    if (!buf) {
      buf = track === 'battle' ? this._buildBattleMusic() : this._buildMenuMusic();
      this.musicBuffers[track] = buf;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.musicGain);
    src.start(0);
    this.musicSource = src;
    this.playingTrack = track;
  }

  _sampleWave(phaseFrac, wave) {
    if (wave === 0) return phaseFrac < 0.5 ? 1 : -1;
    if (wave === 1) return Math.abs(phaseFrac * 4 - 2) - 1;
    if (wave === 3) return phaseFrac < 0.25 ? 1 : -1;
    return Math.sin(phaseFrac * Math.PI * 2);
  }

  _noteHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _addNote(data, rate, freq, startSec, durSec, wave, vol, decay = 3.2) {
    const start = Math.max(0, Math.floor(startSec * rate));
    const len = Math.max(16, Math.floor(durSec * rate));
    const end = Math.min(data.length, start + len);
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = (i - start) / len;
      phase += freq / rate;
      const frac = phase - Math.floor(phase);
      const env = Math.min(1, t * 40) * Math.exp(-t * decay) * (1 - t * 0.25);
      data[i] += this._sampleWave(frac, wave) * env * vol;
    }
  }

  _addBell(data, rate, freq, startSec, durSec, vol) {
    const start = Math.max(0, Math.floor(startSec * rate));
    const len = Math.max(16, Math.floor(durSec * rate));
    const end = Math.min(data.length, start + len);
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = (i - start) / len;
      phase += freq / rate;
      const frac = phase - Math.floor(phase);
      const s = this._sampleWave(frac, 1) * 0.62 + this._sampleWave(frac, 2) * 0.38;
      const env = Math.min(1, t * 48) * Math.exp(-t * 2.8) * (1 - Math.pow(t, 4));
      data[i] += s * env * vol;
    }
  }

  _addKick(data, rate, startSec, vol) {
    const start = Math.max(0, Math.floor(startSec * rate));
    const len = Math.floor(0.11 * rate);
    const end = Math.min(data.length, start + len);
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = (i - start) / len;
      const freq = 148 * Math.exp(-t * 14) + 42;
      phase += freq / rate;
      data[i] += Math.sin(phase * Math.PI * 2) * Math.exp(-t * 11) * vol;
    }
  }

  _addNoiseHit(data, rate, startSec, durSec, vol, seed, decay) {
    const start = Math.max(0, Math.floor(startSec * rate));
    const len = Math.max(16, Math.floor(durSec * rate));
    const end = Math.min(data.length, start + len);
    let state = (seed * 1103515245 + 12345) >>> 0;
    for (let i = start; i < end; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const n = ((state >>> 16) / 32768) - 1;
      const t = (i - start) / len;
      data[i] += n * Math.exp(-t * decay) * vol;
    }
  }

  // «Солнечный Остров» — warm C Major / A minor cozy Minecraft-style menu loop (~104 BPM, 16 bars)
  _buildMenuMusic() {
    const rate = 22050;
    const bpm = 104;
    const beat = 60 / bpm;
    const bar = beat * 4;
    const bars = 16;
    const totalSamples = Math.floor(bar * bars * rate);
    const buf = this.ctx.createBuffer(1, totalSamples, rate);
    const data = buf.getChannelData(0);

    const bassRoots = [48, 43, 45, 41, 48, 43, 50, 43, 48, 43, 45, 41, 48, 43, 50, 43];
    const chords = [
      [60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60],
      [60, 64, 67], [55, 59, 62], [50, 53, 57], [55, 59, 62],
    ];
    const melodyA = [
      [72, 0, 76, 79], [74, 0, 71, 67], [72, 0, 69, 72], [77, 76, 74, 72],
      [76, 0, 79, 81], [79, 76, 74, 0], [74, 76, 77, 74], [71, 0, 67, 74],
    ];
    const melodyB = [
      [79, 0, 81, 84], [83, 81, 79, 74], [81, 0, 79, 76], [77, 79, 81, 77],
      [84, 83, 81, 79], [79, 76, 74, 79], [77, 74, 76, 79], [76, 74, 72, 0],
    ];

    for (let b = 0; b < bars; b++) {
      const bt = b * bar;
      const root = bassRoots[b];
      const ch = chords[b % chords.length];
      this._addNote(data, rate, this._noteHz(root), bt, beat * 1.9, 1, 0.16, 1.8);
      this._addNote(data, rate, this._noteHz(root + 7), bt + beat * 2, beat * 1.9, 1, 0.13, 2.0);
      for (let s = 0; s < 8; s++) {
        const midi = ch[s % ch.length] + (s >= 4 ? 12 : 0);
        this._addNote(data, rate, this._noteHz(midi), bt + s * beat * 0.5, beat * 0.48, 3, 0.055, 3.8);
      }
      const notes = b < 8 ? melodyA[b] : melodyB[b - 8];
      for (let step = 0; step < 4; step++) {
        const m = notes[step];
        if (m <= 0) continue;
        const dur = (step < 3 && notes[step + 1] === 0) ? beat * 1.85 : beat * 0.92;
        this._addBell(data, rate, this._noteHz(m), bt + step * beat, dur, 0.17);
      }
    }

    for (let i = 0; i < data.length; i++) data[i] = Math.max(-0.95, Math.min(0.95, data[i] * 0.85));
    return buf;
  }

  // «Битва за Базу» — driving D minor heroic chiptune battle loop (~144 BPM, 16 bars)
  _buildBattleMusic() {
    const rate = 22050;
    const bpm = 144;
    const beat = 60 / bpm;
    const bar = beat * 4;
    const bars = 16;
    const totalSamples = Math.floor(bar * bars * rate);
    const buf = this.ctx.createBuffer(1, totalSamples, rate);
    const data = buf.getChannelData(0);

    const roots = [38, 34, 36, 33];
    const chords = [
      [50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52],
    ];
    const leadA = [
      [62, 65, 69, 67, 65, 64, 62, 0],
      [70, 69, 65, 62, 65, 69, 70, 0],
      [72, 74, 72, 67, 64, 67, 72, 0],
      [69, 0, 64, 67, 69, 73, 76, 0],
      [74, 77, 74, 69, 65, 69, 74, 0],
      [70, 74, 77, 74, 70, 69, 65, 0],
      [72, 76, 79, 76, 72, 70, 67, 0],
      [69, 73, 76, 73, 69, 67, 64, 0],
    ];
    const leadB = [
      [74, 0, 77, 76, 74, 72, 74, 77],
      [82, 0, 81, 77, 74, 77, 81, 0],
      [79, 0, 76, 72, 76, 79, 84, 0],
      [81, 79, 77, 76, 73, 76, 81, 0],
      [86, 81, 77, 74, 77, 81, 86, 0],
      [82, 77, 74, 70, 74, 77, 82, 0],
      [84, 79, 76, 72, 76, 79, 84, 79],
      [81, 76, 73, 69, 73, 76, 81, 0],
    ];

    for (let b = 0; b < bars; b++) {
      const bt = b * bar;
      const root = roots[b % roots.length];
      const ch = chords[b % chords.length];
      for (let s = 0; s < 8; s++) {
        const midi = (s % 2 === 0) ? root : root + 12;
        this._addNote(data, rate, this._noteHz(midi), bt + s * beat * 0.5, beat * 0.44, 1, 0.21, 3.8);
      }
      for (let s = 0; s < 16; s++) {
        const midi = ch[s % ch.length] + 12;
        this._addNote(data, rate, this._noteHz(midi), bt + s * beat * 0.25, beat * 0.2, 3, 0.048, 6.0);
      }
      const notes = b < 8 ? leadA[b] : leadB[b - 8];
      for (let s = 0; s < 8; s++) {
        const m = notes[s];
        if (m <= 0) continue;
        const dur = (s < 7 && notes[s + 1] === 0) ? beat * 0.9 : beat * 0.45;
        this._addNote(data, rate, this._noteHz(m), bt + s * beat * 0.5, dur, 3, 0.14, 3.2);
      }
      this._addKick(data, rate, bt, 0.30);
      this._addKick(data, rate, bt + beat * 2, 0.28);
      if (b % 4 === 3) this._addKick(data, rate, bt + beat * 3.5, 0.22);
      this._addNoiseHit(data, rate, bt + beat, 0.085, 0.14, b * 17 + 1, 16);
      this._addNoiseHit(data, rate, bt + beat * 3, 0.085, 0.14, b * 17 + 2, 16);
      for (let s = 0; s < 8; s++) {
        if (s % 2 === 1) this._addNoiseHit(data, rate, bt + s * beat * 0.5, 0.032, 0.055, b * 31 + s, 28);
      }
    }

    for (let i = 0; i < data.length; i++) data[i] = Math.max(-0.95, Math.min(0.95, data[i] * 0.80));
    return buf;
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

  _playSequence(notes) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    notes.forEach(([freq, delay, dur, type, vol]) => {
      this.tone(freq, freq, dur, type, vol, delay);
    });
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

  // ===== CASE OPENING SFX =====
  caseLatch() {
    this.tone(160, 310, 0.12, 'triangle', 0.10, 0);
    this.tone(920, 920, 0.045, 'square', 0.06, 0.085);
    this.tone(1280, 1280, 0.06, 'triangle', 0.055, 0.12);
  }

  caseTick(step = 0) {
    const idx = Math.abs(step) % 12;
    const freq = 480 + idx * 42;
    this.tone(freq, freq * 0.86, 0.035, 'triangle', 0.055);
  }

  caseReveal(tier = 0) {
    const t = Math.max(0, Math.min(5, tier | 0));
    if (t === 0) {
      this._playSequence([[523.25, 0, 0.16, 'triangle', 0.08], [783.99, 0.09, 0.24, 'triangle', 0.09]]);
    } else if (t === 1) {
      this._playSequence([[523.25, 0, 0.14, 'triangle', 0.08], [659.25, 0.07, 0.16, 'triangle', 0.08], [783.99, 0.14, 0.28, 'square', 0.06]]);
    } else if (t === 2) {
      this._playSequence([[587.33, 0, 0.14, 'square', 0.05], [739.99, 0.06, 0.16, 'square', 0.05], [880, 0.12, 0.18, 'square', 0.055], [1174.66, 0.19, 0.34, 'triangle', 0.09]]);
    } else if (t === 3) {
      this._playSequence([[659.25, 0, 0.14, 'square', 0.05], [830.61, 0.06, 0.15, 'square', 0.05], [987.77, 0.12, 0.16, 'square', 0.05], [1318.51, 0.18, 0.22, 'triangle', 0.085], [1661.22, 0.25, 0.38, 'sine', 0.09]]);
    } else if (t === 4) {
      this._playSequence([[261.63, 0, 0.58, 'triangle', 0.09], [523.25, 0, 0.16, 'square', 0.045], [659.25, 0.06, 0.16, 'square', 0.045], [783.99, 0.12, 0.18, 'square', 0.045], [987.77, 0.18, 0.20, 'square', 0.05], [1046.50, 0.24, 0.36, 'triangle', 0.09], [1318.51, 0.30, 0.44, 'sine', 0.09]]);
    } else {
      this._playSequence([[146.83, 0, 0.72, 'sawtooth', 0.06], [293.66, 0, 0.68, 'triangle', 0.08], [587.33, 0, 0.18, 'square', 0.05], [698.46, 0.06, 0.18, 'square', 0.05], [880, 0.12, 0.20, 'square', 0.05], [1046.50, 0.18, 0.22, 'square', 0.05], [1174.66, 0.24, 0.32, 'triangle', 0.085], [1396.91, 0.30, 0.38, 'sine', 0.085], [1760, 0.36, 0.56, 'sine', 0.095], [1174.66, 0.42, 0.50, 'square', 0.04]]);
    }
  }
}

export const sound = new SoundEngine();
