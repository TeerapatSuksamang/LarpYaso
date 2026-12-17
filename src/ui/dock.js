import { TAX_PER_CITIZEN } from '../config/constants.js';
import { BUILDING_BY_ID, CATEGORIES, buildingsInCategory, statTags } from '../data/buildings.js';
import { fmt, h, signedMoney } from './dom.js';

const TOOLS = [
  { type: 'select', icon: '🖱️', label: 'เลือก' },
  { type: 'pan', icon: '✋', label: 'เลื่อนจอ' },
  { type: 'bulldoze', icon: '🪓', label: 'รื้อถอน' },
  { type: 'movePick', icon: '🚚', label: 'ย้ายฟรี' },
];

function previewStats(s) {
  const signed = (n) => (n > 0 ? '+' : '') + fmt(n);
  const power = s.burnPower ?? s.supply ?? -(s.demand || 0);
  const eco = -(s.burnPollution ?? s.recyclePollution ?? s.pollution ?? 0);
  const income = s.income ?? s.recycleSales ?? (s.pop || 0) * TAX_PER_CITIZEN;
  const chips = [
    `⚡ ${s.burnCap ? 'สูงสุด ' : ''}${signed(power || 0)}`,
    `🌿 ${s.burnCap || s.recycleCap ? 'สูงสุด ' : ''}${signed(eco || 0)}`,
    `💰 ${s.recycleCap ? 'สูงสุด ' : ''}${signedMoney(income)}`,
    `🔧 ${signedMoney(-(s.upkeep || 0))}`,
  ];
  if (s.pop) chips.unshift('👥 +' + s.pop);
  return chips.map((text) => h('span', {}, text));
}

