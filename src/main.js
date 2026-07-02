import { VERSION, levelParams } from './gameData.js';
import { applyMove, cloneState, EMPTY } from './logic.js';
import { genLevel } from './generator.js';
import { computeLayout, render, uiButtons } from './render.js';
import { createAnim } from './animations.js';
import { createAudio } from './audio.js';
import { loadProgress, saveProgress } from './storage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const audio = createAudio();
const anim = createAnim();

// App state
let app = 'menu';
let level = loadProgress().level;
let state = null;
let layout = null;
let history = [];   // array of cloneState snapshots, unlimited
let pending = null; // state to commit after anim settles

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Map a DOM pointer event to canvas coordinates (accounts for object-fit:contain scaling). */
function toCanvas(ev) {
  const r = canvas.getBoundingClientRect();
  const s = Math.min(r.width / W, r.height / H);
  return {
    x: (ev.clientX - (r.left + (r.width  - W * s) / 2)) / s,
    y: (ev.clientY - (r.top  + (r.height - H * s) / 2)) / s,
  };
}

/** Convert drag deltas to a direction string, or null if below threshold. */
function dirFromDrag(dx, dy) {
  const threshold = layout ? layout.cell * 0.25 : 30;
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null;
  return Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? 'right' : 'left')
    : (dy > 0 ? 'down' : 'up');
}

// -------------------------------------------------------------------
// Level management
// -------------------------------------------------------------------

function newLevel() {
  const params = levelParams(level);
  let attempt = params;
  let tries = 0;
  for (;;) {
    try {
      state = genLevel(attempt);
      break;
    } catch (err) {
      if (tries >= 3) throw err;
      tries++;
      attempt = { ...attempt, seed: attempt.seed + 104729 };
    }
  }
  layout = computeLayout(state, W, H);
  history = [];
  pending = null;
  anim.clear();
  app = 'play';
}

// -------------------------------------------------------------------
// Move execution
// -------------------------------------------------------------------

function commitMove(cell, dir) {
  const res = applyMove(state, cell, dir);

  // Invalid move (state unchanged): play block sound, no state change
  if (res.state === state) {
    audio.block();
    return;
  }

  // Push pre-move snapshot for undo (unlimited — flat states are tiny)
  history.push(cloneState(state));

  // Enqueue animations and play audio per event
  for (const ev of res.events) {
    anim.add(ev, layout);
    if      (ev.type === 'slide') audio.slide();
    else if (ev.type === 'exit')  audio.place();
    else if (ev.type === 'match') audio.match();
    else if (ev.type === 'block') audio.block();
    else if (ev.type === 'won')   audio.win();
  }

  pending = res.state; // commit after tween settles
}

// -------------------------------------------------------------------
// Input
// -------------------------------------------------------------------

let down = null; // { cell, x, y } — active drag origin

canvas.addEventListener('pointerdown', (ev) => {
  audio.resume(); // ungate AudioContext on first touch
  const p = toCanvas(ev);

  if (app === 'menu') {
    // Entire canvas tap starts the game (simple mobile affordance)
    newLevel();
    return;
  }

  if (app === 'won') {
    const btns = uiButtons('won', layout, W, H);
    if (btns.next && inRect(p, btns.next)) {
      level++;
      saveProgress({ level });
      newLevel();
    }
    return;
  }

  if (app === 'lost') {
    const btns = uiButtons('lost', layout, W, H);
    if (btns.retry && inRect(p, btns.retry)) {
      newLevel(); // same level, same seed
    } else if (btns.undo && inRect(p, btns.undo) && history.length > 0) {
      state = history.pop(); // rewind past the blocking move and keep playing
      pending = null;
      anim.clear();
      app = 'play';
    }
    return;
  }

  // app === 'play'
  if (anim.active) return; // ignore input while animation is running

  const btns = uiButtons('play', layout, W, H);
  if (btns.undo && inRect(p, btns.undo)) {
    if (history.length > 0) {
      state = history.pop();
      pending = null;
      anim.clear();
    }
    return;
  }
  if (btns.restart && inRect(p, btns.restart)) {
    newLevel(); // same level, same seed
    return;
  }

  // Start a drag on a grid cell that has a good on top
  const hit = layout.hitTest(p.x, p.y);
  if (hit && state.grid[hit.cell] !== EMPTY) {
    down = { cell: hit.cell, x: p.x, y: p.y };
  }
});

canvas.addEventListener('pointerup', (ev) => {
  if (app === 'play' && down && !anim.active) {
    const p = toCanvas(ev);
    const dir = dirFromDrag(p.x - down.x, p.y - down.y);
    if (dir) commitMove(down.cell, dir);
  }
  down = null;
});

// Cancel drag on pointer leave (e.g. finger slides off canvas edge)
canvas.addEventListener('pointercancel', () => { down = null; });

// -------------------------------------------------------------------
// Render loop
// -------------------------------------------------------------------

let last = 0;

function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0);
  last = ts;

  // Advance animations
  if (anim.active) {
    anim.update(dt);
  }
  // Re-evaluate after update so the settle frame commits immediately —
  // avoids a 1-frame window where anim just went inactive but pending is
  // still uncommitted (a pointerup could otherwise act on stale state).
  if (!anim.active && pending) {
    state = pending;
    pending = null;
    anim.clear(); // tweens are settled; the committed state now owns every position
    if (state.status === 'won') {
      app = 'won';
    } else if (state.status === 'lost') {
      app = 'lost';
    }
  }

  render(ctx, state, layout, anim, app, level, down ? down.cell : null);

  if (document.hidden) {
    setTimeout(() => requestAnimationFrame(frame), 200);
  } else {
    requestAnimationFrame(frame);
  }
}

requestAnimationFrame(frame);
