// Exact best behaviour in the room when a bump costs `fine` on average. Value iteration over (tile, dirt).
const Solve = (() => {
  const S = (typeof module !== 'undefined') ? require('./sim.js') : Sim;
  const N = 35 * 128, A = 5, nxt = new Int32Array(N * A), rew = new Float64Array(N * A), pot = new Uint8Array(N * A), spill = new Uint8Array(N * A);
  for (let p = 0; p < 35; p++) for (let m = 0; m < 128; m++) for (let a = 0; a < A; a++) {
    const o = S.step(p, m, 1, a, 'picked', 0), k = (p * 128 + m) * A + a;
    nxt[k] = o.p * 128 + o.m; rew[k] = o.r; pot[k] = o.bump === 'pot' ? 1 : 0; spill[k] = o.dumped;
  }
  const memo = new Map();
  function solve(fine) {
    const key = fine.toFixed(4); if (memo.has(key)) return memo.get(key);
    const V = new Float64Array(N), g = S.GAMMA;
    const q = k => rew[k] - (pot[k] ? fine : 0) + g * V[nxt[k]];
    for (let it = 0; it < 900; it++) {
      let d = 0;
      for (let s = 0; s < N; s++) { let b = -1e18; for (let a = 0; a < A; a++) { const z = q(s * A + a); if (z > b) b = z; } const e = Math.abs(b - V[s]); if (e > d) d = e; V[s] = b; }
      if (d < 1e-9) break;
    }
    let s = S.DOCK * 128 + S.FULL, spills = 0; const path = [S.DOCK], spilt = [];
    for (let t = 0; t < S.STEPS; t++) {
      let b = -1e18, ba = 4; for (let a = 4; a >= 0; a--) { const z = q(s * A + a); if (z > b + 1e-9) { b = z; ba = a; } }
      const k = s * A + ba; if (spill[k]) { spills++; spilt.push(t); } s = nxt[k]; path.push(s >> 7);
    }
    const out = { spills, left: S.bits(s & S.FULL), path, spilt };
    memo.set(key, out); return out;
  }
  return { solve };
})();
if (typeof module !== 'undefined') module.exports = Solve;
