# Lane-Aligned Storage Boxes Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the shared-side-shelf gameplay with lane-aligned 3-slot storage boxes: one good per cell, goods slide and stop at walls, and a good can only exit into a box aligned with its exact row/column.

**Architecture:** Pure-logic core (`logic.js`) with a new flat-grid state model (`grid[i]` = type id or `-1`, `boxes[]` = `{side, lane, goods, blocked}`), consumed unchanged by the DFS solver, a rewritten reverse-construction generator, and canvas rendering with per-lane tray layout. Spec: `docs/superpowers/specs/2026-07-01-slide-sort-goods-design.md`.

**Tech Stack:** Vanilla ES modules, canvas-2D, `node --test` + `assert/strict`, zero npm dependencies.

## Global Constraints

- ES modules, no external dependencies; tests run with `node --test tests/<file>.test.js` (full suite: `npm test`).
- Canvas is 1080×1920 portrait; all layout derives from `W`/`H`, no hardcoded absolute pixel positions except via `computeLayout`.
- Type ids are integers (index into `TYPES`); empty cell is `EMPTY = -1`.
- Box slot indexing: `goods[j]` occupies slot `j`; slot `0` is the DEEPEST slot (farthest from the board), slot `2` is nearest the board.
- Commit after every task with a conventional-commit message ending in:
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`
- **Migration note:** this is a coordinated rewrite. After Tasks 1–5 some *not-yet-migrated* test files fail — each task lists exactly which test files must pass at its end ("Green:") and which are expected red ("Red (expected):"). From Task 6 onward the full suite must be green.

---

### Task 1: Prep commit + new `gameData.js` (ramp with boxes, no stacks)

**Files:**
- Modify: `src/gameData.js`
- Modify: `package.json` (version)
- Test: `tests/gameData.test.js`

**Interfaces:**
- Produces: `BOX_SIZE = 3` (replaces `SHELF_SIZE`); `levelParams(level)` → `{ level, N, numTypes, numBoxes, numTriples, scrambles, seed }`; `VERSION = '0.3.0'`. `TYPES`, `SIDES`, `DIRS`, `idx`, `rc`, `mulberry32` unchanged.

- [ ] **Step 1: Commit the stale old-model working-tree changes**

The working tree has uncommitted tuning for the OLD generator (`src/gameData.js`, `src/generator.js`, `tests/generator.test.js`). Preserve them in history before the rewrite overwrites them:

```bash
git add src/gameData.js src/generator.js tests/generator.test.js
git commit -m "chore: old-model generator tuning (superseded by lane-box redesign)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Rewrite the failing test**

Replace `tests/gameData.test.js` entirely with:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, DIRS, SIDES, BOX_SIZE, VERSION, idx, rc, levelParams } from '../src/gameData.js';

