import './settings.css';
import { h } from './dom.js';

// Sound and reduced-motion toggles (GDD p.12). Returns one small group that the host layout
// places (UIManager puts it in the right HUD; the narrow ☰ menu can take the same element).
// It only reads the settings view and emits cmd:setSetting.
export function mountSettings({ bus, settings }) {
  const sound = h('button', {
    class: 'seg', type: 'button',
    onClick: () => bus.emit('cmd:setSetting', { key: 'sound', value: !settings.sound }),
  });
  const motion = h('button', {
    class: 'seg', type: 'button',
    onClick: () => bus.emit('cmd:setSetting', { key: 'reducedMotion', value: !settings.reducedMotion }),
  });

  function render(values) {
    Object.assign(settings, values);
    sound.textContent = settings.sound ? '🔊' : '🔇';
    sound.title = settings.sound ? 'ปิดเสียง' : 'เปิดเสียง';
    sound.setAttribute('aria-label', 'เสียง');
    sound.setAttribute('aria-pressed', String(settings.sound));
    motion.textContent = settings.reducedMotion ? '🐢' : '✨';
    motion.title = settings.reducedMotion
      ? 'ลดการเคลื่อนไหว: เปิด (ไม่มีการเด้งและอนุภาคตกแต่ง)'
      : 'ลดการเคลื่อนไหว: ปิด';
    motion.setAttribute('aria-label', 'ลดการเคลื่อนไหว');
    motion.setAttribute('aria-pressed', String(settings.reducedMotion));
    document.documentElement.toggleAttribute('data-reduced-motion', settings.reducedMotion);
  }
  bus.on('settings:changed', render);
  render({});
  return h('div', { class: 'pill seg-group settings-group', role: 'group', 'aria-label': 'ตั้งค่าเสียงและการเคลื่อนไหว' }, sound, motion);
}
