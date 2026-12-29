// Small helpers shared by the articles: element lookup, charts with a draw-your-guess mode, playback and reference cards.
const $ = s => document.querySelector(s), pct = v => Math.round(100 * v) + '%';
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;

// Steps a figure from 0 to `last` and back to rest. draw(t) paints frame t.
function player(btn, last, ms, draw, onStart) {
  let t = last, on = false, id;
  const show = () => { draw(t); btn.textContent = on ? 'Pause' : t === last ? 'Play' : 'Resume'; };
  const run = () => { clearTimeout(id); if (on) id = setTimeout(() => { if (t === last) on = false; else t++; show(); run(); }, ms); };
  btn.onclick = () => { on = !on; if (on && t === last) { t = 0; onStart?.(); } show(); run(); };
  show();
  return () => draw(t);
}

// A chart on a 0..1 by 0..1 frame. marks(X, Y) returns the SVG for the data.
function chart(host, { h = 320, xlab, ylab = '', xt, yt, marks, L = 48, R = 12, T = ylab ? 34 : 12, B = 48 }) {
  const w = host.clientWidth; if (!w) return;
  const X = v => L + (w - L - R) * v, Y = v => T + (h - T - B) * (1 - v);
  let g = yt.map(([v, s]) => `<path d="M${L} ${Y(v)}H${w - R}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${s}</text>`).join('');
  xt.forEach(([v, s], i) => { if (w > 480 || xt.length < 7 || i % 2 === 0) g += `<text x="${X(v)}" y="${h - 27}" text-anchor="middle">${s}</text>`; });
  g += `<text x="${(L + w - R) / 2}" y="${h - 5}" text-anchor="middle" style="fill:var(--ink)">${xlab}</text>` + marks(X, Y, w);
  if (ylab) g += `<text x="0" y="14" style="fill:var(--ink)">${ylab}</text>`;
  host.innerHTML = `<svg height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${g}</svg>`;
  host.geo = { L, R, T, B, h, w };
}
const line = (pts, X, Y, c, extra = '') => `<path d="M${pts.map(([a, b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('L')}" fill="none" stroke="var(--${c})" stroke-width="2.4" stroke-linejoin="round" ${extra}/>`;

// Pointer and arrow keys on a chart with n + 1 stops. Returns the live state; while state.asking, vertical position sets state.guess.
function probe(host, n, start, paint) {
  const st = { at: start, guess: Array(n + 1).fill(null), asking: false }; let down = false;
  const mark = e => {
    const r = host.getBoundingClientRect(), { L, R, T, B, h, w } = host.geo, was = st.at;
    st.at = Math.max(0, Math.min(n, Math.round((e.clientX - r.left - L) / (w - L - R) * n)));
    if (st.asking && down) {
      const y = Math.max(0, Math.min(1, 1 - (e.clientY - r.top - T) / (h - T - B)));
      const a = down === 'first' ? st.at : was, v0 = st.guess[a] ?? y;                      // fill any stops skipped by a fast stroke
      for (let i = Math.min(a, st.at); i <= Math.max(a, st.at); i++) st.guess[i] = a === st.at ? y : v0 + (y - v0) * Math.abs(i - a) / Math.abs(st.at - a);
      down = 'on';
    }
    paint();
  };
  host.onpointerdown = e => { down = 'first'; host.setPointerCapture(e.pointerId); mark(e); };
  host.onpointermove = e => { if (down || !st.asking) mark(e); };
  host.onpointerup = host.onpointercancel = () => { down = false; };
  host.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return; e.preventDefault();
    if (e.key === 'ArrowLeft') st.at = Math.max(0, st.at - 1); if (e.key === 'ArrowRight') st.at = Math.min(n, st.at + 1);
    if (st.asking && /Up|Down/.test(e.key)) st.guess[st.at] = Math.max(0, Math.min(1, (st.guess[st.at] ?? .5) + (e.key === 'ArrowUp' ? .05 : -.05)));
    paint();
  };
  return st;
}
const guessMarks = (g, n, X, Y) => { const p = g.map((v, i) => v == null ? null : [i / n, v]).filter(Boolean); return p.length ? line(p, X, Y, 'ink', 'stroke-dasharray="3 5" stroke-linecap="round"') + p.map(q => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="3" fill="var(--ink)"/>`).join('') : ''; };

// Reference cards on hover or focus.
function cards() {
  const tip = $('#tip'); let away;
  document.querySelectorAll('.cite').forEach(a => {
    const show = () => { clearTimeout(away); tip.innerHTML = $(a.getAttribute('href')).innerHTML; tip.hidden = false; const r = a.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(r.left + scrollX - 20, document.documentElement.clientWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = r.bottom + scrollY + 6 + 'px'; };
    const hide = () => away = setTimeout(() => tip.hidden = true, 200);
    a.onmouseenter = a.onfocus = show; a.onmouseleave = a.onblur = hide;
  });
  tip.onmouseenter = () => clearTimeout(away); tip.onmouseleave = () => tip.hidden = true;
}
const redraw = f => { f(); addEventListener('resize', f); document.fonts?.ready.then(f); };
