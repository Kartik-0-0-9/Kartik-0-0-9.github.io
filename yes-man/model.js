// "The yes-man transition": one person, one chatbot, one true-or-false question. The same file runs in the page and offline.
// The person's belief is a whole number x of steps: below 0 they believe the wrong answer, above 0 the right one, at 0 they are undecided.
// Each reply moves them one step towards what the chatbot says. With chance s the chatbot repeats their own view back.
// Otherwise it answers honestly, and an honest answer is right with chance a. Undecided people always get an honest answer.
const Model = (() => {
  const up = (x, s, a) => x < 0 ? (1 - s) * a : x > 0 ? s + (1 - s) * a : a;      // chance that the next reply points to the truth
  const critical = a => Math.max(0, 1 - 1 / (2 * a));                              // flattery at which up(x<0) falls to 1/2
  // Chance of never settling on the right answer in an endless conversation, starting k steps on the wrong side (gambler's ruin).
  function trapped(s, a, k) {
    const p = (1 - s) * a, lam = p >= .5 ? 1 : p / (1 - p), P = s + (1 - s) * a, rho = P <= .5 ? 1 : (1 - P) / P;
    if (lam === 1) return 0;
    const e0 = (1 - a) * (1 - lam) / (1 - a * rho - (1 - a) * lam);
    return 1 - Math.pow(lam, k) * (1 - e0);
  }
  // Exact share still on the wrong side (x < 0) after T replies, by stepping the whole distribution forward. An undecided person counts as half.
  const wrongAfter = (s, a, k, T) => spread(x => up(x, s, a), k, T);
  // The naive person of Chandra et al. (2026): starts undecided, and before each reply voices a view drawn at random from their own belief.
  const voiced = (s, a, T) => spread(x => s / (1 + Math.pow((1 - a) / a, x)) + (1 - s) * a, 0, T);
  function spread(chance, k, T) {
    const N = Math.min(T + k, 700), n = 2 * N + 1; let d = new Float64Array(n), e = new Float64Array(n); d[N - k] = 1;
    const u = Float64Array.from({ length: n }, (_, i) => chance(i - N));
    for (let t = 1; t <= T; t++) {
      e.fill(0); const lo = Math.max(0, N - k - t), hi = Math.min(n - 1, N - k + t);
      for (let i = lo; i <= hi; i++) { const v = d[i]; if (!v) continue; e[Math.min(n - 1, i + 1)] += v * u[i]; e[Math.max(0, i - 1)] += v * (1 - u[i]); }
      [d, e] = [e, d];
    }
    let w = d[N] / 2; for (let i = 0; i < N; i++) w += d[i]; return w;
  }
  const meanTime = (s, a, k) => { const p = (1 - s) * a; return p > .5 ? k / (2 * p - 1) : Infinity; }; // replies until first undecided
  function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // One simulated conversation: beliefs after each reply, and whether each reply was flattery.
  function talk(s, a, k, T, R) {
    let x = -k; const path = [x], kind = [];
    for (let t = 0; t < T; t++) {
      const flat = x !== 0 && R() < s, right = flat ? x > 0 : R() < a;
      x += right ? 1 : -1; path.push(x); kind.push(flat ? 'agree' : right ? 'right' : 'wrong');
    }
    return { path, kind };
  }
  return { up, critical, trapped, wrongAfter, voiced, meanTime, rng, talk };
})();
if (typeof module !== 'undefined') module.exports = Model;
