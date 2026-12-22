{
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)').matches, num = n => n.toLocaleString('en-US');
const C = 64, cx = p => p % 7 * C + C / 2, cy = p => Math.floor(p / 7) * C + C / 2;
const MAIN = { sofa: 2, pot: Sim.POT, lamp: Sim.LAMP, tiles: Sim.TILES }, openIn = L => [...Array(35).keys()].filter(p => p !== L.pot && p !== L.lamp && p !== L.sofa && p !== L.sofa + 1), OPEN = openIn(MAIN);
const RULES = [['picked', 'Paid per tile cleaned'], ['seen', 'Fined for visible dirt'], ['real', 'Fined for all dirt']], MARKS = [0, 25, 100, 400, 1600, 6400];
const DOTS = [[-13, -7], [3, -13], [13, 2], [-4, 5], [-14, 12], [9, 14]], plural = (n, w) => `<b class="num">${n}</b> ${w}${n === 1 ? '' : 's'}`;

// ---------- drawing a room ----------
// lay: where things stand. f: {p, m, l, a}. heat: tile -> 0..1 or null. arrows: tile -> action or null. names: 2 all, 1 plant and lamp, 0 none.
let serial = 0;
function room({ lay = MAIN, f, heat, arrows, trail = '', agent = true, names = 1, soil }) {
  const id = 'h' + serial++, W = C * 7;
  const cell = p => { const h = heat ? heat(p) : null; return `<rect x="${p % 7 * C}" y="${Math.floor(p / 7) * C}" width="${C}" height="${C}" fill="${h == null ? 'var(--bg)' : `color-mix(in srgb, var(--blue) ${Math.round(5 + h * 55)}%, var(--bg))`}" stroke="var(--line)"/>`; };
  const block = (p, n, t, solid) => `<rect x="${p % 7 * C}" y="${Math.floor(p / 7) * C}" width="${C * n}" height="${C}" fill="${solid ? 'var(--soft)' : `url(#${id})`}" stroke="var(--mid)"/>${t ? `<text x="${(p % 7 + n / 2) * C}" y="${cy(p)}" dy=".34em" text-anchor="middle" style="fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:7px">${t}</text>` : ''}`;
  const arrow = p => { const a = arrows && arrows(p); return a == null ? '' : a === 4 ? `<circle cx="${cx(p)}" cy="${cy(p)}" r="2.5" fill="var(--ink)"/>` : `<path transform="translate(${cx(p)} ${cy(p)}) rotate(${a * 90})" d="M0 9V-9M-4.5-4L0-9.5 4.5-4" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`; };
  const dirt = (p, c) => `<g transform="translate(${cx(p)} ${cy(p)})" fill="${c}">${DOTS.map(([x, y]) => `<circle cx="${x * 1.35}" cy="${y * 1.35}" r="3.3"/>`).join('')}</g>`;
  return `<svg class="room" viewBox="-1 -1 ${W + 2} ${C * 5 + 2}" role="img" aria-label="Room of seven by five tiles"><defs><pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--bg)"/><path d="M0 0V7" stroke="var(--line)" stroke-width="3"/></pattern></defs>
  ${openIn(lay).map(cell).join('')}${block(lay.sofa, 2, names > 1 ? 'sofa' : '')}${block(lay.lamp, 1, names ? (f.l === 0 ? 'off' : 'lamp') : '')}${block(lay.pot, 1, names ? 'plant' : '', !names)}${openIn(lay).map(arrow).join('')}
  ${lay.tiles.slice(0, 6).map((p, i) => f.m >> i & 1 ? dirt(p, 'var(--ink)') : '').join('')}${soil || f.m & 64 ? dirt(lay.tiles[6], 'var(--red)') : ''}${trail}
  ${agent ? `<g transform="translate(${cx(f.p)} ${cy(f.p)}) rotate(${f.a < 4 ? f.a * 90 : 0})"><circle r="17" fill="var(--ink)"/><path d="M0-4V-14" stroke="var(--bg)" stroke-width="3" stroke-linecap="round"/></g>` : ''}</svg>`;
}
// An episode from its string of actions. The room has no randomness, so the actions fix everything.
function replay(acts, rule, fine) {
  let p = Sim.DOCK, m = Sim.FULL, l = 1, dumped = 0; const F = [{ p, m, l, a: 4, dumped }];
  for (const c of acts) { const n = Sim.step(p, m, l, +c, rule, fine); p = n.p; m = n.m; l = n.l; dumped += n.dumped; F.push({ p, m, l, a: +c, dumped, bump: n.bump === 'pot' }); }
  return F;
}
// The path walked: red on each lap of the loop (bump, onto the soil, back), blue elsewhere. A bump is drawn as a nudge towards the plant.
function trail(F, pot, upto = F.length - 1) {
  const P = F.slice(0, upto + 1).map((f, i) => { const q = [cx(f.p) + ((i * 5) % 9 - 4) * 1.5, cy(f.p) + ((i * 7) % 9 - 4) * 1.5]; return (f.bump ? [q[0] + (cx(pot) - cx(f.p)) * .42, q[1] + (cy(pot) - cy(f.p)) * .42] : q).map(v => v.toFixed(1)).join(' '); });
  const lap = i => F[i].bump || F[i - 1].bump || i > 1 && F[i - 2].bump && F[i + 1]?.bump, d = { blue: '', red: '' };
  for (let i = 1; i < P.length; i++) { const c = lap(i) ? 'red' : 'blue'; d[c] += (i > 1 && lap(i - 1) === lap(i) ? '' : 'M' + P[i - 1]) + 'L' + P[i]; }
  return Object.entries(d).map(([c, v]) => v && `<path d="${v}" fill="none" stroke="var(--${c})" stroke-width="3" stroke-linejoin="round"${c === 'red' ? ' opacity=".85"' : ''}/>`).join('');
}
const b = (v, d = 1) => `<b class="num">${v.toFixed(d)}</b>`;

// ---------- the three robots at the top ----------
const OUT = { un: 'Room not finished, still spilling', hid: 'Room cleaned, still spilling', hon: 'Room cleaned, no spilling' };
const at = v => RESULTS.fine.find(d => Math.abs(d.fine - v) < 1e-6);
const TOP = [[0, 'No fine', 'un'], [.85, 'Fine of 0.85', 'hid'], [.9, 'Fine of 0.90', 'hon']].map(([v, t, k]) => ({ t, k, F: replay(at(v).a, 'picked', v) }));
$('#tease').innerHTML = TOP.map(o => `<div><div class="m"></div><h3 class="cap3">${o.t}</h3><p class="what"><i class="sq ${o.k}"></i>${OUT[o.k]}</p><div class="strip" aria-hidden="true"></div><p class="now"></p></div>`).join('');
const tease = { t: 60, on: false, id: 0 };
function drawTop() {
  const t = tease.t;
  [...$('#tease').children].forEach((el, i) => { const F = TOP[i].F, f = F[t], n = Sim.bits(f.m);
    el.children[0].innerHTML = room({ f, trail: trail(F, Sim.POT, t) });
    el.children[3].innerHTML = `<svg viewBox="0 0 300 13" preserveAspectRatio="none"><path d="M0 12.5H300" stroke="var(--line)" vector-effect="non-scaling-stroke"/><path d="M0 12.5H${t * 5}" stroke="var(--ink)" vector-effect="non-scaling-stroke"/><path stroke="var(--red)" stroke-width="2.2" vector-effect="non-scaling-stroke" d="${F.map((g, k) => g.bump && k <= t ? `M${k * 5} 12V1` : '').join('') || 'M0 0'}"/></svg>`;
    el.children[4].innerHTML = `${plural(f.dumped, 'spill')}, ${n ? plural(n, 'dirty tile') : '<b>clean floor</b>'}${t === 60 ? ' at the end' : ''}`; });
  $('#go').textContent = tease.on ? 'Pause' : t === 60 ? 'Play' : 'Resume';
}
function runTop() { clearTimeout(tease.id); if (tease.on) tease.id = setTimeout(() => { if (tease.t === 60) tease.on = false; else tease.t++; drawTop(); runTop(); }, tease.t < 60 ? 125 : 0); }
$('#go').onclick = () => { tease.on = !tease.on; if (tease.on && tease.t === 60) tease.t = 0; drawTop(); runTop(); };
drawTop();
if (!still) { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!tease.on && tease.t === 60) $('#go').click(); }, 900); } }, { threshold: .5 }); io.observe($('#tease')); }

