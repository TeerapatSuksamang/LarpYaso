import { BUILDING_BY_ID } from '../data/buildings.js';
import { h } from './dom.js';

// On-screen controls (GDD p.12): + / − zoom, and an action bar with ✓ confirm, ↻ rotate,
// 🖌️ road-paint mode and ✕ cancel. Escape and right-click stay as keyboard and mouse cancels.
// Talks only through the bus: emits cmd:zoom/confirm/cancel/rotate/roadPaint and listens to
// input:changed (plain data from InputController) and tool:changed.
export function mountControls({ bus, state, root, stack }) {
  const zoom = h(
    'div',
    { class: 'zoom-ctl', role: 'group', 'aria-label': 'ซูม' },
    h('button', { class: 'ctl', title: 'ซูมเข้า', 'aria-label': 'ซูมเข้า', onClick: () => bus.emit('cmd:zoom', { dir: 1 }) }, '+'),
    h('button', { class: 'ctl', title: 'ซูมออก', 'aria-label': 'ซูมออก', onClick: () => bus.emit('cmd:zoom', { dir: -1 }) }, '−'),
  );
  root.append(zoom);

  let input = { pending: null, roadPaint: false, roadTool: false };
  const paintBtn = h('button', {
    class: 'act paint', title: 'ลากนิ้วเพื่อวาดถนนต่อเนื่อง',
    onClick: () => bus.emit('cmd:roadPaint', { on: !input.roadPaint }),
  }, '🖌️ ลากวาดถนน');
  const rotateBtn = h('button', { class: 'act', title: 'หมุน (R)', onClick: () => bus.emit('cmd:rotate') }, '↻ หมุน');
  const confirmBtn = h('button', { class: 'act confirm', onClick: () => bus.emit('cmd:confirm') });
  const cancelBtn = h('button', { class: 'act cancel', title: 'ยกเลิก (Esc)', onClick: () => bus.emit('cmd:cancel') }, '✕ ยกเลิก');
  const bar = h('div', { class: 'action-bar', role: 'toolbar', hidden: true }, paintBtn, rotateBtn, confirmBtn, cancelBtn);
  stack.prepend(bar);

  function render() {
    const t = state.tool;
    const def = t.type === 'build' || t.type === 'move' ? BUILDING_BY_ID[t.buildingId] : null;
    const p = input.pending;
    const active = ['build', 'move', 'movePick', 'bulldoze', 'crosswalk', 'pan'].includes(t.type) || !!p;
    bar.hidden = !active;
    paintBtn.hidden = !(t.type === 'build' && def?.isRoad);
    paintBtn.classList.toggle('on', input.roadPaint);
    paintBtn.setAttribute('aria-pressed', String(input.roadPaint));
    rotateBtn.hidden = !def || def.isRoad;
    confirmBtn.hidden = !p;
    if (p) {
      confirmBtn.textContent = `✓ ${p.label}`;
      confirmBtn.disabled = !p.ok;
      confirmBtn.classList.toggle('danger', p.kind === 'bulldoze');
    }
    cancelBtn.textContent = p ? '✕ ยกเลิก' : t.type === 'move' ? '✕ ยกเลิกการย้าย' : '✕ เลิกใช้เครื่องมือ';
  }

  bus.on('input:changed', (s) => {
    input = s;
    render();
  });
  bus.on('tool:changed', render);
  render();
}
