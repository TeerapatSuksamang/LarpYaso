import { h } from './dom.js';

// Resident speech bubbles (GDD p.12: at most three on screen). main.js projects each
// bubble's world position and calls set() every frame.
export function mountBubbles({ root, max = 3 }) {
  const layer = h('div', { class: 'npc-bubbles' });
  root.append(layer);
  const pool = Array.from({ length: max }, () => {
    const el = h('div', { class: 'npc-bubble', hidden: true });
    layer.append(el);
    return { el, key: '' };
  });

  function set(list) {
    pool.forEach((slot, i) => {
      const b = list[i];
      if (!b || !b.visible) {
        slot.el.hidden = true;
        return;
      }
      const key = `${b.agentId}:${b.key}`;
      if (slot.key !== key) {
        slot.key = key;
        slot.el.textContent = `${b.icon} ${b.text}`;
      }
      slot.el.hidden = false;
      slot.el.style.left = `${b.x}px`;
      slot.el.style.top = `${b.y}px`;
    });
  }

  return { set };
}
