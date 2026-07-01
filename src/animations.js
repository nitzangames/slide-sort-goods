export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const DUR = 0.16; // seconds per slide

export function createAnim() {
  const items = [];
  return {
    get active() { return items.some((it) => it.t < it.dur); },
    items,
    add(event, layout) {
      if (event.type !== 'slide' && event.type !== 'exit') return;
      const a = layout.cellRect(event.from);
      const b = event.type === 'slide'
        ? layout.cellRect(event.to)
        : (layout.shelfSlotRect ? layout.shelfSlotRect(event.side, 0) : a);
      items.push({ good: event.good, a, b, t: 0, dur: DUR, fromCell: event.from });
    },
    update(dt) { for (const it of items) it.t = Math.min(it.dur, it.t + dt); },
    progressFor() { /* consumed by render to place in-flight goods */ },
    clear() { items.length = 0; },
  };
}