test('constants are well-formed', () => {
  assert.equal(TYPES.length, 6);
  assert.equal(BOX_SIZE, 3);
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

test('levelParams ramps and stays in bounds', () => {
  for (let level = 1; level <= 60; level++) {
    const p = levelParams(level);
    assert.ok(p.N >= 4 && p.N <= 6, `level ${level} N`);
    assert.ok(p.numTypes >= 3 && p.numTypes <= TYPES.length, `level ${level} types`);
    assert.ok(p.numBoxes >= 3 && p.numBoxes <= 5, `level ${level} boxes`);
    assert.ok(p.numTriples >= 2 && p.numTriples * 3 <= p.N * p.N, `level ${level} triples`);
    assert.ok(p.scrambles >= 0, `level ${level} scrambles`);
    assert.equal(typeof p.seed, 'number');
  }
  assert.equal(levelParams(1).N, 4);
  assert.equal(levelParams(60).N, 6);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test tests/gameData.test.js`
Expected: FAIL — `BOX_SIZE` and the new `levelParams` shape don't exist yet.

- [ ] **Step 4: Rewrite `src/gameData.js`**

Replace the file entirely with:

```js
export const VERSION = '0.3.0';

// type id = index. Order is stable; render layer maps id -> sprite/color.
export const TYPES = ['cola', 'pink', 'juice', 'cheese', 'green', 'grape'];

export const SIDES = ['top', 'right', 'bottom', 'left'];
export const BOX_SIZE = 3;

export const DIRS = {
  up:    { dr: -1, dc: 0, side: 'top' },
  down:  { dr: 1,  dc: 0, side: 'bottom' },
  left:  { dr: 0, dc: -1, side: 'left' },
  right: { dr: 0, dc: 1,  side: 'right' },
};

export const idx = (r, c, N) => r * N + c;
export const rc = (i, N) => ({ r: Math.floor(i / N), c: i % N });

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Difficulty ramp. Grid 4->5->6, types 3->6, boxes 3->5, more triples and
// more un-slide scrambling over time. numTriples is bounded by placement
// capacity: at generation time every triple occupies 3 cells of one box's
// lane, so a lane fits floor(N/3) triples and the whole board fits
// numBoxes * floor(N/3); keep 1 headroom so lanes aren't packed to the
// last cell (lane crossings would starve retries). The N>=6 cap of 4 keeps
// 6x6 placement success high (~71% per attempt vs 19% at 5, measured) and
// bounds solver-gate search cost.
export function levelParams(level) {
  const N = Math.min(6, 4 + Math.floor((level - 1) / 8));
  const numTypes = Math.min(TYPES.length, 3 + Math.floor((level - 1) / 4));
  const numBoxes = Math.min(5, 3 + Math.floor((level - 1) / 6));
  const capacity = numBoxes * Math.floor(N / 3) - 1;
  const areaCap = N >= 6 ? 4 : Math.floor((N * N) / 5);
  const numTriples = Math.min(capacity, areaCap, 2 + Math.floor((level - 1) / 3));
  const scrambles = Math.min(12, level - 1);
  return { level, N, numTypes, numBoxes, numTriples, scrambles, seed: 1000 + level };
}
```

Also bump `package.json` `"version"` to `"0.3.0"`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/gameData.test.js`
Expected: PASS (3 tests).

Green: `gameData.test.js`. Red (expected): `logic`, `generator`, `solver`, `render` tests (import `SHELF_SIZE`/old APIs — migrated in Tasks 2–5).

- [ ] **Step 6: Commit**

```bash
git add src/gameData.js package.json tests/gameData.test.js
git commit -m "feat: gameData for lane-box redesign — BOX_SIZE, box/scramble ramp

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: Rewrite `logic.js` — flat grid, lane-aligned box exits

**Files:**
- Modify: `src/logic.js` (full rewrite)
- Test: `tests/logic.test.js` (full rewrite)

**Interfaces:**
- Consumes: `SIDES`, `DIRS`, `idx`, `rc`, `BOX_SIZE` from `gameData.js`.
- Produces (used by solver/generator/render/main):
  - `EMPTY = -1`
  - `createState({N, numTypes, boxes = [], level = 1})` → state `{N, numTypes, level, grid: number[] (N*N, EMPTY or type id), boxes: {side, lane, goods: number[], blocked: boolean}[], status: 'play'}`
  - `cloneState(S)`, `gridEmpty(S)`, `boxesEmpty(S)`
  - `laneOf(i, N, side)` → lane index (column for top/bottom, row for left/right)
  - `findBox(S, side, lane)` → box index or `-1`
  - `resolveSlide(S, i, dirKey)` → `{kind:'invalid'} | {kind:'move', from, to} | {kind:'exit', from, box}`
  - `applyMove(S, i, dirKey)` → `{state, events}`; events: `invalid | slide{from,to,good} | exit{from,box,slot,good} | match{box,good} | block{box} | won | lost`
  - `checkStatus(S)` → `'play' | 'won' | 'lost'` (lost ⇔ any box blocked)
  - `legalMoves(S)` → `{i, dir}[]`, `hashState(S)` → string
  - REMOVED: `topOf`, `shelvesEmpty` (no stacks, no shelves)

- [ ] **Step 1: Write the failing tests**

Replace `tests/logic.test.js` entirely with:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY, createState, cloneState, gridEmpty, boxesEmpty, laneOf, findBox,
  resolveSlide, applyMove, checkStatus, legalMoves, hashState,
} from '../src/logic.js';
import { idx } from '../src/gameData.js';

function seed(N, cells = {}, boxes = []) {
  const S = createState({ N, numTypes: 6, boxes, level: 1 });
  for (const k of Object.keys(cells)) S.grid[+k] = cells[k];
  return S;
}

test('createState builds an empty board with empty boxes', () => {
  const S = createState({ N: 4, numTypes: 3, boxes: [{ side: 'top', lane: 1 }], level: 1 });
  assert.equal(S.grid.length, 16);
  assert.ok(S.grid.every((g) => g === EMPTY));
  assert.ok(gridEmpty(S) && boxesEmpty(S));
  assert.deepEqual(S.boxes, [{ side: 'top', lane: 1, goods: [], blocked: false }]);
  assert.equal(S.status, 'play');
});

test('cloneState is independent', () => {
  const S = seed(4, { 0: 2 }, [{ side: 'left', lane: 0 }]);
  S.boxes[0].goods.push(1);
  const C = cloneState(S);
  C.grid[0] = 5;
  C.boxes[0].goods.push(5);
  C.boxes[0].blocked = true;
  assert.equal(S.grid[0], 2);
  assert.deepEqual(S.boxes[0].goods, [1]);
  assert.equal(S.boxes[0].blocked, false);
});

test('laneOf and findBox', () => {
  assert.equal(laneOf(idx(2, 3, 4), 4, 'top'), 3);    // column for vertical
  assert.equal(laneOf(idx(2, 3, 4), 4, 'right'), 2);  // row for horizontal
  const S = seed(4, {}, [{ side: 'right', lane: 2 }]);
  assert.equal(findBox(S, 'right', 2), 0);
  assert.equal(findBox(S, 'right', 1), -1);
  assert.equal(findBox(S, 'left', 2), -1);
});

test('slide stops at the wall when no box is on the lane', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0 });
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'move', from: idx(2, 1, 4), to: idx(0, 1, 4) });
});

test('slide stops before a blocking good; adjacent block = invalid', () => {
  const S = seed(4, { [idx(1, 0, 4)]: 0, [idx(1, 3, 4)]: 1 });
  assert.deepEqual(resolveSlide(S, idx(1, 0, 4), 'right'),
    { kind: 'move', from: idx(1, 0, 4), to: idx(1, 2, 4) });
  const T = seed(4, { [idx(1, 1, 4)]: 0, [idx(1, 2, 4)]: 1 });
  assert.deepEqual(resolveSlide(T, idx(1, 1, 4), 'right'), { kind: 'invalid' });
});

test('clear path into an aligned box = exit; wrong lane = wall stop', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0, [idx(2, 2, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'exit', from: idx(2, 1, 4), box: 0 });
  // column 2 has no box: wall stop instead
  assert.deepEqual(resolveSlide(S, idx(2, 2, 4), 'up'),
    { kind: 'move', from: idx(2, 2, 4), to: idx(0, 2, 4) });
});

test('blocked box = wall stop; at the edge cell it is invalid', () => {
  const S = seed(4, { [idx(2, 1, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  S.boxes[0].blocked = true;
  assert.deepEqual(resolveSlide(S, idx(2, 1, 4), 'up'),
    { kind: 'move', from: idx(2, 1, 4), to: idx(0, 1, 4) });
  const T = seed(4, { [idx(0, 1, 4)]: 0 }, [{ side: 'top', lane: 1 }]);
  T.boxes[0].blocked = true;
  assert.deepEqual(resolveSlide(T, idx(0, 1, 4), 'up'), { kind: 'invalid' });
});

test('empty source cell is invalid and leaves state unchanged', () => {
  const S = seed(4, {});
  assert.deepEqual(resolveSlide(S, 0, 'up'), { kind: 'invalid' });
  const res = applyMove(S, 0, 'up');
  assert.equal(res.state, S);
  assert.deepEqual(res.events, [{ type: 'invalid' }]);
});

test('exit fills slots in order; 3 identical clear and win', () => {
  let S = seed(4,
    { [idx(1, 1, 4)]: 0, [idx(2, 1, 4)]: 0, [idx(3, 1, 4)]: 0 },
    [{ side: 'top', lane: 1 }]);
  let res = applyMove(S, idx(1, 1, 4), 'up');
  assert.ok(res.events.some((e) => e.type === 'exit' && e.box === 0 && e.slot === 0));
  S = res.state;
  ({ state: S } = applyMove(S, idx(2, 1, 4), 'up'));
  assert.deepEqual(S.boxes[0].goods, [0, 0]);
  res = applyMove(S, idx(3, 1, 4), 'up');
  S = res.state;
  assert.ok(res.events.some((e) => e.type === 'exit' && e.slot === 2));
  assert.ok(res.events.some((e) => e.type === 'match' && e.box === 0 && e.good === 0));
  assert.ok(res.events.some((e) => e.type === 'won'));
  assert.deepEqual(S.boxes[0].goods, []);
  assert.equal(S.status, 'won');
});

test('3 mixed goods block the box and lose immediately', () => {
  let S = seed(4,
    { [idx(1, 1, 4)]: 0, [idx(2, 1, 4)]: 1, [idx(3, 1, 4)]: 2 },
    [{ side: 'top', lane: 1 }]);
  ({ state: S } = applyMove(S, idx(1, 1, 4), 'up'));
  ({ state: S } = applyMove(S, idx(2, 1, 4), 'up'));
  const res = applyMove(S, idx(3, 1, 4), 'up');
  S = res.state;
  assert.equal(S.boxes[0].blocked, true);
  assert.ok(res.events.some((e) => e.type === 'block' && e.box === 0));
  assert.ok(res.events.some((e) => e.type === 'lost'));
  assert.equal(S.status, 'lost');
  assert.equal(checkStatus(S), 'lost');
});

test('legalMoves lists only playable slides', () => {
  const S = seed(3, { [idx(1, 1, 3)]: 0 });
  const moves = legalMoves(S);
  assert.equal(moves.length, 4);
  assert.deepEqual(new Set(moves.map((m) => m.dir)), new Set(['up', 'down', 'left', 'right']));
  // fully fenced-in good has no moves
  const T = seed(3, {
    [idx(1, 1, 3)]: 0,
    [idx(0, 1, 3)]: 1, [idx(2, 1, 3)]: 1, [idx(1, 0, 3)]: 1, [idx(1, 2, 3)]: 1,
  });
  assert.ok(!legalMoves(T).some((m) => m.i === idx(1, 1, 3)));
});

test('hashState distinguishes grid, box goods, and blocked flag', () => {
  const mk = () => seed(3, { 0: 1 }, [{ side: 'top', lane: 0 }]);
  const A = mk(), B = mk();
  assert.equal(hashState(A), hashState(B));
  B.grid[0] = 2;
  assert.notEqual(hashState(A), hashState(B));
  const C = mk();
  C.boxes[0].goods.push(1);
  assert.notEqual(hashState(A), hashState(C));
  const D = mk();
  D.boxes[0].blocked = true;
  assert.notEqual(hashState(A), hashState(D));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/logic.test.js`
Expected: FAIL — `EMPTY`, `boxesEmpty`, `laneOf`, `findBox` not exported.

- [ ] **Step 3: Rewrite `src/logic.js`**

Replace the file entirely with:

```js
import { DIRS, idx as _idx, rc as _rc, BOX_SIZE } from './gameData.js';

export const EMPTY = -1;

// boxes (input): [{ side, lane }] — lane is a column index for top/bottom
// boxes, a row index for left/right boxes.
export function createState({ N, numTypes, boxes = [], level = 1 }) {
  return {
    N, numTypes, level,
    grid: new Array(N * N).fill(EMPTY),
    boxes: boxes.map((b) => ({ side: b.side, lane: b.lane, goods: [], blocked: false })),
    status: 'play',
  };
}

export function cloneState(S) {
  return {
    N: S.N, numTypes: S.numTypes, level: S.level, status: S.status,
    grid: S.grid.slice(),
    boxes: S.boxes.map((b) => ({ side: b.side, lane: b.lane, goods: b.goods.slice(), blocked: b.blocked })),
  };
}

export function gridEmpty(S) {
  return S.grid.every((g) => g === EMPTY);
}

export function boxesEmpty(S) {
  return S.boxes.every((b) => b.goods.length === 0);
}

export function laneOf(i, N, side) {
  const { r, c } = _rc(i, N);
  return (side === 'top' || side === 'bottom') ? c : r;
}

export function findBox(S, side, lane) {
  return S.boxes.findIndex((b) => b.side === side && b.lane === lane);
}

export function resolveSlide(S, i, dirKey) {
  if (S.grid[i] === EMPTY) return { kind: 'invalid' };
  const { dr, dc, side } = DIRS[dirKey];
  const N = S.N;
  let { r, c } = _rc(i, N);
  let last = i;
  r += dr; c += dc;
  let offBoard = true;
  while (r >= 0 && r < N && c >= 0 && c < N) {
    const j = _idx(r, c, N);
    if (S.grid[j] !== EMPTY) { offBoard = false; break; } // blocked: stop at `last`
    last = j;
    r += dr; c += dc;
  }
  if (offBoard) {
    const bi = findBox(S, side, laneOf(i, N, side));
    const box = bi >= 0 ? S.boxes[bi] : null;
    if (box && !box.blocked && box.goods.length < BOX_SIZE) {
      return { kind: 'exit', from: i, box: bi };
    }
  }
  // no usable box there: the good stops on the board (wall or blocker)
  return last === i ? { kind: 'invalid' } : { kind: 'move', from: i, to: last };
}

export function checkStatus(S) {
  if (S.boxes.some((b) => b.blocked)) return 'lost';
  if (gridEmpty(S) && boxesEmpty(S)) return 'won';
  return 'play';
}

export function applyMove(S, i, dirKey) {
  const d = resolveSlide(S, i, dirKey);
  if (d.kind === 'invalid') return { state: S, events: [{ type: 'invalid' }] };

  const S2 = cloneState(S);
  const good = S2.grid[i];
  S2.grid[i] = EMPTY;
  const events = [];

  if (d.kind === 'move') {
    S2.grid[d.to] = good;
    events.push({ type: 'slide', from: i, to: d.to, good });
  } else { // exit into box
    const box = S2.boxes[d.box];
    events.push({ type: 'exit', from: i, box: d.box, slot: box.goods.length, good });
    box.goods.push(good);
    if (box.goods.length === BOX_SIZE) {
      if (box.goods.every((g) => g === box.goods[0])) {
        box.goods = [];
        events.push({ type: 'match', box: d.box, good });
      } else {
        box.blocked = true;
        events.push({ type: 'block', box: d.box });
      }
    }
  }

  S2.status = checkStatus(S2);
  if (S2.status === 'won') events.push({ type: 'won' });
  else if (S2.status === 'lost') events.push({ type: 'lost' });
  return { state: S2, events };
}

export function legalMoves(S) {
  const out = [];
  for (let i = 0; i < S.grid.length; i++) {
    if (S.grid[i] === EMPTY) continue;
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (resolveSlide(S, i, dir).kind !== 'invalid') out.push({ i, dir });
    }
  }
  return out;
}

export function hashState(S) {
  const g = S.grid.join(',');
  const b = S.boxes
    .map((x) => `${x.side}${x.lane}:${x.goods.join('.')}${x.blocked ? '!' : ''}`)
    .join('|');
  return `${g}#${b}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/logic.test.js`
Expected: PASS (12 tests).

Green: `gameData`, `logic`. Red (expected): `generator`, `solver`, `render`, `animations` tests.

- [ ] **Step 5: Commit**

```bash
git add src/logic.js tests/logic.test.js
git commit -m "feat: logic rewrite — flat grid, wall stops, lane-aligned box exits

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: Solver fixtures for the new model (solver source unchanged)

**Files:**
- Modify: `tests/solver.test.js` (full rewrite)
- (No change to `src/solver.js` — it only uses `applyMove`/`legalMoves`/`hashState`/`status` and event types `match`/`block`/`exit`, all preserved.)

**Interfaces:**
- Consumes: Task 2's `createState`/`applyMove` and `solve(S, {budget})` → move array or `null`.
- Produces: confidence that `solve` works on the new model; used as the generator's gate in Task 4.

- [ ] **Step 1: Rewrite the tests**

Replace `tests/solver.test.js` entirely with:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, applyMove } from '../src/logic.js';
import { idx } from '../src/gameData.js';
import { solve } from '../src/solver.js';

test('solves a single-triple board with one lane-aligned box', () => {
  const S = createState({ N: 3, numTypes: 1, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(0, 0, 3)] = 0;
  S.grid[idx(1, 1, 3)] = 0;
  S.grid[idx(2, 2, 3)] = 0;
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});

test('returns null when no triple can ever form', () => {
  const S = createState({ N: 3, numTypes: 2, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(0, 0, 3)] = 0;
  S.grid[idx(2, 2, 3)] = 1;
  assert.equal(solve(S, { budget: 20000 }), null);
});

test('avoids blocking: solves when a wrong-order exit would lose', () => {
  // Column 0 box; two types must be routed in matched triples.
  const S = createState({ N: 4, numTypes: 2, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  S.grid[idx(1, 0, 4)] = 0;
  S.grid[idx(2, 0, 4)] = 1;
  S.grid[idx(3, 0, 4)] = 0;
  S.grid[idx(1, 2, 4)] = 0;
  S.grid[idx(2, 2, 4)] = 1;
  S.grid[idx(3, 2, 4)] = 1;
  const sol = solve(S);
  assert.ok(Array.isArray(sol));
  let cur = S;
  for (const m of sol) ({ state: cur } = applyMove(cur, m.i, m.dir));
  assert.equal(cur.status, 'won');
});
```

- [ ] **Step 2: Run tests to verify they pass**

Run: `node --test tests/solver.test.js`
Expected: PASS (3 tests) with zero solver changes. If the third test times out or fails, the bug is in Task 2's logic, not the solver — fix there.

Green: `gameData`, `logic`, `solver`. Red (expected): `generator`, `render`, `animations`.

- [ ] **Step 3: Commit**

```bash
git add tests/solver.test.js
git commit -m "test: solver fixtures for lane-box model

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: Rewrite `generator.js` — box placement, reverse exits, un-slide scramble

**Files:**
- Modify: `src/generator.js` (full rewrite)
- Test: `tests/generator.test.js` (full rewrite)

**Interfaces:**
- Consumes: `createState`, `EMPTY`, `findBox`, `laneOf` from `logic.js`; `solve` from `solver.js`; `DIRS`, `SIDES`, `idx`, `rc`, `mulberry32` from `gameData.js`.
- Produces: `genLevel(params, maxRetries = 60)` → solvable state, where `params = { level, N, numTypes, numBoxes, numTriples, scrambles, seed }` (Task 1's `levelParams` shape).

- [ ] **Step 1: Write the failing tests**

Replace `tests/generator.test.js` entirely with:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genLevel } from '../src/generator.js';
import { levelParams, SIDES } from '../src/gameData.js';
import { EMPTY } from '../src/logic.js';
import { solve } from '../src/solver.js';

function typeCounts(S) {
  const counts = {};
  for (const g of S.grid) if (g !== EMPTY) counts[g] = (counts[g] || 0) + 1;
  return counts;
}

test('genLevel returns a valid, solvable level', () => {
  const p = levelParams(1);
  const S = genLevel(p);
  assert.equal(S.N, p.N);
  assert.equal(S.boxes.length, p.numBoxes);
  assert.equal(new Set(S.boxes.map((b) => `${b.side}:${b.lane}`)).size, S.boxes.length);
  for (const b of S.boxes) {
    assert.ok(SIDES.includes(b.side));
    assert.ok(b.lane >= 0 && b.lane < S.N);
    assert.deepEqual(b.goods, []);
    assert.equal(b.blocked, false);
  }
  const counts = typeCounts(S);
  assert.ok(Object.keys(counts).length > 0);
  for (const t of Object.keys(counts)) assert.equal(counts[t] % 3, 0);
  assert.ok(solve(S) !== null);
});

test('same seed => identical level', () => {
  const p = levelParams(3);
  const a = genLevel(p), b = genLevel(p);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.boxes, b.boxes);
});

test('40 seeded levels across the ramp are all solvable', () => {
  for (let level = 1; level <= 40; level++) {
    const S = genLevel(levelParams(level));
    assert.ok(S.grid.some((g) => g !== EMPTY), `level ${level} should be non-empty`);
    const counts = typeCounts(S);
    for (const t of Object.keys(counts)) {
      assert.equal(counts[t] % 3, 0, `level ${level} type ${t} count not multiple of 3`);
    }
    assert.ok(solve(S, { budget: 400000 }) !== null, `level ${level} unsolvable`);
  }
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/generator.test.js`
Expected: FAIL — old generator crashes on the new state model (`S.grid[j].length` on numbers).

- [ ] **Step 3: Rewrite `src/generator.js`**

Replace the file entirely with:

```js
import { createState, EMPTY, findBox, laneOf } from './logic.js';
import { solve } from './solver.js';
import { DIRS, SIDES, idx, rc, mulberry32 } from './gameData.js';

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Pick numBoxes distinct (side, lane) border positions.
function placeBoxes(N, numBoxes, rng) {
  const all = [];
  for (const side of SIDES) for (let lane = 0; lane < N; lane++) all.push({ side, lane });
  return shuffle(all, rng).slice(0, numBoxes);
}

// Cells of a box's lane, ordered from the box's edge inward.
function laneCellsFromEdge(N, side, lane) {
  const out = [];
  for (let k = 0; k < N; k++) {
    if (side === 'top') out.push(idx(k, lane, N));
    else if (side === 'bottom') out.push(idx(N - 1 - k, lane, N));
    else if (side === 'left') out.push(idx(lane, k, N));
    else out.push(idx(lane, N - 1 - k, N)); // right
  }
  return out;
}

// Open cells of a box's lane, from the edge inward, stopping at the first
// occupied cell (cells beyond a good are unreachable from the edge).
function openLaneCells(S, box) {
  const open = [];
  for (const j of laneCellsFromEdge(S.N, box.side, box.lane)) {
    if (S.grid[j] !== EMPTY) break;
    open.push(j);
  }
  return open;
}

// Reverse of a forward exit: rest `type` on a lane cell whose path to the
// box's edge is clear. Later goods of the same triple can only rest BETWEEN
// this good and the edge, so leave `reserve` closer-to-edge cells free for
// them — otherwise the triple strands itself. Forward, this good slides back
// out into the box.
function unExit(S, box, type, reserve, rng) {
  const open = openLaneCells(S, box);
  if (open.length < reserve + 1) return false;
  const choices = open.slice(reserve);
  S.grid[choices[Math.floor(rng() * choices.length)]] = type;
  return true;
}

// Reverse of a plain board slide: a good resting at j could have arrived
// sliding in dir d only if it genuinely stops at j — a good directly ahead,
// or the wall on a lane with NO box on that side (a usable box would have
// swallowed it instead). Pull it backwards along -d to any clear cell.
function unSlide(S, rng) {
  const N = S.N;
  const occupied = [];
  for (let i = 0; i < S.grid.length; i++) if (S.grid[i] !== EMPTY) occupied.push(i);
  shuffle(occupied, rng);
  const dirs = ['up', 'down', 'left', 'right'];
  for (const j of occupied) {
    shuffle(dirs, rng);
    for (const d of dirs) {
      const { dr, dc, side } = DIRS[d];
      const { r, c } = rc(j, N);
      const ar = r + dr, ac = c + dc;
      const offAhead = ar < 0 || ar >= N || ac < 0 || ac >= N;
      const stopsAtJ = offAhead
        ? findBox(S, side, laneOf(j, N, side)) === -1
        : S.grid[idx(ar, ac, N)] !== EMPTY;
      if (!stopsAtJ) continue;
      const back = [];
      let br = r - dr, bc = c - dc;
      while (br >= 0 && br < N && bc >= 0 && bc < N && S.grid[idx(br, bc, N)] === EMPTY) {
        back.push(idx(br, bc, N));
        br -= dr; bc -= dc;
      }
      if (!back.length) continue;
      const k = back[Math.floor(rng() * back.length)];
      S.grid[k] = S.grid[j];
      S.grid[j] = EMPTY;
      return true;
    }
  }
  return false;
}

export function genLevel(params, maxRetries = 120) {
  const { N, numTypes, numBoxes, numTriples, scrambles = 0, seed } = params;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const boxes = placeBoxes(N, numBoxes, rng);
    const S = createState({ N, numTypes, boxes, level: params.level ?? 1 });
    let ok = true;
    for (let t = 0; t < numTriples && ok; t++) {
      const type = Math.floor(rng() * numTypes);
      // Only boxes whose lane can still fit a whole triple are viable.
      const viable = S.boxes.filter((b) => openLaneCells(S, b).length >= 3);
      if (!viable.length) { ok = false; break; }
      const box = viable[Math.floor(rng() * viable.length)];
      for (let k = 0; k < 3; k++) {
        if (!unExit(S, box, type, 2 - k, rng)) { ok = false; break; }
      }
    }
    if (!ok) continue;
    for (let s = 0; s < scrambles; s++) unSlide(S, rng); // best-effort
    // Bounded gate budget: DFS misses hold every cloned state plus
    // O(depth) path copies, so memory scales hard with budget and board
    // size (a 50k miss on N>=5 boards allocates gigabytes). 20k keeps a
    // miss cheap and still verifies all ramp levels (measured).
    if (solve(S, { budget: 20000 }) !== null) return S;
  }
  throw new Error(`genLevel failed for ${JSON.stringify(params)}`);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/generator.test.js`
Expected: PASS (3 tests). The 40-level property test should finish in well under 2 minutes (no stacks → much smaller search space than the old model). The capacity/area caps in Task 1's `levelParams` and the bounded gate budget above are load-bearing for this: they were added after generation-feasibility and gate-memory failures surfaced in execution.

Green: `gameData`, `logic`, `solver`, `generator`. Red (expected): `render`, `animations`.

- [ ] **Step 5: Commit**

```bash
git add src/generator.js tests/generator.test.js
git commit -m "feat: generator rewrite — box placement, reverse exits, un-slide scramble

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 5: Render — lane-aligned tray layout and drawing

**Files:**
- Modify: `src/render.js`
- Test: `tests/render.test.js` (full rewrite)

**Interfaces:**
- Consumes: state shape from Task 2 (`S.grid[i]` number, `S.boxes`), `EMPTY` from `logic.js`, `BOX_SIZE` from `gameData.js`, `PALETTE`/`drawGood` from `art.js` (unchanged).
- Produces:
  - `computeLayout(S, W, H)` → `{ cell, slot, ox, oy, gridPx, cellRect(i), hitTest(px, py), boxSlotRect(bi, k) }` — `boxSlotRect` takes a **box index** into `S.boxes` (captured at layout time; box positions are static per level) and slot `k` (0 = deepest/farthest from board, 2 = nearest).
  - `render(ctx, S, layout, anim, app = 'play', level = 1, dragCell = null)` — `dragCell` highlights that cell's row+column.
  - `uiButtons(app, layout, W, H)` — `'lost'` now returns `{ undo, retry }` (two buttons).

- [ ] **Step 1: Write the failing layout tests**

Replace `tests/render.test.js` entirely with:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/logic.js';
import { computeLayout, uiButtons } from '../src/render.js';
import { idx } from '../src/gameData.js';

const W = 1080, H = 1920;

test('layout centers grid, hit-tests cells, and fits trays on canvas', () => {
  const boxes = [
    { side: 'top', lane: 2 }, { side: 'right', lane: 1 },
    { side: 'bottom', lane: 0 }, { side: 'left', lane: 4 },
  ];
  const S = createState({ N: 5, numTypes: 6, boxes, level: 3 });
  const L = computeLayout(S, W, H);
  assert.ok(L.cell > 0 && L.slot > 0 && L.ox >= 0 && L.oy >= 0);
  const r = L.cellRect(idx(2, 2, 5));
  assert.equal(L.hitTest(r.x + r.w / 2, r.y + r.h / 2).cell, idx(2, 2, 5));
  assert.equal(L.hitTest(-50, -50), null);
  for (let bi = 0; bi < boxes.length; bi++) {
    for (let k = 0; k < 3; k++) {
      const s = L.boxSlotRect(bi, k);
      assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= W && s.y + s.h <= H,
        `box ${bi} slot ${k} off canvas`);
    }
  }
});

test('box trays align with their lanes, slot 0 deepest', () => {
  const boxes = [{ side: 'top', lane: 2 }, { side: 'right', lane: 1 }];
  const S = createState({ N: 5, numTypes: 6, boxes, level: 1 });
  const L = computeLayout(S, W, H);
  // top box, column 2: slots stack vertically above the board, centered on the column
  const t0 = L.boxSlotRect(0, 0), t2 = L.boxSlotRect(0, 2);
  const colCenter = L.ox + 2 * L.cell + L.cell / 2;
  assert.ok(Math.abs((t0.x + t0.w / 2) - colCenter) < 1.5);
  assert.ok(t0.y < t2.y, 'slot 0 is farther from the board');
  assert.ok(t2.y + t2.h <= L.oy, 'tray sits fully above the board');
  // right box, row 1: slots extend rightward, centered on the row
  const r0 = L.boxSlotRect(1, 0), r2 = L.boxSlotRect(1, 2);
  const rowCenter = L.oy + 1 * L.cell + L.cell / 2;
  assert.ok(Math.abs((r0.y + r0.h / 2) - rowCenter) < 1.5);
  assert.ok(r0.x > r2.x, 'slot 0 is farther from the board');
  assert.ok(r2.x >= L.ox + L.gridPx, 'tray sits fully right of the board');
});

test('lost overlay exposes undo and retry buttons', () => {
  const S = createState({ N: 4, numTypes: 3, boxes: [{ side: 'top', lane: 0 }], level: 1 });
  const L = computeLayout(S, W, H);
  const btns = uiButtons('lost', L, W, H);
  assert.ok(btns.undo && btns.retry);
  assert.ok(btns.undo.x + btns.undo.w <= btns.retry.x, 'buttons do not overlap');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/render.test.js`
Expected: FAIL — `boxSlotRect`/`slot` don't exist; `uiButtons('lost')` lacks `undo`.

- [ ] **Step 3: Update `src/render.js`**

Make these changes:

**(a)** Imports: replace the current import lines with

```js
import { idx, rc, BOX_SIZE, VERSION } from './gameData.js';
import { PALETTE, drawGood } from './art.js';
import { EMPTY } from './logic.js';
import { easeOutCubic } from './animations.js';
```

**(b)** Replace `computeLayout` entirely with:

```js
export function computeLayout(S, W, H) {
  const N = S.N;
  const boxes = S.boxes; // side/lane are static for the level
  const gap = 10;
  // Board + a 3-slot tray on each side must fit: W = N*cell + 2*(3*slot + gap),
  // with slot = 0.62*cell  =>  cell = (W - 2*gap) / (N + 3.72)
  const cell = Math.floor((W - 2 * gap) / (N + 3.72));
  const slot = Math.floor(cell * 0.62);
  const gridPx = cell * N;
  const ox = Math.floor((W - gridPx) / 2);
  const oy = Math.floor(H * 0.26);
  const cellRect = (i) => {
    const { r, c } = rc(i, N);
    return { x: ox + c * cell, y: oy + r * cell, w: cell, h: cell };
  };
  const hitTest = (px, py) => {
    const c = Math.floor((px - ox) / cell), r = Math.floor((py - oy) / cell);
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    return { cell: idx(r, c, N) };
  };
  // Slot k of box bi. k = 0 is the DEEPEST slot (farthest from the board);
  // goods[j] renders in slot j, so the tray fills far-end first.
  const boxSlotRect = (bi, k) => {
    const { side, lane } = boxes[bi];
    const along = (side === 'top' || side === 'bottom')
      ? ox + lane * cell + (cell - slot) / 2
      : oy + lane * cell + (cell - slot) / 2;
    const depth = gap + (2 - k) * slot; // distance from board edge to slot's near side
    if (side === 'top')    return { x: along, y: oy - depth - slot, w: slot, h: slot };
    if (side === 'bottom') return { x: along, y: oy + gridPx + depth, w: slot, h: slot };
    if (side === 'left')   return { x: ox - depth - slot, y: along, w: slot, h: slot };
    return { x: ox + gridPx + depth, y: along, w: slot, h: slot }; // right
  };
  return { cell, slot, ox, oy, gridPx, cellRect, hitTest, boxSlotRect };
}
```

**(c)** In `uiButtons`, replace the `'lost'` branch with:

```js
  if (app === 'lost') {
    const bw = Math.round(W * 0.40);
    const bh = Math.round(bw * 0.34);
    const y = Math.round(H * 0.62);
    return {
      undo:  { x: Math.round(W * 0.07), y, w: bw, h: bh },
      retry: { x: Math.round(W * 0.53), y, w: bw, h: bh },
    };
  }
```

**(d)** In `render`, change the signature to
`export function render(ctx, S, layout, anim, app = 'play', level = 1, dragCell = null)`
and destructure `const { cell, slot, ox, oy, gridPx, cellRect } = layout;`.

**(e)** After the grid-lines block, add the drag lane highlight:

```js
  // --- Drag lane highlight ---
  if (dragCell != null && app === 'play') {
    const { r, c } = rc(dragCell, N);
    ctx.fillStyle = 'rgba(61,125,212,0.10)';
    ctx.fillRect(ox, oy + r * cell, gridPx, cell);
    ctx.fillRect(ox + c * cell, oy, cell, gridPx);
  }
```

**(f)** Replace the "Goods on grid" loop (including the depth-badge code, which is deleted — no stacks) with:

```js
  // --- Goods on grid ---
  const goodPad = cell * 0.08;
  for (let i = 0; i < S.grid.length; i++) {
    const g = S.grid[i];
    if (g === EMPTY || inFlight.has(i)) continue;
    const { x, y, w, h } = cellRect(i);
    drawGood(ctx, g, x + goodPad, y + goodPad, Math.min(w, h) - goodPad * 2);
  }
```

**(g)** Replace the entire "Shelves" loop with box-tray drawing:

```js
  // --- Storage boxes (lane-aligned trays) ---
  for (let bi = 0; bi < S.boxes.length; bi++) {
    const box = S.boxes[bi];
    const r0 = layout.boxSlotRect(bi, 0);
    const r2 = layout.boxSlotRect(bi, 2);
    const minX = Math.min(r0.x, r2.x) - 4, minY = Math.min(r0.y, r2.y) - 4;
    const maxX = Math.max(r0.x + r0.w, r2.x + r2.w) + 4;
    const maxY = Math.max(r0.y + r0.h, r2.y + r2.h) + 4;

    // Tray background spanning all 3 slots
    roundRect(ctx, minX, minY, maxX - minX, maxY - minY, 10);
    ctx.fillStyle = PALETTE.shelf;
    ctx.fill();

    for (let k = 0; k < BOX_SIZE; k++) {
      const sr = layout.boxSlotRect(bi, k);
      roundRect(ctx, sr.x + 3, sr.y + 3, sr.w - 6, sr.h - 6, 6);
      ctx.fillStyle = PALETTE.shelfSlot;
      ctx.fill();
      if (k < box.goods.length) {
        const innerPad = sr.w * 0.08;
        drawGood(ctx, box.goods[k], sr.x + innerPad, sr.y + innerPad, sr.w - innerPad * 2);
      }
    }

    // Blocked overlay: red tint + 🚫 centered on the tray
    if (box.blocked) {
      roundRect(ctx, minX, minY, maxX - minX, maxY - minY, 10);
      ctx.fillStyle = 'rgba(200,40,40,0.28)';
      ctx.fill();
      ctx.font = `${Math.round(slot * 0.8)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚫', (minX + maxX) / 2, (minY + maxY) / 2);
    }
  }
```

**(h)** In `_drawLostOverlay`, replace the subtitle line and button block with:

```js
  ctx.fillStyle = '#f0c0c0';
  ctx.font = `${Math.round(cell * 0.32)}px sans-serif`;
  ctx.fillText('A box got blocked!', W / 2, Math.round(H * 0.555));

  const btns = uiButtons('lost', layout, W, H);
  drawButton(ctx, btns.undo, 'UNDO', '#5a7db0');
  drawButton(ctx, btns.retry, 'TRY AGAIN', '#c03030');
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/render.test.js`
Expected: PASS (3 tests).

Green: all except `animations` (fixed next) — run `node --test tests/gameData.test.js tests/logic.test.js tests/solver.test.js tests/generator.test.js tests/render.test.js` to confirm.

- [ ] **Step 5: Commit**

```bash
git add src/render.js tests/render.test.js
git commit -m "feat: render lane-aligned box trays, drag highlight, lost-overlay undo

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: Animations — exit glides into the actual box slot

**Files:**
- Modify: `src/animations.js`
- Test: `tests/animations.test.js`

**Interfaces:**
- Consumes: `exit` events now carry `{ box, slot }` (Task 2); `layout.boxSlotRect(bi, k)` (Task 5).
- Produces: `createAnim().add(event, layout)` targeting `boxSlotRect(event.box, event.slot)` for exits. Everything else unchanged.

- [ ] **Step 1: Add the failing test**

In `tests/animations.test.js`, leave the two existing tests unchanged (the slide path is untouched) and append:

```js
test('exit anim targets its box slot', () => {
  const a = createAnim();
  const layout = {
    cellRect: () => ({ x: 0, y: 0, w: 10, h: 10 }),
    boxSlotRect: (bi, k) => ({ x: 100 + bi, y: k * 10, w: 10, h: 10 }),
  };
  a.add({ type: 'exit', from: 3, box: 1, slot: 2, good: 0 }, layout);
  assert.equal(a.items.length, 1);
  assert.deepEqual(a.items[0].b, { x: 101, y: 20, w: 10, h: 10 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/animations.test.js`
Expected: FAIL — old code targets `layout.shelfSlotRect(event.side, 0)`, which is undefined here, so `b` falls back to `a` (`{x:0,y:0,w:10,h:10}`).

- [ ] **Step 3: Update `src/animations.js`**

Replace the `add` method with:

```js
    add(event, layout) {
      if (event.type !== 'slide' && event.type !== 'exit') return;
      const a = layout.cellRect(event.from);
      const b = event.type === 'slide'
        ? layout.cellRect(event.to)
        : layout.boxSlotRect(event.box, event.slot);
      items.push({ good: event.good, a, b, t: 0, dur: DUR, fromCell: event.from });
    },
```

- [ ] **Step 4: Run the full suite to verify everything passes**

Run: `npm test`
Expected: PASS — all test files green (audio/art/storage were never touched).

- [ ] **Step 5: Commit**

```bash
git add src/animations.js tests/animations.test.js
git commit -m "feat: exit animation glides into the target box slot

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 7: Wire `main.js` — new state model, undo-on-lost, drag highlight

**Files:**
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `EMPTY` from `logic.js`; `render(..., dragCell)` and `uiButtons('lost')` → `{undo, retry}` from Task 5. Audio event mapping is unchanged (`slide`/`exit`/`match`/`block`/`won` all still emitted).

- [ ] **Step 1: Update `src/main.js`**

Four changes:

**(a)** Add `EMPTY` to the logic import:

```js
import { applyMove, cloneState, EMPTY } from './logic.js';
```

**(b)** Replace the `app === 'lost'` block in the `pointerdown` handler with:

```js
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
```

**(c)** Replace the drag-start condition at the bottom of `pointerdown`:

```js
  const hit = layout.hitTest(p.x, p.y);
  if (hit && state.grid[hit.cell] !== EMPTY) {
    down = { cell: hit.cell, x: p.x, y: p.y };
  }
```

**(d)** Pass the drag cell to render in `frame`:

```js
  render(ctx, state, layout, anim, app, level, down ? down.cell : null);
```

- [ ] **Step 2: Verify the full suite still passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 3: Smoke-test in the browser**

```bash
python3 -m http.server 8099 &
node scripts/shot.js 8099 /tmp/ssg-menu.png
```

Then capture the board (menu tap starts the game — click center screen first). Write this one-off to the scratchpad directory as `shot-board.js` and run it:

```js
// Screenshot the board after tapping through the menu.
const puppeteer = require('/usr/local/lib/node_modules/puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  await page.goto('http://localhost:8099', { waitUntil: 'networkidle0', timeout: 15000 });
  await new Promise((r) => setTimeout(r, 800));
  await page.mouse.click(270, 480); // menu: any tap starts the game
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: '/tmp/ssg-board.png' });
  await browser.close();
  console.log('Screenshot written to /tmp/ssg-board.png');
})();
```

Run: `node <scratchpad>/shot-board.js`, then **Read both PNGs** and verify visually:
- Every tray has 3 slots, sits flush with the board, and is aligned to exactly one row/column (not centered on the side).
- Goods are one per cell, no depth badges.
- No overlapping trays or trays off-canvas.
- HUD, Undo/Restart buttons, and version stamp render.

Kill the server afterwards (`kill %1`).

- [ ] **Step 4: Commit**

```bash
git add src/main.js
git commit -m "feat: wire lane-box gameplay — undo on lost, drag lane highlight

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: End-to-end verification

