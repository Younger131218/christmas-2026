// Pure Web Audio API Music Box / Celesta Synthesizer
// Plays Jingle Bells + We Wish You a Merry Christmas in a lush loop with zero external audio assets.

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50,
  G3: 196.00, A3: 220.00, B3: 246.94, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61,
};

// Format: [melodyNote, durationInBeats, bassNote (optional)]
const MELODY_SEQUENCE = [
  // === Jingle Bells (Chorus) ===
  ['E5', 1, 'C4'], ['E5', 1, null], ['E5', 2, 'G3'],
  ['E5', 1, 'C4'], ['E5', 1, null], ['E5', 2, 'G3'],
  ['E5', 1, 'C4'], ['G5', 1, null], ['C5', 1.5, 'E4'], ['D5', 0.5, null],
  ['E5', 4, 'C4'],

  ['F5', 1, 'F4'], ['F5', 1, null], ['F5', 1.5, 'A3'], ['F5', 0.5, null],
  ['F5', 1, 'C4'], ['E5', 1, null], ['E5', 1, 'G3'], ['E5', 0.5, null], ['E5', 0.5, null],
  ['E5', 1, 'D4'], ['D5', 1, null], ['D5', 1, 'A3'], ['E5', 1, null],
  ['D5', 2, 'G3'], ['G5', 2, 'B3'],

  ['E5', 1, 'C4'], ['E5', 1, null], ['E5', 2, 'G3'],
  ['E5', 1, 'C4'], ['E5', 1, null], ['E5', 2, 'G3'],
  ['E5', 1, 'C4'], ['G5', 1, null], ['C5', 1.5, 'E4'], ['D5', 0.5, null],
  ['E5', 4, 'C4'],

  ['F5', 1, 'F4'], ['F5', 1, null], ['F5', 1.5, 'A3'], ['F5', 0.5, null],
  ['F5', 1, 'C4'], ['E5', 1, null], ['E5', 1, 'G3'], ['E5', 0.5, null], ['E5', 0.5, null],
  ['G5', 1, 'G3'], ['G5', 1, null], ['F5', 1, 'B3'], ['D5', 1, null],
  ['C5', 3.5, 'C4'], [null, 1.5, null],

  // === We Wish You a Merry Christmas ===
  ['G4', 1, null],
  ['C5', 1, 'C4'], ['C5', 0.5, null], ['D5', 0.5, null], ['C5', 0.5, null], ['B4', 0.5, null],
  ['A4', 1, 'F4'], ['A4', 1, null], ['A4', 1, 'A3'],
  ['D5', 1, 'D4'], ['D5', 0.5, null], ['E5', 0.5, null], ['D5', 0.5, null], ['C5', 0.5, null],
  ['B4', 1, 'G3'], ['G4', 1, null], ['G4', 1, 'B3'],

  ['E5', 1, 'C4'], ['E5', 0.5, null], ['F5', 0.5, null], ['E5', 0.5, null], ['D5', 0.5, null],
  ['C5', 1, 'A3'], ['A4', 1, null], ['G4', 0.5, null], ['G4', 0.5, null],
  ['A4', 1, 'F4'], ['D5', 1, 'G3'], ['B4', 1, 'B3'],
  ['C5', 3, 'C4'], [null, 1.5, null],
];

export class ChristmasMusicBox {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.isPlaying = false;
    this.stepIndex = 0;
    this.timerId = null;
    this.beatMs = 345; // Gentle, dreamy tempo (~174 eighth / ~87 quarter feel)
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.32;

      // Soft stereo-like shimmer delay for celesta / music-box space
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.28;

      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.28;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.delayNode);
      this.delayNode.connect(filter);
      filter.connect(feedback);
      feedback.connect(this.delayNode);
      filter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  _playCelestaNote(freq, startTime, duration = 1.4, volume = 0.35) {
    if (!this.ctx || !freq) return;

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(volume * 0.28, startTime + 0.25);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Fundamental warm sine
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // 2nd harmonic (music-box brightness)
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.18, startTime);
    g2.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.55);

    // 3rd harmonic sparkle pluck
    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, startTime);
    const g3 = this.ctx.createGain();
    g3.gain.setValueAtTime(0.08, startTime);
    g3.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

    osc1.connect(noteGain);
    osc2.connect(g2);
    g2.connect(noteGain);
    osc3.connect(g3);
    g3.connect(noteGain);
    noteGain.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);

    const stopAt = startTime + duration + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  _scheduleNext() {
    if (!this.isPlaying || !this.ctx) return;

    const [melody, beats, bass] = MELODY_SEQUENCE[this.stepIndex];
    const now = this.ctx.currentTime + 0.03;

    if (melody && NOTE_FREQ[melody]) {
      this._playCelestaNote(NOTE_FREQ[melody], now, Math.max(0.9, beats * 0.65), 0.34);
    }
    if (bass && NOTE_FREQ[bass]) {
      this._playCelestaNote(NOTE_FREQ[bass], now, Math.max(1.2, beats * 0.9), 0.16);
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY_SEQUENCE.length;
    this.timerId = window.setTimeout(() => this._scheduleNext(), beats * this.beatMs);
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      return this.start();
    }
  }

  start() {
    if (!this._ensureContext()) return false;
    if (this.isPlaying) return true;
    this.isPlaying = true;
    this._scheduleNext();
    return true;
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  // Soft twinkling chime when launching fireworks (only plays if music is enabled)
  playFireworkChime() {
    if (!this.isPlaying || !this.ctx) return;
    const notes = [NOTE_FREQ.C6, NOTE_FREQ.G5, NOTE_FREQ.E5, NOTE_FREQ.A5];
    const base = notes[Math.floor(Math.random() * notes.length)];
    const now = this.ctx.currentTime + 0.01;
    this._playCelestaNote(base, now, 0.85, 0.16);
    this._playCelestaNote(base * 1.25, now + 0.06, 0.75, 0.11);
  }

  // Magical arpeggio when opening the blind box (only plays if music is enabled)
  playGiftSparkle() {
    if (!this.isPlaying || !this.ctx) return;
    const arp = [NOTE_FREQ.C5, NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.C6];
    const now = this.ctx.currentTime + 0.01;
    arp.forEach((f, idx) => {
      this._playCelestaNote(f, now + idx * 0.075, 1.0, 0.18);
    });
  }

  // Shimmer sweep when switching lighting theme (only plays if music is enabled)
  playThemeWave() {
    if (!this.isPlaying || !this.ctx) return;
    const arp = [NOTE_FREQ.G4, NOTE_FREQ.B4, NOTE_FREQ.D5, NOTE_FREQ.G5, NOTE_FREQ.B5];
    const now = this.ctx.currentTime + 0.01;
    arp.forEach((f, idx) => {
      this._playCelestaNote(f, now + idx * 0.055, 0.9, 0.14);
    });
  }
}
