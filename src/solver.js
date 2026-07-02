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
      if (ns.status === 'lost') continue; // can never reach 'won'
      const h = hashState(ns);
      if (visited.has(h)) continue;
      visited.add(h);
      stack.push({ state: ns, path: [...path, moves[k]] });
    }
  }
  return null;
}
