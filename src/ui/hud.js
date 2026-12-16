import { GRANT_AMOUNT, needsGrant, TICK_MS } from '../config/constants.js';
import { fmt, fmtMoney, h, signedMoney } from './dom.js';
import { mountLevels } from './levels.js';
import { mountStatTooltips } from './statTooltips.js';

const MOODS = [
  { face: '😢', accent: 'coral' },
  { face: '🙁', accent: 'orange' },
  { face: '😐', accent: 'amber' },
  { face: '🙂', accent: 'mint' },
  { face: '😄', accent: 'green' },
];

export function happinessBadge(score) {
  return MOODS[Math.min(4, Math.max(0, Math.floor(score / 20)))];
}

export function mountHud({ bus, state, root, toggleAnalytics }) {
  const money = h('strong');
  const net = h('small');
  const pop = h('strong');
  const balance = h('div', { class: 'pill balance', title: 'เงินและรายได้สุทธิต่อรอบ' },
    h('span', { class: 'ico' }, '💰'), h('div', {}, money, net));
  const population = h('div', { class: 'pill population', title: 'ประชากร' },
    h('span', { class: 'ico' }, '👥'), pop);
  const grant = h('button', {
    class: 'grant', hidden: true, onClick: () => bus.emit('cmd:grant'),
  });
  const left = h('div', { class: 'hud hud-left' }, mountLevels({ bus, state, root }), balance, population, grant);
  bus.on('economy:tick', ({ income }) => {
    if (income <= 0) return;
    const rise = h('span', { class: 'tick-income' }, signedMoney(income));
    balance.append(rise);
    setTimeout(() => rise.remove(), 1200);
  });

  const tips = mountStatTooltips({ bus, root, state });
  const center = h('div', { class: 'hud hud-center' });
  function stat(kind, label, icon) {
    const face = h('span', { class: 'ico' }, icon);
    const value = h('strong');
    const fill = h('i');
    const pill = h('button', { class: 'pill stat', 'data-stat': kind },
      face, h('span', {}, value, h('span', { class: 'bar' }, fill)));
    tips.attach(pill, kind);
    center.append(pill);
    return (text, percent, accent, emoji = icon) => {
      face.textContent = emoji;
      value.textContent = text;
      pill.setAttribute('aria-label', label + ' ' + text);
      fill.style.width = Math.min(100, Math.max(0, percent)) + '%';
      pill.dataset.accent = accent;
    };
  }
  const health = stat('health', 'สุขภาพ', '❤️');
  const happy = stat('happiness', 'ความสุข', '😄');
  const energy = stat('power', 'ไฟฟ้าที่ใช้และที่ผลิต', '⚡');
  const eco = stat('eco', 'สิ่งแวดล้อม', '🌿');
  const waste = stat('waste', 'ขยะค้าง', '🗑️');

  const round = (text, title, onClick) =>
    h('button', { class: 'round', title, 'aria-label': title, onClick }, text);
  const speeds = ['⏸', '1×', '2×'].map((text, speed) => {
    const b = round(text, speed ? 'ความเร็ว ' + text : 'หยุดชั่วคราว', () => bus.emit('cmd:speed', { speed }));
    b.dataset.speed = speed;
    return b;
  });
  const mute = round('🔊', 'เปิด/ปิดเสียง', () => bus.emit('cmd:toggleMute'));
  bus.on('audio:changed', ({ muted }) => {
    mute.textContent = muted ? '🔇' : '🔊';
    mute.setAttribute('aria-pressed', String(muted));
  });
  const right = h('div', { class: 'hud hud-right' }, ...speeds, mute,
    round('📊', 'สถิติเมือง', toggleAnalytics),
    round('↺', 'รีเซ็ตเมือง', () => {
      if (window.confirm('รีเซ็ตเมืองและลบข้อมูลที่บันทึกไว้ทั้งหมดหรือไม่?')) bus.emit('cmd:reset');
    }));
  root.append(h('div', { class: 'hud-bar' }, left, center, right));

  function update() {
    const m = state.metrics;
    money.textContent = '$' + fmtMoney(state.money);
    net.textContent = `${signedMoney(m.net)}/${TICK_MS / (1000 * (state.speed || 1))}s`;
    net.className = m.net >= 0 ? 'up' : 'down';
    pop.textContent = fmt(m.population);
    grant.hidden = !needsGrant(state);
    const wait = Math.max(0, state.grantReadyTick - state.tick);
    grant.disabled = wait > 0;
    grant.textContent = `🆘 เงินช่วยเหลือฉุกเฉิน +$${GRANT_AMOUNT}${wait ? ` (รอ ${wait} รอบ)` : ''}`;
    const mood = happinessBadge(m.happiness);
    health(fmt(m.health) + '%', m.health, m.health < 50 ? 'coral' : 'rose');
    happy(fmt(m.happiness) + '%', m.happiness, mood.accent, mood.face);
    energy(`${fmt(m.demand)}/${fmt(m.supply)}`, m.powerRatio * 100, m.demand > m.supply ? 'coral' : 'amber');
    eco(Math.round(m.environment) + '%', m.environment, happinessBadge(m.environment).accent);
    waste(fmt(Math.round(state.wasteBacklog)), m.waste.meter,
      m.waste.level >= 2 ? 'coral' : m.waste.level === 1 ? 'orange' : 'blue');
    speeds.forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.speed)));
  }
  bus.on('state:changed', update);
  update();
}
