import test from 'node:test';
import assert from 'node:assert/strict';
import { translate } from '../ui/i18n.js';
import { EventBus } from '../core/EventBus.js';
import { Settings, loadSettings } from '../core/Settings.js';

test('English mode translates phrases, keeps numbers and building names, leaves Thai in th mode', () => {
  assert.equal(translate('เล่นต่อ', 'en'), 'Continue');
  assert.equal(translate('บ้านเล็ก', 'en'), 'Small House');
  assert.equal(translate('เงินไม่พอ (ต้องใช้ $200)', 'en'), 'Not enough cash (need $200)');
  assert.equal(translate('เล่นต่อ', 'th'), 'เล่นต่อ');
  assert.equal(translate('Lv.3 $50', 'en'), 'Lv.3 $50');
  assert.ok(!/[ก-๙]/.test(translate('ปิดเสียง', 'en')));
});

test('lang setting accepts only th/en, persists and survives corrupt storage', () => {
  const store = {};
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const bus = new EventBus();
  const s = new Settings(bus, storage);
  assert.equal(s.get('lang'), 'th');
  assert.equal(s.set('lang', 'fr'), false);
  assert.equal(s.set('lang', 'en'), true);
  assert.equal(loadSettings(storage).lang, 'en');
  assert.equal(loadSettings({ getItem: () => '{bad' }).lang, 'th');
});
