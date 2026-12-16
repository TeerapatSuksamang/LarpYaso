import './report.css';
import { TAX_PER_CITIZEN } from '../config/constants.js';
import { CASH_KINDS, cashChange, otherNet } from '../core/Accounts.js';
import { fmt, fmtMoney, h, signedMoney } from './dom.js';

// Daily report (GDD p.12): Today / Yesterday / All time, opened from the clock or the cash pill.
// Reads state.accounts only (see core/Accounts.js); never writes game state.
const TABS = [
  { key: 'today', th: 'วันนี้' },
  { key: 'yesterday', th: 'เมื่อวาน' },
  { key: 'lifetime', th: 'ทั้งหมด' },
];
const CASH_TH = {
  construction: '🏗️ ก่อสร้าง', land: '🗺️ ซื้อที่ดิน', trees: '🪓 ตัดต้นไม้', refunds: '↩️ เงินคืนจากรื้อถอน',
  grants: '🆘 เงินช่วยเหลือ', levels: '⭐ รางวัลเลเวล', sandbox: '🧪 Sandbox', adjustments: '🔧 ปรับยอดจาก URL',
};
const COND = [
  ['population', '👥 ประชากร', (v) => `${fmt(v)} คน`],
  ['health', '❤️ สุขภาพ', (v) => `${Math.round(v)}%`],
  ['happiness', '😊 ความสุข', (v) => `${Math.round(v)}%`],
  ['pollution', '☁️ มลพิษ', (v) => `${Math.round(v)}%`],
];
const money = (n) => `$${fmtMoney(n)}`;
const tone = (n) => (n > 0.004 ? 'up' : n < -0.004 ? 'down' : '');
const row = (label, value, cls = '') => h('div', { class: `rp-row ${cls}` }, h('span', {}, label), h('b', {}, value));

// A lead line that expands for details.
function line(label, value, cls, details) {
  return h('details', { class: 'rp-line' },
    h('summary', {}, h('span', {}, label), h('b', { class: cls }, value)),
    h('div', { class: 'rp-more' }, ...details));
}

function periodView(p, key) {
  const change = cashChange(p);
  const other = otherNet(p);
  const c = p.conditions;
  const head = key === 'today'
    ? `วันที่ ${p.day} · ปิดบัญชีแล้ว ${p.ticks}/24 รอบ`
    : key === 'yesterday' ? `วันที่ ${p.day} · ครบ 24 รอบ` : `ตั้งแต่เริ่มบันทึก · ${fmt(p.ticks)} รอบ`;
  return [
    h('div', { class: 'rp-period' }, head),
    line('🧾 ภาษีที่เก็บได้', money(p.tax), 'up', [row('× ผู้อยู่อาศัย ทุกรอบ', money(p.tax))]),
    line('💰 รายได้รวม', money(p.gross), 'up', [
      row('ภาษี', money(p.tax)), row('🛍️ ร้านค้า', money(p.commerce)),
      row('🏭 โรงงาน', money(p.industry)), row('♻️ รีไซเคิล', money(p.recycling)),
    ]),
    line('🔧 ค่าบำรุงรักษา', signedMoney(-p.upkeep), 'down', [row('รวมอาคารที่ไม่ได้ใช้งาน', money(p.upkeep))]),
    line('📈 กำไรจากการดำเนินงาน', signedMoney(p.operating), tone(p.operating), [
      row('รายได้รวม', money(p.gross)), row('ค่าบำรุงรักษา', signedMoney(-p.upkeep)),
    ]),
    line('💵 เงินสดเปลี่ยนแปลง', signedMoney(change), `${tone(change)} total`, [
      row('กำไรจากการดำเนินงาน', signedMoney(p.operating)),
      ...CASH_KINDS.filter((k) => Math.abs(p.other[k]) > 0.004).map((k) => row(CASH_TH[k], signedMoney(p.other[k]), 'sub')),
      row('รายการเงินสดอื่นสุทธิ', signedMoney(other)),
      row('ปรับยอด (กันเงินติดลบ)', signedMoney(p.adjustment)),
      row('เงินต้นงวด → ปลายงวด', `${money(p.openingCash)} → ${money(p.closingCash)}`),
    ]),
    h('details', { class: 'rp-line' },
      h('summary', {}, h('span', {}, '🗑️ ขยะ'), h('b', {}, `${fmt(p.waste.generated)} หน่วย`)),
      h('div', { class: 'rp-more' },
        row('เกิดใหม่', fmt(p.waste.generated)), row('รีไซเคิล', fmt(p.waste.recycled)), row('เผา', fmt(p.waste.burned)),
        row('ค้างต้นงวด → ปลายงวด', `${fmt(p.waste.openingBacklog)} → ${fmt(p.waste.closingBacklog)}`))),
    h('details', { class: 'rp-line' },
      h('summary', {}, h('span', {}, '🏙️ สภาพเมือง'), h('b', {}, 'ต้นงวด → ล่าสุด')),
      h('div', { class: 'rp-more' }, ...COND.map(([k, th, f]) => row(th,
        c.opening && c.latest ? `${f(c.opening[k])} → ${f(c.latest[k])}` : '—')))),
  ];
}

