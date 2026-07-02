export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const DUR = 0.16; // seconds per slide

export function createAnim() {
  const items = [];
  return {
    get active() { return items.some((it) => it.t < it.dur); },
    items,
    add(event, layout) {
      if (event.type === 'match') {
        for (let k = 0; k < 3; k++) {
          const slotRect = layout.boxSlotRect(event.box, k);
          items.push({
            kind: 'pop', good: event.good, a: slotRect, b: slotRect,
            t: -DUR, dur: 0.22, fromCell: null,
          });
        }
        return;
      }
      if (event.type !== 'slide' && event.type !== 'exit') return;
      const a = layout.cellRect(event.from);
      const b = event.type === 'slide'
        ? layout.cellRect(event.to)
        : layout.boxSlotRect(event.box, event.slot);
      items.push({ good: event.good, a, b, t: 0, dur: DUR, fromCell: event.from });
    },
    update(dt) { for (const it of items) it.t = Math.min(it.dur, it.t + dt); },
    clear() { items.length = 0; },
  };
}
