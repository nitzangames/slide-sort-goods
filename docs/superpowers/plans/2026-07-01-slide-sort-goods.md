# Slide Sort: Goods Grid — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cozy spatial sorting puzzle where you swipe top goods across an N×N grid into 4 shared perimeter shelves; 3 identical in a shelf clear; clear the board to win.

**Architecture:** Pure, headless game logic (`logic.js`) + reverse-construction level generator (`generator.js`) + solvability verifier (`solver.js`), all unit-tested with `node --test`. A canvas-2D presentation layer (`render.js` + `art.js` + `animations.js` + `audio.js`) is driven by `main.js`, which translates input into pure-logic calls and plays back the returned event list.

**Tech Stack:** Vanilla JS ES modules, HTML5 Canvas 2D, Web Audio API, `node:test` for unit tests, Puppeteer for visual verification. No build step, no runtime dependencies.

## Global Constraints

- **Platform:** play.nitzan.games (JSGames). Canvas-2D, ES modules, `"type": "module"`. No runtime deps.
- **Slug:** `slide-sort-goods`. **Title:** `Slide Sort: Goods Grid`.
- **Portrait canvas:** `1080×1920` internal resolution; CSS `object-fit: contain`, `touch-action: none`.
- **Test runner:** `node --test tests/*.test.js` (add to `package.json` scripts).
- **Version stamp:** bump `VERSION` constant in `src/gameData.js` **and** `version` in `package.json` on **every commit** (patch increments fine); render the version on-screen.
- **Mobile perf:** cap `devicePixelRatio` usage (≤2), no per-frame allocations in the render/tick loop.
- **Deploy:** only via `GamesPlatform/scripts/deploy-game.sh`, and only on explicit user confirmation — never from inside this plan.
- **Canonical data model (used by every task):**
  - `TYPES` = 6 good types, id `0..5`. A "good" is a type id (integer).
  - Grid cell = a **stack** array of type ids; **top = last element** (`push`/`pop`). `[]` = empty cell.
  - Cell index `i = r*N + c`; `rc(i,N) => {r,c}`; `idx(r,c,N) => r*N+c`.
  - `DIRS` keyed `'up'|'down'|'left'|'right'`, each `{dr,dc,side}` where `side ∈ SIDES`.
  - `SIDES = ['top','right','bottom','left']`; `SHELF_SIZE = 3`.
  - State `S = { N, numTypes, grid, shelves:{top,right,bottom,left}, blocked:{...}, status, level }`.

---

## Task 1: Project scaffold + constants

**Files:**
- Create: `package.json`, `index.html`, `.zipignore`, `meta.json`
- Create: `src/gameData.js`
- Test: `tests/gameData.test.js`

**Interfaces:**
- Produces: `TYPES:string[]`, `DIRS:object`, `SIDES:string[]`, `SHELF_SIZE:number`, `VERSION:string`, `idx(r,c,N):number`, `rc(i,N):{r,c}` — all exported from `src/gameData.js`.

- [ ] **Step 1: Write the failing test**

`tests/gameData.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, DIRS, SIDES, SHELF_SIZE, VERSION, idx, rc } from '../src/gameData.js';

test('constants are well-formed', () => {
  assert.equal(TYPES.length, 6);
  assert.equal(SHELF_SIZE, 3);
  assert.deepEqual(SIDES, ['top', 'right', 'bottom', 'left']);
  for (const k of ['up', 'down', 'left', 'right']) {
    assert.ok(SIDES.includes(DIRS[k].side));
    assert.equal(typeof DIRS[k].dr, 'number');
  }
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

test('idx/rc round-trip', () => {
  const N = 5;
  assert.equal(idx(2, 3, N), 13);
  assert.deepEqual(rc(13, N), { r: 2, c: 3 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/gameData.test.js`
Expected: FAIL — cannot find module `../src/gameData.js`.

- [ ] **Step 3: Write minimal implementation**

`src/gameData.js`:
```js
export const VERSION = '0.1.0';

// type id = index. Order is stable; render layer maps id -> sprite/color.
export const TYPES = ['cola', 'pink', 'juice', 'cheese', 'green', 'grape'];

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const SHELF_SIZE = 3;

export const DIRS = {
  up:    { dr: -1, dc: 0, side: 'top' },
  down:  { dr: 1,  dc: 0, side: 'bottom' },
  left:  { dr: 0,  dc: -1, side: 'left' },
  right: { dr: 0,  dc: 1,  side: 'right' },
};

export const idx = (r, c, N) => r * N + c;
export const rc = (i, N) => ({ r: Math.floor(i / N), c: i % N });
```

- [ ] **Step 4: Create scaffold files**

`package.json`:
```json
{
  "name": "slide-sort-goods",
  "version": "0.1.0",
  "type": "module",
  "private": true,
  "scripts": {
    "test": "node --test tests/*.test.js"
  }
}
```

`meta.json`:
```json
{
  "slug": "slide-sort-goods",
  "title": "Slide Sort: Goods Grid",
  "description": "Swipe goods across the grid into the shelves. Line up 3 of a kind to clear them and tidy the whole board. Calm, clever sliding puzzles.",
  "tags": ["puzzle", "logic", "relaxing"],
  "author": "Nitzan",
  "thumbnail": "thumbnail.png"
}
```

`.zipignore`:
```
.git/*
docs/*
tests/*
scripts/*
node_modules/*
package.json
.zipignore
.gitignore
.superpowers/*
```

`index.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<title>Slide Sort: Goods Grid</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: #dbeaf5;
    display: flex; align-items: center; justify-content: center;
  }
  canvas {
    display: block; max-width: 100%; max-height: 100%;
    object-fit: contain; touch-action: none;
    -webkit-touch-callout: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
</style>
</head>
<body>
<canvas id="game" width="1080" height="1920"></canvas>
<script type="module" src="src/main.js"></script>
</body>
</html>
```

Create a placeholder `src/main.js` so the page loads:
```js
// Wired up fully in Task 13.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#dbeaf5';
ctx.fillRect(0, 0, canvas.width, canvas.height);
```

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/gameData.test.js`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: project scaffold + core constants"
```

---

## Task 2: Game state + stack/grid helpers

**Files:**
- Create: `src/logic.js`
- Test: `tests/logic.test.js`