function lastTickView(t) {
  if (!t) return h('div', { class: 'rp-last' }, h('div', { class: 'rp-period' }, '⏱️ รอบล่าสุด'), h('div', { class: 'rp-empty' }, 'ยังไม่มีการปิดบัญชี'));
  const hh = String(t.hour).padStart(2, '0');
  return h('div', { class: 'rp-last' },
    h('div', { class: 'rp-period' }, `⏱️ รอบล่าสุด · ${hh}:00 (ตัวอย่าง 1 รอบ ไม่ใช่ยอดรวม)`),
    row('ภาษี', money(t.tax)), row('รายได้รวม', money(t.gross)), row('ค่าบำรุง', signedMoney(-t.upkeep)),
    row('กำไรจากการดำเนินงาน', signedMoney(t.operating), tone(t.operating)));
}

export function mountReport({ bus, state, root }) {
  let tab = 'today';
  const tabs = h('div', { class: 'rp-tabs', role: 'tablist' });
  const body = h('div', { class: 'rp-body' });
  const panel = h('aside', { class: 'report-panel', hidden: true, 'aria-label': 'รายงานบัญชีเมือง' },
    h('div', { class: 'card-head' }, h('h2', {}, '📒 รายงานบัญชี'),
      h('button', { class: 'x', 'aria-label': 'ปิด', onClick: () => toggle(false) }, '✕')),
    tabs, body);
  const toast = h('div', { class: 'day-summary', hidden: true, role: 'status' });
  root.append(panel, toast);

  function render() {
    if (panel.hidden) return;
    const acc = state.accounts;
    tabs.replaceChildren(...TABS.map(({ key, th }) => h('button', {
      class: `rp-tab${tab === key ? ' on' : ''}`, role: 'tab', 'aria-selected': String(tab === key),
      disabled: key === 'yesterday' && !acc.yesterday, title: key === 'yesterday' && !acc.yesterday ? 'ยังไม่มีวันที่ปิดบัญชี' : null,
      onClick: () => { tab = key; render(); },
    }, th)));
    // Keep open <details> open across live refreshes.
    const open = [...body.querySelectorAll('details')].map((d) => d.open);
    const p = acc[tab] ?? acc.today;
    body.replaceChildren(...periodView(p, acc[tab] ? tab : 'today'), lastTickView(acc.lastTick));
    body.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
  }

  function toggle(force, which) {
    if (which) tab = which;
    panel.hidden = force === undefined ? !panel.hidden : !force;
    render();
  }

  // The clock and the cash pill open the report (delegated: no change to the HUD markup).
  root.addEventListener('click', (e) => {
    if (e.target.closest?.('.pill.clock, .pill.balance')) toggle();
  });
  bus.on('state:changed', render);
  bus.on('reset', () => { tab = 'today'; render(); });

  // Brief, non-blocking midnight summary with a button to open the closed day.
  let timer = 0;
  bus.on('day:closed', ({ report }) => {
    const change = cashChange(report);
    toast.replaceChildren(
      h('div', { class: 'ds-text' },
        h('b', {}, `🌙 สรุปวันที่ ${report.day}`),
        h('span', {}, `ภาษี ${money(report.tax)} · กำไร ${signedMoney(report.operating)} · เงินสด ${signedMoney(change)}`)),
      h('button', { class: 'ds-open', onClick: () => { toast.hidden = true; toggle(true, 'yesterday'); } }, 'ดูรายงาน'),
      h('button', { class: 'x', 'aria-label': 'ปิด', onClick: () => { toast.hidden = true; } }, '✕'));
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 9000);
    render();
  });
  return { toggle };
}
 + TAX_PER_CITIZEN + ' × ผู้อยู่อาศัย ทุกรอบ', money(p.tax))]),
    line('💰 รายได้รวม', money(p.gross), 'up', [
      row('ภาษี', money(p.tax)), row('🛍️ ร้านค้า', money(p.commerce)),
      row('🏭 โรงงาน', money(p.industry)), row('♻️ รีไซเคิล', money(p.recycling)),
    ]),
    line('🔧 ค่าบำรุงรักษา', signedMoney(-p.upkeep), 'down', [row('รวมอาคารที่ไม่ได้ใช้งาน', money(p.upkeep))]),
    line('📈 กำไรจากการดำเนินงาน', signedMoney(p.operating), tone(p.operating), [
      row('รายได้รวม', money(p.gross)), row('ค่าบำรุงรักษา', signedMoney(-p.upkeep)),
    ]),
    line('💵 เงินสดเปลี่ยนแปลง', signedMoney(change), `${tone(change)} total`, [
      row('กำไรจากการดำเนินงาน', signedMoney(p.operating)),
      ...CASH_KINDS.filter((k) => Math.abs(p.other[k]) > 0.004).map((k) => row(CASH_TH[k], signedMoney(p.other[k]), 'sub')),
      row('รายการเงินสดอื่นสุทธิ', signedMoney(other)),
      row('ปรับยอด (กันเงินติดลบ)', signedMoney(p.adjustment)),
      row('เงินต้นงวด → ปลายงวด', `${money(p.openingCash)} → ${money(p.closingCash)}`),
    ]),
    h('details', { class: 'rp-line' },
      h('summary', {}, h('span', {}, '🗑️ ขยะ'), h('b', {}, `${fmt(p.waste.generated)} หน่วย`)),
      h('div', { class: 'rp-more' },
        row('เกิดใหม่', fmt(p.waste.generated)), row('รีไซเคิล', fmt(p.waste.recycled)), row('เผา', fmt(p.waste.burned)),
        row('ค้างต้นงวด → ปลายงวด', `${fmt(p.waste.openingBacklog)} → ${fmt(p.waste.closingBacklog)}`))),
    h('details', { class: 'rp-line' },
      h('summary', {}, h('span', {}, '🏙️ สภาพเมือง'), h('b', {}, 'ต้นงวด → ล่าสุด')),
      h('div', { class: 'rp-more' }, ...COND.map(([k, th, f]) => row(th,
        c.opening && c.latest ? `${f(c.opening[k])} → ${f(c.latest[k])}` : '—')))),
  ];
}

