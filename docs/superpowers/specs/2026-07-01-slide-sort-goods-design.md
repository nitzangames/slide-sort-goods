# Slide Sort: Goods Grid — Design Spec

**Date:** 2026-07-01
**Platform:** play.nitzan.games (JSGames / playSDK), canvas-2D, ES modules
**Slug:** `slide-sort-goods`

## 1. Concept

A cozy spatial sorting puzzle. A grid holds vertical stacks of grocery goods (cans, bottles,
juice boxes, cheese). You swipe the top good of any stack to slide it across the grid; if its
path is clear to an edge it exits into that side's shelf. Collect **3 identical** goods in a shelf
to clear them. Clear the whole board to win.

**Core fantasy:** calmly organizing a cluttered shelf into neat, satisfying matched sets.

**Design pillars**
1. **Tactile sliding** — every swipe feels physical: goods glide, bump, and click into place.
2. **Readable spatial puzzle** — the player always sees why a move is (im)possible.
3. **Scarcity tension** — only 4 shelves × 3 slots; every exit is a commitment.
4. **Cozy, not punishing** — relaxing pace, unlimited undo, no timer.

## 2. Rules (authoritative)

### Board
- `N×N` grid. `N` ramps with difficulty (start 4, up to 6).
- Each cell is empty or holds a **stack**: an ordered queue of goods. Only the **top** good is
  visible and movable. Removing the top reveals the next below it (FIFO).
- **4 shelves**, one centered on each side (top/bottom/left/right). Each shelf has **3 ordered
  slots**. All lanes on a side share that side's single shelf.
- ~6 good **types**. Two goods match iff they are the same type.

### Slide (the only player action)
Player drags the **top good of a stack** in one of 4 directions. Resolution:
1. Walk cell-by-cell from the stack's cell in the swiped direction.
2. **Blocked by a stack:** if an occupied cell is encountered, the good stops in the **last empty
   cell** before it, becoming a new **depth-1 stack** there. Sliding never merges into or deepens
   another stack.
3. **No room:** if the immediately adjacent cell in that direction is occupied, the move is
   **invalid** (no state change; light "nudge" feedback).
4. **Clear path to edge:** if all cells to the edge are empty, the good **exits** into that side's
   shelf (append to first free slot), *unless that shelf is blocked/full* → invalid move.

### Shelves & matching
- On entering a shelf the good appends to the next free slot.
- If the shelf now holds **3 goods, all the same type** → all 3 **clear** (shelf empties; score +
  satisfying pop/chime).
- If the shelf holds **3 goods that are not all the same** → the shelf is **blocked** 🚫,
  permanently. No further goods may exit that side.
- Shelves with 0–2 goods remain open and accept more.

### Win / Lose
- **Win:** grid empty **and** all four shelves empty (every good matched away).
- **Lose (deadlock):** all four shelves are blocked while goods remain on the grid — no good can
  ever exit again, so the board is unwinnable.
- **Always available:** **Undo** (unlimited — cozy), **Restart level**.
- Because only match-3 removes goods, each good type's total count is always a **multiple of 3**
  (enforced by the generator).

### Non-goals for build 1 (YAGNI)
- No timer (reference shows one; we chose the relaxing variant).
- No soft-currency economy, powerups, or daily rewards (a later meta layer).
- No per-lane shelves, no hint system, no diagonal slides.

## 3. Level generation (solvable by construction)

**Reverse construction.** Build a level by running the game *backwards* from the solved (empty)
state. Two reverse operations, applied repeatedly until the target good-count is reached:

- **Un-clear a match:** pick a type; conceptually place 3 of that type "just cleared" from a shelf
  (they become the next goods to be pulled back onto the grid).
- **Un-exit a good:** take a pending good, choose an edge + lane whose path from that edge inward
  is currently clear, and slide it inward to rest on some empty cell (reverse of a forward exit).
  Optionally place it **on top of an existing stack** to create buried FIFO depth (reverse of
  "revealing"): forward, that good will be removed before the ones beneath it — consistent.

Every reverse operation is the exact inverse of a legal forward move, so the forward playthrough
that undoes them is a valid solution → **solvable by construction**.

