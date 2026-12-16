import { PLANT_COUNT, SANDBOX_MONEY } from '../config/constants.js';
import { fmt, h, signed } from './dom.js';

// Slim floating resource bar (top-left) + utility pills (top-right).
export function mountHud({ bus, state, root, openPlantMap, toggleAnalytics }) {
  // ----- left: resources -----
  const money = h('span', { class: 'v' });
  const net = h('small', { class: 'sub' });
  const pop = h('span', { class: 'v' });
  const popCap = h('small', { class: 'sub' });
  const energy = h('span', { class: 'v' });
  const energyFill = h('i');
  const happy = h('span', { class: 'v' });
  const env = h('span', { class: 'v' });

  const pill = (icon, title, ...kids) => h('div', { class: 'pill', title }, h('b', { class: 'ico' }, icon), ...kids);

  const left = h(
    'div',
    { class: 'hud hud-left' },
    pill('💰', 'เงิน / รายได้สุทธิต่อ tick', money, net),
    pill('👥', 'ประชากร / ความจุที่อยู่อาศัย', pop, popCap),
    pill('⚡', 'ไฟฟ้า ใช้ / ผลิต', energy, h('span', { class: 'bar' }, energyFill)),
    pill('😊', 'ความสุขของประชาชน', happy),
    pill('🌿', 'สิ่งแวดล้อม (100 − มลพิษ)', env),
  );

  // ----- right: utilities -----
  const plantBtn = h('button', { class: 'pill btn', title: 'แผนที่ Plant (3×3)', onClick: openPlantMap });
  const speedBtns = [
    ['⏸', 0, 'หยุด'],
    ['1×', 1, 'ความเร็ว 1x'],
    ['2×', 2, 'ความเร็ว 2x'],
  ].map(([label, sp, title]) =>
    h('button', { class: 'seg', title, 'data-speed': sp, onClick: () => bus.emit('cmd:speed', { speed: sp }) }, label),
  );
  const right = h(
    'div',
    { class: 'hud hud-right' },
    plantBtn,
    h('button', { class: 'pill btn', title: 'สถิติเมือง (Analytics)', onClick: toggleAnalytics }, h('b', { class: 'ico' }, '📊'), 'สถิติ'),
    h('div', { class: 'pill seg-group' }, ...speedBtns),
    h(
      'button',
      {
        class: 'pill btn sandbox',
        title: `Sandbox Test: +$${fmt(SANDBOX_MONEY)} และ +9,999 ไฟฟ้า`,
        onClick: () => bus.emit('cmd:sandbox'),
      },
      h('b', { class: 'ico' }, '🧪'),
      `Sandbox +$${fmt(SANDBOX_MONEY)} · +9,999⚡`,
    ),
    h('button', { class: 'pill btn ghost', title: 'เริ่มเมืองใหม่ (Reset City)', onClick: () => bus.emit('cmd:reset') }, h('b', { class: 'ico' }, '↺'), 'Reset'),
  );

  root.append(left, right);

  function update() {
    const m = state.metrics;
    money.textContent = `$${fmt(state.money)}`;
    net.textContent = `${signed(m.net)}/tick`;
    net.className = `sub ${m.net >= 0 ? 'up' : 'down'}`;
    pop.textContent = fmt(m.population);
    popCap.textContent = `/ ${fmt(m.popCapacity)}`;
    energy.textContent = `${fmt(m.demand)} / ${fmt(m.supply)}`;
    const ratio = m.supply <= 0 ? (m.demand > 0 ? 1 : 0) : Math.min(1, m.demand / m.supply);
    energyFill.style.width = `${Math.round(ratio * 100)}%`;
    energyFill.className = m.demand > m.supply ? 'bad' : ratio > 0.8 ? 'warn' : '';
    happy.textContent = `${m.happiness}%`;
    env.textContent = `${m.environment}%`;
    plantBtn.replaceChildren(h('b', { class: 'ico' }, '🗺️'), `Plant ${state.plants.filter(Boolean).length}/${PLANT_COUNT}`);
    for (const b of speedBtns) b.classList.toggle('on', Number(b.dataset.speed) === state.speed);
  }

  bus.on('state:changed', update);
  bus.on('plants:changed', update);
  update();
  return { update };
}
