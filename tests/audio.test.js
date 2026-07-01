import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio.js';

test('audio methods are safe no-ops without Web Audio', () => {
  const a = createAudio();
  for (const m of ['resume', 'slide', 'place', 'match', 'block', 'win']) {
    assert.equal(typeof a[m], 'function');
    a[m](); // must not throw when AudioContext is undefined
  }
});