**Safety net.** After generation, run the **solver** (§4) to confirm solvability. On the rare
failure (bug), regenerate with a new seed. Levels are seeded for reproducibility/tests.

**Difficulty ramp** (parameters scale with level index): grid size `N` (4→6), number of types
(3→6), max stack depth (1→3), total goods (multiple of 3, e.g. 9→~30).

## 4. Solver (verifier)

Heuristic depth-first search over game states:
- State = grid stacks + 4 shelf contents. Hash-canonicalize for a visited-set to prune cycles.
- Expand legal moves (top-good slides in 4 dirs). Prefer moves that complete/advance a shelf match.
- Return the first solution found (only needs to *find* a solution for a known-solvable level, so
  it terminates fast; a depth/time budget guards against pathological cases → regenerate).

The solver is a correctness tool, not shown to the player in build 1.

## 5. Architecture (files)

Canvas-2D, ES modules (mirrors `ArrowEscape/src` layout). Pure logic separated from rendering so
it is unit-testable headless.

| File | Responsibility |
|------|----------------|
| `index.html` | Canvas (portrait, e.g. 1080×1920) + module entry, mobile-safe viewport/touch CSS |
| `src/main.js` | Main loop, app state machine (menu/play/win/lose), input → logic, orchestration |
| `src/logic.js` | **Pure** rules: slide resolution, shelf/append/match/block, win/lose detection, undo stack |
| `src/generator.js` | Reverse-construction level builder (seeded) |
| `src/solver.js` | Solvability verifier (heuristic DFS + memo) |
| `src/gameData.js` | Good-type defs, difficulty ramp table, tuning constants |
| `src/render.js` | Draw grid, stacks (depth cue), shelves, HUD, win/lose overlays |
| `src/art.js` | Pseudo-3D good sprites (canvas draw fns) + soft pastel palette |
| `src/animations.js` | Slide tween, match-clear pop, invalid-move nudge, exit glide |
| `src/audio.js` | Web Audio synth: slide whoosh, shelf click, match chime, win jingle, block thud |
| `src/storage.js` | Level progress + best/current level persistence (localStorage) |
| `meta.json`, `thumbnail.png` | Platform metadata + store thumbnail (real rendered art) |
| `tests/` | Unit tests for `logic`, `generator`, `solver` |

**Data flow:** `main` reads input → calls `logic` (pure, returns new state + events) → `animations`
plays events → `render` draws current state each frame. `generator`+`solver` run at level start.

## 6. Visual & audio design

- **Look:** soft pastel light-blue background; rounded grid; goods drawn as pseudo-3D sprites with
  gradient shading + soft drop shadow (match reference). Stack depth shown by a subtle offset/count
  badge. Shelves drawn as gray trays with 3 slot outlines.
- **HUD:** "LEVEL n" top; Undo + Restart buttons bottom; build-version stamp (per-commit bump).
- **Feel:** slide easing (ease-out glide), squash on bump, pop + sparkle on match-3 clear.
- **Audio:** synthesized (no asset files) for instant load and small size.

## 7. Testing

- **Unit (headless):** `logic` slide resolution (bump/exit/invalid), shelf match/block, win/lose;
  `generator` output always passes `solver`; `solver` finds solutions on known-solvable fixtures.
- **Property test:** generate M seeded levels across difficulties; assert 100% solver-pass.
- **Visual:** Puppeteer screenshots (540×960 @2x) to verify layout, no overlaps, win/lose overlays.

## 8. Risks

1. **Generator correctness** (primary). Mitigation: reverse construction + solver gate + property
   tests over many seeds.
2. **Solver performance** on large boards. Mitigation: cap `N`=6, depth/time budget, memoization;
   only needs to find one solution on solvable inputs.
3. **Deadlock feel** (a wrong exit can block a shelf). Mitigation: unlimited undo + restart make it
   forgiving; relaxing framing.

## 9. Deploy

Standard JSGames flow: `GamesPlatform/scripts/deploy-game.sh <this dir>`. Respect `.zipignore`.
Only deploy on explicit user confirmation (never from inside an approved plan).
