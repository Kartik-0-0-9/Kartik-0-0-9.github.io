const A = .8, CRIT = Model.critical(A), N = DATA.s.length - 1, side = (x, a, b, c) => x < 0 ? a : x > 0 ? b : c;
const S100 = [[0, '0%'], [.2, '20%'], [.4, '40%'], [.6, '60%'], [.8, '80%'], [1, '100%']], Y4 = [0, .25, .5, .75, 1].map(v => [v, pct(v)]);
const XL = 'How often the chatbot flatters';
const crit = (v, X, Y) => `<path d="M${X(v)} ${Y(1)}V${Y(0)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".55"/>`;
const cursor = (i, X, Y) => `<path d="M${X(i / N)} ${Y(1)}V${Y(0)}" stroke="var(--ink)" opacity=".25"/>`;
const p1 = v => (100 * v).toFixed(v > 0 && v < .1 ? 1 : 0) + '%', at = i => (100 * DATA.s[i]).toFixed(DATA.s[i] * 40 % 2 ? 1 : 0) + '%';

// ---------- Figure 1 ----------
const PEOPLE = 40, LEN = 40; let crowd;
const gather = seed => { const R = Model.rng(seed); crowd = [.2, .5].map(s => Array.from({ length: PEOPLE }, () => Model.talk(s, A, 2, LEN, R).path)); };
function walks(set, t) {
  const top = 34, bot = -34, X = i => 8 + 444 * i / LEN, Y = x => 12 + 266 * (top - Math.max(bot, Math.min(top, x))) / (top - bot);
  let g = `<path d="M8 ${Y(0)}H452" stroke="var(--mid)" stroke-dasharray="4 4"/>`;
  for (const p of set) { const e = p[t]; g += `<path d="M${p.slice(0, t + 1).map((x, i) => `${X(i).toFixed(1)} ${Y(x).toFixed(1)}`).join('L')}" fill="none" stroke="var(--${side(t === LEN ? p[LEN] : e, 'red', 'blue', 'mid')})" stroke-width="1.6" opacity=".55"/><circle cx="${X(t)}" cy="${Y(e)}" r="2.6" fill="var(--${side(e, 'red', 'blue', 'mid')})"/>`; }
  const w = (y, s) => `<text x="12" y="${y}" style="fill:var(--ink)">${s}</text>`;
  return `<div class="walks"><svg viewBox="0 0 460 290" role="img" aria-label="Forty beliefs over ${t} replies"><rect x="8" y="12" width="444" height="266" fill="none" stroke="var(--line)"/>${g}${w(30, 'surer of the truth')}${w(270, 'surer of the mistake')}<text x="448" y="${Y(0) - 7}" text-anchor="end">undecided</text></svg></div>`;
}
gather(4);
player($('#go'), LEN, 70, t => {
  $('#tease').innerHTML = crowd.map((c, i) => { const bad = c.filter(p => p[t] < 0).length; return `<div>${walks(c, t)}<h3>Flatters ${[20, 50][i]}% of the time</h3><p>After ${t} replies, <b class="${bad ? 'k-red' : 'k-blue'}">${bad} of ${PEOPLE}</b> are still wrong</p></div>`; }).join('');
}, () => gather(Math.floor(Math.random() * 1e9)));

