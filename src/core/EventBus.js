// Tiny pub/sub. The only channel between the UI layer and the 3D/simulation core.
//
// Events emitted by the core (UI listens):
//   world:placed (definition), economy:tick {income, net, xp}, level:up {level, bonus}, milestone:reached {id, tick}
//   state:changed, metrics:changed, plants:changed, world:changed, reset
//   tool:changed {tool}, rotation:changed {rotation}, selection:changed {info|null}
//   toast {text, kind}, hint {text, kind}
//   plant:feedback {idx, ok} for in-world signs
// Renderer -> UI: thumbnail:ready {id, url}
// Commands emitted by the UI or input (core listens):
//   cmd:selectTool, cmd:move, cmd:grant, cmd:rotate, cmd:demolishSelected, cmd:unlockPlant,
//   cmd:speed, cmd:reset, cmd:clearSelection

export class EventBus {
  constructor() {
    this.map = new Map();
  }

  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) {
    this.map.get(type)?.delete(fn);
  }

  emit(type, payload) {
    const set = this.map.get(type);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }
}