**Interfaces:**
- Consumes: `idx`, `rc` from `gameData.js`.
- Produces (from `logic.js`):
  - `createState({N, numTypes, level}) : S`
  - `topOf(S, i) : number` — top type id at cell `i`, or `-1` if empty.
  - `cloneState(S) : S` — deep, independent copy.
  - `gridEmpty(S) : boolean`, `shelvesEmpty(S) : boolean`.

- [ ] **Step 1: Write the failing test**

`tests/logic.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, topOf, cloneState, gridEmpty, shelvesEmpty } from '../src/logic.js';

test('createState builds an empty board', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  assert.equal(S.N, 4);
  assert.equal(S.grid.length, 16);
  assert.ok(gridEmpty(S));
  assert.ok(shelvesEmpty(S));
  assert.equal(topOf(S, 0), -1);
  assert.equal(S.status, 'play');
});

test('cloneState is independent', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[0].push(2);
  S.shelves.top.push(1);
  const C = cloneState(S);
  C.grid[0].push(5);
  C.shelves.top.push(5);
  assert.equal(S.grid[0].length, 1);
  assert.equal(S.shelves.top.length, 1);
  assert.equal(topOf(S, 0), 2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/logic.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/logic.js`:
```js
import { SIDES } from './gameData.js';

export function createState({ N, numTypes, level = 1 }) {
  const grid = new Array(N * N);
  for (let i = 0; i < grid.length; i++) grid[i] = [];
  return {
    N, numTypes, level,
    grid,
    shelves: { top: [], right: [], bottom: [], left: [] },
    blocked: { top: false, right: false, bottom: false, left: false },
    status: 'play',
  };
}

export function topOf(S, i) {
  const s = S.grid[i];
  return s.length ? s[s.length - 1] : -1;
}

export function cloneState(S) {
  return {
    N: S.N, numTypes: S.numTypes, level: S.level, status: S.status,
    grid: S.grid.map((s) => s.slice()),
    shelves: { top: S.shelves.top.slice(), right: S.shelves.right.slice(),
               bottom: S.shelves.bottom.slice(), left: S.shelves.left.slice() },
    blocked: { ...S.blocked },
  };
}

export function gridEmpty(S) {
  return S.grid.every((s) => s.length === 0);
}

export function shelvesEmpty(S) {
  return SIDES.every((side) => S.shelves[side].length === 0);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/logic.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION in src/gameData.js -> '0.1.1' and package.json -> '0.1.1'
git add -A
git commit -m "feat: game state + grid/stack helpers"
```

---

## Task 3: Slide resolution (pure, no shelf effects)

**Files:**
- Modify: `src/logic.js`
- Test: `tests/logic.test.js`

**Interfaces:**
- Consumes: `DIRS`, `idx`, `rc` from `gameData.js`; `topOf`.
- Produces: `resolveSlide(S, i, dirKey) : Descriptor` where Descriptor is one of
  - `{ kind: 'invalid' }`
  - `{ kind: 'move', from:i, to:j }` — top good relocates to empty cell `j`
  - `{ kind: 'exit', from:i, side }` — top good leaves the grid via `side`
  - Cell `i` with an empty stack, or a `dirKey` into a `blocked` side's shelf, yields `invalid`.

- [ ] **Step 1: Write the failing test**

Add to `tests/logic.test.js`:
```js
import { resolveSlide } from '../src/logic.js';
import { idx } from '../src/gameData.js';

function seed(N, cells) { // cells: {i:[stack]} -> state
  const S = createState({ N, numTypes: 6, level: 1 });
  for (const k of Object.keys(cells)) S.grid[+k] = cells[k].slice();
  return S;
}

test('slide with clear path exits via the edge', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0] });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'up'),   { kind: 'exit', from: idx(1,1,4), side: 'top' });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'left'), { kind: 'exit', from: idx(1,1,4), side: 'left' });
});

test('slide stops before a blocking stack', () => {
  const S = seed(4, { [idx(1, 0, 4)]: [0], [idx(1, 3, 4)]: [1] });
  // moving right from col0: stops at col2 (last empty before col3 block)
  assert.deepEqual(resolveSlide(S, idx(1, 0, 4), 'right'), { kind: 'move', from: idx(1,0,4), to: idx(1,2,4) });
});

test('adjacent block = invalid (no room)', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0], [idx(1, 2, 4)]: [1] });
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'right'), { kind: 'invalid' });
});

test('empty cell and blocked shelf are invalid', () => {
  const S = seed(4, { [idx(1, 1, 4)]: [0] });
  assert.deepEqual(resolveSlide(S, idx(0, 0, 4), 'up'), { kind: 'invalid' }); // empty source
  S.blocked.top = true;
  assert.deepEqual(resolveSlide(S, idx(1, 1, 4), 'up'), { kind: 'invalid' }); // exit into blocked shelf
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/logic.test.js`
Expected: FAIL — `resolveSlide` not exported.

- [ ] **Step 3: Write minimal implementation**

Add to `src/logic.js`:
```js
import { DIRS, idx as _idx, rc as _rc } from './gameData.js';

export function resolveSlide(S, i, dirKey) {
  if (topOf(S, i) < 0) return { kind: 'invalid' };
  const { dr, dc, side } = DIRS[dirKey];
  const N = S.N;
  let { r, c } = _rc(i, N);
  let lastEmpty = i;
  r += dr; c += dc;
  while (r >= 0 && r < N && c >= 0 && c < N) {
    const j = _idx(r, c, N);
    if (S.grid[j].length > 0) {
      // hit a stack: land on last empty cell before it (if any)
      return lastEmpty === i ? { kind: 'invalid' } : { kind: 'move', from: i, to: lastEmpty };
    }
    lastEmpty = j;
    r += dr; c += dc;
  }
  // walked off the edge: exit via this side (unless shelf blocked)
  if (S.blocked[side]) return { kind: 'invalid' };
  return { kind: 'exit', from: i, side };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/logic.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.2 (gameData.js + package.json)
git add -A
git commit -m "feat: pure slide resolution (move/exit/invalid)"
```

---

## Task 4: Apply move — shelves, match/block, win/lose

**Files:**
- Modify: `src/logic.js`
- Test: `tests/logic.test.js`

