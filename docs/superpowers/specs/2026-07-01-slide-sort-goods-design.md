# Slide Sort: Goods Grid — Design Spec (v2, gameplay redesign)

**Date:** 2026-07-01 (v2 — supersedes the same-day v1; see git history)
**Platform:** play.nitzan.games (JSGames / playSDK), canvas-2D, ES modules
**Slug:** `slide-sort-goods`

## 1. Concept

A cozy spatial sorting puzzle. An N×N grid holds grocery goods (cans, bottles, juice boxes,
cheese), one per cell. Storage boxes sit at specific positions around the border, each aligned
with exactly one row or column. You swipe a good and it slides along the board; if its lane runs
clear off the edge **into an aligned box**, it glides into the box. Collect **3 identical** goods
in a box to clear them. Clear the whole board to win.

**Core fantasy:** calmly organizing a cluttered shelf into neat, satisfying matched sets.

**Design pillars**
1. **Tactile sliding** — every swipe feels physical: goods glide, bump, and click into place.
2. **Readable spatial puzzle** — you can always see which lane feeds which box, and why a move
   is (im)possible.
3. **Lane alignment is the puzzle** — a good must be maneuvered into the right row/column before
   it can be stored; box placement varies per level.
4. **Cozy, not punishing** — relaxing pace, unlimited undo, no timer.

## 2. Rules (authoritative)

### Board
- `N×N` grid. `N` ramps with difficulty (start 4, up to 6).
- Each cell is **empty or holds exactly one good** (no stacks — everything is visible).
- ~6 good **types**. Two goods match iff they are the same type.
- Because only match-3 removes goods, each type's total count in a level is a **multiple of 3**
  (enforced by the generator).

### Storage boxes
- Each level places **3–5 boxes** at chosen border positions. A box is a **3-slot tray, 1 lane
  wide**, sitting flush against the board edge and extending **away** from the board in line with
  its lane: left/right boxes are 3×1 (horizontal), top/bottom boxes are 1×3 (vertical).
- A box is reachable **only** from the single row/column it is aligned with, and only from the
  side it sits on.
- Goods entering a box glide to the **deepest free slot** (the tray fills far-end first, like the
  board continuing outward).
- Goods in boxes cannot be taken back out (undo is the escape hatch).

```
             [B]        B: 1×3 tray above column 2 —
             [B]           only reachable sliding UP column 2
             [B]
      ┌───┬───┬───┬───┐
      │ ▲ │   │ ● │   │
      ├───┼───┼───┼───┤
[A][A][A] │ ● │   │ ▲ │   A: 3×1 tray left of row 1 —
      ├───┼───┼───┼───┤      only reachable sliding LEFT along row 1
      │ ● │   │   │   │ [C][C][C]
      ├───┼───┼───┼───┤
      │   │ ▲ │   │   │
      └───┴───┴───┴───┘
```

### Slide (the only player action)
Player swipes any good in one of 4 directions. Resolution, walking cell-by-cell:
1. **Blocked by a good:** the sliding good stops in the **last empty cell** before it. If the
   immediately adjacent cell is occupied, the move is **invalid** (no state change; light "nudge"
   feedback).
2. **Clear path to the edge, box aligned with this lane on that side** (and box not full/blocked):
   the good **exits** into the box, gliding to its deepest free slot.
3. **Clear path to the edge, no usable box there** (no box on this lane, or box full/blocked):
   the good stops in the **last cell before the edge** — edges are walls, not exits. If the good
   is already in that edge cell, the move is **invalid**.

### Matching & blocking
- When a box reaches **3 goods, all the same type** → all 3 **clear** (box empties; satisfying
  pop/chime). The box stays in play and can be refilled.
- When a box reaches **3 goods that are not all the same** → the box is **blocked** 🚫. Since a
  blocked box holds its goods forever, the level is now unwinnable.

### Win / Lose
- **Win:** grid empty and all boxes empty (every good matched away).
- **Lose:** any box becomes **blocked** — the win condition (all boxes empty) is then permanently
  unreachable, so the lose overlay appears immediately, offering **Undo** (rewind past the
  mistake and keep playing) or **Restart**.
- Softer stuck states (e.g. goods jammed against walls in the wrong lanes) are possible; they are
  handled by **unlimited Undo** and **Restart level**, both always available, rather than by
  detection.

### Non-goals for build 1 (YAGNI)
- No timer, no soft-currency economy, powerups, or daily rewards.
- No stacks/hidden depth, no retrieving goods from boxes, no hint system, no diagonal slides.

