import { VEHICLES } from '../config/constants.js';
import { BUILDINGS } from '../data/buildings.js';
import { fmt, h } from './dom.js';

export function mountLevels({ bus, state, root }) {
  const title = h('strong');
  const progress = h('progress', { 'aria-label': 'ประสบการณ์เมือง' });
  const amount = h('small');
  const pill = h('div', { class: 'pill level-pill' }, title, h('div', {}, amount, progress));
  function update() {
    title.textContent = `Lv.${state.level}`;
    pill.title = `${fmt(state.xp)} / ${fmt(state.nextLevelXp)} XP`;
    amount.textContent = pill.title.length > 13 ? `${Math.floor(100 * state.xp / state.nextLevelXp)}% XP` : pill.title;
    progress.max = state.nextLevelXp;
    progress.value = state.xp;
  }
  bus.on('state:changed', update);
  update();

  const dialog = h('dialog', { class: 'level-dialog', 'aria-labelledby': 'level-heading' });
  root.append(dialog);
  const queue = [];
  function showNext() {
    if (dialog.open || !queue.length) return;
    const { level, bonus } = queue.shift();
    const buildings = BUILDINGS.filter((b) => b.unlockLevel === level);
    const vehicles = VEHICLES.filter((v) => v.unlockLevel === level);
    const section = (label, names) => names.length ? h('section', {},
      h('h3', {}, label),
      h('div', { class: 'chips' }, names.map((name) => h('span', { class: 'chip' }, name))),
    ) : null;
    dialog.replaceChildren(...[
      h('div', { class: 'level-star' }, '🌟'),
      h('h2', { id: 'level-heading' }, `เมืองเติบโตถึง Lv.${level} แล้ว!`),
      h('strong', { class: 'level-bonus' }, `รับเงินรางวัล +$${fmt(bonus)}`),
      section('ปลดล็อกสิ่งปลูกสร้าง', buildings.map((b) => b.icon + ' ' + b.th)),
      section('ปลดล็อกยานพาหนะ', vehicles.map((v) => v.name)),
      h('button', { class: 'btn-s primary wide', onClick: () => dialog.close() }, 'สร้างเมืองต่อ'),
    ].filter(Boolean));
    dialog.showModal();
  }
  dialog.addEventListener('close', showNext);
  bus.on('level:up', (reward) => {
    queue.push(reward);
    showNext();
  });
  bus.on('reset', () => {
    queue.length = 0;
    dialog.close();
  });
  return pill;
}
