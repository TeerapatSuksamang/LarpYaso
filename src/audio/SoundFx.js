// Soft procedural sounds (Web Audio, no asset files). GDD p.13: a short soft sound on placement and a
// brief celebration once per milestone; GDD p.12: no harsh alarms. The AudioContext is created only on
// the first user gesture (main.js calls unlock), and nothing plays while sound is off.
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note -> Hz

export class SoundFx {
  constructor(bus, settings) {
    this.settings = settings;
    this.ctx = null;
    this.master = null;
    this.lastAt = {};
    const on = (event, name, when = () => true) => bus.on(event, (e) => {
      if (when(e)) this.play(name);
    });
    on('world:placed', 'place');
    on('plant:feedback', 'place', (e) => e.ok);
    on('world:demolished', 'demolish');
    on('toast', 'error', (e) => e?.kind === 'err');
    on('toast', 'warn', (e) => e?.kind === 'warn');
    on('milestone:reached', 'celebrate');
    on('level:up', 'level');
    bus.on('settings:changed', () => {
      if (this.master) this.master.gain.value = this.enabled ? 0.22 : 0;
    });
  }

  get enabled() {
    return !!this.settings.get('sound');
  }

  // Call from a user gesture. Browsers keep audio suspended until then.
  unlock() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.22 : 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, start, dur, { type = 'sine', gain = 0.5, glide = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  thump(start) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * 0.18);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = c.createGain();
    g.gain.value = 0.6;
    src.connect(lp).connect(g).connect(this.master);
    src.start(start);
  }

  play(name) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Road painting places many blocks in a row: keep repeats gentle.
    if (now - (this.lastAt[name] ?? -1) < 0.07) return;
    this.lastAt[name] = now;
    switch (name) {
      case 'place':
        this.tone(NOTE(72), now, 0.14, { type: 'triangle', gain: 0.45, glide: 1.5 });
        this.tone(NOTE(84), now + 0.03, 0.1, { gain: 0.15 });
        break;
      case 'demolish':
        this.thump(now);
        this.tone(NOTE(55), now, 0.2, { gain: 0.3, glide: 0.7 });
        break;
      case 'error':
        this.tone(NOTE(64), now, 0.11, { gain: 0.22 });
        this.tone(NOTE(60), now + 0.1, 0.16, { gain: 0.2 });
        break;
      case 'warn': // a soft two-note chime, never an alarm
        this.tone(NOTE(76), now, 0.35, { type: 'triangle', gain: 0.22 });
        this.tone(NOTE(71), now + 0.16, 0.45, { type: 'triangle', gain: 0.2 });
        break;
      case 'celebrate':
        [72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), now + i * 0.09, 0.32, { type: 'triangle', gain: 0.32 }));
        this.tone(NOTE(96), now + 0.38, 0.4, { gain: 0.1 });
        break;
      case 'level':
        [67, 72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), now + i * 0.08, 0.4, { type: 'triangle', gain: 0.32 }));
        [88, 91].forEach((n, i) => this.tone(NOTE(n), now + 0.45 + i * 0.07, 0.35, { gain: 0.1 }));
        break;
      default:
    }
  }
}
