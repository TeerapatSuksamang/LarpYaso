import { DEMAND_BANDS } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { fmt, h } from './dom.js';

// "What should I build next?" (GDD p.06): Homes, Shops and Industry bars beside the dock.
// Bars only advise; they never block construction. A tap opens the details and infrastructure
// needs. Category links emit `ui:openCategory` for the dock.
const BARS = [
  { key: 'homes', icon: '🏠', th: 'บ้าน', cat: 'residential' },
  { key: 'shops', icon: '🛍️', th: 'ร้านค้า', cat: 'commercial' },
  { key: 'industry', icon: '🏭', th: 'โรงงาน', cat: 'industrial' },
];

const REASONS = {
  cap: ['ประชากรเต็ม 1,000 คนแล้ว', 'nature'],
  beds: ['ไม่มีเตียงว่าง — สร้างบ้านเพิ่มเพื่อรับคนใหม่', 'residential'],
  power: ['ยังไม่มีไฟฟ้า — ไม่มีใครย้ายเข้า', 'energy'],
  partialPower: ['ไฟไม่พอ — ย้ายเข้าช้าลง', 'energy'],
  health: ['สุขภาพต่ำกว่า 60 — ย้ายเข้าช้าลง', 'services'],
  happiness: ['ความสุขต่ำกว่า 60 — ย้ายเข้าช้าลง', 'nature'],
  coverage: ['ร้านค้าหรืองานไม่พอสำหรับครึ่งเมือง — ย้ายเข้าช้าลง', null],
  thriving: ['เมืองน่าอยู่มาก — ย้ายเข้าเร็วขึ้น', null],
  normal: ['ย้ายเข้าตามปกติ', null],
  baseline: ['โหมดเดิม: บ้านมีคนเต็มทันที (?growth=0)', null],
};

const band = (v) => (v >= DEMAND_BANDS.high ? 'high' : v >= DEMAND_BANDS.low ? 'mid' : 'low');
const bandTh = { high: 'ต้องการมาก', mid: 'ปานกลาง', low: 'ต่ำ' };

export function rateText(rate) {
  if (rate <= 0) return 'ไม่มีคนย้ายเข้า';
  if (rate >= 1) return `${fmt(rate)} คน/รอบ`;
  return `1 คน ทุก ${Math.round(1 / rate)} รอบ`;
}

