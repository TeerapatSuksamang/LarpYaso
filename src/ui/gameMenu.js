import { tr } from './i18n.js';
import './gameMenu.css';
import { h, fmtMoney } from './dom.js';

export function mountGameMenu({ bus, state, root, fresh, settings }) {
  const dialog = h('dialog', { class: 'game-menu', 'aria-labelledby': 'game-name' });
  const art = h('div', { class: 'menu-island', 'aria-hidden': 'true' });
  const models = new Map();
  for (const id of ['tree_grove', 'house_small', 'wind']) {
    const img = h('img', { alt: '' });
    models.set(id, img);
    art.append(img);
  }
  bus.on('thumbnail:ready', ({ id, url }) => {
    const img = models.get(id);
    if (img) img.src = url;
  });

  let started = false;
  const resume = () => {
    if (victory) bus.emit('cmd:saveCity');
    clearVictory();
    started = true;
    dialog.close();
    bus.emit('menu:changed', { open: false });
  };
  const summary = h('p');
  const play = h('button', { class: 'menu-play', onClick: resume });
  const reset = h('button', { class: 'menu-reset', onClick: () => {
    if (!window.confirm(tr('เริ่มเมืองใหม่และลบเมืองที่บันทึกไว้หรือไม่?'))) return;
    bus.emit('cmd:reset');
    resume();
  } }, 'เริ่มเมืองใหม่');
  const toggles = h('div', { class: 'menu-options' });
  for (const [key, label] of [['sound', 'เสียงทั้งหมด'], ['music', 'เพลงประกอบ']]) {
    const button = h('button', { onClick: () => bus.emit('cmd:setSetting', {
      key, value: button.getAttribute('aria-pressed') !== 'true',
    }) });
    const render = (values) => {
      button.textContent = label + (values[key] ? ' เปิด' : ' ปิด');
      button.setAttribute('aria-pressed', String(values[key]));
      button.disabled = key === 'music' && !values.sound;
    };
    render(settings);
    bus.on('settings:changed', render);
    toggles.append(button);
  }
  dialog.append(art, h('h1', { id: 'game-name' }, 'Little Big Earth'), summary, play, reset, toggles);
  root.append(dialog);
  function show() {
    if (dialog.open) return;
    const newCity = !started && fresh;
    summary.textContent = newCity ? 'สร้างบ้านริมถนน แล้วผลิตไฟฟ้าให้คนย้ายเข้าเมือง'
      : `Lv.${state.level}  ·  👥 ${state.metrics.population} คน  ·  $${fmtMoney(state.money)}`;
    play.textContent = newCity ? 'เริ่มสร้างเมือง' : 'เล่นต่อ';
    reset.hidden = newCity;
    bus.emit('menu:changed', { open: true });
    dialog.showModal();
    play.focus();
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (started && !victory) resume();
  });
  bus.on('ui:menu', show);
  let victory = false;
  const heading = dialog.querySelector('h1');
  const finish = h('button', { class: 'menu-reset', hidden: true, onClick: () => {
    bus.emit('cmd:saveCity');
    clearVictory();
    dialog.close();
    show();
  } }, 'พอแค่นี้ · กลับเมนู');
  reset.before(finish);
  function clearVictory() {
    victory = false;
    heading.textContent = 'Little Big Earth';
    toggles.hidden = false;
    finish.hidden = true;
  }
  bus.on('city:won', ({ population }) => {
    victory = true;
    started = true;
    bus.emit('menu:changed', { open: true });
    heading.textContent = '🏆 เมืองครบ ' + population.toLocaleString('en-US') + ' คนแล้ว!';
    summary.textContent = 'คุณสร้างเมืองสำเร็จแล้ว เล่นต่อได้โดยประชากรจะไม่เกิน 1,000 คน';
    play.textContent = 'เล่นต่อ';
    finish.hidden = false;
    reset.hidden = toggles.hidden = true;
    if (!dialog.open) dialog.showModal();
    play.focus();
  });
  // Initial world sync supplies the population of a restored city.
  const off = bus.on('metrics:changed', () => {
    off();
    show();
  });
}