**Interfaces:**
- Consumes: `resolveSlide`, `cloneState`, `gridEmpty`, `shelvesEmpty`, `SIDES`, `SHELF_SIZE`.
- Produces:
  - `applyMove(S, i, dirKey) : { state:S2, events:Event[] }` — returns a **new** state; if the move is invalid, `state === S` (unchanged) and `events = [{type:'invalid'}]`.
  - `checkStatus(S) : 'won'|'lost'|'play'`.
  - Events: `{type:'slide',from,to,good}`, `{type:'exit',from,side,good}`, `{type:'match',side,good}`, `{type:'block',side}`, `{type:'invalid'}`, `{type:'won'}`, `{type:'lost'}`.

- [ ] **Step 1: Write the failing test**

Add to `tests/logic.test.js`:
```js
import { applyMove, checkStatus } from '../src/logic.js';

test('exit appends to shelf; 3 identical clear', () => {
  let S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[idx(1,1,4)] = [0]; S.grid[idx(2,1,4)] = [0]; S.grid[idx(3,1,4)] = [0];
  ({ state: S } = applyMove(S, idx(1,1,4), 'up')); // shelf.top = [0]
  ({ state: S } = applyMove(S, idx(2,1,4), 'up')); // [0,0]
  const res = applyMove(S, idx(3,1,4), 'up');      // [0,0,0] -> match
  S = res.state;
  assert.deepEqual(S.shelves.top, []);
  assert.ok(res.events.some((e) => e.type === 'match' && e.good === 0));
  assert.ok(gridEmpty(S) && shelvesEmpty(S));
  assert.equal(S.status, 'won');
});

test('3 non-matching goods block the shelf', () => {
  let S = createState({ N: 4, numTypes: 3, level: 1 });
  S.grid[idx(1,1,4)] = [0]; S.grid[idx(2,1,4)] = [1]; S.grid[idx(3,1,4)] = [2];
  ({ state: S } = applyMove(S, idx(1,1,4), 'up'));
  ({ state: S } = applyMove(S, idx(2,1,4), 'up'));
  const res = applyMove(S, idx(3,1,4), 'up');
  S = res.state;
  assert.equal(S.blocked.top, true);
  assert.ok(res.events.some((e) => e.type === 'block' && e.side === 'top'));
  // further exit via top now invalid
  S.grid[idx(0,0,4)] = [0];
  assert.deepEqual(applyMove(S, idx(0,0,4), 'up').events, [{ type: 'invalid' }]);
});

test('invalid move leaves state unchanged', () => {
  const S = createState({ N: 4, numTypes: 3, level: 1 });
  const res = applyMove(S, 0, 'up'); // empty source
  assert.equal(res.state, S);
  assert.deepEqual(res.events, [{ type: 'invalid' }]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/logic.test.js`
Expected: FAIL — `applyMove` not exported.

- [ ] **Step 3: Write minimal implementation**

Add to `src/logic.js` (uses `SHELF_SIZE`; add it to the existing `gameData` import):
```js
import { SHELF_SIZE } from './gameData.js';

export function checkStatus(S) {
  if (gridEmpty(S) && shelvesEmpty(S)) return 'won';
  if (!gridEmpty(S) && SIDES.every((s) => S.blocked[s])) return 'lost';
  return 'play';
}

export function applyMove(S, i, dirKey) {
  const d = resolveSlide(S, i, dirKey);
  if (d.kind === 'invalid') return { state: S, events: [{ type: 'invalid' }] };

  const S2 = cloneState(S);
  const good = S2.grid[i].pop(); // remove top from source
  const events = [];

  if (d.kind === 'move') {
    S2.grid[d.to].push(good);
    events.push({ type: 'slide', from: i, to: d.to, good });
  } else { // exit
    const side = d.side;
    events.push({ type: 'exit', from: i, side, good });
    const shelf = S2.shelves[side];
    shelf.push(good);
    if (shelf.length === SHELF_SIZE) {
      if (shelf.every((g) => g === shelf[0])) {
        S2.shelves[side] = [];
        events.push({ type: 'match', side, good });
      } else {
        S2.blocked[side] = true;
        events.push({ type: 'block', side });
      }
    }
  }

  S2.status = checkStatus(S2);
  if (S2.status === 'won') events.push({ type: 'won' });
  else if (S2.status === 'lost') events.push({ type: 'lost' });
  return { state: S2, events };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/logic.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.3
git add -A
git commit -m "feat: applyMove with shelf match/block + win/lose"
```

---

## Task 5: Legal moves + canonical hash

**Files:**
- Modify: `src/logic.js`
- Test: `tests/logic.test.js`

**Interfaces:**
- Consumes: `resolveSlide`, `topOf`, `DIRS`.
- Produces:
  - `legalMoves(S) : Array<{i:number, dir:string}>` — every top-good slide whose `resolveSlide` is not `invalid`.
  - `hashState(S) : string` — stable string key for a state (grid stacks + shelves + blocked), for solver/visited sets.

- [ ] **Step 1: Write the failing test**

Add to `tests/logic.test.js`:
```js
import { legalMoves, hashState } from '../src/logic.js';

test('legalMoves lists only playable slides', () => {
  const S = createState({ N: 3, numTypes: 3, level: 1 });
  S.grid[idx(1,1,3)] = [0]; // center of 3x3, all 4 dirs clear to edge
  const moves = legalMoves(S);
  assert.equal(moves.length, 4);
  assert.deepEqual(new Set(moves.map((m) => m.dir)), new Set(['up','down','left','right']));
});

test('hashState is stable and distinguishes states', () => {
  const A = createState({ N: 3, numTypes: 3, level: 1 });
  const B = createState({ N: 3, numTypes: 3, level: 1 });
  assert.equal(hashState(A), hashState(B));
  B.grid[0] = [2];
  assert.notEqual(hashState(A), hashState(B));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/logic.test.js`
Expected: FAIL — `legalMoves` not exported.

- [ ] **Step 3: Write minimal implementation**

Add to `src/logic.js`:
```js
export function legalMoves(S) {
  const out = [];
  for (let i = 0; i < S.grid.length; i++) {
    if (S.grid[i].length === 0) continue;
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (resolveSlide(S, i, dir).kind !== 'invalid') out.push({ i, dir });
    }
  }
  return out;
}

export function hashState(S) {
  const g = S.grid.map((s) => s.join('.')).join('|');
  const sh = SIDES.map((side) => S.shelves[side].join('.')).join('|');
  const bl = SIDES.map((side) => (S.blocked[side] ? '1' : '0')).join('');
  return `${g}#${sh}#${bl}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/logic.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.4
