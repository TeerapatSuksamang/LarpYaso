import { mountGameMenu } from './gameMenu.js';
import './styles.css';
import { h } from './dom.js';
import { mountAnalytics } from './analytics.js';
import { mountBubbles } from './bubbles.js';
import { mountControls } from './controls.js';
import { mountDemand } from './demand.js';
import { mountDock } from './dock.js';
import { mountHud } from './hud.js';
import { mountInspector } from './inspector.js';
import { mountMilestones } from './milestones.js';
import { mountReport } from './report.js';
import { mountSettings } from './settings.js';
import { mountToast } from './toast.js';

// The whole HTML UI. It talks to the game ONLY through the EventBus and a read-only view
// of the game state: it never imports Three.js, the world or the simulation.
//   UI -> core : bus.emit('cmd:...')
//   core -> UI : 'state:changed', 'metrics:changed', 'plants:changed', 'selection:changed', 'toast', 'hint', ...
export class UIManager {
  constructor({ bus, state, root, fresh, settings = {} }) {
    mountGameMenu({ bus, state, root, fresh, settings });
    const analytics = mountAnalytics({ bus, state, root });
    const objectives = mountMilestones({ bus, state, root });
    // Analytics and objectives share the right-hand drawer slot, so opening one closes the other.
    const hud = mountHud({
      bus, state, root,
      toggleAnalytics: () => { objectives.toggle(false); analytics.toggle(); },
      toggleObjectives: () => { analytics.toggle(false); objectives.toggle(); },
    });

    // Sound / reduced motion. One hook: the group sits at the end of the right HUD.
    hud.slots.settings.append(mountSettings({ bus, settings: { ...settings } }));

    const stack = h('div', { class: 'bottom-stack' });
    root.append(stack);
    mountToast({ bus, state, el: stack });
    mountControls({ bus, state, root, stack });
    mountDock({ bus, state, el: stack, demand: mountDemand({ bus, state }) });

    // HUD and panel actions release held items. Placement, zoom and map interactions keep them.
    root.addEventListener('click', (event) => {
      if (!event.target.closest('button, .pill') ||
          event.target.closest('.tray, .preview, .action-bar, .zoom-ctl, .dock, .demand-panel')) return;
      if (state.tool.type !== 'select') bus.emit('cmd:selectTool', { type: 'select' });
    }, true);
    mountReport({ bus, state, root }); // daily report: clock or cash pill opens it
    this.inspector = mountInspector({ bus, root });
    this.bubbles = mountBubbles({ root });
    // Hooks for other packages: hud.slots.clock (daily report) and hud.slots.settings (sound, motion).
    this.hudSlots = hud.slots;

    // Safe area between the HUD and the dock. Drawers, the inspector, bubbles and banners stay
    // inside it, so they never cover a control (T1-5, T1-6, T2-10).
    this.safe = { top: 64, bottom: 110 };
    const measure = () => {
      this.safe.top = Math.ceil(hud.bar.getBoundingClientRect().bottom);
      this.safe.bottom = Math.ceil(window.innerHeight - stack.getBoundingClientRect().top);
      const css = document.documentElement.style;
      css.setProperty('--hud-h', `${this.safe.top}px`);
      css.setProperty('--dock-h', `${this.safe.bottom}px`);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(hud.bar);
    ro.observe(stack);
    window.addEventListener('resize', measure);
    measure();
  }

  // Called each frame with projected resident speech bubbles.
  setBubbles(list) {
    this.bubbles.set(list, this.safe);
  }

  // Called each frame with the selected building's projected screen position.
  setSelectionAnchor(x, y, visible) {
    this.inspector.setAnchor(x, y, visible, this.safe);
  }
}
