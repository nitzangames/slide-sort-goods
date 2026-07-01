const KEY = 'slide-sort-goods';

export function loadProgress() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return { level: 1 };
    const p = JSON.parse(raw);
    return { level: Number.isInteger(p.level) && p.level > 0 ? p.level : 1 };
  } catch {
    return { level: 1 };
  }
}

export function saveProgress({ level }) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ level }));
  } catch { /* ignore quota/availability errors */ }
}
