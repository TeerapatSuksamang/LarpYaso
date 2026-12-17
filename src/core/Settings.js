// Player settings (GDD p.12 "toggle sound, reduce motion"). Kept apart from the city save, so a
// reset or a new city never changes them. Storage is injected (like SaveManager); no DOM here.
export const SETTINGS_KEY = 'little_big_earth_settings_v1';
const KEYS = ['sound', 'music', 'reducedMotion'];
export const LANGS = ['th', 'en'];

export function loadSettings(storage, prefersReducedMotion = false) {
  const values = { sound: true, music: true, reducedMotion: !!prefersReducedMotion, lang: 'th' };
  try {
    const saved = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null');
    for (const k of KEYS) if (typeof saved?.[k] === 'boolean') values[k] = saved[k];
    if (LANGS.includes(saved?.lang)) values.lang = saved.lang;
  } catch { /* corrupt or blocked storage keeps the defaults */ }
  return values;
}

export class Settings {
  constructor(bus, storage, prefersReducedMotion = false) {
    this.bus = bus;
    this.storage = storage;
    this.values = loadSettings(storage, prefersReducedMotion);
    bus.on('cmd:setSetting', ({ key, value }) => this.set(key, value));
  }

  get(key) {
    return this.values[key];
  }

  set(key, value) {
    const ok = key === 'lang' ? LANGS.includes(value) : KEYS.includes(key) && typeof value === 'boolean';
    if (!ok || this.values[key] === value) return false;
    this.values[key] = value;
    try { this.storage?.setItem(SETTINGS_KEY, JSON.stringify(this.values)); } catch { /* quota or private mode */ }
    this.bus.emit('settings:changed', { ...this.values });
    return true;
  }
}