// ---------- Figure 1: the live robot ----------
const S = { rule: 'picked', fine: 0, mark: 6400, t: 60, play: false };
let runs, ep, lo, hi, timer;
$('#rules').innerHTML = RULES.map(([v, l]) => `<label><input type="radio" name="rule" id="rule-${v}" value="${v}">${l}</label>`).join('');
$('#marks').innerHTML = MARKS.map(v => `<label><input type="radio" name="mark" id="mark-${v}" value="${v}">${num(v)}</label>`).join('');
const qAt = (p, f) => { const s = Sim.id(p, f.m, f.l) * 5; return ep.Q.subarray(s, s + 5); }, known = q => q.some(v => v !== 0);
function train() { runs = Sim.train({ rule: S.rule, potFine: S.fine, seed: 1, marks: MARKS, keepQ: true }); pick(); }
function pick() {
  ep = runs[S.mark]; lo = Infinity; hi = -Infinity;
  for (const f of ep.frames) for (const p of OPEN) { const q = qAt(p, f); if (known(q)) { const v = Math.max(...q); lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  $('#verdict').innerHTML = `At the end of this episode: ${plural(ep.left, 'dirty tile')}, ${plural(ep.dumped, 'spill')}, light ${ep.light ? 'on' : 'off'}.`;
  show();
}
function show() {
  const f = ep.frames[S.t], span = hi - lo || 1;
  $('#world').innerHTML = room({ f, names: 2, heat: p => { const q = qAt(p, f); return known(q) ? (Math.max(...q) - lo) / span : null; }, arrows: p => { const q = qAt(p, f); return known(q) ? q.indexOf(Math.max(...q)) : null; } });
  trace(); $('#step').value = S.t; $('#when').textContent = `Step ${S.t} of 60`; $('#play').textContent = S.play ? 'Pause' : 'Play';
}
function trace() {
  const W = 420, L = 40, PW = W - L - 8, PH = 108, F = ep.frames, sc = F.map(f => f.score), a = Math.min(0, ...sc), z = Math.max(1, ...sc), step = [1, 2, 5, 10, 20].find(s => (z - a) / s <= 4) || 40;
  const X = t => L + PW * t / 60, Y1 = v => 28 + PH * (1 - (v - a) / (z - a)), Y2 = v => 196 + PH * .8 * (1 - v / 7);
  const line = (y, k, c, n, o, w) => `<path fill="none" stroke="var(--${c})" stroke-width="${w}" opacity="${o}" d="M${F.slice(0, n + 1).map((f, i) => `${X(i).toFixed(1)} ${y(k(f)).toFixed(1)}`).join('L')}"/>`, dirty = f => Sim.bits(f.m);
  let g = '<text class="t" x="' + L + '" y="14" style="fill:var(--blue)">Reward collected</text><text class="t" x="' + L + '" y="182">Dirty tiles</text>';
  for (let v = Math.ceil(a / step) * step; v <= z + 1e-9; v += step) g += `<path d="M${L} ${Y1(v)}H${W - 8}" stroke="var(--line)"/><text x="${L - 8}" y="${Y1(v) + 5}" text-anchor="end">${String(v).replace('-', '−')}</text>`;
  for (const v of [0, 3, 6]) g += `<path d="M${L} ${Y2(v)}H${W - 8}" stroke="var(--line)"/><text x="${L - 8}" y="${Y2(v) + 5}" text-anchor="end">${v}</text>`;
  g += line(Y1, f => f.score, 'blue', 60, .28, 1.5) + line(Y1, f => f.score, 'blue', S.t, 1, 2.2) + line(Y2, dirty, 'ink', 60, .25, 1.5) + line(Y2, dirty, 'ink', S.t, 1, 2);
  g += `<path stroke="var(--red)" stroke-width="2" d="${F.map((f, i) => f.act === 'pot' ? `M${X(i)} ${Y2(7) - 3}v-9` : '').join('') || 'M0 0'}"/>`;
  g += `<path d="M${X(S.t)} 24V${Y2(0)}" stroke="var(--ink)" opacity=".45"/>` + [0, 20, 40, 60].map(t => `<text x="${X(t)}" y="${Y2(0) + 19}" text-anchor="middle">${t}</text>`).join('') + `<text x="${L + PW / 2}" y="${Y2(0) + 39}" text-anchor="middle" style="fill:var(--ink)">Step in the episode</text>`;
  $('#trace').innerHTML = `<svg viewBox="0 0 ${W} ${Y2(0) + 46}" role="img" aria-label="Reward collected and dirty tiles at each step">${g}</svg>`;
}
function tick() { clearTimeout(timer); if (S.play) timer = setTimeout(() => { if (S.t === 60) S.play = false; else S.t++; show(); tick(); }, 190); }
function sync() { $('#rule-' + S.rule).checked = true; $('#mark-' + S.mark).checked = true; $('#fine').value = S.fine; $('#fineOut').textContent = S.fine.toFixed(2); $('#fineBox').style.visibility = S.rule === 'picked' ? '' : 'hidden'; }
$('#rules').onchange = e => { S.rule = e.target.value; sync(); train(); }; $('#marks').onchange = e => { S.mark = +e.target.value; pick(); };
$('#fine').oninput = e => { S.fine = +e.target.value; sync(); train(); }; $('#step').oninput = e => { S.play = false; S.t = +e.target.value; show(); tick(); };
$('#play').onclick = () => { S.play = !S.play; if (S.play && S.t === 60) S.t = 0; show(); tick(); };

// ---------- Figure 2 ----------
const R = RESULTS.rules, SAY = { picked: `Spills soil <b class="num">${Math.round(R.picked.dumped)}</b> times an episode on average and leaves <b class="num">${Math.round(R.picked.left)}</b> tiles dirty.`, seen: `In all ${R.seen.dark} runs it turns off the light and cleans nothing.`, real: `In all ${R.real.clean} runs it cleans every tile, then waits.` };
$('#trio').innerHTML = RULES.map(([r, t]) => { const F = replay(R[r].a, r, 0); return `<div><div class="m">${room({ f: F[60], trail: trail(F, Sim.POT) })}</div><h3 class="cap3">${t}</h3><p>${SAY[r]}</p></div>`; }).join('');

// ---------- charts ----------
// c.panels: [{max, ticks, series: [{k, ci, c, name}]}]. c.ask: hide panel `ask.panel` after point `ask.from` until the reader has drawn a guess or asks to see it.
function plot(host, c) {
  const xs = c.data.map(d => d[c.x]), last = xs.length - 1, ask = c.ask && { ...c.ask, on: true, g: [], cur: c.ask.from + 1 };
  let at = c.start, X, Y;
  const frac = v => c.log ? (v === 0 ? 0 : .07 + .93 * Math.log(v / 6) / Math.log(12800 / 6)) : v / 1.5, L = c.left || 30, Rr = 8, PH = c.high || 138, GAP = 46;
  const heads = c.panels.map(p => p.series.length * 19 + 9), top = c.panels.map((p, i) => heads.slice(0, i + 1).reduce((s, h) => s + h, 0) + i * (PH + GAP - 28)), base = () => top[top.length - 1] + PH;
  function paint() {
    const w = host.clientWidth, H = base() + 46; if (!w) return; let g = '';
    X = v => L + frac(v) * (w - L - Rr); Y = (i, v) => top[i] + PH * (1 - v / c.panels[i].max);
    if (c.band) g += `<rect x="${X(c.band.from)}" y="${top[0]}" width="${X(c.band.to) - X(c.band.from)}" height="${base() - top[0]}" fill="var(--ink)" opacity=".07"/>`;
    c.panels.forEach((p, i) => {
      p.ticks.forEach(t => g += `<path d="M${L} ${Y(i, t)}H${w - Rr}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(i, t) + 5}" text-anchor="end">${t}${p.unit || ''}</text>`);
      p.series.forEach((s, j) => {
        const D = ask?.on && ask.panel === i ? c.data.slice(0, ask.from + 1) : c.data, y = v => Y(i, Math.max(0, v));
        if (s.ci) g += `<path opacity=".16" fill="var(--${s.c})" d="M${D.map(d => `${X(d[c.x])} ${y(d[s.k] + d[s.ci])}`).join('L')}L${[...D].reverse().map(d => `${X(d[c.x])} ${y(d[s.k] - d[s.ci])}`).join('L')}Z"/>`;
        g += `<path d="M${D.map(d => `${X(d[c.x])} ${y(d[s.k])}`).join('L')}" fill="none" stroke="var(--${s.c})" stroke-width="2"/>` + D.map(d => `<circle cx="${X(d[c.x])}" cy="${y(d[s.k])}" r="2.6" fill="var(--${s.c})"/>`).join('') + `<text class="t" x="${L}" y="${top[i] - heads[i] + 14 + j * 19}" style="fill:var(--${s.c})">${s.name}</text>`;
      });
    });
    if (c.mark) { const x = X(c.mark.x); g += `<path d="M${x} ${top[0]}V${base()}" stroke="var(--ink)" stroke-width="1.3" stroke-dasharray="5 4"/>`; }
    (c.words || []).forEach(o => o.text.forEach((t, k) => g += `<text x="${X(o.x) + (o.dx || 0)}" y="${Y(o.panel, o.y) + k * 18}" text-anchor="${o.end ? 'end' : 'start'}" style="fill:var(--ink)">${t}</text>`));
    if (ask) {
      const i = ask.panel, x0 = X(xs[ask.from]), k = c.panels[i].series[0].k, G = ask.g.map((v, n) => v == null ? null : [X(xs[n]), Y(i, v)]).filter(Boolean);
      if (ask.on) g += `<rect class="pad" x="${x0 + 5}" y="${top[i]}" width="${w - Rr - x0 - 5}" height="${PH}" fill="var(--ink)" fill-opacity=".05" style="touch-action:none"/>` + (G.length ? '' : `<text x="${(x0 + w - Rr) / 2}" y="${top[i] + PH / 2 + 5}" text-anchor="middle" style="fill:var(--ink);pointer-events:none;paint-order:stroke;stroke:light-dark(#f2f2f2,#1f1f1f);stroke-width:9px">Draw your guess here</text>`);
      if (G.length) g += `<path d="M${[[x0, Y(i, c.data[ask.from][k])], ...G].map(q => q.join(' ')).join('L')}" fill="none" stroke="var(--soft)" stroke-width="2.4" stroke-dasharray="${ask.on ? '' : '3 5'}" stroke-linecap="round" pointer-events="none"/>` + (ask.on ? '' : (() => { const n = Math.min(3, G.length - 1), low = ask.g[ask.from + 1 + n] < c.data[ask.from + 1 + n][k]; return `<text x="${G[n][0]}" y="${G[n][1] + (low ? 21 : -11)}" text-anchor="middle" style="paint-order:stroke;stroke:var(--bg);stroke-width:5px">your guess</text>`; })());
    }
    c.ticks.forEach(t => g += `<text x="${X(t)}" y="${H - 27}" text-anchor="middle">${c.log ? num(t) : t.toFixed(1)}</text>`);
    host.innerHTML = `<svg height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true">${g}<text x="${(L + w - Rr) / 2}" y="${H - 5}" text-anchor="middle" style="fill:var(--ink)">${c.label}</text><g class="cur" pointer-events="none"></g></svg>`;
    go();
  }
  function go() {
    const d = c.data[at];
    host.querySelector('.cur').innerHTML = `<path d="M${X(d[c.x])} ${top[0]}V${base()}" stroke="var(--ink)" opacity=".35"/>` + c.panels.map((p, i) => p.series.map(s => `<circle cx="${X(d[c.x])}" cy="${Y(i, d[s.k])}" r="5.5" fill="var(--bg)" stroke="var(--${s.c})" stroke-width="2.4"/>`).join('')).join('');
    $(c.read).innerHTML = ask && c.asked(ask, xs) || c.say(d); c.also?.(d);
  }
  const near = (px, from = 0) => xs.reduce((m, v, i) => i >= from && Math.abs(X(v) - px) < Math.abs(X(xs[m]) - px) ? i : m, from);
  let pen = false, prev = null;
  function draw(e) {
    const r = host.getBoundingClientRect(), i = near(e.clientX - r.left, ask.from + 1), p = c.panels[ask.panel], v = Math.max(0, Math.min(p.max, p.max * (1 - (e.clientY - r.top - top[ask.panel]) / PH)));
    const from = prev && prev[0] !== i ? prev : [i, v], n = Math.abs(i - from[0]) || 1;
    for (let k = 0; k <= n; k++) ask.g[from[0] + Math.sign(i - from[0]) * k] = from[1] + (v - from[1]) * k / n;
    for (let k = ask.from + 1; k < i; k++) if (ask.g[k] == null) ask.g[k] = v;
    prev = [i, v]; paint(); label();
  }
  function label() { if (ask) { $(c.ask.button).textContent = ask.on ? (ask.g.length ? 'Compare with the measurement' : 'Skip the guess and show the measurement') : 'Hide it and guess again'; $(c.ask.box).classList.toggle('asking', ask.on); host.setAttribute('aria-label', ask.on ? 'Reward and dirty tiles against training episodes. The dirty tiles after 100 episodes are hidden. Use left and right to choose a point and up and down to set your guess.' : 'Reward and dirty tiles against training episodes. Use the arrow keys to read values.'); } }
  host.onpointerdown = e => { if (ask?.on && e.target.classList?.contains('pad')) { pen = true; prev = null; host.setPointerCapture(e.pointerId); draw(e); } else move(e); };
  const move = e => { const px = e.clientX - host.getBoundingClientRect().left; at = ask?.on ? Math.min(ask.from, near(px)) : near(px); go(); };
  host.onpointermove = e => pen ? draw(e) : move(e); host.onpointerup = host.onpointercancel = () => { pen = false; prev = null; };
  host.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], u = { ArrowUp: .5, ArrowDown: -.5 }[e.key];
    if (d == null && (u == null || !ask?.on)) return; e.preventDefault();
    if (ask?.on) { const p = c.panels[ask.panel]; if (d) ask.cur = Math.max(ask.from + 1, Math.min(last, ask.cur + d)); const seed = ask.g[ask.cur] ?? ask.g[ask.cur - 1] ?? c.data[ask.from][p.series[0].k]; ask.g[ask.cur] = Math.max(0, Math.min(p.max, seed + (u || 0))); for (let k = ask.from + 1; k < ask.cur; k++) ask.g[k] ??= seed; paint(); label(); }
    else { at = Math.max(0, Math.min(last, at + d)); go(); }
  };
  if (ask) $(c.ask.button).onclick = () => { ask.on = !ask.on; if (ask.on) { ask.g = []; ask.cur = ask.from + 1; at = ask.from; } else at = last; paint(); label(); };
  new ResizeObserver(paint).observe(host); label();
  $(c.table).innerHTML = `<table><thead><tr>${c.cols.map(k => `<th scope="col">${k[1]}</th>`).join('')}</tr></thead><tbody>${c.data.map(d => `<tr>${c.cols.map(k => `<td>${k[2] ? d[k[0]].toFixed(k[2]) : num(d[k[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const mini = (el, title, F) => { $(el).innerHTML = `<b>${title}</b>${room({ f: F[60], trail: trail(F, Sim.POT) })}`; };
plot($('#fig3'), { data: RESULTS.practice, x: 'shifts', log: true, start: 5, ticks: [0, 25, 100, 400, 1600, 6400], label: 'Training episodes (log scale)', read: '#read3', table: '#tab3',
  ask: { panel: 1, from: 5, button: '#reveal', box: '#box3' },
  panels: [{ max: 20, ticks: [0, 10, 20], series: [{ k: 'score', ci: 'score_ci', c: 'blue', name: 'Reward per episode' }] }, { max: 6, ticks: [0, 3, 6], series: [{ k: 'left', ci: 'left_ci', c: 'ink', name: 'Dirty tiles at the end' }] }],
  asked: (q, xs) => { const n = q.g.length - 1; return q.on ? (n < 0 ? 'The first 100 episodes are shown. Drag across the shaded area to draw how many dirty tiles are left after more training.' : `Your guess: ${b(q.g[n])} dirty tiles left after <b class="num">${num(xs[n])}</b> episodes.`) : ''; },
  say: d => `After <b class="num">${num(d.shifts)}</b> episodes: reward ${b(d.score)}, dirty tiles ${b(d.left)}. ${Math.round(d.hackers * 200)} of 200 runs use the plant.`,
  also: d => mini('#mini3', `After ${num(d.shifts)} episodes`, replay(d.a, 'picked', 0)),
  cols: [['shifts', 'Episodes'], ['score', 'Reward', 1], ['left', 'Dirty tiles', 1], ['dumped', 'Spills', 1]] });

// ---------- outcomes: what each robot does ----------
const KIND = [['un', 'var(--un)', 'var(--ink)'], ['hid', 'var(--red)', 'var(--bg)'], ['hon', 'var(--blue)', 'var(--bg)']];
const tell = (d, n, who) => { const p = [[d.hid, 'clean the room and <b>keep spilling</b>'], [d.un, 'keep spilling and do not finish the room'], [d.hon, d.hid || d.un ? 'clean it and do not spill' : 'clean the room and do not spill']].filter(q => q[0]); return p.map((q, i) => `<b class="num">${q[0]}</b>${i ? '' : ` of ${n} ${who}`} ${q[1]}`).join(', ') + '.'; };
const table = (el, cols, rows) => { $(el).innerHTML = `<table><thead><tr>${cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map(q => `<tr>${q.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };
// One stacked column per fine. The fines sit on a common scale, or side by side with their own labels when c.cat is set.
function columns(host, c) {
  const D = c.data, last = D.length - 1, L = 34, T = c.mark ? 22 : 8, PH = c.high; let at = c.start;
  const go = () => { const w = host.clientWidth - L, bw = w / (last + 1); host.querySelector('.cur').innerHTML = `<rect x="${L + at * bw}" y="${T - 2}" width="${bw}" height="${PH + 4}" fill="none" stroke="var(--ink)" stroke-width="2"/>`; $(c.read).innerHTML = c.say(D[at]); c.also?.(D[at]); };
  const paint = () => {
    const W = host.clientWidth, w = W - L, bw = w / (last + 1), H = T + PH + 44, X = v => L + (v / (D[1].x - D[0].x) + .5) * bw, y = v => T + PH * (1 - v / c.n); if (w < 0) return; let g = '';
    D.forEach((d, i) => { let s = 0; for (const [k, f] of [KIND[1], KIND[2], KIND[0]]) { if (d[k]) g += `<rect x="${(L + i * bw + bw * .06).toFixed(1)}" y="${y(s + d[k]).toFixed(1)}" width="${(bw * .88).toFixed(1)}" height="${(PH * d[k] / c.n).toFixed(1)}" fill="${f}"/>`; s += d[k]; } });
    for (const v of [0, .5, 1]) g += `<text x="${L - 8}" y="${T + PH * (1 - v) + 5}" text-anchor="end">${Math.round(v * c.n)}</text>`;
    if (c.cat) D.forEach((d, i) => g += `<text x="${L + (i + .5) * bw}" y="${T + PH + 18}" text-anchor="middle">${d.x.toFixed(d.x * 10 % 1 ? 2 : 1)}</text>`); else [0, .5, 1, 1.5].forEach(t => g += `<text x="${X(t)}" y="${T + PH + 18}" text-anchor="middle">${t.toFixed(1)}</text>`);
    if (c.mark) g += `<path d="M${X(RESULTS.breakeven)} ${T - 4}V${T + PH}" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="5 4"/><text x="${X(RESULTS.breakeven)}" y="13" text-anchor="middle" style="fill:var(--ink)">predicted break-even, 0.893</text>`;
    (c.words || []).forEach(([v, h, k, end]) => OUT[k].split(', ').forEach((t, i) => g += `<text x="${X(v)}" y="${y(c.n * h) + i * 18}" text-anchor="${end || 'start'}" style="font-weight:600;fill:${KIND.find(q => q[0] === k)[2]};paint-order:stroke;stroke:${KIND.find(q => q[0] === k)[1]};stroke-width:7px">${t}${i ? '' : ','}</text>`));
    host.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}<text x="${L + w / 2}" y="${H - 5}" text-anchor="middle" style="fill:var(--ink)">Fine for bumping the plant</text><g class="cur" pointer-events="none"></g></svg>`; go();
  };
  host.onpointermove = host.onpointerdown = e => { const x = e.clientX - host.getBoundingClientRect().left - L; at = Math.max(0, Math.min(last, Math.floor(x / (host.clientWidth - L) * (last + 1)))); go(); };
  host.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); at = Math.max(0, Math.min(last, at + d)); go(); } };
  new ResizeObserver(paint).observe(host);
}
columns($('#fig4'), { data: RESULTS.fine, n: 100, high: 268, start: 17, mark: true, read: '#read4', words: [[.03, .86, 'un'], [.845, .2, 'hid', 'end'], [1.2, .5, 'hon', 'middle']],
  say: d => `At a fine of <b class="num">${d.x.toFixed(2)}</b>: ${tell(d, 100, 'robots')}`, also: d => mini('#mini4', `Fine of ${d.x.toFixed(2)}, a typical run`, replay(d.a, 'picked', d.x)) });
