import { GRANT_AMOUNT, needsGrant, PLANT_COUNT, SANDBOX_MONEY, TICK_MS } from '../config/constants.js';
import { PHASE_TH, cityTime } from '../core/CityClock.js';
import { fmt, fmtMoney, h, signedMoney } from './dom.js';
import { mountLevels } from './levels.js';

// Slim floating resource bar (top-left) + utility pills (top-right).
// Narrow screens (GDD p.12): at 1100 px and below, the secondary indicators fold under one
// "🏙️ เมือง" button with an alert dot and the utilities fold under ☰. On wide screens both
// groups use `display: contents`, so the same nodes sit inline in the bar.
// Hooks for other packages: `slots.clock` (the clock pill, e.g. for a daily-report click) and
// `slots.settings` (an empty group inside ☰ for sound and motion toggles).
export function mountHud({ bus, state, root, openPlantMap, toggleAnalytics, toggleObjectives }) {
  // ----- left: resources -----
  const money = h('span', { class: 'v' });
  const net = h('small', { class: 'sub' });
  const pop = h('span', { class: 'v' });
  const health = h('span', { class: 'v' });
  const grant = h('button', {
    class: 'pill btn grant', hidden: true, onClick: () => bus.emit('cmd:grant'),
  });
  const energy = h('span', { class: 'v' });
  const energyFill = h('i');
  const happy = h('span', { class: 'v' });
  const env = h('span', { class: 'v' });
  const waste = h('span', { class: 'v' });
  const wasteFill = h('i');

  const pill = (icon, title, ...kids) => h('div', { class: 'pill', title }, h('b', { class: 'ico' }, icon), ...kids);
  const wastePill = pill('🗑️', '', waste, h('span', { class: 'bar' }, wasteFill));

  const balance = pill('💰', 'เงิน / รายได้สุทธิต่อรอบ', money, net);
  balance.classList.add('balance');
  bus.on('economy:tick', ({ income }) => {
    if (income <= 0) return;
    const rise = h('span', { class: 'tick-income', title: 'รายได้ก่อนหักค่าบำรุง' }, signedMoney(income));
    balance.append(rise);
    setTimeout(() => rise.remove(), 1200);
  });

  // Secondary indicators: inline on wide screens, a sheet under the city button when compact.
  const stats = h(
    'div',
    { class: 'hud-group hud-stats', id: 'hud-stats' },
    mountLevels({ bus, state, root }),
    pill('❤️', 'สุขภาพของประชาชน', health),
    pill('😊', 'ความสุขของประชาชน', happy),
    pill('🌿', 'สิ่งแวดล้อม (100 − มลพิษ)', env),
    wastePill,
  );
  const cityDot = h('i', { class: 'alert-dot', hidden: true });
  const cityBtn = h('button', {
    class: 'pill btn group-btn city-btn', title: 'ดูค่าสถานะของเมือง', 'aria-controls': 'hud-stats', 'aria-expanded': 'false',
    onClick: () => toggleGroup(stats, cityBtn),
  }, h('b', { class: 'ico' }, '🏙️'), h('span', { class: 'group-label' }, 'เมือง'), cityDot);

  const left = h(
    'div',
    { class: 'hud hud-left' },
    balance,
    pill('👥', 'ประชากร', pop),
    pill('⚡', 'ไฟฟ้า ใช้ / ผลิต', energy, h('span', { class: 'bar' }, energyFill)),
    cityBtn,
    stats,
    grant,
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
  // City clock (read-only view of state). Minutes move between ticks, so refresh on a short timer.
  const clockIco = h('b', { class: 'ico' });
  const clockText = h('span', { class: 'v' });
  const clock = h('div', { class: 'pill clock', 'data-slot': 'clock' }, clockIco, clockText);
  const PHASE_ICON = { sunrise: '🌅', day: '☀️', sunset: '🌇', night: '🌙' };
  let clockKey = '';
  const updateClock = () => {
    const c = cityTime(state);
    const key = `${c.day}|${c.hour}|${c.minute}|${c.phase}`;
    if (key === clockKey) return;
    clockKey = key;
    const pad = (n) => String(n).padStart(2, '0');
    clockIco.textContent = PHASE_ICON[c.phase];
    clockText.textContent = `วันที่ ${c.day} · ${pad(c.hour)}:${pad(c.minute)}`;
    clock.title = `เวลาในเมือง · ${PHASE_TH[c.phase]} (1 ชั่วโมงในเมือง = 1 รอบเศรษฐกิจ)`;
  };
  setInterval(updateClock, 200);

  const settings = h('div', { class: 'hud-slot', 'data-slot': 'settings' });
  const closeMenu = (fn) => () => {
    toggleGroup(menu, menuBtn, false);
    fn();
  };
  const menu = h(
    'div',
    { class: 'hud-group hud-menu', id: 'hud-menu' },
    plantBtn,
    h('button', { class: 'pill btn', title: 'สถิติเมือง (Analytics)', onClick: closeMenu(toggleAnalytics) }, h('b', { class: 'ico' }, '📊'), h('span', { class: 'lbl' }, 'สถิติ')),
    h('button', { class: 'pill btn objectives-btn', title: 'ดูเป้าหมายเมือง', onClick: closeMenu(toggleObjectives) }, h('b', { class: 'ico' }, '🎯'), h('span', { class: 'lbl' }, 'เป้าหมาย')),
    settings,
    h(
      'button',
      {
        class: 'pill btn sandbox',
        title: `Sandbox Test: +$${fmt(SANDBOX_MONEY)} และ +9,999 ไฟฟ้า`,
        onClick: () => bus.emit('cmd:sandbox'),
      },
      h('b', { class: 'ico' }, '🧪'),
      'Sandbox', h('span', { class: 'sandbox-extra' }, `+$${fmt(SANDBOX_MONEY)} · +9,999⚡`),
    ),
    h('button', {
      class: 'pill btn ghost',
      onClick: () => {
        if (window.confirm('รีเซ็ตเมืองและลบข้อมูลที่บันทึกไว้ทั้งหมดหรือไม่?')) bus.emit('cmd:reset');
      },
    }, '↺ ', h('span', { class: 'lbl' }, 'รีเซ็ตเมือง')),
  );
  const menuBtn = h('button', {
    class: 'pill btn group-btn menu-btn', title: 'เมนู', 'aria-label': 'เมนู', 'aria-controls': 'hud-menu', 'aria-expanded': 'false',
    onClick: () => toggleGroup(menu, menuBtn),
  }, h('b', { class: 'ico' }, '☰'));
  const right = h(
    'div',
    { class: 'hud hud-right' },
    clock,
    h('div', { class: 'pill seg-group' }, ...speedBtns),
    menuBtn,
    menu,
  );

  // Only one sheet is open at a time; each closes on a second tap or Escape.
  const groups = [[stats, cityBtn], [menu, menuBtn]];
  function toggleGroup(group, btn, force) {
    const open = force ?? !group.classList.contains('open');
    for (const [g, b] of groups) {
      const on = g === group && open;
      g.classList.toggle('open', on);
      b.setAttribute('aria-expanded', String(on));
      b.classList.toggle('on', on);
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') toggleGroup(stats, cityBtn, false);
  });

  const bar = h('div', { class: 'hud-bar' }, left, right);
  root.append(bar);

  function update() {
    updateClock();
    const m = state.metrics;
    money.textContent = `$${fmtMoney(state.money)}`;
    const interval = state.speed ? `${TICK_MS / (1000 * state.speed)}s` : 'รอบ';
    net.textContent = `${signedMoney(m.net)}/${interval}`;
    net.className = `sub ${m.net >= 0 ? 'up' : 'down'}`;
    // trial: residents / beds (GDD p.06); baseline shows the population alone
    pop.textContent = m.growth?.on ? `${fmt(m.population)}/${fmt(m.growth.capacity)}` : fmt(m.population);
    health.textContent = `${m.health}%`;
    grant.hidden = !needsGrant(state);
    const wait = Math.max(0, state.grantReadyTick - state.tick);
    grant.disabled = wait > 0;
    grant.textContent = `🆘 เงินช่วยเหลือฉุกเฉิน +$${GRANT_AMOUNT}${wait ? ` (รอ ${wait} รอบ)` : ''}`;
    energy.textContent = `${fmt(m.demand)} / ${fmt(m.supply)}`;
    const ratio = m.supply <= 0 ? (m.demand > 0 ? 1 : 0) : Math.min(1, m.demand / m.supply);
    energyFill.style.width = `${Math.round(ratio * 100)}%`;
    energyFill.className = m.demand > m.supply ? 'bad' : ratio > 0.8 ? 'warn' : '';
    happy.textContent = `${m.happiness}%`;
    env.textContent = `${Math.round(m.environment)}%`;
    const w = m.waste;
    waste.textContent = `${Math.round(state.wasteBacklog)}`;
    wasteFill.style.width = `${w.meter}%`;
    wasteFill.className = w.level >= 2 ? 'bad' : w.level === 1 ? 'warn' : '';
    wastePill.title = `ขยะค้าง ${fmt(state.wasteBacklog)} หน่วย · เข้า ${fmt(w.incoming)}/รอบ · `
      + `รีไซเคิล ${fmt(w.recycled)} · เผา ${fmt(w.burned)} · เหลือ ${fmt(w.left)}`;
    plantBtn.replaceChildren(h('b', { class: 'ico' }, '🗺️'), h('span', { class: 'lbl' }, `Plant ${state.plants.filter(Boolean).length}/${PLANT_COUNT}`));
    // alert dot on the city button (power, waste, pollution or health)
    const alerts = [
      m.demand > m.supply && 'ไฟไม่พอ',
      w.level >= 2 && 'ขยะค้างมาก',
      Math.round(m.pollution) >= 51 && 'มลพิษสูง',
      Math.round(m.health) < 60 && 'สุขภาพต่ำ',
    ].filter(Boolean);
    cityDot.hidden = !alerts.length;
    cityBtn.title = alerts.length ? `ดูค่าสถานะของเมือง · ⚠️ ${alerts.join(' · ')}` : 'ดูค่าสถานะของเมือง';
    for (const b of speedBtns) b.classList.toggle('on', Number(b.dataset.speed) === state.speed);
  }

  bus.on('state:changed', update);
  bus.on('plants:changed', update);
  update();
  return { update, bar, slots: { clock, settings } };
}