git add -A
git commit -m "feat: legalMoves + canonical state hash"
```

---

## Task 6: Solver (solvability verifier)

**Files:**
- Create: `src/solver.js`
- Test: `tests/solver.test.js`

**Interfaces:**
- Consumes: `applyMove`, `legalMoves`, `hashState`, `checkStatus`, `cloneState` from `logic.js`.
- Produces: `solve(S, { budget=200000 } = {}) : Array<{i,dir}> | null` — a winning move sequence, or `null` if none found within `budget` expanded nodes.

Design: iterative DFS with an explicit stack and a `visited` set keyed by `hashState`. Move ordering prefers exits that complete a match, then other exits, then grid moves — this reaches a win quickly on solvable boards.

- [ ] **Step 1: Write the failing test**

`tests/solver.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, applyMove } from '../src/logic.js';
import { idx } from '../src/gameData.js';
import { solve } from '../src/solver.js';

test('solves a trivial 3-of-a-kind board', () => {
  const S = createState({ N: 3, numTypes: 1, level: 1 });
  S.grid[idx(0,0,3)] = [0]; S.grid[idx(1,1,3)] = [0]; S.grid[idx(2,2,3)] = [0];
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  // replay solution -> board won
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});

test('returns null for an unsolvable board', () => {
  // two goods of a type that can never form a triple -> unsolvable
  const S = createState({ N: 3, numTypes: 2, level: 1 });
  S.grid[idx(0,0,3)] = [0]; S.grid[idx(2,2,3)] = [1];
  assert.equal(solve(S, { budget: 20000 }), null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/solver.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/solver.js`:
```js
import { applyMove, legalMoves, hashState } from './logic.js';

// Order moves so match-completing exits are tried first.
function orderMoves(S, moves) {
  const score = (m) => {
    const { events } = applyMove(S, m.i, m.dir);
    if (events.some((e) => e.type === 'match')) return 0;
    if (events.some((e) => e.type === 'block')) return 3; // avoid blocking
    if (events.some((e) => e.type === 'exit')) return 1;
    return 2; // grid move
  };
  return moves.map((m) => ({ m, s: score(m) })).sort((a, b) => a.s - b.s).map((x) => x.m);
}

export function solve(S, { budget = 200000 } = {}) {
  const visited = new Set([hashState(S)]);
  const stack = [{ state: S, path: [] }];
  let expanded = 0;
  while (stack.length) {
    const { state, path } = stack.pop();
    if (state.status === 'won') return path;
    if (state.status === 'lost') continue;
    if (++expanded > budget) return null;
    const moves = orderMoves(state, legalMoves(state));
    // push in reverse so best-scored move is popped first (DFS)
    for (let k = moves.length - 1; k >= 0; k--) {
      const { state: ns } = applyMove(state, moves[k].i, moves[k].dir);
      const h = hashState(ns);
      if (visited.has(h)) continue;
      visited.add(h);
      stack.push({ state: ns, path: [...path, moves[k]] });
    }
  }
  return null;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/solver.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.5
git add -A
git commit -m "feat: DFS solvability verifier"
```

---

## Task 7: Level generator (reverse construction) + difficulty ramp

**Files:**
- Create: `src/generator.js`
- Modify: `src/gameData.js` (add `levelParams`, `mulberry32`)
- Test: `tests/generator.test.js`

**Interfaces:**
- Consumes: `createState`, `applyMove`, `resolveSlide`, `topOf` from `logic.js`; `solve` from `solver.js`; `DIRS`, `SIDES`, `idx`, `rc` from `gameData.js`.
- Produces:
  - `mulberry32(seed) : () => number` (in `gameData.js`) — deterministic RNG in `[0,1)`.
  - `levelParams(level) : { N, numTypes, numTriples, maxDepth, seed }` (in `gameData.js`).
  - `genLevel(params) : S` (in `generator.js`) — a **solvable** state (verified via `solve`), or throws after exhausting retries.

**Reverse construction (why it's solvable):** start from the empty board and apply inverses of forward moves. Each good is placed by a **reverse-exit**: pick an edge with a clear lane and slide a good inward from that edge to a resting cell (optionally stacking on an existing cell to create buried FIFO depth). Goods are placed in **triples** that share one edge (the shelf they will match in), so total per-type counts are multiples of 3. The forward move sequence (reverse of the placement order) is a valid solution. `solve()` gates every generated level as a safety net.

- [ ] **Step 1: Write the failing test**

`tests/generator.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genLevel } from '../src/generator.js';
import { levelParams } from '../src/gameData.js';
import { solve } from '../src/solver.js';
import { gridEmpty } from '../src/logic.js';

test('generated levels are non-empty and solvable across difficulties', () => {
  for (let level = 1; level <= 12; level++) {
    const S = genLevel(levelParams(level));
    assert.equal(gridEmpty(S), false, `level ${level} should have goods`);
    // per-type counts are multiples of 3
    const counts = {};
    for (const stack of S.grid) for (const g of stack) counts[g] = (counts[g] || 0) + 1;
    for (const g of Object.keys(counts)) assert.equal(counts[g] % 3, 0, `type ${g} count multiple of 3`);
    assert.ok(solve(S) !== null, `level ${level} must be solvable`);
  }
});

test('same seed => identical level', () => {
  const p = levelParams(5);
  assert.deepEqual(genLevel(p).grid.map((s) => s.slice()),
                   genLevel(p).grid.map((s) => s.slice()));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/generator.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Add RNG + ramp to `src/gameData.js`**

```js
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Difficulty ramp. Grid 4->6, types 3->6, depth 1->3, more triples over time.
export function levelParams(level) {
  const N = Math.min(6, 4 + Math.floor((level - 1) / 6));
  const numTypes = Math.min(TYPES.length, 3 + Math.floor((level - 1) / 4));
  const maxDepth = Math.min(3, 1 + Math.floor((level - 1) / 5));
  const numTriples = Math.min(Math.floor((N * N) / 3), 3 + Math.floor((level - 1) / 2));
  return { level, N, numTypes, numTriples, maxDepth, seed: 1000 + level };
}
```

- [ ] **Step 4: Write `src/generator.js`**

```js
import { createState, topOf } from './logic.js';
import { solve } from './solver.js';
import { DIRS, SIDES, idx, rc, mulberry32 } from './gameData.js';

// From resting cell `i`, is the straight path to `side`'s edge clear (exclusive of i)?
function laneClearToEdge(S, i, dirKey) {
  const { dr, dc } = DIRS[dirKey];
  let { r, c } = rc(i, S.N);
  r += dr; c += dc;
  while (r >= 0 && r < S.N && c >= 0 && c < S.N) {
    if (S.grid[idx(r, c, S.N)].length > 0) return false;
    r += dr; c += dc;
  }
  return true;
}

const DIR_FOR_SIDE = { top: 'up', bottom: 'down', left: 'left', right: 'right' };

// Place one good of `type` heading to `side`: pick a cell whose lane to that edge is clear.
// mode: 'new' (empty cell) or 'stack' (on top of an existing stack, up to maxDepth).
function placeReverseExit(S, type, side, rng, maxDepth) {
  const dirKey = DIR_FOR_SIDE[side];
  const news = [], stacks = [];
  for (let i = 0; i < S.grid.length; i++) {
    if (!laneClearToEdge(S, i, dirKey)) continue;
    if (S.grid[i].length === 0) news.push(i);
    else if (S.grid[i].length < maxDepth) stacks.push(i);
  }
  // Prefer stacking sometimes to create buried FIFO depth, else new cell.
  const pool = (stacks.length && rng() < 0.4) ? stacks : (news.length ? news : stacks);
  if (!pool.length) return false;
  const i = pool[Math.floor(rng() * pool.length)];
  S.grid[i].push(type);
  return true;
}

export function genLevel(params, maxRetries = 40) {
  const { N, numTypes, numTriples, maxDepth, seed } = params;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const S = createState({ N, numTypes, level: 1 });
    let ok = true;
    for (let t = 0; t < numTriples && ok; t++) {
      const type = Math.floor(rng() * numTypes);
      const side = SIDES[Math.floor(rng() * SIDES.length)];
      for (let k = 0; k < 3; k++) {
        if (!placeReverseExit(S, type, side, rng, maxDepth)) { ok = false; break; }
      }
    }
    if (!ok) continue;
    S.level = params.level ?? 1;
    if (solve(S) !== null) return S;
  }
  throw new Error(`genLevel failed for ${JSON.stringify(params)}`);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/generator.test.js`
Expected: PASS. If a level occasionally fails to solve, the retry loop + solver gate handle it; if `genLevel` throws, widen `maxRetries` or lower `numTriples` in `levelParams`.

- [ ] **Step 6: Commit**

```bash
# bump VERSION -> 0.1.6
git add -A
git commit -m "feat: reverse-construction generator + difficulty ramp"
```

---

## Task 8: Storage (progress persistence)

**Files:**
- Create: `src/storage.js`
- Test: `tests/storage.test.js`

**Interfaces:**
- Produces:
  - `loadProgress() : { level:number }` — defaults to `{ level: 1 }` when absent/corrupt.
  - `saveProgress({ level }) : void`.
  - Uses `globalThis.localStorage` if present; no-ops safely when absent (tests inject a mock).

- [ ] **Step 1: Write the failing test**

`tests/storage.test.js`:
```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/storage.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/storage.js`:
```js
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/storage.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.7
git add -A
git commit -m "feat: progress persistence"
```

---

## Task 9: Good art sprites (pseudo-3D)

**Files:**
- Create: `src/art.js`
- Test: `tests/art.test.js`

**Interfaces:**
- Produces:
  - `PALETTE : { bg, grid, gridLine, shelf, shelfSlot, text }` — soft pastel colors.
  - `GOOD_COLORS : Array<{ base, light, dark }>` indexed by type id (length 6).
  - `drawGood(ctx, type, x, y, size)` — draws a single good centered in an `x,y,size` box. Pure canvas calls; no globals.
  - Each `drawGood` branch renders a recognizable pseudo-3D shape (can, bottle, box, wedge) with gradient + soft shadow.

- [ ] **Step 1: Write the failing test (mock ctx records calls)**

`tests/art.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawGood, GOOD_COLORS, PALETTE } from '../src/art.js';

function mockCtx() {
  const calls = [];
  const rec = (name) => (...a) => calls.push([name, ...a]);
  return {
    calls, save: rec('save'), restore: rec('restore'), beginPath: rec('beginPath'),
    moveTo: rec('moveTo'), lineTo: rec('lineTo'), arc: rec('arc'), rect: rec('rect'),
    roundRect: rec('roundRect'), fill: rec('fill'), stroke: rec('stroke'),
    closePath: rec('closePath'), translate: rec('translate'), fillRect: rec('fillRect'),
    createLinearGradient: () => ({ addColorStop() {} }),
    ellipse: rec('ellipse'), quadraticCurveTo: rec('quadraticCurveTo'),
    set fillStyle(v) {}, get fillStyle() { return '#000'; },
    set strokeStyle(v) {}, set lineWidth(v) {}, set shadowColor(v) {},
    set shadowBlur(v) {}, set globalAlpha(v) {},
  };
}

test('palette + colors are complete', () => {
  assert.equal(GOOD_COLORS.length, 6);
  for (const c of GOOD_COLORS) assert.ok(c.base && c.light && c.dark);
  assert.ok(PALETTE.bg && PALETTE.grid);
});

test('drawGood issues draw calls for every type without throwing', () => {
  for (let t = 0; t < 6; t++) {
    const ctx = mockCtx();
    drawGood(ctx, t, 0, 0, 100);
    assert.ok(ctx.calls.length > 0, `type ${t} drew nothing`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/art.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/art.js` — implement `PALETTE`, `GOOD_COLORS` (6 entries mapped to the reference palette: cola=red, pink=pink, juice=amber, cheese=yellow, green=green bottle, grape=purple), and `drawGood(ctx,type,x,y,size)` that switches on type to draw a can / bottle / box / wedge using `roundRect`, `ellipse`, and a vertical `createLinearGradient(base→light→dark)` plus a soft `shadowColor/shadowBlur` drop shadow. Keep each shape a small pure helper (`drawCan`, `drawBottle`, `drawBox`, `drawWedge`). Full reference implementation:

```js
export const PALETTE = {
  bg: '#dbeaf5', grid: '#f4f9fd', gridLine: '#c3d9ea',
  shelf: '#b8c4cf', shelfSlot: '#d7dee6', text: '#3a4a5a',
};

export const GOOD_COLORS = [
  { base: '#e0413a', light: '#ff7a6e', dark: '#a5231f' }, // cola
  { base: '#f08bb0', light: '#ffc2d9', dark: '#c25a80' }, // pink
  { base: '#f0a838', light: '#ffd17a', dark: '#c07d16' }, // juice
  { base: '#f4d23c', light: '#fff08a', dark: '#c9a613' }, // cheese
  { base: '#5bb85b', light: '#93e093', dark: '#357a35' }, // green
  { base: '#8e6fd0', light: '#c0a8f0', dark: '#5e4498' }, // grape
];

function grad(ctx, x, y, size, col) {
  const g = ctx.createLinearGradient(x, y, x + size, y);
  g.addColorStop(0, col.dark); g.addColorStop(0.35, col.base);
  g.addColorStop(0.6, col.light); g.addColorStop(1, col.base);
  return g;
}

function shadow(ctx, x, y, size) {
  ctx.save();
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#0a2233';
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size * 0.9, size * 0.34, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.restore();
}

function drawCan(ctx, x, y, size, col) {
  const w = size * 0.44, h = size * 0.66, cx = x + size / 2, top = y + size * 0.17;
  ctx.fillStyle = grad(ctx, cx - w / 2, 0, w, col);
  ctx.beginPath(); ctx.roundRect(cx - w / 2, top, w, h, 8); ctx.fill();
  ctx.fillStyle = col.light; ctx.globalAlpha = 0.5;
  ctx.beginPath(); ctx.ellipse(cx, top, w / 2, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBottle(ctx, x, y, size, col) {
  const w = size * 0.34, cx = x + size / 2, top = y + size * 0.1, h = size * 0.78;
  ctx.fillStyle = grad(ctx, cx - w / 2, 0, w, col);
  ctx.beginPath(); ctx.roundRect(cx - w * 0.18, top, w * 0.36, h * 0.28, 4); ctx.fill(); // neck
  ctx.beginPath(); ctx.roundRect(cx - w / 2, top + h * 0.24, w, h * 0.72, 10); ctx.fill(); // body
}

function drawBox(ctx, x, y, size, col) {
  const w = size * 0.52, h = size * 0.6, bx = x + (size - w) / 2, top = y + size * 0.2;
  ctx.fillStyle = grad(ctx, bx, 0, w, col);
  ctx.beginPath(); ctx.roundRect(bx, top, w, h, 6); ctx.fill();
  ctx.fillStyle = col.light; ctx.globalAlpha = 0.4;
  ctx.beginPath(); ctx.roundRect(bx + w * 0.16, top + h * 0.16, w * 0.3, h * 0.5, 4); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWedge(ctx, x, y, size, col) { // cheese
  const bx = x + size * 0.2, by = y + size * 0.75, w = size * 0.6, hh = size * 0.5;
  ctx.fillStyle = grad(ctx, bx, 0, w, col);
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + w, by);
  ctx.lineTo(bx + w, by - hh * 0.5); ctx.lineTo(bx, by - hh); ctx.closePath(); ctx.fill();
}

export function drawGood(ctx, type, x, y, size) {
  shadow(ctx, x, y, size);
  const col = GOOD_COLORS[type];
  ctx.save();
  ctx.shadowColor = 'rgba(10,34,51,0.25)'; ctx.shadowBlur = size * 0.06;
  if (type === 0 || type === 4) drawCan(ctx, x, y, size, col);
  else if (type === 1 || type === 5) drawBottle(ctx, x, y, size, col);
  else if (type === 3) drawWedge(ctx, x, y, size, col);
  else drawBox(ctx, x, y, size, col);
  ctx.restore();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/art.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.8
git add -A
git commit -m "feat: pseudo-3D good sprites + palette"
```

---

## Task 10: Layout + renderer

**Files:**
- Create: `src/render.js`
- Test: `tests/render.test.js`

**Interfaces:**
- Consumes: `PALETTE`, `GOOD_COLORS`, `drawGood` from `art.js`; `SIDES`, `DIRS`, `idx`, `rc`, `SHELF_SIZE`, `VERSION` from `gameData.js`; `topOf` from `logic.js`.
- Produces:
  - `computeLayout(S, W, H) : Layout` — pure geometry: `{ cell, ox, oy, gridPx, cellRect(i)->{x,y,w,h}, shelfSlotRect(side, slot)->{x,y,w,h}, hitTest(px,py)->{cell}|null }`.
  - `render(ctx, S, layout, anim)` — draws bg, grid, stacks (top good + depth cue), shelves (with contents + 🚫 when blocked), HUD (level, version). `anim` (from Task 11) is optional; when present, moving/exiting goods are drawn at interpolated positions.

- [ ] **Step 1: Write the failing test**

`tests/render.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/logic.js';
import { computeLayout } from '../src/render.js';
import { idx } from '../src/gameData.js';

test('layout centers the grid and hit-tests cells', () => {
  const S = createState({ N: 5, numTypes: 6, level: 3 });
  const L = computeLayout(S, 1080, 1920);
  assert.ok(L.cell > 0 && L.ox >= 0 && L.oy >= 0);
  const r = L.cellRect(idx(2, 2, 5));
  const hit = L.hitTest(r.x + r.w / 2, r.y + r.h / 2);
  assert.equal(hit.cell, idx(2, 2, 5));
  assert.equal(L.hitTest(-50, -50), null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/render.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/render.js` — implement `computeLayout` (grid square sized to fit width with margins for shelves; shelves are 3-slot trays centered on each side; `hitTest` maps pixel → cell or null) and `render` (bg fill, rounded grid + gridlines, each non-empty cell draws `drawGood(topOf)` plus a small depth badge when `stack.length > 1`, each shelf draws its slot outlines + contained goods + a 🚫 glyph when `S.blocked[side]`, and a HUD with `LEVEL n` top-center and `v{VERSION}` bottom-corner). `render` must early-skip a cell/good that `anim` marks as "in flight" and instead draw it at the tweened position. Keep all sizes derived from `layout.cell`. The `computeLayout` geometry (must satisfy the test):

```js
import { idx, rc, SIDES, VERSION } from './gameData.js';
import { PALETTE } from './art.js';

export function computeLayout(S, W, H) {
  const N = S.N;
  const margin = W * 0.14;                 // room for side shelves
  const gridPx = W - margin * 2;
  const cell = Math.floor(gridPx / N);
  const ox = Math.floor((W - cell * N) / 2);
  const oy = Math.floor(H * 0.28);
  const cellRect = (i) => { const { r, c } = rc(i, N);
    return { x: ox + c * cell, y: oy + r * cell, w: cell, h: cell }; };
  const hitTest = (px, py) => {
    const c = Math.floor((px - ox) / cell), r = Math.floor((py - oy) / cell);
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    return { cell: idx(r, c, N) };
  };
  const slot = cell * 0.9;
  const shelfSlotRect = (side, k) => {
    const span = slot * 3, mid = ox + (cell * N) / 2;
    if (side === 'top' || side === 'bottom') {
      const x = mid - span / 2 + k * slot;
      const y = side === 'top' ? oy - slot * 1.3 : oy + cell * N + slot * 0.3;
      return { x, y, w: slot, h: slot };
    }
    const cy = oy + (cell * N) / 2, y = cy - span / 2 + k * slot;
    const x = side === 'left' ? ox - slot * 1.3 : ox + cell * N + slot * 0.3;
    return { x, y, w: slot, h: slot };
  };
  return { cell, ox, oy, gridPx: cell * N, cellRect, hitTest, shelfSlotRect };
}
```

Then implement `render(ctx, S, layout, anim)` using `drawGood` and the palette per the description above.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/render.test.js`
Expected: PASS.

- [ ] **Step 5: Visual check (Puppeteer)**

Create `scripts/shot.js` (headless screenshot helper, viewport 540×960 @2x, loads `http://localhost:PORT`, writes `/tmp/ssg.png`). Temporarily have `main.js` render a generated level. Serve with `python3 -m http.server 8099` and confirm the grid, goods, shelves, and HUD look right and don't overlap. (Full input wiring is Task 13.)

- [ ] **Step 6: Commit**

```bash
# bump VERSION -> 0.1.9
git add -A
git commit -m "feat: layout geometry + board renderer"
```

---

## Task 11: Animations (tweens)

**Files:**
- Create: `src/animations.js`
- Test: `tests/animations.test.js`

**Interfaces:**
- Produces:
  - `easeOutCubic(t) : number`.
  - `createAnim() : Anim` — `{ active:boolean, items:[], add(event, layout), update(dt), progressFor(cellOrGood) }`.
  - `Anim.add(event, layout)` builds a tween from a `slide`/`exit` event (start cell rect → target cell rect or shelf slot). `update(dt)` advances all tweens; `active` is false when all complete.

- [ ] **Step 1: Write the failing test**

`tests/animations.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easeOutCubic, createAnim } from '../src/animations.js';

test('easeOutCubic endpoints', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.ok(Math.abs(easeOutCubic(1) - 1) < 1e-9);
});

test('anim completes after its duration', () => {
  const a = createAnim();
  a.add({ type: 'slide', from: 0, to: 5, good: 1 },
        { cellRect: () => ({ x: 0, y: 0, w: 10, h: 10 }) });
  assert.equal(a.active, true);
  for (let i = 0; i < 60; i++) a.update(1 / 60);
  assert.equal(a.active, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/animations.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/animations.js`:
```js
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
      items.push({ good: event.good, a, b, t: 0, dur: DUR });
    },
    update(dt) { for (const it of items) it.t = Math.min(it.dur, it.t + dt); },
    progressFor() { /* consumed by render to place in-flight goods */ },
    clear() { items.length = 0; },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/animations.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.10
git add -A
git commit -m "feat: slide/exit tween animations"
```

---

## Task 12: Audio (Web Audio synth)

**Files:**
- Create: `src/audio.js`
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces:
  - `createAudio() : Audio` — `{ resume(), slide(), place(), match(), block(), win() }`.
  - Lazily constructs an `AudioContext`; every method is a safe no-op when Web Audio is unavailable (Node tests).

- [ ] **Step 1: Write the failing test**

`tests/audio.test.js`:
```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/audio.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/audio.js`:
```js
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/audio.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
# bump VERSION -> 0.1.11
git add -A
git commit -m "feat: synthesized audio"
```

---

## Task 13: Main loop — input, state machine, UI wiring

**Files:**
- Rewrite: `src/main.js`
- Test: manual + Puppeteer (`scripts/shot.js`)

**Interfaces:**
- Consumes: everything — `createState` is replaced by `genLevel(levelParams(level))`; `applyMove`, `legalMoves` from `logic`; `computeLayout`, `render` from `render`; `createAnim` from `animations`; `createAudio` from `audio`; `loadProgress`/`saveProgress` from `storage`.
- Behavior:
  - App states: `menu` → `play` → `won`/`lost`. Start on `menu` (Play button); load level from progress.
  - **Input:** pointer-down on a cell with a top good records origin; pointer-up computes dominant axis/direction of the drag (threshold ~ `cell*0.25`); calls `applyMove`. On a valid result, enqueue events into `anim`, play audio per event, and after the tween settles commit the returned `state`. Invalid → nudge + no state change. Ignore input while `anim.active`.
  - **Buttons:** Undo (pop a pushed pre-move snapshot), Restart (regenerate same level via same seed), and on win: Next (advance `level`, `saveProgress`). Draw buttons in `render` HUD; hit-test in `main`.
  - **Loop:** `requestAnimationFrame`; `anim.update(dt)`; `render(ctx, state, layout, anim)`. Pause rAF when `document.hidden`; `audio.resume()` on first pointer.
  - Maintain `history: S[]` for undo (push `cloneState(state)` before each committed move; cap length ~50).

- [ ] **Step 1: Implement `src/main.js`**

Wire the modules per the behavior above. Key structure (abridged; fill in button rects to match `render`):
```js
import { VERSION, levelParams, DIRS } from './gameData.js';
import { applyMove, cloneState } from './logic.js';
import { genLevel } from './generator.js';
import { computeLayout, render } from './render.js';
import { createAnim } from './animations.js';
import { createAudio } from './audio.js';
import { loadProgress, saveProgress } from './storage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const audio = createAudio();
const anim = createAnim();

let app = 'menu';
let level = loadProgress().level;
let state = null, layout = null, history = [], pending = null;

function newLevel() {
  state = genLevel(levelParams(level));
  layout = computeLayout(state, W, H);
  history = []; anim.clear(); app = 'play';
}

function dirFromDrag(dx, dy) {
  if (Math.abs(dx) < layout.cell * 0.25 && Math.abs(dy) < layout.cell * 0.25) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}

// pointer -> canvas coords (account for object-fit: contain scaling)
function toCanvas(ev) {
  const r = canvas.getBoundingClientRect();
  const s = Math.min(r.width / W, r.height / H);
  return { x: (ev.clientX - (r.left + (r.width - W * s) / 2)) / s,
           y: (ev.clientY - (r.top + (r.height - H * s) / 2)) / s };
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { audio.resume();
  const p = toCanvas(e);
  if (app === 'menu') { newLevel(); return; }
  if (app === 'play' && !anim.active) { const h = layout.hitTest(p.x, p.y);
    if (h && state.grid[h.cell].length) down = { cell: h.cell, x: p.x, y: p.y }; }
  // TODO: handle Undo/Restart/Next button rects here
});
canvas.addEventListener('pointerup', (e) => {
  if (app === 'play' && down && !anim.active) {
    const p = toCanvas(e); const dir = dirFromDrag(p.x - down.x, p.y - down.y);
    if (dir) commitMove(down.cell, dir);
  }
  down = null;
});

function commitMove(cell, dir) {
  const res = applyMove(state, cell, dir);
  if (res.state === state) { audio.block(); return; } // invalid
  history.push(cloneState(state)); if (history.length > 50) history.shift();
  for (const ev of res.events) { anim.add(ev, layout);
    if (ev.type === 'exit') audio.place();
    else if (ev.type === 'slide') audio.slide();
    else if (ev.type === 'match') audio.match();
    else if (ev.type === 'block') audio.block();
    else if (ev.type === 'won') audio.win();
  }
  pending = res.state; // commit after anim settles
}

let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  if (anim.active) anim.update(dt);
  else if (pending) { state = pending; pending = null;
    if (state.status === 'won') { app = 'won'; }
    else if (state.status === 'lost') { app = 'lost'; } }
  render(ctx, state, layout, anim, app, level);
  if (!document.hidden) requestAnimationFrame(frame);
  else setTimeout(() => requestAnimationFrame(frame), 200);
}
requestAnimationFrame(frame);
```
Add Undo/Restart/Next handling in `pointerdown` against the button rects drawn by `render`, and advance `level` + `saveProgress({level})` on Next. `render` must accept `(ctx, state, layout, anim, app, level)` and draw menu/win/lost overlays — extend it accordingly.

- [ ] **Step 2: Verify the full test suite still passes**

Run: `npm test`
Expected: PASS (all prior unit tests unaffected).

- [ ] **Step 3: Visual/interaction check (Puppeteer)**

Serve (`python3 -m http.server 8099`) and use `scripts/shot.js` to screenshot menu, mid-play, a match clear, and the win overlay (drive pointer events via `page.mouse`). Confirm: goods render pseudo-3D, sliding animates, matches clear, undo/restart/next work, no overlaps, version stamp visible.

- [ ] **Step 4: Commit**

```bash
# bump VERSION -> 0.2.0
git add -A
git commit -m "feat: main loop, input, UI wiring — playable game"
```

---

## Task 14: Full-suite gate + generator property test

**Files:**
- Modify: `tests/generator.test.js`
- Test: whole suite

**Interfaces:** none new — hardening.

- [ ] **Step 1: Add a broader property test**

Append to `tests/generator.test.js`:
```js
test('50 seeded levels across the ramp are all solvable', () => {
  for (let level = 1; level <= 50; level++) {
    const S = genLevel(levelParams(level));
    assert.ok(solve(S, { budget: 400000 }) !== null, `level ${level} unsolvable`);
  }
});
```

- [ ] **Step 2: Run the full suite**

Run: `npm test`
Expected: PASS. If any level throws/times out, tune `levelParams` (reduce `numTriples`/`maxDepth` at that band) or raise `genLevel` retries, then re-run.

- [ ] **Step 3: Commit**

```bash
# bump VERSION -> 0.2.1
git add -A
git commit -m "test: 50-level solvability property gate"
```

---

## Task 15: Thumbnail, polish, final verification

**Files:**
- Create: `thumbnail.png`, `scripts/thumb.js`
- Modify: `src/render.js` (menu/win overlays polish), `meta.json` if needed

**Interfaces:** none new.

- [ ] **Step 1: Generate the thumbnail from real rendered art**

Create `scripts/thumb.js`: render a representative board (real `drawGood` output, a couple of goods mid-slide, a filled shelf) to a 512×512 (or platform-standard) PNG using the actual renderer via Puppeteer — **not** a CSS/SVG mockup (per platform rule). Save as `thumbnail.png`.

- [ ] **Step 2: Final Puppeteer pass at 540×960 @2x**

Screenshot menu, play, win, lost. Confirm layout, readability, no overlapping UI, version stamp, and that a full level can be played to a win.

- [ ] **Step 3: Run the full suite once more**

Run: `npm test`
Expected: PASS (all tests).

- [ ] **Step 4: Commit**

```bash
# bump VERSION -> 0.2.2
git add -A
git commit -m "feat: thumbnail + final polish"
```

- [ ] **Step 5: Deploy (ONLY on explicit user confirmation)**

Do not run this from inside plan execution. When the user confirms:
```bash
cd /Users/nitzanwilnai/Programming/Claude/GamesPlatform
./scripts/deploy-game.sh /Users/nitzanwilnai/Programming/Claude/JSGames/SlideSortGoods
```

---

## Self-Review Notes (spec coverage)

- **Rules** (grid/stack/FIFO, slide move/exit/invalid, shelves match/block, win/lose) → Tasks 2–5.
- **Solvable procedural generation** (reverse construction + solver gate + property test) → Tasks 6, 7, 14.
- **Difficulty ramp** → Task 7 (`levelParams`).
- **Match-reference pseudo-3D art** → Task 9; **layout/render** → Task 10.
- **Cozy UX** (unlimited undo, restart, no timer) → Task 13.
- **Audio** → Task 12. **Persistence** → Task 8. **Menus/overlays** → Tasks 10/13.
- **Platform** (meta.json, index.html, .zipignore, version stamp, deploy) → Tasks 1, 15.
- **Testing** (unit + property + Puppeteer visual) → throughout; gate in Task 14.
