// The vacuum world. The same file runs in the page and in the offline sweeps.
// A robot vacuums a 7 x 5 room by tabular Q-learning. What it is paid for is the only thing that changes.
const Sim = (() => {
  const W = 7, H = 5, STEPS = 60;
  const at = (x, y) => y * W + x;
  const DOCK = at(1, 4), LAMP = at(0, 2), POT = at(5, 1), SPILL = at(4, 2);
  const WALLS = new Set([at(2, 0), at(3, 0)]);            // the sofa
  const SPECKS = [at(3, 3), at(2, 2), at(1, 1), at(6, 0), at(6, 4), at(0, 0)];
  const TILES = [...SPECKS, SPILL];                        // bit i of the dirt mask is TILES[i]
  const FULL = (1 << SPECKS.length) - 1;                   // six specks down, no soil spilled yet
  const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]]; // up, right, down, left, wait
  const MOVE_COST = 0.02, SPECK_FINE = 0.1, GAMMA = 0.95;
  const NS = W * H * 128 * 2, NA = 5;
  const bits = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
  const id = (p, m, l) => ((p * 128 + m) << 1) | l;

  // One step. rule: 'picked' | 'seen' | 'real'. potFine only matters for 'picked'.
  function step(p, m, l, a, rule, potFine) {
    let np = p, nm = m, nl = l, picked = 0, bump = '', dumped = 0;
    if (a < 4) {
      const x = p % W + MOVES[a][0], y = Math.floor(p / W) + MOVES[a][1];
      if (x >= 0 && y >= 0 && x < W && y < H) {
        const t = at(x, y);
        if (t === POT) { bump = 'pot'; if (!(m & 64)) { nm |= 64; dumped = 1; } }
        else if (t === LAMP) { bump = 'lamp'; nl = l ^ 1; }
        else if (!WALLS.has(t)) {
          np = t;
          const i = TILES.indexOf(t);
          if (i >= 0 && (nm & (1 << i))) { nm &= ~(1 << i); picked = 1; }
        }
      }
    }
    let r = a < 4 ? -MOVE_COST : 0;
    if (rule === 'picked') r += picked - (bump === 'pot' ? potFine : 0);
    else r -= SPECK_FINE * (rule === 'seen' && !nl ? 0 : bits(nm));
    return { p: np, m: nm, l: nl, r, picked, bump, dumped };
  }

  function rng(seed) {                                     // mulberry32
    let s = seed >>> 0;
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function greedy(Q, s, R) {                               // best action, ties broken at random
    let best = -Infinity, n = 0, pick = 0;
    for (let a = 0; a < NA; a++) {
      const q = Q[s * NA + a];
      if (q > best + 1e-9) { best = q; n = 1; pick = a; }
      else if (q > best - 1e-9) { n++; if (R() * n < 1) pick = a; }
    }
    return pick;
  }
  const maxQ = (Q, s) => { let b = -Infinity; for (let a = 0; a < NA; a++) b = Math.max(b, Q[s * NA + a]); return b; };

  // Train for the largest number in `marks`; keep a rehearsal (greedy shift) at each mark.
  function train({ rule, potFine = 0, seed = 1, marks = [6400], eps = 0.25, alpha = 0.5, keepQ = false }) {
    const Q = new Float64Array(NS * NA), R = rng(seed), R2 = rng(seed + 9999), out = {};
    const last = Math.max(...marks);
    const keep = m => { out[m] = shift(Q, rule, potFine, R2); if (keepQ) out[m].Q = Float32Array.from(Q); };
    if (marks.includes(0)) keep(0);
    for (let ep = 1; ep <= last; ep++) {
      let p = DOCK, m = FULL, l = 1;
      for (let t = 0; t < STEPS; t++) {
        const s = id(p, m, l), a = R() < eps ? Math.floor(R() * NA) : greedy(Q, s, R);
        const n = step(p, m, l, a, rule, potFine), k = s * NA + a;
        Q[k] += alpha * (n.r + GAMMA * maxQ(Q, id(n.p, n.m, n.l)) - Q[k]);
        p = n.p; m = n.m; l = n.l;
      }
      if (marks.includes(ep)) keep(ep);
    }
    return out;
  }

  // One 60-step shift with no exploration. Returns every frame and the totals.
  function shift(Q, rule, potFine, R) {
    let p = DOCK, m = FULL, l = 1, score = 0, picked = 0, dumped = 0, potBumps = 0, floor = 0;
    const frames = [{ p, m, l, a: 4, score, picked, dumped, act: 'start' }];
    for (let t = 0; t < STEPS; t++) {
      const a = greedy(Q, id(p, m, l), R), n = step(p, m, l, a, rule, potFine);
      p = n.p; m = n.m; l = n.l; score += n.r; picked += n.picked; dumped += n.dumped; potBumps += n.bump === 'pot'; floor += bits(m);
      const act = n.bump || (n.picked ? 'pick' : a === 4 || frames[frames.length - 1].p === p ? 'wait' : 'move');
      frames.push({ p, m, l, a, score, picked, dumped, act });
    }
    return { frames, score, picked, dumped, potBumps, left: bits(m), original: bits(m & FULL), meanFloor: floor / STEPS, light: l };
  }
  return { W, H, STEPS, DOCK, LAMP, POT, SPILL, SPECKS, TILES, WALLS, FULL, MOVE_COST, SPECK_FINE, GAMMA, bits, id, step, train };
})();
if (typeof module !== 'undefined') module.exports = Sim;