export function mountDemand({ bus, state }) {
  const cells = BARS.map((b) => {
    const fill = h('i');
    const value = h('b', { class: 'dv' });
    const el = h('span', { class: `dbar ${b.key}`, title: b.th }, h('span', { class: 'dico' }, b.icon), h('span', { class: 'dmeter' }, fill), value);
    return { ...b, el, fill, value };
  });
  const button = h(
    'button',
    { class: 'tab demand', title: 'ควรสร้างอะไรต่อ? (ความต้องการของเมือง)', onClick: () => toggle() },
    h('span', { class: 'demand-bars' }, ...cells.map((c) => c.el)),
    // Small screens: one demand button (GDD p.06/p.12) with its own icon and an alert dot when a bar runs high.
    h('span', { class: 'demand-compact' }, h('span', { class: 'tab-ico' }, '🏗️'), h('span', { class: 'tab-label' }, 'ความต้องการ'), h('i', { class: 'alert-dot' })),
  );
  const panel = h('div', { class: 'demand-panel', hidden: true });
  let open = false;

  function toggle(on = !open) {
    if (open === on) return;
    if (on) {
      bus.emit('cmd:selectTool', { type: 'select' });
      bus.emit('cmd:clearSelection');
    }
    open = on;
    render();
    bus.emit('ui:demandChanged', { open });
  }

  const link = (cat, label) => (cat
    ? h('button', { class: 'btn-s', onClick: () => bus.emit('ui:openCategory', { id: cat }) }, label)
    : null);

  // Name the cheapest unlocked option or the level that unlocks it.
  const suggest = (id) => {
    const def = BUILDING_BY_ID[id];
    return state.peakPopulation >= def.unlockPopulation ? `${def.icon} ${def.th} ($${fmt(def.cost)})` : `${def.icon} ${def.th} 🔒 ${def.unlockPopulation} คน`;
  };

  function needs() {
    const m = state.metrics;
    const out = [];
    const short = m.demand - m.supply;
    if (short > 0) out.push(['⚡', `ไฟขาด ${fmt(Math.ceil(short))} หน่วย — กู้ไฟก่อนสร้างบ้านเพิ่ม`, 'energy']);
    const grow = m.waste.left - state.wasteBacklog;
    if (grow > 0) out.push(['🗑️', `ขยะค้างเพิ่ม +${fmt(Math.round(grow * 10) / 10)} ต่อรอบ — ${suggest('incinerator')}`, 'waste']);
    if (Math.round(m.health) < 70) out.push(['❤️', `สุขภาพ ${Math.round(m.health)} — ลอง ${suggest('hospital')}`, 'services']);
    if (Math.round(m.happiness) < 75) out.push(['😊', `ความสุข ${Math.round(m.happiness)} — ลอง ${suggest('park')}`, 'nature']);
    if (m.population > 0 && m.safety <= 0) out.push(['🚓', `ยังไม่มีบริการความปลอดภัย — ${suggest('police')} หรือ ${suggest('fire')}`, 'services']);
    return out;
  }

  function render() {
    const m = state.metrics;
    const g = m.growth;
    for (const c of cells) {
      const v = Math.round(g[c.key]);
      c.fill.style.height = `${v}%`;
      c.value.textContent = v;
      c.el.className = `dbar ${c.key} ${band(v)}`;
      c.el.title = `${c.th}: ${v} (${bandTh[band(v)]})`;
    }
    button.classList.toggle('open', open);
    button.classList.toggle('alert', cells.some((c) => band(Math.round(g[c.key])) === 'high'));
    panel.hidden = !open;
    if (!open) return;
    const P = m.population;
    const [why, cat] = REASONS[g.reason] ?? REASONS.normal;
    const shopGap = Math.max(0, P - g.customers);
    const jobGap = Math.max(0, P - g.jobs);
    const store = shopGap > 10 && state.peakPopulation >= BUILDING_BY_ID.mall.unlockPopulation ? 'mall' : 'grocery';
    const fac = BUILDING_BY_ID.factory_mfg;
    const coverageCat = g.reason === 'coverage' ? (g.customers < P / 2 ? 'commercial' : 'industrial') : cat;
    const row = (bar, ...kids) => h('div', { class: `drow ${bar.key} ${band(Math.round(g[bar.key]))}` },
      h('div', { class: 'dhead' }, `${bar.icon} ${bar.th}`, h('b', {}, Math.round(g[bar.key]))), ...kids);
    const needList = needs();
    panel.replaceChildren(
      h('div', { class: 'dtitle' }, 'ควรสร้างอะไรต่อ?', h('button', { class: 'x', title: 'ปิด', onClick: () => toggle(false) }, '✕')),
      row(BARS[0],
        h('div', {}, `มีคนอยู่ ${fmt(P)} · เตียงว่าง ${fmt(g.vacancies)} จาก ${fmt(g.capacity)}`),
        h('div', {}, `อัตราย้ายเข้า: ${rateText(g.rate)}`),
        h('div', { class: 'why' }, why),
        g.reason === 'cap' ? null : link(coverageCat, 'เปิดหมวดที่เกี่ยวข้อง')),
      row(BARS[1],
        h('div', {}, `คนที่ยังไม่มีที่ซื้อของ ${fmt(shopGap)} · ช่องลูกค้า ${fmt(g.customers)}`),
        h('div', {}, `ร้านถัดไป: ${suggest(store)} รับลูกค้า ${BUILDING_BY_ID[store].stats.customers} คน`),
        link('commercial', 'เปิดหมวดพาณิชย์')),
      row(BARS[2],
        h('div', {}, `งานที่ยังขาด ${fmt(jobGap)} · งานโรงงาน ${fmt(g.jobs)}`),
        h('div', { class: 'why' }, `${fac.th}: งาน ${fac.stats.workers} · มลพิษ +${fac.stats.pollution} · ใช้ไฟ ${fac.stats.demand}`),
        link('industrial', 'เปิดหมวดโรงงาน')),
      h('div', { class: 'dneeds' },
        h('div', { class: 'dhead' }, '🛠️ โครงสร้างพื้นฐานที่ต้องดูก่อน'),
        needList.length
          ? needList.map(([icon, text, c]) => h('div', { class: 'dneed' }, `${icon} ${text}`, link(c, 'ไป')))
          : h('div', { class: 'why' }, 'ไม่มีปัญหาเร่งด่วน')),
    );
  }

  bus.on('metrics:changed', render);
  bus.on('tool:changed', () => toggle(false));
  bus.on('state:changed', render);
  render();
  return { button, panel };
}
