// Zero-dependency procedural SFX (Web Audio). Core-side: no DOM, no Three.js, no asset files.
// The browser entry (main.js) supplies the AudioContext factory and storage, and calls unlock()
// on the first user gesture, so nothing plays before the player interacts (no autoplay errors).

export const MUTE_KEY = 'little_big_earth_muted';

// Minimum gap between two plays of the same sound, in ms.
export const THROTTLE_MS = {
  place: 60, road: 85, rotate: 50, move: 60, demolish: 60, chopTree: 80, tickIncome: 400, error: 250, levelUp: 800,
};
export const SOUND_NAMES = Object.keys(THROTTLE_MS);

export class SoundManager {
  constructor(bus, { storage = null, createContext = null, now = () => Date.now() } = {}) {
    this.bus = bus;
    this.storage = storage;
    this.createContext = createContext;
    this.now = now;
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.last = {};
    this.muted = this.readMuted();

    bus.on('sfx', ({ name }) => this.play(name));
    bus.on('economy:tick', ({ net }) => { if (net > 0) this.play('tickIncome'); });
    bus.on('level:up', () => this.play('levelUp'));
    bus.on('cmd:toggleMute', () => this.setMuted(!this.muted));
  }

  readMuted() {
    try { return this.storage?.getItem(MUTE_KEY) === '1'; } catch { return false; }
  }

  setMuted(muted) {
    this.muted = !!muted;
    try { this.storage?.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* storage unavailable */ }
    this.broadcast();
  }

  broadcast() {
    this.bus.emit('audio:changed', { muted: this.muted });
  }

  // Create or resume the AudioContext. Safe to call on every user gesture.
  unlock() {
    if (!this.ctx && this.createContext) {
      try {
        this.ctx = this.createContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.45;
        this.master.connect(this.ctx.destination);
      } catch { this.ctx = null; }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume?.().catch?.(() => {});
    return !!this.ctx;
  }

  // Throttle gate, kept separate so it is testable without audio.
  allow(name) {
    if (!(name in THROTTLE_MS)) return false;
    const t = this.now();
    if (name in this.last && t - this.last[name] < THROTTLE_MS[name]) return false;
    this.last[name] = t;
    return true;
  }

  play(name) {
    if (this.muted || !this.ctx || !this.allow(name)) return false;
    try { this[`_${name}`](this.ctx.currentTime); } catch { return false; }
    return true;
  }

  // ---- synth helpers ----
  tone(freq, start, dur, { type = 'sine', vol = 0.3, to = null, attack = 0.008 } = {}) {
    const c = this.ctx;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  noise(start, dur, { vol = 0.25, cutoff = 900 } = {}) {
    const c = this.ctx;
    if (!this.noiseBuf) {
      const len = Math.floor(c.sampleRate * 0.5);
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const g = c.createGain();
    src.buffer = this.noiseBuf;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(start);
    src.stop(start + dur + 0.03);
  }

  // ---- the nine sounds ----
  _place(t) { this.tone(392, t, 0.12, { type: 'triangle', vol: 0.3 }); this.tone(587, t + 0.07, 0.16, { type: 'triangle', vol: 0.28 }); this.noise(t, 0.05, { vol: 0.08, cutoff: 500 }); }
  _road(t) { this.tone(300 + Math.random() * 60, t, 0.05, { type: 'sine', vol: 0.12 }); }
  _rotate(t) { this.tone(420, t, 0.09, { type: 'sine', vol: 0.18, to: 620 }); }
  _move(t) { this.tone(330, t, 0.08, { type: 'triangle', vol: 0.22 }); this.tone(494, t + 0.06, 0.1, { type: 'triangle', vol: 0.22 }); }
  _demolish(t) { this.noise(t, 0.28, { vol: 0.3, cutoff: 700 }); this.tone(150, t, 0.25, { type: 'triangle', vol: 0.28, to: 55 }); }
  _chopTree(t) { this.tone(210, t, 0.09, { type: 'triangle', vol: 0.3, to: 120 }); this.tone(190, t + 0.14, 0.1, { type: 'triangle', vol: 0.26, to: 105 }); this.noise(t, 0.06, { vol: 0.12, cutoff: 1400 }); }
  _tickIncome(t) { this.tone(988, t, 0.1, { type: 'sine', vol: 0.18 }); this.tone(1319, t + 0.08, 0.18, { type: 'sine', vol: 0.16 }); }
  _error(t) { this.tone(230, t, 0.16, { type: 'square', vol: 0.09, to: 170 }); }
  _levelUp(t) { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.1, 0.28, { type: 'triangle', vol: 0.26 })); }
}
