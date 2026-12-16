import './styles.css';
import { h } from './dom.js';
import { mountAnalytics } from './analytics.js';
import { mountBubbles } from './bubbles.js';
import { mountDemand } from './demand.js';
import { mountDock } from './dock.js';
import { mountHud } from './hud.js';
import { mountInspector } from './inspector.js';
import { mountMilestones } from './milestones.js';
import { mountPlantMap } from './plantMap.js';
import { mountReport } from './report.js';
import { mountSettings } from './settings.js';
import { mountToast } from './toast.js';

// The whole HTML UI. It talks to the game ONLY through the EventBus and a read-only view
// of the game state: it never imports Three.js, the world or the simulation.
//   UI -> core : bus.emit('cmd:...')
//   core -> UI : 'state:changed', 'metrics:changed', 'plants:changed', 'selection:changed', 'toast', 'hint', ...
export class UIManager {
  constructor({ bus, state, root, settings = {} }) {
    const plantMap = mountPlantMap({ bus, state, root });
    const analytics = mountAnalytics({ bus, state, root });
    const objectives = mountMilestones({ bus, state, root });
    // Analytics and objectives share the right-hand drawer slot, so opening one closes the other.
    mountHud({
      bus, state, root, openPlantMap: plantMap.open,
      toggleAnalytics: () => { objectives.toggle(false); analytics.toggle(); },
      toggleObjectives: () => { analytics.toggle(false); objectives.toggle(); },
    });

    // Sound / reduced motion. One hook: the group sits at the end of the right HUD.
    root.querySelector('.hud-right')?.append(mountSettings({ bus, settings: { ...settings } }));

    const stack = h('div', { class: 'bottom-stack' });
    root.append(stack);
    mountToast({ bus, state, el: stack });
    mountDock({ bus, state, el: stack, demand: mountDemand({ bus, state }) });

    mountReport({ bus, state, root }); // daily report: clock or cash pill opens it
    this.inspector = mountInspector({ bus, root });
    this.bubbles = mountBubbles({ root });
  }

  // Called each frame with projected resident speech bubbles.
  setBubbles(list) {
    this.bubbles.set(list);
  }

  // Called each frame with the selected building's projected screen position.
  setSelectionAnchor(x, y, visible) {
    this.inspector.setAnchor(x, y, visible);
  }
}