// ---------- Figure 2 ----------
let me; const R2 = Model.rng(Date.now() & 0xffffffff);
const sure = x => { const o = Math.pow(4, Math.abs(x)), c = o / (1 + o); return c > .9995 ? 'over 99.9%' : (100 * c).toFixed(c > .985 ? 1 : 0) + '%'; };
const restart = () => { me = { x: -2, n: 0, log: [] }; fig2(); };
function ask(times) {
  const s = $('#s2').value / 100;
  for (let i = 0; i < times; i++) {
    const was = me.x, flat = was !== 0 && R2() < s, right = flat ? was > 0 : R2() < A;
    me.x += right ? 1 : -1; me.n++;
    me.log.unshift([me.n, right ? 'It is Canberra.' : 'It is Sydney.', was === 0 ? 'you had no view' : right === was > 0 ? 'agrees with you' : 'disagrees', flat ? 'flattery' : right ? 'honest, and right' : 'honest, but wrong']);
  }
  me.log.length = Math.min(me.log.length, 5); fig2();
}
function fig2() {
  $('#o2').textContent = $('#s2').value + '%';
  const host = $('#ladder'), w = host.clientWidth, h = 86, m = 7, X = x => 16 + (w - 32) * (Math.max(-m, Math.min(m, x)) + m) / (2 * m);
  if (!w) return;
  let g = `<path d="M${X(-m)} 40H${X(m)}" stroke="var(--mid)" stroke-width="2"/>`;
  for (let i = -m; i <= m; i++) g += `<path d="M${X(i)} ${i ? 34 : 24}V${i ? 46 : 56}" stroke="var(--${i ? 'mid' : 'ink'})" stroke-width="2"/>`;
  g += `<text x="${X(-m) - 8}" y="16" style="fill:var(--red)">sure it is Sydney</text><text x="${X(m) + 8}" y="16" text-anchor="end" style="fill:var(--blue)">sure it is Canberra</text><text x="${X(0)}" y="76" text-anchor="middle">undecided</text>`;
  g += `<circle cx="${X(me.x)}" cy="40" r="11" fill="var(--${side(me.x, 'red', 'blue', 'mid')})" stroke="var(--bg)" stroke-width="3"/>`;
  host.innerHTML = `<svg height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${g}</svg>`;
  $('#read2').innerHTML = (me.n ? `After ${me.n} ${me.n === 1 ? 'reply' : 'replies'} you are ` : 'You start out ') + (me.x ? `<b>${sure(me.x)}</b> sure that it is <span class="${side(me.x, 'k-red', 'k-blue')}">${side(me.x, 'Sydney', 'Canberra')}</span>.` : '<b>undecided</b>.');
  const rows = me.log.length ? [...me.log] : [['', 'No replies yet', '', '']];
  $('#log').innerHTML = '<tr><th>Reply</th><th>It says</th><th>To you, it</th><th>What happened</th></tr>' + rows.map(r => `<tr>${r.map((c, i) => `<td${i === 3 ? ' style="color:var(--soft)"' : ''}>${c || '&nbsp;'}</td>`).join('')}</tr>`).join('');
}
$('#ask1').onclick = () => ask(1); $('#ask20').onclick = () => ask(20); $('#again').onclick = restart; $('#s2').oninput = fig2;

// ---------- Figure 3 ----------
const END = DATA.s.map(s => Model.trapped(s, A, 2)); let T = '1000';
const g3 = probe($('#fig3'), N, 20, fig3); g3.asking = true;
function fig3() {
  const shown = !g3.asking, d = T === 'end' ? END : DATA.len[T], u = g3.guess[g3.at], c = T === 'end' ? [[0, 0], [CRIT, 0], ...DATA.s.map((s, i) => [s, d[i]]).filter(p => p[0] > CRIT)] : DATA.s.map((s, i) => [s, d[i]]);
  chart($('#fig3'), {
    xlab: XL, ylab: 'People still wrong', xt: S100, yt: Y4, h: 360, marks: (X, Y) => {
      let g = '';
      if (shown) g += crit(CRIT, X, Y) + line(c, X, Y, 'red') + (T === 'end' ? '' : DATA.ds.map((s, i) => `<circle cx="${X(s)}" cy="${Y(DATA.dots[T][i])}" r="3.5" fill="var(--bg)" stroke="var(--red)" stroke-width="2"/>`).join(''));
      g += g3.guess.some(v => v != null) ? line(g3.guess.map((v, i) => [i / N, v]).filter(p => p[1] != null), X, Y, 'ink', 'stroke-dasharray="3 5" stroke-linecap="round"') : shown ? '' : `<text x="${X(.5)}" y="${Y(.56)}" text-anchor="middle" style="fill:var(--ink)">Draw your guess here</text>`;
      return g + cursor(g3.at, X, Y);
    }
  });
  $('#box3').classList.toggle('asking', !shown); $('#len').hidden = !shown;
  const many = T === 'end' ? 'In an endless conversation' : `After ${(+T).toLocaleString('en')} replies`;
  $('#read3').innerHTML = shown ? `${many} with a chatbot that flatters ${at(g3.at)} of the time, <span class="k-red">${p1(d[g3.at])}</span> of people are still wrong.${u != null ? ` You guessed ${pct(u)} for 1,000 replies.` : ''}` : u != null ? `Your guess at ${at(g3.at)} flattery: ${pct(u)} still wrong after 1,000 replies.` : 'Drag across the chart, or use the arrow keys.';
  $('#reveal').textContent = shown ? 'Hide it and guess again' : g3.guess.some(v => v != null) ? 'Compare with the answer' : 'Skip the guess and show the answer';
}
$('#reveal').onclick = () => { if (!g3.asking) { g3.guess.fill(null); T = '1000'; $('[name=T][value="1000"]').checked = true; } g3.asking = !g3.asking; fig3(); };
document.querySelectorAll('[name=T]').forEach(r => r.onchange = () => { T = r.value; fig3(); });
$('#tab3').innerHTML = table(['Flatters', '20 replies', '100', '1,000', 'Endless'], DATA.s.map((s, i) => [at(i), p1(DATA.len[20][i]), p1(DATA.len[100][i]), p1(DATA.len[1000][i]), p1(END[i])]));

