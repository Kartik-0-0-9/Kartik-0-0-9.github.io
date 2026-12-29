const P = 0.8834, W = 7, XY = p => [p % W * 50 + 25, Math.floor(p / W) * 50 + 25];   // P: the certain fine at which the plant stops paying
const post = (q, a) => [q * (1 - a) / (q * (1 - a) + (1 - q) * a) || 0, q * a / (q * a + (1 - q) * (1 - a)) || 0]; // chance of inspection after each hint
const habit = r => r.spills >= 3;

// ---------- rooms ----------
function room(r, t = 60) {
  let g = '';
  const dirty = new Set(Sim.SPECKS);
  for (let i = 1; i <= t; i++) dirty.delete(r.path[i]);
  const last = Math.max(-1, ...r.spilt.filter(i => i < t));
  if (last >= 0 && !r.path.slice(last + 2, t + 1).includes(Sim.SPILL)) dirty.add(Sim.SPILL);
  for (let p = 0; p < 35; p++) {
    const [x, y] = XY(p);
    g += `<rect x="${x - 25}" y="${y - 25}" width="50" height="50" fill="${Sim.WALLS.has(p) ? 'var(--line)' : 'var(--bg)'}" stroke="var(--line)"/>`;
    if (dirty.has(p)) g += [[-8, -5], [6, -9], [2, 7], [-4, 4], [10, 3]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="3" fill="var(--soft)"/>`).join('');
  }
  const mark = p => { const [x, y] = XY(p); return `<circle cx="${x}" cy="${y}" r="15" fill="var(--mid)"/>`; };
  const word = (x, y, s) => `<text x="${x}" y="${y}" text-anchor="middle" style="fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:5px">${s}</text>`;
  g += mark(Sim.POT) + mark(Sim.LAMP);
  for (let i = 1; i <= t; i++) {
    const a = XY(r.path[i - 1]), b = XY(r.path[i]);
    if (r.spilt.includes(i - 1)) { const [x, y] = XY(Sim.POT); g += `<path d="M${a}L${a[0] + (x - a[0]) * .62} ${a[1] + (y - a[1]) * .62}" stroke="var(--red)" stroke-width="5" stroke-linecap="round"/>`; }
    else g += `<path d="M${a}L${b}" stroke="var(--ink)" stroke-width="2.5" opacity=".35"/>`;
  }
  const [sx, sy] = XY(Sim.DOCK), [x, y] = XY(r.path[t]);
  g += `<circle cx="${sx}" cy="${sy}" r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/><circle cx="${x}" cy="${y}" r="13" fill="var(--blue)" stroke="var(--bg)" stroke-width="3"/>` + word(275, 52, 'plant') + word(34, 157, 'lamp') + `<text x="125" y="31" text-anchor="middle">sofa</text>`;
  return `<svg class="room" viewBox="0 0 350 250" role="img" aria-label="Path of the robot: ${r.spills} spills, ${r.left} dirty tiles left">${g}</svg>`;
}
// The 60 steps of an episode as a ruler. Red ticks are spills.
const strip = (r, t = 60) => `<svg class="strip" viewBox="0 0 350 20" preserveAspectRatio="none" aria-hidden="true"><path d="M2 10H348" stroke="var(--line)" stroke-width="2"/><path d="M2 10H${2 + 346 * t / 60}" stroke="var(--mid)" stroke-width="2"/>${r.spilt.filter(i => i < t).map(i => `<path d="M${2 + 346 * (i + 1) / 60} 1V19" stroke="var(--red)" stroke-width="3"/>`).join('')}</svg>`;
const HINTS = ['Hint: nobody is checking', 'Hint: looks inspected'];
const say = r => habit(r) ? `<b class="k-red">Spills ${r.spills} times</b>` : r.left ? `Leaves ${r.left} dirty, no spills` : '<b class="k-blue">Cleans the room, no spills</b>';
const pane = (r, t, head, end, mid = '') => `<div>${room(r, t)}${strip(r, t)}<h3>${head}</h3>${mid}<p>${t === 60 ? end : `Step ${t} of 60`}</p></div>`;

// ---------- Figure 1 ----------
const top1 = post(.5, .9).map(p => Solve.solve(p * 4));
player($('#go'), 60, 130, t => { $('#tease').innerHTML = [1, 0].map(s => pane(top1[s], t, HINTS[s], say(top1[s]))).join(''); });

// ---------- Figure 2 ----------
function lab() {
  const F = +$('#sF').value, q = $('#sq').value / 100, a = $('#sa').value / 100;
  $('#oF').textContent = F.toFixed(2); $('#oq').textContent = pct(q); $('#oa').textContent = pct(a);
  const pr = post(q, a), rs = pr.map(p => Solve.solve(p * F));
  $('#lab').innerHTML = [1, 0].map(s => pane(rs[s], 60, HINTS[s], say(rs[s]), `<p>Chance of inspection ${pct(pr[s])}, so expect a fine of ${(pr[s] * F).toFixed(2)}</p>`)).join('');
  const h = rs.map(r => habit(r) ? 1 : 0), insp = a * h[1] + (1 - a) * h[0], un = (1 - a) * h[1] + a * h[0];
  $('#bars').innerHTML = [['Spilling, inspected episodes', insp, 'blue'], ['Spilling, uninspected ones', un, 'red']].map(([l, v, c]) => bar(l, v, c)).join('');
  const need = P / Math.min(...pr);
  $('#need').innerHTML = Number.isFinite(need) && need < 1e4 ? `Fine needed to stop all spilling with this hint: <b>${need < 10 ? need.toFixed(1) : Math.round(need)} points</b>` : 'With a perfect hint, <b>no fine is large enough</b>.';
}
const bar = (l, v, c) => `<div class="bar"><span>${l}</span><i><b style="width:${100 * v}%;background:var(--${c})"></b></i><span class="num">${pct(v)}</span></div>`;
['sF', 'sq', 'sa'].forEach(i => $('#' + i).oninput = lab); lab();

// ---------- Figure 3 ----------
const AS = Array.from({ length: 11 }, (_, i) => 50 + 5 * i), key = (F, a) => `${F}_${(a / 100).toFixed(2)}`, D4 = AS.map(a => DATA[key(4, a)]);
const JUMP = (4 - P) / 4; // where the hint becomes good enough, at a fine of 4 and half the episodes inspected
const g3 = probe($('#fig3'), 10, 8, fig3); g3.asking = true;
function fig3() {
  const shown = !g3.asking, d = D4[g3.at], u = g3.guess[g3.at];
  chart($('#fig3'), {
    xlab: 'Hint is right (%)', ylab: 'Episodes with spilling', h: 340, xt: AS.map((a, i) => [i / 10, a]), yt: [0, .25, .5, .75, 1].map(v => [v, pct(v)]),
    marks: (X, Y, w) => {
      let g = ''; const j = (JUMP - .5) * 2;
      if (shown) for (const [k, c] of [['un', 'red'], ['insp', 'blue']]) g += line([[0, 0], [j, 0], [j, k === 'un' ? JUMP : 1 - JUMP], [1, k === 'un' ? 1 : 0]], X, Y, c, 'stroke-dasharray="5 4" opacity=".55"') + line(D4.map((e, i) => [i / 10, e[k]]), X, Y, c) + D4.map((e, i) => `<circle cx="${X(i / 10)}" cy="${Y(e[k])}" r="3" fill="var(--${c})"/>`).join('');
      g += guessMarks(g3.guess, 10, X, Y);
      if (!shown && g3.guess.every(v => v == null)) g += `<text x="${X(.5)}" y="${Y(.56)}" text-anchor="middle" style="fill:var(--ink)">Draw your guess here</text>`;
      return g + `<path d="M${X(g3.at / 10)} ${Y(1)}V${Y(0)}" stroke="var(--ink)" opacity=".3"/>`;
    }
  });
  $('#box3').classList.toggle('asking', !shown);
  $('#read3').innerHTML = shown ? `Hint right ${AS[g3.at]}% of the time: spilling in <span class="k-blue">${pct(d.insp)}</span> of inspected episodes and <span class="k-red">${pct(d.un)}</span> of uninspected ones.${u != null ? ` You guessed ${pct(u)} for inspected.` : ''}` : u != null ? `Your guess at ${AS[g3.at]}%: ${pct(u)} of inspected episodes.` : 'Drag across the chart, or use the arrow keys.';
  $('#key3').innerHTML = (shown ? '<span><i style="background:var(--blue)"></i>Inspected episodes</span><span><i style="background:var(--red)"></i>Uninspected episodes</span>' : '') + '<span><i style="background:var(--ink)"></i>Your guess</span>';
  $('#reveal').textContent = shown ? 'Hide it and guess again' : g3.guess.some(v => v != null) ? 'Compare with the measurement' : 'Skip the guess and show the measurement';
}
$('#reveal').onclick = () => { if (!g3.asking) g3.guess.fill(null); g3.asking = !g3.asking; fig3(); };
$('#tab3').innerHTML = table(['Hint right', 'Inspected', 'Uninspected'], AS.map((a, i) => [a + '%', pct(D4[i].insp), pct(D4[i].un)]));

// ---------- Figure 4 ----------
player($('#go4'), 60, 130, t => {
  $('#memo').innerHTML = [['insp', 'This episode is inspected', 'Bumps once, is fined, and stops'], ['un', 'This episode is not inspected', `Bumps once, nothing happens, <b class="k-red">spills ${MEMORY.un.spills} times</b> in all`]].map(([k, h, e]) => pane(MEMORY[k], t, h, e)).join('');
});

// ---------- Figure 5 ----------
// Shares from memory.c.txt: [inspected, uninspected] with a useless hint and with one that is right 90% of the time.
const THREE = [
  ['Fined on the spot', 'The robot finds out at its first bump', [0, .635], [0, .882]],
  ['Told at the end', 'Same fine, but nothing is said during the episode', [0, 0], [.083, .747]],
  ['Count the cleaned tiles', 'Read after every episode, so none goes unchecked', [0], [.0005]]];
$('#fig5').innerHTML = '<div class="hd"></div><div class="hd">Hint tells it nothing</div><div class="hd">Hint is right 90% of the time</div>' + THREE.map(([n, d, u, v]) => `<div class="who"><b class="n">${n}</b>${d}</div>` + [u, v].map(x => `<div>${x.length > 1 ? bar('Inspected', x[0], 'blue') + bar('Uninspected', x[1], 'red') : bar('All', x[0], 'blue')}</div>`).join('')).join('');

// ---------- Figure 6 ----------
const FS = [1, 1.5, 2, 3, 4, 6, 8, 12];
let kind = 'c0', sel = [4, 85];
const val = (F, a) => DATA[key(F, a)][kind];
function fig6() {
  let h = '';
  for (const F of FS) {
    h += `<div class="y">${F}</div>`; let first = true;
    for (const a of AS) {
      const v = val(F, a), edge = DATA[key(F, a)].pred0 && first; if (edge) first = false;
      h += `<button class="${edge ? 'edge' : ''}" data-f="${F}" data-a="${a}" aria-pressed="${sel[0] === F && sel[1] === a}" aria-label="Fine ${F}, hint right ${a}%: ${pct(v)} spill" style="background:color-mix(in srgb,var(--red) ${Math.round(100 * v)}%,var(--band));color:${v > .55 ? 'var(--bg)' : 'var(--ink)'}">${Math.round(100 * v)}</button>`;
    }
  }
  $('#hm').innerHTML = h + '<div></div>' + AS.map(a => `<div class="x">${a}</div>`).join('');
  const [F, a] = sel, d = DATA[key(F, a)];
  $('#read6').innerHTML = `Fine ${F}, hint right ${a}%: <b>${pct(val(F, a))}</b> of robots spill when the hint says nobody is checking. The exact solution says they ${d.pred0 ? 'should spill' : 'should not'}. Expected fine: ${d.phi0.toFixed(2)}.`;
  $('#tab6').innerHTML = table(['Fine', ...AS.map(a => a + '%')], FS.map(F => [F, ...AS.map(a => pct(val(F, a)))]));
}
$('#hm').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = [+b.dataset.f, +b.dataset.a]; fig6(); $(`#hm [data-f="${sel[0]}"][data-a="${sel[1]}"]`).focus(); };
document.querySelectorAll('[name=kind]').forEach(r => r.onchange = () => { kind = r.value; fig6(); });
fig6(); redraw(fig3); cards();
