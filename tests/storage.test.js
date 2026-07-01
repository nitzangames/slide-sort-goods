import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress, saveProgress } from '../src/storage.js';

function mockLS() {
  const m = new Map();
  globalThis.localStorage = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

test('round-trips progress', () => {
  mockLS();
  assert.deepEqual(loadProgress(), { level: 1 });
  saveProgress({ level: 7 });
  assert.deepEqual(loadProgress(), { level: 7 });
});

test('corrupt data falls back to level 1', () => {
  mockLS();
  globalThis.localStorage.setItem('slide-sort-goods', '{bad json');
  assert.deepEqual(loadProgress(), { level: 1 });
});
