import { MILESTONES } from '../config/constants.js';
import { milestoneChecks } from '../core/MilestoneSystem.js';
import { h } from './dom.js';

const BY_ID = Object.fromEntries(MILESTONES.map((m) => [m.id, m]));
const SHOW_MS = 4200;

// Milestone celebration banner + objectives drawer (GDD p.03, p.12). Reads state and listens on the bus only.
// The banner ignores the pointer, so construction and camera input continue underneath it.
export function mountMilestones({ bus, state, root }) {
  const banner = h('div', { class: 'milestone-banner', role: 'status', 'aria-live': 'polite', hidden: true });
  root.append(banner);
  const queue = [];
  let timer = 0;
  function showNext() {
    if (timer || !queue.length) return;
    const def = BY_ID[queue.shift()];
    banner.replaceChildren(
      h('b', { class: 'milestone-icon', 'aria-hidden': 'true' }, def.icon),
      h('div', {}, h('small', {}, 'ถึงเป้าหมายแล้ว!'), h('strong', {}, def.th)),
    );
    banner.hidden = false;
    banner.classList.remove('show');
    void banner.offsetWidth; // restart the entrance animation for queued milestones
    banner.classList.add('show');
    timer = setTimeout(() => {
      timer = 0;
      banner.hidden = true;
      showNext();
    }, SHOW_MS);
  }
  bus.on('milestone:reached', ({ id }) => {
    if (!BY_ID[id]) return;
    queue.push(id);
    showNext();
    render();
  });

  const list = h('ol', { class: 'objective-list' });
  const goal = h('strong');
  const count = h('span', { class: 'objective-count' });
  const drawer = h(
    'aside',
    { class: 'drawer objectives', hidden: true, 'aria-labelledby': 'objectives-heading' },
    h('div', { class: 'card-head' },
      h('h2', { id: 'objectives-heading' }, '🎯 เป้าหมายเมือง'),
      h('button', { class: 'x', 'aria-label': 'ปิด', onClick: () => toggle(false) }, '✕')),
    goal,
    h('p', { class: 'muted' }, 'เล่นได้อิสระ ไม่มีเวลาจำกัด ', count),
    list,
  );
  root.append(drawer);

  function render() {
    goal.textContent = state.completed ? '🏆 เมืองครบ 1,000 คนแล้ว' : '🏆 เป้าหมายหลัก ' + state.metrics.population + ' / 1,000 คน';
    const done = MILESTONES.filter((m) => state.milestones[m.id] !== undefined).length;
    count.textContent = `สำเร็จ ${done}/${MILESTONES.length}`;
    if (drawer.hidden) return;
    list.replaceChildren(...MILESTONES.map((def) => {
      const reached = state.milestones[def.id] !== undefined;
      const checks = milestoneChecks(def.id, state.metrics);
      return h('li', { class: `objective${reached ? ' done' : ''}` },
        h('span', { class: 'objective-tick', 'aria-label': reached ? 'สำเร็จแล้ว' : 'ยังไม่สำเร็จ' }, reached ? '✓' : def.icon),
        h('div', {},
          h('strong', {}, def.th),
          h('div', { class: 'objective-desc' }, def.desc),
          reached ? h('div', { class: 'objective-reached' }, `สำเร็จเมื่อรอบที่ ${state.milestones[def.id]}`)
            : h('div', { class: 'chips' }, checks.map((c) =>
              h('span', { class: `chip${c.ok ? ' ok' : ''}` }, `${c.ok ? '✓' : '·'} ${c.th} ${c.text}`)))));
    }));
  }

  function toggle(force) {
    drawer.hidden = force === undefined ? !drawer.hidden : !force;
    render();
  }

  bus.on('state:changed', render);
  bus.on('reset', () => {
    queue.length = 0;
    clearTimeout(timer);
    timer = 0;
    banner.hidden = true;
    render();
  });
  render();
  return { toggle, isOpen: () => !drawer.hidden };
}