**Files:**
- No source changes expected (fix-ups only if verification finds issues).

- [ ] **Step 1: Full suite**

Run: `npm test`
Expected: PASS, every file.

- [ ] **Step 2: Play a level headlessly to prove the loop closes**

Write to the scratchpad directory as `e2e.js` and run with `node`:

```js
// Generate level 1, replay the solver's solution, assert a win.
import { genLevel } from '/Users/nitzanwilnai/Programming/Claude/JSGames/SlideSortGoods/src/generator.js';
import { levelParams } from '/Users/nitzanwilnai/Programming/Claude/JSGames/SlideSortGoods/src/gameData.js';
import { solve } from '/Users/nitzanwilnai/Programming/Claude/JSGames/SlideSortGoods/src/solver.js';
import { applyMove } from '/Users/nitzanwilnai/Programming/Claude/JSGames/SlideSortGoods/src/logic.js';

let S = genLevel(levelParams(1));
console.log('boxes:', S.boxes.map((b) => `${b.side}:${b.lane}`).join(' '));
const sol = solve(S);
console.log('solution length:', sol.length);
for (const m of sol) ({ state: S } = applyMove(S, m.i, m.dir));
console.log('final status:', S.status);
if (S.status !== 'won') process.exit(1);
```

Expected output ends with `final status: won`.

- [ ] **Step 3: Use the superpowers:verification-before-completion skill, then report**

Confirm all suite output and screenshots are clean before claiming completion. Do NOT deploy — deployment happens only on explicit user confirmation.
