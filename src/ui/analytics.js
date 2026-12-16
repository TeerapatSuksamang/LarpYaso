import { fmt, fmtMoney, h, signedMoney } from './dom.js';

const METRICS = [
  { key: 'customerRatio', icon: '🛍️', th: 'สัดส่วนลูกค้า', good: 'high', max: () => 1, text: (m) => `${fmt(100 * m.customerRatio)}%` },
  { key: 'workerRatio', icon: '👷', th: 'สัดส่วนคนงาน', good: 'high', max: () => 1, text: (m) => `${fmt(100 * m.workerRatio)}%` },
  { key: 'happiness', icon: '😊', th: 'ความสุข', good: 'high', max: () => 100, text: (m) => `${m.happiness}%` },
  { key: 'powerRatio', icon: '⚡', th: 'ไฟฟ้าที่จ่ายได้', good: 'high', max: () => 1, text: (m) => `${fmt(100 * m.powerRatio)}%` },
  { key: 'pollution', icon: '☁️', th: 'มลพิษ', good: 'low', max: () => 100, text: (m) => `${Math.round(m.pollution)}%` },
  { key: 'waste', icon: '🗑️', th: 'ขยะค้าง (เต็มที่ 100)', good: 'low', max: () => 100, val: (m) => m.waste.meter, text: (m) => `${m.waste.meter}%` },
  { key: 'health', icon: '❤️', th: 'สุขภาพ', good: 'high', max: () => 100, text: (m) => `${m.health}% → ${m.targetHealth}%` },
  { key: 'safety', icon: '🛡️', th: 'ความปลอดภัย', good: 'high', max: () => 100, text: (m) => `${m.safety}%` },
];

export function mountAnalytics({ bus, state, root }) {
  const list = h('div', { class: 'metric-list' });
  const money = h('div', { class: 'money-box' });
  let resetArmed = 0;
  const resetBtn = h('button', {
    class: 'btn-s danger wide',
    onClick: () => {
      if (!resetArmed) {
        resetArmed = setTimeout(() => {
          resetArmed = 0;
          resetBtn.textContent = '↺ Reset City';
        }, 3000);
        resetBtn.textContent = 'แน่ใจไหม? กดอีกครั้งเพื่อเริ่มใหม่';
        return;
      }
      clearTimeout(resetArmed);
      resetArmed = 0;
      resetBtn.textContent = '↺ Reset City';
      bus.emit('cmd:reset');
    },
  }, '↺ Reset City');

  const drawer = h(
    'aside',
    { class: 'drawer', hidden: true },
    h('div', { class: 'card-head' }, h('h2', {}, '📊 สถิติเมือง'), h('button', { class: 'x', onClick: () => toggle(false) }, '✕')),
    money,
    list,
    resetBtn,
  );
  root.append(drawer);

  function render() {
    if (drawer.hidden) return;
    const m = state.metrics;
    const b = m.breakdown;
    money.replaceChildren(...[
      h('div', { class: 'money-sub' }, `👥 ${fmt(m.population)} คน · ⚡ ใช้ ${m.demand} / ผลิต ${fmt(m.supply)}`
        + (m.burnPower ? ` (จากขยะ ${fmt(m.burnPower)})` : '')),
      h('div', { class: 'money-sub' }, `🗑️ ขยะเข้า ${fmt(m.waste.incoming)} · รีไซเคิล ${fmt(m.waste.recycled)} · เผา ${fmt(m.waste.burned)} · เหลือ ${fmt(m.waste.left)}`),
      h('div', { class: 'money-row' }, h('span', {}, '💰 รายได้ / รอบ'), h('b', { class: 'up' }, signedMoney(m.income))),
      h('div', { class: 'money-sub' }, `ภาษี $${fmtMoney(b.tax)} · การค้า $${fmtMoney(b.commerce)} · อุตสาหกรรม $${fmtMoney(b.industry)}`
        + (b.recycling ? ` · รีไซเคิล $${fmtMoney(b.recycling)}` : '')),
      h('div', { class: 'money-sub' }, `ตัวคูณร้านค้า ×${m.happinessMult.toFixed(2)} · โรงงาน ×${m.healthMult.toFixed(2)}`),
      h('div', { class: 'money-row' }, h('span', {}, '🔧 ค่าบำรุง / รอบ'), h('b', { class: 'down' }, signedMoney(-m.upkeep))),
      h('div', { class: 'money-row total' }, h('span', {}, 'สุทธิ'), h('b', { class: m.net >= 0 ? 'up' : 'down' }, `${signedMoney(m.net)} / รอบ`)),
      m.inactive > 0 ? h('div', { class: 'warn-line' }, `⚠️ มี ${m.inactive} อาคารที่ยังไม่ทำงาน (ไม่ติดถนน/แม่น้ำ)`) : null,
    ].filter(Boolean));
    list.replaceChildren(
      ...METRICS.map((d) => {
        const v = d.val ? d.val(m) : m[d.key];
        const pct = Math.max(0, Math.min(100, (v / d.max(m)) * 100));
        const level = d.good === 'high' ? pct : 100 - pct;
        const tone = level >= 66 ? 'good' : level >= 33 ? 'mid' : 'bad';
        return h(
          'div',
          { class: 'metric' },
          h('div', { class: 'metric-top' }, h('span', {}, `${d.icon} ${d.th}`), h('b', {}, d.text(m))),
          h('div', { class: 'meter' }, h('i', { class: tone, style: `width:${pct}%` })),
        );
      }),
    );
  }

  function toggle(force) {
    drawer.hidden = force === undefined ? !drawer.hidden : !force;
    render();
  }

  bus.on('state:changed', render);
  return { toggle };
}
