import { fmt, h, signed } from './dom.js';

// The 9 simulation metrics. `good: 'high'` means higher is better; 'low' means lower is better.
const METRICS = [
  { key: 'population', icon: '👥', th: 'ประชากร', good: 'high', max: (m) => Math.max(1, m.popCapacity), text: (m) => `${fmt(m.population)} / ${fmt(m.popCapacity)}` },
  { key: 'economy', icon: '📈', th: 'เศรษฐกิจ', good: 'high', max: () => 200, text: (m) => `${fmt(m.economy)} pts` },
  { key: 'happiness', icon: '😊', th: 'ความสุข', good: 'high', max: () => 100, text: (m) => `${m.happiness}%` },
  { key: 'energy', icon: '⚡', th: 'พลังงาน (ใช้/ผลิต)', good: 'low', max: (m) => Math.max(1, m.supply), val: (m) => m.demand, text: (m) => `${fmt(m.demand)} / ${fmt(m.supply)}` },
  { key: 'pollution', icon: '☁️', th: 'มลพิษ', good: 'low', max: () => 100, text: (m) => `${m.pollution}%` },
  { key: 'waste', icon: '🗑️', th: 'ขยะค้าง', good: 'low', max: () => 100, text: (m) => `${m.waste}%` },
  { key: 'education', icon: '🎓', th: 'การศึกษา', good: 'high', max: () => 100, text: (m) => `${m.education}%` },
  { key: 'health', icon: '❤️', th: 'สุขภาพ', good: 'high', max: () => 100, text: (m) => `${m.health}%` },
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
      h('div', { class: 'money-row' }, h('span', {}, '💰 รายได้ / tick'), h('b', { class: 'up' }, `+${fmt(m.income)}`)),
      h('div', { class: 'money-sub' }, `ภาษี ${fmt(b.tax)} · การค้า ${fmt(b.commerce)} · อุตสาหกรรม ${fmt(b.industry)}`),
      h('div', { class: 'money-row' }, h('span', {}, '🔧 ค่าบำรุง / tick'), h('b', { class: 'down' }, `−${fmt(m.upkeep)}`)),
      h('div', { class: 'money-row total' }, h('span', {}, 'สุทธิ'), h('b', { class: m.net >= 0 ? 'up' : 'down' }, `${signed(m.net)} / tick`)),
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

  bus.on('metrics:changed', render);
  bus.on('state:changed', render);
  return { toggle };
}
