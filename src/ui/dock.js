import { BUILDING_BY_ID, CATEGORIES, buildingsInCategory, statTags } from '../data/buildings.js';
import { fmt, h } from './dom.js';

const TOOLS = [
  { type: 'select', icon: '🖱️', label: 'เลือก' },
  { type: 'pan', icon: '✋', label: 'เลื่อนจอ' },
  { type: 'bulldoze', icon: '🔨', label: 'รื้อถอน' },
];

// Compact category dock + building tiles + smart hover popover.
export function mountDock({ bus, state, el }) {
  let activeCat = null;
  const tray = h('div', { class: 'tray', hidden: true });
  const tip = h('div', { class: 'tip', hidden: true });
  const tabs = h('div', { class: 'tabs' });
  el.append(tray, tabs);
  document.body.append(tip);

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
      h('span', { class: 'tab-label' }, c.short),
    ),
  );
  tabs.append(...toolBtns, h('span', { class: 'sep' }), ...catBtns);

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
    tip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${r.top - tip.offsetHeight - 10}px`;
  }

  function tile(def) {
    const t = h(
      'button',
      {
        class: 'tile',
        'data-id': def.id,
        onClick: () => bus.emit('cmd:selectTool', { type: 'build', buildingId: def.id }),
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

  function renderTray() {
    tip.hidden = true;
    if (!activeCat) {
      tray.hidden = true;
      tray.replaceChildren();
    } else {
      const list = buildingsInCategory(activeCat);
      const kids = [];
      if (activeCat === 'industrial') {
        kids.push(h('div', { class: 'group red' }, '🔴 สายทั่วไป', h('small', {}, 'เศรษฐกิจเร็ว · มลพิษสูง')));
        kids.push(...list.filter((d) => d.path === 'general').map(tile));
        kids.push(h('div', { class: 'group green' }, '🟢 สายรักษ์โลก', h('small', {}, 'คุณภาพชีวิตระยะยาว')));
        kids.push(...list.filter((d) => d.path === 'green').map(tile));
      } else {
        kids.push(...list.map(tile));
      }
      tray.replaceChildren(...kids);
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
      b.classList.toggle('on', !!def && def.category === b.dataset.cat);
    }
    for (const b of tray.querySelectorAll('.tile')) {
      const def = BUILDING_BY_ID[b.dataset.id];
      b.classList.toggle('on', t.type === 'build' && t.buildingId === def.id);
      b.classList.toggle('poor', state.money < def.cost);
    }
  }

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
