import { REFUND_RATE } from '../config/constants.js';
import { fmt, h } from './dom.js';

// Contextual card shown above the selected building/road.
// The core supplies a plain-data description; main.js feeds the screen anchor each frame.
export function mountInspector({ bus, root }) {
  const card = h('div', { class: 'inspector', hidden: true });
  root.append(card);
  let info = null;

  function render() {
    if (!info) {
      card.hidden = true;
      return;
    }
    if (info.kind === 'npc') return renderResident();
    const dem = info.canDemolish;
    const badge = { ok: '🟢', warn: '🟡', bad: '🔴' }[info.status] || '🟢';
    const rotateBtn = h(
      'button',
      { class: 'btn-s', onClick: () => bus.emit('cmd:rotate'), disabled: !info.canRotate, title: 'หมุนอาคาร 90° (R)' },
      '↻ หมุน ',
      h('kbd', {}, 'R'),
    );
    const moveBtn = h('button', {
      class: 'btn-s primary', title: 'ย้ายฟรี $0', onClick: () => bus.emit('cmd:move'),
    }, 'ย้ายตำแหน่ง (M)');
    const demBtn = h(
      'button',
      {
        class: 'btn-s danger',
        onClick: () => bus.emit('cmd:demolishSelected'),
        disabled: !dem.ok,
        title: info.chopCost ? 'ตัดต้นไม้' : dem.ok ? `รื้อถอนและรับเงินคืน ${REFUND_RATE * 100}%` : dem.reason,
      },
      info.chopCost ? `🪓 ตัดต้นไม้ (−$${fmt(info.chopCost)})` : `🗑 รื้อถอน (คืน ${REFUND_RATE * 100}% · $${fmt(info.refund)})`,
    );
    card.replaceChildren(...[
      h(
        'div',
        { class: 'insp-head' },
        h('span', { class: 'insp-ico' }, info.icon),
        h('div', {}, h('div', { class: 'insp-th' }, info.th), h('div', { class: 'insp-en' }, info.en)),
        h('button', { class: 'x', title: 'ปิด', onClick: () => bus.emit('cmd:clearSelection') }, '✕'),
      ),
      h(
        'div',
        { class: 'chips' },
        h('span', { class: 'chip' }, `📍 Plant ${info.plant}`),
        h('span', { class: 'chip' }, `📐 ${info.size}`),
        info.rotation != null ? h('span', { class: 'chip' }, `🧭 ${info.rotation}°`) : null,
        info.residents ? h('span', { class: 'chip', title: 'ผู้อยู่อาศัย / เตียงทั้งหมด' }, `👥 ${info.residents.occupied}/${info.residents.capacity}`) : null,
      ),
      h('div', { class: `status ${info.status}` }, `${badge} ${info.statusText}`),
      info.junction ? junctionPanel(info.junction) : null,
      h('div', { class: 'insp-actions' }, info.canRotate ? [rotateBtn, moveBtn] : null, demBtn),
      !dem.ok ? h('div', { class: 'why' }, dem.reason) : null,
    ].filter(Boolean));
    card.hidden = false;
  }

  // Tapped resident (GDD p.10): name, home, activity, destination and travel mode.
  // Health and happiness are labelled as city scores, not personal ones.
  function renderResident() {
    card.replaceChildren(
      h(
        'div',
        { class: 'insp-head' },
        h('span', { class: 'insp-ico' }, info.icon),
        h('div', {}, h('div', { class: 'insp-th' }, info.th), h('div', { class: 'insp-en' }, info.en)),
        h('button', { class: 'x', title: 'ปิด', onClick: () => bus.emit('cmd:clearSelection') }, '✕'),
      ),
      h(
        'div',
        { class: 'chips' },
        h('span', { class: 'chip' }, info.service ? info.home : `🏠 ${info.home}`),
        h('span', { class: 'chip' }, info.service ? info.mode : `🚦 ${info.mode}`),
      ),
      h('div', { class: 'status ok' }, `${info.activity} · ${info.destination}`),
      ...(info.service ? [] : [h('div', { class: 'why' }, `คะแนนเมือง: สุขภาพ ${info.health} · ความสุข ${info.happiness}`)]),
    );
    card.hidden = false;
  }

  // Junction controls: crossings count and the signal switch (locked on at a four-way junction).
  function junctionPanel(j) {
    const kind = j.arms === 4 ? 'สี่แยก' : 'สามแยก';
    const lights = j.locked
      ? h('div', { class: 'why' }, '🔒 สี่แยกต้องเปิดไฟจราจรตลอดเวลา ปิดหรือรื้อไม่ได้')
      : h('button', {
        class: `btn-s ${j.lightsOn ? 'primary' : ''}`,
        title: 'เปิดหรือปิดไฟจราจรของสามแยกนี้ (ฟรี)',
        onClick: () => bus.emit('cmd:setLights', { bx: j.bx, bz: j.bz, on: !j.lightsOn }),
      }, j.lightsOn ? '🚦 ไฟจราจร: เปิด' : '🚦 ไฟจราจร: ปิด');
    return h(
      'div',
      { class: 'junction' },
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, `🔀 ${kind}`),
        h('span', { class: 'chip' }, `🚸 ทางม้าลาย ${j.crossings}/${j.arms}`),
        h('span', { class: 'chip' }, j.lightsOn ? '🚦 มีไฟจราจร' : '🚦 ไม่มีไฟจราจร')),
      lights,
    );
  }

  bus.on('selection:changed', (p) => {
    info = p.info;
    render();
  });
  bus.on('tool:changed', ({ tool }) => {
    if (tool.type !== 'select') {
      info = null;
      render();
    }
  });

  // called every frame by main.js with the building's projected screen position
  // The card sits above its anchor, clamped between the HUD and the dock (T1-5).
  function setAnchor(x, y, visible, safe = { top: 64, bottom: 150 }) {
    if (!info || !visible) {
      card.style.visibility = 'hidden';
      return;
    }
    const w = card.offsetWidth || 280;
    const hgt = card.offsetHeight || 150;
    const cx = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, x));
    const cy = Math.max(safe.top + hgt + 10, Math.min(window.innerHeight - safe.bottom, y - 14));
    card.style.left = `${cx}px`;
    card.style.top = `${cy}px`;
    card.style.visibility = 'visible';
  }

  return { setAnchor, hasSelection: () => !!info };
}