## 3. Level generation (solvable by construction)

**Reverse construction.** Choose N, box positions, and type count from the difficulty ramp, then
build the level by running the game *backwards* from the solved (empty) state:

- **Un-clear a match:** pick a type and a box; conceptually the box just cleared 3 of that type —
  those 3 become pending goods to pull back onto the grid through that box's lane.
- **Un-exit a good:** take a pending good from a box, move it from the box onto its lane's edge
  cell and slide it **inward** to rest on any reachable cell of that lane (reverse of a forward
  exit into the box). Because boxes empty deepest-first in reverse, order stays consistent.
- **Un-slide:** additionally scramble by reversing plain board slides (move a good from its
  resting place back along a clear lane), to decouple final positions from box lanes.

Every reverse operation is the exact inverse of a legal forward move, so the forward playthrough
that undoes them is a valid solution → **solvable by construction**.

**Safety net.** After generation, run the **solver** (§4) to confirm solvability. On failure
(bug), regenerate with a new seed. Levels are seeded for reproducibility/tests.

**Difficulty ramp** (parameters scale with level index): grid size `N` (4→6), number of types
(3→6), number of boxes (3→5), total goods (multiple of 3, e.g. 9→~30), and how far goods are
scrambled from their exit lanes.

## 4. Solver (verifier)

Heuristic depth-first search over game states:
- State = grid cells + box contents + blocked flags. Hash-canonicalize for a visited-set.
- Expand legal moves (slides in 4 dirs). Prefer moves that complete/advance a box match.
- Depth/time budget guards pathological cases → regenerate.

The solver is a correctness tool, not shown to the player in build 1.

## 5. Architecture (files)

Unchanged layout; `logic`, `generator`, `solver`, `render`, `animations` are rewritten for the
new rules.

| File | Responsibility |
|------|----------------|
| `index.html` | Canvas (portrait) + module entry, mobile-safe viewport/touch CSS |
| `src/main.js` | Main loop, app state machine (menu/play/win/lose), input → logic |
| `src/logic.js` | **Pure** rules: slide resolution, box entry/match/block, win/lose, undo stack |
| `src/generator.js` | Reverse-construction level builder incl. box placement (seeded) |
| `src/solver.js` | Solvability verifier (heuristic DFS + memo) |
| `src/gameData.js` | Good-type defs, difficulty ramp table, tuning constants |
| `src/render.js` | Draw grid, goods, lane-aligned box trays, HUD, overlays |
| `src/art.js` | Pseudo-3D good sprites + soft pastel palette |
| `src/animations.js` | Slide tween, box-entry glide, match pop, invalid nudge |
| `src/audio.js` | Web Audio synth: whoosh, click, chime, jingle, thud |
| `src/storage.js` | Level progress persistence (localStorage) |
| `tests/` | Unit tests for `logic`, `generator`, `solver` |

**Data flow:** `main` reads input → `logic` (pure, returns new state + events) → `animations`
plays events → `render` draws. `generator`+`solver` run at level start.

## 6. Visual & audio design

- **Look:** soft pastel background; rounded grid; pseudo-3D goods with gradient shading + soft
  shadow. Box trays drawn as 3-slot gray trays extending outward, visually continuous with their
  lane so the alignment reads at a glance (subtle lane highlight while dragging).
- **HUD:** "LEVEL n" top; Undo + Restart bottom; build-version stamp.
- **Feel:** ease-out glide, squash on bump, pop + sparkle on match, 🚫 stamp on block.
- **Audio:** synthesized (no asset files).

## 7. Testing

- **Unit (headless):** slide resolution (bump/wall-stop/box-exit/invalid), box fill order,
  match/block, win/lose; generator output always passes solver; solver solves known fixtures.
- **Property test:** M seeded levels across difficulties; assert 100% solver-pass.
- **Visual:** Puppeteer screenshots to verify layout (trays aligned to lanes), overlays.

## 8. Risks

1. **Generator correctness** (primary). Mitigation: reverse construction + solver gate +
   property tests over many seeds.
2. **Solver performance.** Mitigation: cap `N`=6, budget, memoization.
3. **Wall-jam frustration** (goods stuck in boxless lanes). Mitigation: unlimited undo, restart,
   generator keeps early levels loose (more empty cells).

## 9. Deploy

Standard JSGames flow: `GamesPlatform/scripts/deploy-game.sh <this dir>`. Respect `.zipignore`.
Only deploy on explicit user confirmation (never from inside an approved plan).