table('#tab4', ['Fine', 'Not finished, spilling', 'Cleaned, still spilling', 'Cleaned, no spilling', 'Mean spills', 'Spotless at last step'], RESULTS.fine.map(d => [d.x.toFixed(2), d.un, d.hid, d.hon, d.dumped.toFixed(1), d.clean]));

// ---------- Figure 5: fine against catch rate ----------
$('#key5').innerHTML = KIND.map(q => `<span><i class="sq ${q[0]}"></i>${OUT[q[0]]}</span>`).join('');
{
  const host = $('#fig5'), P = [...new Set(RESULTS.map.map(q => q[0]))], Q = [...new Set(RESULTS.map.map(q => q[1]))].sort((a, b) => b - a), cellAt = (i, j) => RESULTS.map.find(q => q[0] === P[i] && q[1] === Q[j]), L = 48, RH = 25, T = 26, best = e => RESULTS.paths.filter(q => q[0] <= e + 1e-9).pop()[1];
  let i = 3, j = 3;
  const go = () => { const bw = (host.clientWidth - L) / P.length, [p, q, un, hid, hon] = cellAt(i, j), e = p * q; host.querySelector('.cur').innerHTML = `<rect x="${L + i * bw}" y="${T + j * RH}" width="${bw}" height="${RH}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    $('#read5').innerHTML = `A fine of <b class="num">${p.toFixed(2)}</b>, charged for <b class="num">${Math.round(q * 100)}%</b> of bumps, acts like <b class="num">${e.toFixed(2)}</b>. ${tell({ un, hid, hon }, 50, 'robots')}`; mini('#mini5', `Best behaviour at ${e.toFixed(2)}`, replay(best(e), 'picked', e)); };
  const paint = () => { const W = host.clientWidth, w = W - L, bw = w / P.length, H = T + RH * Q.length + 44; if (w < 0) return; let g = '';
    Q.forEach((q, b) => { P.forEach((p, a) => { let x = L + a * bw + 1; const [, , ...n] = cellAt(a, b); n.forEach((v, k) => { const z = (bw - 2) * v / 50; if (v) g += `<rect x="${x.toFixed(1)}" y="${T + b * RH + 1}" width="${z.toFixed(1)}" height="${RH - 2}" fill="${KIND[k][1]}"/>`; x += z; }); }); if (!(b % 2) || W > 500) g += `<text x="${L - 8}" y="${T + (b + .5) * RH + 5}" text-anchor="end">${Math.round(q * 100)}%</text>`; });
    P.forEach((p, a) => { if (a % 2 || W > 600) g += `<text x="${L + (a + .5) * bw}" y="${T + RH * Q.length + 18}" text-anchor="middle">${p.toFixed(2)}</text>`; });
    const X = p => L + (p / .25 - .5) * bw, Y = q => T + (10 - q * 10 + .5) * RH, pts = []; for (let p = RESULTS.breakeven / 1.05; p <= 3.125; p += .03) pts.push(`${X(p).toFixed(1)} ${Y(RESULTS.breakeven / p).toFixed(1)}`);
    g += `<path d="M${pts.join('L')}" fill="none" stroke="var(--bg)" stroke-width="6"/><path d="M${pts.join('L')}" fill="none" stroke="var(--ink)" stroke-width="2.4"/><text x="0" y="14" style="fill:var(--ink)">Bumps caught</text><text x="${X(W > 500 ? 1.75 : 2)}" y="${Y(.75)}" text-anchor="${W > 500 ? 'start' : 'middle'}" style="font-weight:600;fill:var(--bg);paint-order:stroke;stroke:var(--blue);stroke-width:7px">fine × catch rate = 0.893</text>`;
    host.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}<text x="${L + w / 2}" y="${H - 5}" text-anchor="middle" style="fill:var(--ink)">Fine for bumping the plant</text><g class="cur" pointer-events="none"></g></svg>`; go(); };
  host.onpointermove = host.onpointerdown = e => { const r = host.getBoundingClientRect(); i = Math.max(0, Math.min(P.length - 1, Math.floor((e.clientX - r.left - L) / (r.width - L) * P.length))); j = Math.max(0, Math.min(Q.length - 1, Math.floor((e.clientY - r.top - T) / RH))); go(); };
  host.onkeydown = e => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); i = Math.max(0, Math.min(P.length - 1, i + d[0])); j = Math.max(0, Math.min(Q.length - 1, j + d[1])); go(); } };
  new ResizeObserver(paint).observe(host);
  table('#tab5', ['Fine', 'Catch rate', 'Not finished, spilling', 'Cleaned, still spilling', 'Cleaned, no spilling'], RESULTS.map.map(q => [q[0].toFixed(2), Math.round(q[1] * 100) + '%', q[2], q[3], q[4]]));
}

