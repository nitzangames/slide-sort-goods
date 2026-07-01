export function createAudio() {
  let ctx = null;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  function ensure() { if (!ctx && AC) ctx = new AC(); return ctx; }
  function blip(freq, dur, type = 'sine', gain = 0.2) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    resume() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    slide() { blip(320, 0.10, 'triangle', 0.12); },
    place() { blip(520, 0.07, 'square', 0.10); },
    match() { blip(660, 0.12, 'sine', 0.22); setTimeout(() => blip(880, 0.14, 'sine', 0.22), 90); },
    block() { blip(140, 0.18, 'sawtooth', 0.18); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.2, 'sine', 0.2), i * 120)); },
  };
}
