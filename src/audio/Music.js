// A quiet eight-bar loop. Use the existing audio clock, independent of simulation speed.
const bars = [
  [48, 55, 64, 67], [43, 55, 62, 71], [45, 52, 60, 69], [41, 53, 60, 69],
  [48, 55, 64, 72], [40, 52, 59, 67], [41, 53, 60, 69], [43, 55, 62, 67],
];
const tune = [72, 76, 79, 0, 74, 71, 67, 0, 69, 72, 76, 74, 72, 69, 67, 0,
  76, 79, 81, 79, 76, 71, 67, 0, 69, 72, 74, 76, 74, 71, 72, 0];
const step = 60 / 82 / 2;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.index = 0;
    this.next = 0;
  }

  update(active) {
    const sound = this.sound;
    const ctx = sound.ctx;
    if (!ctx || ctx.state !== 'running' || !active || !sound.enabled || !sound.settings.get('music')) {
      this.next = 0;
      return;
    }
    const now = ctx.currentTime;
    // Never replay a backlog of notes after returning from a hidden tab.
    if (this.next < now || !this.next) this.next = now + 0.03;
    while (this.next < now + 0.16) {
      const beat = this.index % 8;
      const chord = bars[Math.floor(this.index / 8)];
      sound.tone(hz(chord[[0, 1, 2, 1, 3, 1, 2, 1][beat]]), this.next,
        beat ? 1.2 : 2.6, { gain: beat ? 0.09 : 0.16 });
      const note = tune[this.index / 2];
      if (note) sound.tone(hz(note), this.next, 1.6, { gain: 0.12 });
      this.index = (this.index + 1) % 64;
      this.next += step;
    }
  }
}
