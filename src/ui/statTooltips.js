import { fmt, h } from './dom.js';

// Cause-and-effect popovers for Happiness, Eco and Health in the HUD.
// Data arrives as `breakdown:changed` (built in core/ScoreBreakdown.js). This file only draws it.

const TITLES = {
  eco: ['🌿', 'สิ่งแวดล้อม (Eco)'],
  happiness: ['😊', 'ความสุขของประชาชน'],
  health: ['❤️', 'สุขภาพของประชาชน'],
};

export const formatMult = (m) => `${(Math.round(m * 100) / 100).toFixed(2)}x`;
export const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))}`;

// Plain data -> DOM. Exported so the content rules stay testable without a browser.
export function renderBreakdown(data) {
  const [icon, title] = TITLES[data.kind];
  const rows = (items, cls) => items.map((it) => h('li', { class: cls }, h('span', {}, it.label), h('b', {}, signed(cls === 'neg' ? -Math.abs(it.value) : it.value))));
  const good = data.kind === 'eco' ? 'ดูดซับมลพิษ' : 'ปัจจัยบวก';
  const bad = data.kind === 'eco' ? 'แหล่งมลพิษ' : 'ปัจจัยลบ';
  return h(
    'div', { class: 'stat-tip-body' },
    h('div', { class: 'st-head' }, h('b', {}, `${icon} ${title}`), h('span', { class: 'st-score' }, `${fmt(data.score)}%`)),
    data.mult != null && h('div', { class: 'st-mult' }, `ตัวคูณรายได้ ${formatMult(data.mult)}`, h('small', {}, ` ${data.note}`)),
    data.mult == null && h('div', { class: 'st-mult' }, h('small', {}, data.note)),
    data.plus.length > 0 && h('div', { class: 'st-sec' }, h('em', {}, `▲ ${good}`), h('ul', {}, ...rows(data.plus, 'pos'))),
    data.minus.length > 0 && h('div', { class: 'st-sec' }, h('em', {}, `▼ ${bad}`), h('ul', {}, ...rows(data.minus, 'neg'))),
    data.plus.length === 0 && data.minus.length === 0 && h('div', { class: 'st-empty' }, 'ยังไม่มีปัจจัยที่กระทบ'),
    h('div', { class: 'st-tip' }, `💡 ${data.tip}`),
  );
}

export function mountStatTooltips({ bus, root, state }) {
  const pop = h('div', { class: 'stat-tip', role: 'tooltip', hidden: true });
  root.append(pop);
  let data = null;
  let openKind = null;
  let openEl = null;

  const place = () => {
    if (!openEl) return;
    const r = openEl.getBoundingClientRect();
    const w = pop.offsetWidth || 280;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right + 8));
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(8, Math.min(r.top, window.innerHeight - pop.offsetHeight - 8))}px`;
    pop.style.maxHeight = `${window.innerHeight - r.bottom - 16}px`;
  };
  const show = (el, kind) => {
    openEl = el;
    openKind = kind;
    draw();
    pop.hidden = false;
    place();
  };
  const hide = () => {
    pop.hidden = true;
    openEl = null;
    openKind = null;
  };
  function draw() {
    if (!openKind) return;
    const m = state.metrics;
    if (openKind === 'power' || openKind === 'waste') {
      const w = m.waste;
      const lines = openKind === 'power'
        ? ['⚡ พลังงานไฟฟ้า', `ใช้ ${fmt(m.demand)} · ผลิต ${fmt(m.supply)}`,
          `จากการเผาขยะ ${fmt(m.burnPower)} · จ่ายไฟได้ ${fmt(m.powerRatio * 100)}%`]
        : ['🗑️ การจัดการขยะ', `ขยะค้าง ${fmt(state.wasteBacklog)} · เข้า ${fmt(w.incoming)}/รอบ`,
          `รีไซเคิล ${fmt(w.recycled)} · เผา ${fmt(w.burned)} · เหลือ ${fmt(w.left)}`];
      pop.replaceChildren(...lines.map((line, i) => h(i ? 'div' : 'b', {}, line)));
      return;
    }
    if (!data?.[openKind]) return;
    pop.replaceChildren(renderBreakdown(data[openKind]));
  }

  bus.on('breakdown:changed', (b) => {
    data = b;
    if (openKind) {
      draw();
      place();
    }
  });
  bus.on('reset', hide);
  document.addEventListener('pointerdown', (e) => {
    if (openEl && !openEl.contains(e.target)) hide();
  });
  window.addEventListener('resize', place);

  return {
    attach(el, kind) {
      el.removeAttribute('title');
      el.tabIndex = 0;
      el.classList.add('has-stat-tip');
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(el, kind); });
      el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
      el.addEventListener('focus', () => {
        if (el.matches(':focus-visible')) show(el, kind);
      });
      el.addEventListener('blur', hide);
      // touch / click: tap toggles
      let wasOpen;
      el.addEventListener('pointerdown', () => { wasOpen = openEl === el && !pop.hidden; });
      el.addEventListener('click', (e) => {
        if (e.pointerType === 'mouse') return;
        if (e.detail ? wasOpen : openEl === el && !pop.hidden) hide();
        else show(el, kind);
      });
    },
  };
}
