import { PLANTS_X, PLANT_COUNT, PLANT_UNLOCK_COST, plantLabel } from '../config/constants.js';
import { h } from './dom.js';

// 3x3 Plant map modal. Reads state.plants; unlocking goes through cmd:unlockPlant.
export function mountPlantMap({ bus, state, root }) {
  const grid = h('div', { class: 'plant-grid' });
  const modal = h(
    'div',
    { class: 'modal', hidden: true, onClick: (e) => e.target === modal && close() },
    h(
      'div',
      { class: 'card plant-card' },
      h('div', { class: 'card-head' }, h('h2', {}, '🗺️ แผนที่ Plant'), h('button', { class: 'x', onClick: () => close() }, '✕')),
      h('p', { class: 'muted' }, `เริ่มที่ P5 (กลาง) · ปลดล็อกได้ทีละ Plant ที่ติดกับ Plant ที่เปิดแล้ว (เหนือ/ใต้/ซ้าย/ขวา) ราคา $${PLANT_UNLOCK_COST} ต่อ Plant`),
      grid,
    ),
  );
  root.append(modal);

  function adjacent(idx) {
    const px = idx % PLANTS_X;
    const pz = Math.floor(idx / PLANTS_X);
    return [
      [px + 1, pz],
      [px - 1, pz],
      [px, pz + 1],
      [px, pz - 1],
    ].some(([x, z]) => x >= 0 && z >= 0 && x < PLANTS_X && z < PLANTS_X && state.plants[z * PLANTS_X + x]);
  }

  function render() {
    const cells = [];
    for (let i = 0; i < PLANT_COUNT; i++) {
      const unlocked = state.plants[i];
      const canBuy = !unlocked && adjacent(i);
      const poor = state.money < PLANT_UNLOCK_COST;
      cells.push(
        h(
          'div',
          { class: `plant-cell ${unlocked ? 'open' : canBuy ? 'buy' : 'lock'}` },
          h('div', { class: 'plant-no' }, plantLabel(i)),
          unlocked
            ? h('div', { class: 'plant-state' }, i === 4 ? '✓ เมืองเริ่มต้น' : '✓ ปลดล็อกแล้ว')
            : canBuy
              ? h(
                  'button',
                  { class: 'btn-s primary', disabled: poor, onClick: () => bus.emit('cmd:unlockPlant', { idx: i }) },
                  `🔓 ปลดล็อก $${PLANT_UNLOCK_COST}`,
                )
              : h('div', { class: 'plant-state' }, '🔒 ยังเข้าไม่ถึง'),
        ),
      );
    }
    grid.replaceChildren(...cells);
  }

  function open() {
    render();
    modal.hidden = false;
  }
  function close() {
    modal.hidden = true;
  }

  bus.on('plants:changed', () => !modal.hidden && render());
  bus.on('state:changed', () => !modal.hidden && render());
  window.addEventListener('keydown', (e) => e.code === 'Escape' && !modal.hidden && close());
  return { open, close };
}
