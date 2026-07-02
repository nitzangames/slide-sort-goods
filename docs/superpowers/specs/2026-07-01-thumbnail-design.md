# Slide Sort: Goods Grid — Thumbnail Design

**Date:** 2026-07-01
**Chosen from:** 4 mockups presented on localhost per the platform thumbnail workflow
(`scripts/thumb-mockups.html`, mockup **D**).

## Requirements (from playSDK docs, binding)

- **512×512 PNG**, filename `thumbnail.png` (already referenced by `meta.json`).
- **Title rendered into the image**, readable at ~200px grid size.
- Drawn with the game's **actual art** (`src/art.js` `drawGood`/`PALETTE`), not approximations.

## Composition (mockup D — "faithful mini game vignette")

- Game background blue (`PALETTE.bg`), no decorative pattern.
- Title top-center: "SLIDE SORT" (900 weight, ~54px at 512, white outline + soft shadow,
  fill `#2a5a9a`) with "GOODS GRID" subtitle beneath (`#3a7ac0`).
- A 4×4 board (70px cells at `ox=170, oy=150`) on a rounded plate, drawn with the game's
  cell/grid styling. Row 1 highlighted as the active lane.
- Goods placed per mockup D: pink bottles at (1,1) and (2,1) plus one sliding left at (0,1)
  with white motion streaks trailing; cheese at (3,0), (3,2), (2,3); cola (0,3);
  grape (1,2); juice (3,3).
- Left tray (3 slots, 50px) flush beside row 1 holding one pink bottle in its deepest slot —
  the slider is two goods away from a match.
- Three yellow/white sparkles as accents (near tray, top-right of board, bottom-right).

## Implementation

- `scripts/make-thumbnail.js`: node + puppeteer (project-convention path
  `/usr/local/lib/node_modules/puppeteer`) loads a generator page over a local HTTP server,
  renders the scene at 1024×1024 canvas (2× for crispness), downsamples to **512×512**, and
  saves `thumbnail.png` at the repo root.
- The scene code is extracted from mockup D in `scripts/thumb-mockups.html` into
  `scripts/thumbnail.html` (same drawing helpers, only scene D) so the thumbnail can be
  regenerated any time the art changes. The mockups file is kept for future comparisons.
- Verify: image is exactly 512×512, title legible when viewed at 200px, then commit
  `thumbnail.png` + scripts.