export function mountDock({ bus, state, el, demand }) {
  let activeCat = CATEGORIES[0].id;
  const thumbnails = new Map();
  const tip = h('div', { class: 'tip', hidden: true });
  const preview = h('div', { class: 'preview', hidden: true });
  const tray = h('div', { class: 'tray' });
  const tools = h('div', { class: 'tools' });
  const tabs = h('div', { class: 'tabs' });
  el.append(tip, h('div', { class: 'catalogue' }, preview, tray), h('div', { class: 'dock' }, tools, tabs));

  if (demand) {
    el.prepend(demand.panel);
    tabs.append(demand.button);
  }
  bus.on('ui:openCategory', ({ id }) => {
    activeCat = id;
    renderTray();
  });

  function chooseTool(type) {
    if (type === 'movePick' && state.selected?.kind === 'building') {
      bus.emit('cmd:move');
    } else {
      bus.emit('cmd:selectTool', { type });
    }
  }
  const toolBtns = TOOLS.map((t) => h('button', {
    class: 'tab tool', 'data-tool': t.type, title: t.label, onClick: () => chooseTool(t.type),
  }, h('span', { class: 'tab-ico' }, t.icon), t.label));
  const catBtns = CATEGORIES.map((c) => h('button', {
    class: 'tab cat', 'data-cat': c.id, title: `${c.no} ${c.th} · ${c.en}`,
    onClick: () => {
      activeCat = activeCat === c.id ? null : c.id;
      renderTray();
    },
  }, h('span', { class: 'tab-ico' }, c.icon), c.short.split('/')[0]));
  tools.append(...toolBtns);
  tabs.append(...catBtns);

  function model(def) {
    return h('span', { class: 'model' }, h('img', {
      'data-model': def.id, src: thumbnails.get(def.id), alt: '', draggable: 'false',
    }));
  }
  bus.on('thumbnail:ready', ({ id, url }) => {
    thumbnails.set(id, url);
    for (const image of el.querySelectorAll('img[data-model]')) {
      if (image.dataset.model === id) image.src = url;
    }
  });

  function showTip(def, tile) {
    if (state.tool.buildingId === def.id || window.innerHeight < 540) return;
    const r = tile.getBoundingClientRect();
    tip.replaceChildren(
      h('div', { class: 'tip-title' }, def.th, h('small', {}, def.en)),
      h('div', { class: 'tip-tags' }, ...statTags(def).map((t) => h('span', { class: 'chip' }, t))),
    );
    tip.hidden = false;
    const w = tip.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    tip.style.left = `${left - el.getBoundingClientRect().left}px`;
  }
  const hideTip = () => { tip.hidden = true; };

  function tile(def) {
    const t = h('button', {
      class: 'tile', 'data-id': def.id,
      onClick: () => {
        if (state.peakPopulation < def.unlockPopulation) return;
        const active = state.tool.type === 'build' && state.tool.buildingId === def.id;
        bus.emit('cmd:selectTool', active ? { type: 'select' } : { type: 'build', buildingId: def.id });
      },
      onPointerenter: (e) => { if (e.pointerType === 'mouse') showTip(def, t); },
      onPointerleave: hideTip,
      onFocus: () => { if (t.matches(':focus-visible')) showTip(def, t); },
      onBlur: hideTip,
    },
    h('span', { class: 'badge' }, `${def.w}×${def.d}`),
    h('span', { class: 'lock' }, `🔒 ${def.unlockPopulation} คน`),
    model(def),
    h('span', { class: 'tile-name' }, def.th),
    h('span', { class: 'tile-price' }, '$' + fmt(def.cost)));
    return t;
  }

  const crosswalkTile = () => h(
    'button',
    {
      class: 'tile', 'data-tool': 'crosswalk', title: 'วางหรือลบทางม้าลาย (ฟรี)',
      onClick: () => bus.emit('cmd:selectTool', { type: state.tool.type === 'crosswalk' ? 'select' : 'crosswalk' }),
    },
    h('span', { class: 'tile-ico' }, '🚸'),
    h('span', { class: 'badge' }, 'ฟรี'),
    h('span', { class: 'tile-name' }, 'ทางม้าลาย'),
    h('span', { class: 'tile-price' }, '$0'),
  );

  function renderTray() {
    hideTip();
    tray.hidden = !activeCat;
    tray.replaceChildren(...buildingsInCategory(activeCat).map(tile));
    if (activeCat === BUILDING_BY_ID.road.category) tray.append(crosswalkTile());
    tray.scrollLeft = 0;
    refresh();
  }

  function refresh() {
    const t = state.tool;
    const active = t.type === 'move' ? 'movePick' : t.type;
    for (const b of toolBtns) b.setAttribute('aria-pressed', String(b.dataset.tool === active));
    for (const b of catBtns) b.setAttribute('aria-expanded', String(b.dataset.cat === activeCat));
    for (const b of tray.children) {
      if (b.dataset.tool === 'crosswalk') {
        b.setAttribute('aria-pressed', String(t.type === 'crosswalk'));
        continue;
      }
      const def = BUILDING_BY_ID[b.dataset.id];
      b.setAttribute('aria-pressed', String(t.type === 'build' && t.buildingId === def.id));
      b.disabled = state.peakPopulation < def.unlockPopulation;
      b.querySelector('.lock').hidden = !b.disabled;
      b.classList.toggle('poor', state.money < def.cost);
    }
  }

  function showPreview(tool) {
    const def = BUILDING_BY_ID[tool.buildingId];
    preview.hidden = !def;
    preview.replaceChildren();
    if (!def) return;
    const price = tool.type === 'move' ? 'ย้ายฟรี' : '$' + fmt(def.cost);
    preview.append(model(def), h('div', { class: 'preview-body' },
      h('strong', {}, def.th, h('small', {}, ' · ' + price)),
      h('div', { class: 'preview-stats', title: 'ไฟฟ้า · สิ่งแวดล้อม · รายได้ฐานและค่าบำรุงต่อรอบ' }, previewStats(def.stats)),
      h('div', { class: 'preview-actions' },
        !def.isRoad && h('button', { onClick: () => bus.emit('cmd:rotate') }, 'กด R หมุน'),
        !def.isRoad && ' · ',
        h('button', { onClick: () => chooseTool('select') }, 'Esc ยกเลิก')),
    ));
  }

  window.addEventListener('resize', hideTip);
  tray.addEventListener('scroll', hideTip);
  for (const row of [tabs, tray]) {
    row.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.deltaX || !e.deltaY || row.scrollWidth <= row.clientWidth) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    }, { passive: false });
  }
  bus.on('tool:changed', ({ tool }) => {
    hideTip();
    if (tool.type === 'build') {
      const def = BUILDING_BY_ID[tool.buildingId];
      if (def && activeCat !== def.category) {
        activeCat = def.category;
        renderTray();
      }
    }
    showPreview(tool);
    refresh();
  });
  bus.on('state:changed', refresh);
  renderTray();
}
