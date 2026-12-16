import { BUILDING_BY_ID, CATEGORIES, buildingsInCategory, statTags } from '../data/buildings.js';
import { fmt, h } from './dom.js';

const TOOLS = [
  { type: 'select', icon: '🖱️', label: 'เลือก' },
  { type: 'pan', icon: '✋', label: 'เลื่อนจอ' },
  { type: 'bulldoze', icon: '🔨', label: 'รื้อถอน' },
];

// Compact category dock + building tiles + smart hover popover.
export function mountDock({ bus, state, el, demand = null }) {
  let activeCat = null;
  const tray = h('div', { class: 'tray', hidden: true });
  const tip = h('div', { class: 'tip', hidden: true });
  const tabs = h('div', { class: 'tabs' });
  // The tooltip sits outside the top edge of the entire stack. The hint
  // can change height (including wrapped Thai text) without covering it.
  el.append(tip, tray, tabs);

  const toolBtns = TOOLS.map((t) =>
    h(
      'button',
      { class: 'tab tool', 'data-tool': t.type, title: t.label, onClick: () => bus.emit('cmd:selectTool', { type: t.type }) },
      h('span', { class: 'tab-ico' }, t.icon),
      h('span', { class: 'tab-label' }, t.label),
    ),
  );
  const catBtns = CATEGORIES.map((c) =>
    h(
      'button',
      { class: 'tab cat', 'data-cat': c.id, title: `${c.no} ${c.th} · ${c.en}`, onClick: () => toggleCat(c.id) },
      h('span', { class: 'tab-no' }, c.no),
      h('span', { class: 'tab-ico' }, c.icon),
      // T1-23: allow a break after '/' so Thai words are never cut mid-cluster
      h('span', { class: 'tab-label' }, c.short.replaceAll('/', '/\u200b')),
    ),
  );
  tabs.append(...toolBtns, h('span', { class: 'sep' }), ...catBtns);
  if (demand) {
    // demand bars sit beside the construction menu; their panel opens above it
    el.insertBefore(demand.panel, tabs);
    el.insertBefore(h('div', { class: 'demand-dock' }, demand.button), tabs);
  }
  bus.on('ui:openCategory', ({ id }) => {
    activeCat = id;
    renderTray();
  });

  function toggleCat(id) {
    activeCat = activeCat === id ? null : id;
    renderTray();
  }

  function showTip(def, tile) {
    const r = tile.getBoundingClientRect();
    tip.replaceChildren(
      h('div', { class: 'tip-title' }, `${def.icon} ${def.th}`, h('small', {}, def.en)),
      h('div', { class: 'tip-meta' }, `ขนาด ${def.w}×${def.d} · ราคา $${fmt(def.cost)}`),
      h('div', { class: 'tip-tags' }, ...statTags(def).map((t) => h('span', { class: 'chip' }, t))),
    );
    tip.hidden = false;
    const w = tip.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    tip.style.left = `${left - el.getBoundingClientRect().left}px`;
  }

  function tile(def) {
    const t = h(
      'button',
      {
        class: 'tile',
        'data-id': def.id,
        onClick: () => {
          if (state.level < def.unlockLevel) return;
          const active = state.tool.type === 'build' && state.tool.buildingId === def.id;
          bus.emit('cmd:selectTool', active ? { type: 'select' } : { type: 'build', buildingId: def.id });
        },
        onMouseenter: () => showTip(def, t),
        onMouseleave: () => (tip.hidden = true),
        onFocus: () => showTip(def, t),
        onBlur: () => (tip.hidden = true),
      },
      h('span', { class: 'tile-ico' }, def.icon),
      h('span', { class: 'badge' }, `${def.w}×${def.d}`),
      h('span', { class: 'tile-name' }, def.th),
      h('span', { class: 'tile-price' }, `$${fmt(def.cost)}`),
    );
    return t;
  }

  // Crosswalk tool lives in the Roads menu next to the road tile (GDD). Free, no XP.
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
    tip.hidden = true;
    if (!activeCat) {
      tray.hidden = true;
      tray.replaceChildren();
    } else {
      const list = buildingsInCategory(activeCat);
      tray.replaceChildren(...list.map(tile), ...(list.some((d) => d.isRoad) ? [crosswalkTile()] : []));
      tray.hidden = false;
    }
    refresh();
  }

  function refresh() {
    const t = state.tool;
    for (const b of toolBtns) b.classList.toggle('on', b.dataset.tool === t.type);
    for (const b of catBtns) {
      const def = t.type === 'build' ? BUILDING_BY_ID[t.buildingId] : null;
      b.classList.toggle('open', b.dataset.cat === activeCat);
      b.classList.toggle('on', (!!def && def.category === b.dataset.cat) || (t.type === 'crosswalk' && b.dataset.cat === BUILDING_BY_ID.road.category));
    }
    for (const b of tray.querySelectorAll('[data-tool="crosswalk"]')) b.classList.toggle('on', t.type === 'crosswalk');
    for (const b of tray.querySelectorAll('.tile[data-id]')) {
      const def = BUILDING_BY_ID[b.dataset.id];
      b.classList.toggle('on', t.type === 'build' && t.buildingId === def.id);
      const locked = state.level < def.unlockLevel;
      b.disabled = locked;
      b.querySelector('.badge').textContent = locked ? `🔒 Lv.${def.unlockLevel}` : `${def.w}×${def.d}`;
      b.classList.toggle('poor', state.money < def.cost);
    }
  }

  window.addEventListener('resize', () => (tip.hidden = true));
  tray.addEventListener('scroll', () => (tip.hidden = true));
  bus.on('tool:changed', ({ tool }) => {
    if (tool.type === 'build') {
      const def = BUILDING_BY_ID[tool.buildingId];
      if (def && activeCat !== def.category) {
        activeCat = def.category;
        renderTray();
      }
    }
    refresh();
  });
  bus.on('state:changed', refresh);
  refresh();
}
