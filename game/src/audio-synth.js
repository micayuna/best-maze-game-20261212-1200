// audio-synth.js — procedural WebAudio bleeps and a light adventure loop.
// Everything is synthesised in code: no audio files, no network.

export class TreasureSoundSynth {
  constructor() {
    this.context = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensureStarted() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
    }
    if (this.context.state === 'suspended') this.context.resume();
    if (!this.musicTimer) this.startMusicLoop();
  }

  tone(frequency, seconds, type, volume, slideTo) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume || 0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }

  playStep() { this.tone(220 + Math.random() * 60, 0.06, 'triangle', 0.035); }
  playCoin() { this.tone(990, 0.09, 'square', 0.05); setTimeout(() => this.tone(1320, 0.14, 'square', 0.05), 60); }
  playGem() { [880, 1174, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'sine', 0.09), i * 70)); }
  playChest() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.11), i * 90)); }
  playKey() { this.tone(1568, 0.18, 'sine', 0.1, 2093); }
  playPowerup() { this.tone(440, 0.25, 'sawtooth', 0.05, 880); }
  playPortal() { this.tone(1200, 0.35, 'sine', 0.1, 300); }
  playHurt() { this.tone(300, 0.3, 'sawtooth', 0.11, 90); }
  playLocked() { this.tone(160, 0.16, 'square', 0.08); setTimeout(() => this.tone(140, 0.2, 'square', 0.08), 130); }
  playWin() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'triangle', 0.12), i * 130)); }

  startMusicLoop() {
    const melody = [392, 440, 523, 440, 587, 523, 440, 392, 330, 392, 440, 523, 494, 440, 392, 0];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.context) return;
      const note = melody[this.musicStep % melody.length];
      this.musicStep += 1;
      if (note) this.tone(note, 0.34, 'triangle', 0.028);
      if (this.musicStep % 4 === 0) this.tone(196, 0.5, 'sine', 0.03);
    }, 360);
  }

  toggleMuted() {
    this.muted = !this.muted;
    return this.muted;
  }
}