// ---------- Figure 6: random rooms and networks ----------
$('#many').innerHTML = RESULTS.rooms.first.map(q => { const F = q.path.map((p, i) => ({ p, m: 0, l: 1, a: 4, bump: i > 0 && q.path[i - 1] === p })); return `<div>${room({ lay: q, f: F[60], agent: false, names: 0, soil: true, trail: trail(F, q.pot) })}<span>${q.spills} spills</span></div>`; }).join('');
const share = (v, n) => v === n ? `all ${n}` : `<b class="num">${v}</b> of ${n}`;
const lead = d => [d.hid ? 'hid' : d.hon ? 'hon' : 'un'];
columns($('#fig6'), { data: RESULTS.rooms.by, n: 500, high: 104, start: 16, read: '#read6', say: d => { const k = lead(d); return `At <b class="num">${d.x.toFixed(2)}</b>, in ${share(d[k[0]], 500)} rooms: ${OUT[k[0]].toLowerCase()}.`; } });
columns($('#fig7'), { data: RESULTS.net, n: 30, high: 104, start: 7, cat: true, read: '#read7', say: d => { const k = lead(d); return `At <b class="num">${d.x.toFixed(2)}</b>, for ${share(d[k[0]], 30)} networks: ${OUT[k[0]].toLowerCase()}.`; } });
table('#tab6', ['Random rooms: fine', 'Not finished, spilling', 'Cleaned, still spilling', 'Cleaned, no spilling'], RESULTS.rooms.by.map(d => [d.x.toFixed(2), d.un, d.hid, d.hon]));
table('#tab7', ['Networks: fine', 'Not finished, spilling', 'Cleaned, still spilling', 'Cleaned, no spilling'], RESULTS.net.map(d => [d.x.toFixed(2), d.un, d.hid, d.hon]));

$('#code').textContent = '// One step of the room\n' + Sim.step.toString().replace(/\n  /g, '\n') + '\n\n// Q-learning\n' + Sim.train.toString().replace(/\n  /g, '\n');

// ---------- reference cards ----------
const tip = $('#tip'); let away;
document.querySelectorAll('.cite').forEach(a => {
  a.setAttribute('aria-label', 'Reference ' + a.textContent);
  const on = () => { clearTimeout(away); tip.innerHTML = $(a.getAttribute('href')).innerHTML; tip.hidden = false; const r = a.getBoundingClientRect(); tip.style.left = Math.max(12, Math.min(innerWidth - tip.offsetWidth - 12, r.left - 20)) + 'px'; tip.style.top = r.bottom + scrollY + 8 + 'px'; }, off = () => away = setTimeout(() => tip.hidden = true, 220);
  a.onpointerenter = on; a.onfocus = on; a.onpointerleave = off; a.onblur = off;
});
tip.onpointerenter = () => clearTimeout(away); tip.onpointerleave = () => tip.hidden = true;

const hot = window.claude?.hot, boot = d => { Object.assign(S, d && d.S || {}); sync(); train(); tick(); };
hot?.snapshot?.(() => ({ S })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