function lastTickView(t) {
  if (!t) return h('div', { class: 'rp-last' }, h('div', { class: 'rp-period' }, '⏱️ รอบล่าสุด'), h('div', { class: 'rp-empty' }, 'ยังไม่มีการปิดบัญชี'));
  const hh = String(t.hour).padStart(2, '0');
  return h('div', { class: 'rp-last' },
    h('div', { class: 'rp-period' }, `⏱️ รอบล่าสุด · ${hh}:00 (ตัวอย่าง 1 รอบ ไม่ใช่ยอดรวม)`),
    row('ภาษี', money(t.tax)), row('รายได้รวม', money(t.gross)), row('ค่าบำรุง', signedMoney(-t.upkeep)),
    row('กำไรจากการดำเนินงาน', signedMoney(t.operating), tone(t.operating)));
}

export function mountReport({ bus, state, root }) {
  let tab = 'today';
  const tabs = h('div', { class: 'rp-tabs', role: 'tablist' });
  const body = h('div', { class: 'rp-body' });
  const panel = h('aside', { class: 'report-panel', hidden: true, 'aria-label': 'รายงานบัญชีเมือง' },
    h('div', { class: 'card-head' }, h('h2', {}, '📒 รายงานบัญชี'),
      h('button', { class: 'x', 'aria-label': 'ปิด', onClick: () => toggle(false) }, '✕')),
    tabs, body);
  const toast = h('div', { class: 'day-summary', hidden: true, role: 'status' });
  root.append(panel, toast);

  function render() {
    if (panel.hidden) return;
    const acc = state.accounts;
    tabs.replaceChildren(...TABS.map(({ key, th }) => h('button', {
      class: `rp-tab${tab === key ? ' on' : ''}`, role: 'tab', 'aria-selected': String(tab === key),
      disabled: key === 'yesterday' && !acc.yesterday, title: key === 'yesterday' && !acc.yesterday ? 'ยังไม่มีวันที่ปิดบัญชี' : null,
      onClick: () => { tab = key; render(); },
    }, th)));
    // Keep open <details> open across live refreshes.
    const open = [...body.querySelectorAll('details')].map((d) => d.open);
    const p = acc[tab] ?? acc.today;
    body.replaceChildren(...periodView(p, acc[tab] ? tab : 'today'), lastTickView(acc.lastTick));
    body.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
  }

  function toggle(force, which) {
    if (which) tab = which;
    panel.hidden = force === undefined ? !panel.hidden : !force;
    render();
  }

  // The clock and the cash pill open the report (delegated: no change to the HUD markup).
  root.addEventListener('click', (e) => {
    if (e.target.closest?.('.pill.clock, .pill.balance')) toggle();
  });
  bus.on('state:changed', render);
  bus.on('reset', () => { tab = 'today'; render(); });

  // Brief, non-blocking midnight summary with a button to open the closed day.
  let timer = 0;
  bus.on('day:closed', ({ report }) => {
    const change = cashChange(report);
    toast.replaceChildren(
      h('div', { class: 'ds-text' },
        h('b', {}, `🌙 สรุปวันที่ ${report.day}`),
        h('span', {}, `ภาษี ${money(report.tax)} · กำไร ${signedMoney(report.operating)} · เงินสด ${signedMoney(change)}`)),
      h('button', { class: 'ds-open', onClick: () => { toast.hidden = true; toggle(true, 'yesterday'); } }, 'ดูรายงาน'),
      h('button', { class: 'x', 'aria-label': 'ปิด', onClick: () => { toast.hidden = true; } }, '✕'));
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 9000);
    render();
  });
  return { toggle };
}