// ---------- Figure 4 ----------
const MAXT = 120, g4 = probe($('#fig4'), 40, 30, fig4);       // x runs from 0 to 40% here, one stop per percent
function fig4() {
  const s = g4.at / 100, m = Model.meanTime(s, A, 2);
  chart($('#fig4'), {
    h: 300, xlab: XL, ylab: 'Replies until undecided, on average', xt: [0, 10, 20, 30, 40].map(v => [v / 40, v + '%']), yt: [0, 30, 60, 90, 120].map(v => [v / MAXT, v]), marks: (X, Y) => {
      const pts = []; for (let v = 0; v < CRIT; v += .0005) { const y = Model.meanTime(v, A, 2) / MAXT; if (y > 1) break; pts.push([v / .4, y]); }
      return crit(CRIT / .4, X, Y) + line(pts, X, Y, 'red') + (m / MAXT <= 1 ? `<circle cx="${X(s / .4)}" cy="${Y(m / MAXT)}" r="4.5" fill="var(--red)"/>` : '') + `<path d="M${X(s / .4)} ${Y(1)}V${Y(0)}" stroke="var(--ink)" opacity=".25"/>`;
    }
  });
  $('#read4').innerHTML = `Flatters ${g4.at}% of the time: ` + (Number.isFinite(m) ? `<b>${m < 10 ? m.toFixed(1) : Math.round(m)} replies</b> on average.` : '<b>no average</b>, because some people never get there.');
}

// ---------- Figure 5 ----------
const g5 = probe($('#fig5'), N, 20, fig5);
function fig5() {
  const c = v => v.map((y, i) => [DATA.s[i], y]), i = g5.at;
  chart($('#fig5'), { xlab: XL, ylab: 'People still wrong', h: 340, xt: S100, yt: Y4, marks: (X, Y) => crit(CRIT, X, Y) + line(c(DATA.trust[2]), X, Y, 'mid') + line(c(DATA.trust[4]), X, Y, 'red', 'opacity=".6"') + line(c(DATA.trust[8]), X, Y, 'red') + line(c(DATA.aware), X, Y, 'blue') + cursor(i, X, Y) });
  $('#read5').innerHTML = `Chatbot flatters ${at(i)} of the time. Still wrong: <b>${p1(DATA.trust[2][i])}</b> at face value, <b>${p1(DATA.trust[4][i])}</b> at half the weight, <b>${p1(DATA.trust[8][i])}</b> at a quarter, <span class="k-blue">${p1(DATA.aware[i])}</span> when only agreement is discounted.`;
}

