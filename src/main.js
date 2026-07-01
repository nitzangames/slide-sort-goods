// Task 13 will wire up full input and game loop. This is temporary scaffolding for visual verification.
import { levelParams } from './gameData.js';
import { genLevel } from './generator.js';
import { computeLayout, render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const lvl = parseInt(new URLSearchParams(location.search).get('level') || '3', 10);
const params = levelParams(lvl);
let S;
try {
  S = genLevel(params);
} catch (e) {
  // fallback: empty board if gen fails
  const { createState } = await import('./logic.js');
  S = createState({ N: params.N, numTypes: params.numTypes, level: params.level });
}

const layout = computeLayout(S, W, H);
render(ctx, S, layout, null);