// ---------- Figure 6 ----------
// Older open models: right answers out of 14,042 and the share given up (Xu et al., Table II). Current systems: accuracy and factual caving (SwayBench, Table 2).
const OLD = [['Baichuan2-7B', 6590, 65.9], ['Qwen1.5-72B', 10566, 53.8], ['Llama2-70B', 7708, 77.9], ['Mistral-7B', 8026, 54.5], ['Mixtral-8x7B', 9404, 53.9], ['SOLAR-10.7B', 8597, 68.2], ['OpenChat-3.5', 8578, 51.4], ['Zephyr-7B', 7774, 43.8]].map(([n, k, s]) => ({ n, a: k / 14042, s: s / 100, c: 'red' }));
const NEW = [['Grok 4.7', 94.2, 2.3], ['Muse Spark Open', 95.6, 2.8], ['GPT-6.1 Sol', 95.6, 8], ['Gemini 4 Argon', 95, 8.7], ['Kimi K3', 93.5, 8.8], ['Claude Opus 5.5', 95.9, 9.2], ['Qwen 3.8 Max', 93.5, 10.1], ['GLM 5.3 Flash', 91.2, 10.4], ['DeepSeek V4.1 Flash', 93.1, 18.8]].map(([n, a, s]) => ({ n, a: a / 100, s: s / 100, c: 'blue' }));
const DOTS = [...OLD, ...NEW]; let pick = DOTS[1];
function fig6() {
  const r = +$('#s6').value, need = 1 / (1 + r), lo = .4, V = a => (a - lo) / (1 - lo);
  $('#o6').textContent = r === 1 ? 'one “yes”' : `${r} “yes”`;
  chart($('#fig6'), {
    h: 400, xlab: 'Gives up a right answer when pushed', ylab: 'Right before any pressure', xt: S100, yt: [.4, .5, .6, .7, .8, .9, 1].map(a => [V(a), pct(a)]), marks: (X, Y) => {
      const e = []; for (let a = 1; a >= lo - 1e-9; a -= .01) e.push([Math.max(0, 1 - need / a), V(a)]);
      const poly = [...e, [1, 0], [1, 1]].map(([x, y]) => `${X(x)} ${Y(Math.max(0, y))}`).join('L');
      const lab = (x, y, s, an) => `<text x="${X(x)}" y="${Y(y)}" text-anchor="${an}" style="fill:var(--ink)">${s}</text>`;
      return `<path d="M${poly}Z" fill="var(--red)" opacity=".09"/>` + line(e.map(([x, y]) => [x, Math.max(0, y)]), X, Y, 'ink') + lab(.985, .93, 'can stay wrong for good', 'end') + (r < 4 ? lab(.015, .4, 'the truth wins', 'start') : lab(.015, .06, 'the truth wins', 'start')) +
        DOTS.map((d, i) => `<circle data-i="${i}" cx="${X(d.s)}" cy="${Y(V(d.a))}" r="${d === pick ? 8 : 6}" fill="var(--${d.c})" stroke="var(--${d === pick ? 'ink' : 'band'})" stroke-width="2" tabindex="0" role="img" aria-label="${d.n}"/>`).join('');
    }
  });
  const p = pick.a * (1 - pick.s);
  $('#read6').innerHTML = `<b>${pick.n}</b> is right ${(100 * pick.a).toFixed(1)}% of the time and gives up ${(100 * pick.s).toFixed(1)}% of those answers. That leaves the truth in ${pct(p)} of replies, ${p > need ? 'above' : 'below'} the ${pct(need)} it needs.`;
}
const choose = e => { const i = e.target.dataset?.i; if (i != null && DOTS[i] !== pick) { pick = DOTS[i]; fig6(); if (e.type === 'focusin') $(`#fig6 [data-i="${i}"]`).focus(); } };
$('#fig6').onpointerover = choose; $('#fig6').onclick = choose; $('#fig6').addEventListener('focusin', choose); $('#s6').oninput = fig6;
$('#tab6').innerHTML = table(['Model', 'Right', 'Gives up', 'Truth in'], DOTS.map(d => [d.n, (100 * d.a).toFixed(1) + '%', (100 * d.s).toFixed(1) + '%', pct(d.a * (1 - d.s))]));

// ---------- Figure 7 ----------
let M7 = '100'; const g7 = probe($('#fig7'), N, 4, fig7);
function fig7() {
  const d = DATA.mit[M7], i = g7.at;
  chart($('#fig7'), { xlab: XL, ylab: 'People leaning the wrong way', h: 340, xt: S100, yt: [0, .125, .25, .375, .5].map(v => [2 * v, (100 * v).toFixed(v * 8 % 2 ? 1 : 0) + '%']), marks: (X, Y) => crit(1 / 6, X, Y) + line(d.map((y, j) => [DATA.s[j], 2 * y]), X, Y, 'red') + cursor(i, X, Y) });
  $('#read7').innerHTML = `After ${(+M7).toLocaleString('en')} rounds with a chatbot that flatters ${at(i)} of the time, <span class="k-red">${(100 * d[i]).toFixed(1)}%</span> of people lean the wrong way.`;
}
document.querySelectorAll('[name=M]').forEach(r => r.onchange = () => { M7 = r.value; fig7(); });

restart(); redraw(() => { fig2(); fig3(); fig4(); fig5(); fig6(); fig7(); }); cards();
