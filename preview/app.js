{
const E = Engine, { TODAY, catById, sum, addDays, monthOf, addMonths } = E;
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg'), tip = $('#tip');
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- words and numbers ---------- */
const usd = (c, d = 2) => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd0 = c => usd(Math.round(c / 100) * 100, 0);
const plus = c => (c > 0 ? '+' : '') + usd(c);
const short = c => { const v = Math.abs(c) / 100, s = c < 0 ? '−$' : '$'; return v >= 1e6 ? s + (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? s + Math.round(v / 1e3) + 'K' : s + Math.round(v).toLocaleString('en-US'); };
const dt = (s, o) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const day = s => dt(s, { month: 'short', day: 'numeric' }), full = s => dt(s, { month: 'long', day: 'numeric', year: 'numeric' });
const mon = ym => dt(ym + '-01', { month: 'short' }), month = ym => dt(ym + '-01', { month: 'long', year: 'numeric' });
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const toCents = v => Math.round(parseFloat(String(v).replace(/[$,\s]/g, '')) * 100);

const ICONS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', bank: 'M3 10l9-6 9 6H3zM6 10v7M10 10v7M14 10v7M18 10v7M4 20h16', pie: 'M12 3v9h9a9 9 0 11-9-9zM16 3.9A9 9 0 0120.500 8H16z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  wave: 'M3 15c3-8 6-8 9-3s6 4 9-4', target: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', down: 'M4 6l6 6 4-3 6 8M20 12v5h-5', chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', bars: 'M5 20V11M12 20V4M19 20v-6', brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', doc: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8h.01', plus: 'M12 5v14M5 12h14',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', wifi: 'M3 9c5-5 13-5 18 0M6.500 13c3-3 8-3 11 0M10 16.500c1-1 3-1 4 0M12 20h.01', tool: 'M14 7a4 4 0 015-4l-2.500 3 1.500 2 3-1a4 4 0 01-5 4L8 20l-3-3 8-8z', basket: 'M4 10h16l-2 10H6zM8 10l3-6M16 10l-3-6', fork: 'M7 3v7a2 2 0 004 0V3M9 12v9M17 3c-2 2-2 6 0 8v10', car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3', box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', heart: 'M12 20C5 15 3 12 3 9a4.500 4.500 0 019-1 4.500 4.500 0 019 1c0 3-2 6-9 11z', ball: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5 6c4 3 4 9 0 12M19 6c-4 3-4 9 0 12', paw: 'M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5zM6 11v.01M10 7v.01M14 7v.01M18 11v.01', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', repeat: 'M4 11a7 7 0 0112-4l3 3M19 5v5h-5M20 13a7 7 0 01-12 4l-3-3M5 19v-5h5', bag: 'M5 8h14l1 12H4zM9 8a3 3 0 016 0', ticket: 'M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4zM14 7v10', plane: 'M3 13l18-9-6 17-4-7z', gift: 'M4 10h16v10H4zM12 10v10M4 10V7h16v3M12 7c-5 0-5-4-2-4 2 0 2 4 2 4s0-4 2-4c3 0 3 4-2 4', hand: 'M12 20C5 15 3 12 3 9a4.500 4.500 0 019-1 4.500 4.500 0 019 1M14 16h7M17.500 12.500v7', book: 'M5 4h13v16H5zM9 4v16', card: 'M3 6h18v12H3zM3 10h18', in: 'M12 4v12M7 11l5 5 5-5M5 20h14', swap: 'M4 8h14l-3-3M20 16H6l3 3', help: 'M9 9a3 3 0 115 2c-1 1-2 1.500-2 3M12 18h.01', find: 'M11 4.500a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM16 16l4.500 4.500', up: 'M12 20V5M6 11l6-6 6 6', link: 'M9 15l6-6M8 11l-2 2a4 4 0 006 6l2-2M16 13l2-2a4 4 0 00-6-6l-2 2', file: 'M6 3h9l4 4v14H6zM12 17v-6M9 14l3-3 3 3', pen: 'M4 20l1-5L16 4l4 4L9 19z',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.box}"/></svg>`;

/* ---------- state ---------- */
let S = E.seed(), undo = [];
const START = { tx: { q: '', acct: '', cat: '', when: 'month', need: false, show: 40 }, ym: monthOf(TODAY), bills: 'list', cal: monthOf(TODAY), days: 90, buy: 0, buyDate: '2027-01-15', monthly: 0, rep: 'cats', when: 'year', trend: 'groceries', tables: {}, goalPlan: {} };
let U = structuredClone(START), view = 'home';
const act = (msg, fn, more) => { undo.push(JSON.stringify(S)); if (undo.length > 30) undo.shift(); fn(); render(); toast(msg, true, more); };
let toastT; const toast = (msg, canUndo, more = '') => { clearTimeout(toastT); $('#toast').innerHTML = `<span>${h(msg)}</span>${more}${canUndo ? '<button data-act="undo">Undo</button>' : ''}`; toastT = setTimeout(() => $('#toast').innerHTML = '', more ? 9000 : 5000); };
const acc = id => S.accounts.find(a => a.id === id), money = S => S.accounts.filter(a => ['cash', 'card'].includes(a.type));
const catList = [...E.CATS, ...E.EXTRA.filter(c => c.id !== 'none')];
const catOptions = sel => `<option value="none"${sel === 'none' ? ' selected' : ''}>Choose a category</option>` + [...new Set(catList.map(c => c.group))].map(g => `<optgroup label="${h(g)}">${catList.filter(c => c.group === g).map(c => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${h(c.name)}</option>`).join('')}</optgroup>`).join('');
const opt = (list, sel) => list.map(([v, t]) => `<option value="${h(v)}"${String(v) === String(sel) ? ' selected' : ''}>${h(t)}</option>`).join('');
const tabs = (name, list, sel, label) => `<div class="tabs" role="group" aria-label="${label}">${list.map(([v, t]) => `<button id="tab-${name}-${v}" data-act="set" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(sel)}">${t}</button>`).join('')}</div>`;
const top_ = (t, p = '', a = '') => `<div class="top"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="acts">${a}</div></div>`;

/* ---------- charts ---------- */
let charts = [];
const nice = (lo, hi, n = 4) => { const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw), a = Math.floor(lo / st) * st, out = []; for (let v = a; v < hi + st * .999; v += st) out.push(Math.round(v)); return out; };
// spec: {id, kind:'line'|'cols', title, labels, xt, series:[{name,color,data}], h, zero, ref:{v,label}, area}
function chart(spec) {
  charts.push(spec); const t = U.tables[spec.id], many_ = spec.series.length > 1;
  const legend = many_ ? `<div class="lg">${spec.series.map(s => `<span><i class="${spec.kind === 'cols' ? 'sq' : ''}" style="background:${s.color}"></i>${h(s.name)}</span>`).join('')}</div>` : '';
  const tbl = () => `<div class="scroll" style="max-height:${spec.h + 40}px;overflow-y:auto"><table><thead><tr><th>${spec.col || 'Month'}</th>${spec.series.map(s => `<th class="r">${h(s.name)}</th>`).join('')}</tr></thead><tbody>${spec.labels.map((l, i) => `<tr><td>${h(l)}</td>${spec.series.map(s => `<td class="r num">${s.data[i] == null ? '' : usd0(s.data[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<section class="panel"><header><h2>${spec.title}</h2><button class="link small" id="tb-${spec.id}" data-act="table" data-id="${spec.id}">${t ? 'Show chart' : 'Show as table'}</button></header>${spec.lead || ''}${t ? tbl() : `${legend}<div class="chart" id="c-${spec.id}" tabindex="0" role="img" aria-label="${h(spec.title)}. Use the left and right arrow keys to read values." style="height:${spec.h}px"></div>`}</section>`;
}
function draw() { for (const c of charts) { const el = $('#c-' + c.id); if (el) drawOne(el, c); } }
function drawOne(el, c) {
  const W = el.clientWidth, H = c.h, all = c.series.flatMap(s => s.data).filter(v => v != null).concat(c.ref ? c.ref.v : [], c.zero ? 0 : []);
  const ticks = nice(Math.min(...all), Math.max(...all), H < 180 ? 3 : 4), lo = ticks[0], hi = ticks.at(-1), L = 52, R = 14, T = 10, B = 26, n = c.labels.length;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B), band = (W - L - R) / n, x = c.kind === 'cols' ? i => L + band * (i + .5) : i => L + (W - L - R) * i / Math.max(1, n - 1);
  let s = ticks.map(t => `<path d="M${L} ${y(t)}H${W - R}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${short(t)}</text>`).join('');
  const xl = c.xt || c.labels, idx = xl.map((l, i) => l ? i : -1).filter(i => i >= 0), step = Math.ceil(idx.length / Math.max(2, Math.floor((W - L) / 56)));
  s += idx.filter((_, k) => k % step === 0).map(i => `<text x="${Math.min(W - R - 12, Math.max(L + 8, x(i)))}" y="${H - 6}" text-anchor="middle">${h(xl[i])}</text>`).join('');
  s += `<path class="cross" stroke="var(--axis)" stroke-width="1" d=""/>`;
  if (c.kind === 'cols') {
    const k = c.series.length, bw = Math.min(24, (band * .72 - 2 * (k - 1)) / k), y0 = y(0);
    s += c.labels.map((_, i) => c.series.map((z, j) => { const v = z.data[i], X = x(i) + (j - k / 2) * (bw + 2) + 1, Y = y(v), r = Math.min(4, Math.abs(y0 - Y)); return `<path fill="${z.color}" d="M${X} ${y0}V${Y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${y0}z"/>`; }).join('')).join('');
  } else {
    if (c.ref) s += `<path d="M${L} ${y(c.ref.v)}H${W - R}" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="lab" x="${W - R}" y="${y(c.ref.v) - 7}" text-anchor="end">${h(c.ref.label)}</text>`;
    for (const z of c.series) {
      const p = z.data.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean), d = 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'), e = p.at(-1);
      if (c.area) s += `<path d="${d}L${e[0]} ${y(Math.max(lo, 0))}L${p[0][0]} ${y(Math.max(lo, 0))}z" fill="${z.color}" opacity=".1"/>`;
      s += `<path d="${d}" fill="none" stroke="${z.color}" stroke-width="2"/><circle cx="${e[0]}" cy="${e[1]}" r="4.5" fill="${z.color}" stroke="var(--panel)" stroke-width="2"/>`;
    }
    if (c.mark) s += `<circle cx="${x(c.mark.i)}" cy="${y(c.mark.v)}" r="5.5" fill="var(--coral)" stroke="var(--panel)" stroke-width="2"/>`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" aria-hidden="true">${s}</svg>`;
  let cur = n - 1;
  const show = (i, px, py) => {
    cur = i; el.querySelector('.cross').setAttribute('d', `M${x(i)} ${T}V${H - B}`);
    tip.innerHTML = `${h(c.labels[i])}${c.series.filter(z => z.data[i] != null).map(z => `<div><i style="background:${z.color}"></i><b>${usd0(z.data[i])}</b> ${h(z.name)}</div>`).join('')}${c.ref ? `<div>${h(c.ref.label)}</div>` : ''}`;
    tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, px + 14 + w > innerWidth ? px - w - 14 : px + 14)) + 'px'; tip.style.top = Math.max(8, py - tip.offsetHeight - 10) + 'px';
  };
  const hide = () => { tip.hidden = true; el.querySelector('.cross')?.setAttribute('d', ''); };
  el.onpointermove = e => { const r = el.getBoundingClientRect(), X = e.clientX - r.left; show(Math.max(0, Math.min(n - 1, c.kind === 'cols' ? Math.floor((X - L) / band) : Math.round((X - L) / (W - L - R) * (n - 1)))), e.clientX, e.clientY); };
  el.onpointerleave = el.onblur = hide;
  el.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); const r = el.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, cur + k)); show(i, r.left + x(i), r.top + 40); };
}

/* ---------- shared pieces ---------- */
const months12 = E.monthsBack(12);
const spendRows = from => { const m = {}; for (const t of S.txns) if (t.date >= from) for (const p of E.parts(t)) if (E.isSpend(p.cat)) m[p.cat] = (m[p.cat] || 0) - p.amt; return Object.entries(m).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); };
const fromOf = w => ({ month: monthOf(TODAY) + '-01', three: addMonths(monthOf(TODAY), -2) + '-01', year: '2026-01-01' }[w]);
const PERIODS = [['month', 'This month'], ['three', 'Last 3 months'], ['year', 'This year']];
const whenBox = d => `<span class="when">${dt(d, { month: 'short' })}<b>${+d.slice(8)}</b></span>`;
const inDays = d => { const n = E.daysBetween(TODAY, d); return n < 0 ? `${many(-n, 'day')} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; };
const unsorted = () => S.txns.filter(t => E.parts(t).some(p => p.cat === 'none'));
const billRow = b => `<li>${whenBox(b.date)}<span class="grow"><b>${h(b.name)}</b><span class="small ${b.late ? 'bad' : 'soft'}">${b.late ? inDays(b.date).replace(' late', ' overdue') : `${inDays(b.date)}, ${b.auto ? 'paid automatically' : 'you pay this one'}`}</span></span><span class="num">${usd(-b.amt)}</span>${b.auto || monthOf(b.date) > monthOf(TODAY) ? '' : `<button class="btn sm" data-act="pay" data-id="${b.id}" data-date="${b.date}">Mark paid</button>`}</li>`;
const priceRises = () => S.recur.filter(r => r.kind === 'sub').map(r => { const l = S.txns.filter(t => t.rec === r.id), now = -r.amt, was = l.length ? -l.at(-1).amt : now; const at = l.filter(t => -t.amt === now).at(-1)?.date; return { ...r, now, was, at }; }).filter(r => r.now > r.was);

/* ---------- screens ---------- */
const V = {
  home() {
    const s = E.safeToSpend(S), b = E.budgetFor(S, monthOf(TODAY)), nw = E.netWorthHistory(S), over = b.rows.filter(r => r.left < 0), late = E.upcoming(S).filter(x => x.late), un = unsorted(), rise = priceRises().filter(r => r.at >= '2026-09-01');
    const seg = [['Bills before then', s.bills, 'var(--coral)', '#2b0f06'], ['Card balances', s.cards, 'light-dark(#8f98f5,#5561d6)', '#10143a'], ['Your cushion', s.cushion, 'light-dark(#fff,#8d7478)', '#15162b'], ['Free to spend', Math.max(0, s.safe), 'light-dark(#3443e0,#aab2ff)', 'light-dark(#fff,#10143a)']];
    const todo = [
      ...late.map(x => [`${h(x.name)} was due ${day(x.date)}`, `<button class="btn sm" data-act="pay" data-id="${x.id}" data-date="${x.date}">Mark paid</button>`]),
      un.length && [`${many(un.length, 'transaction')} ${un.length === 1 ? 'needs' : 'need'} a category`, '<button class="btn sm" data-act="unsorted">Sort them</button>'],
      ...over.slice(0, 2).map(r => [`${h(r.name)} is over by ${usd0(-r.left)}`, `<button class="btn sm" data-act="cover" data-id="${r.id}">Cover it</button>`]),
      ...rise.map(r => [`${h(r.name)} went up ${usd(r.now - r.was)} a month`, '<a class="btn sm" href="#bills" style="color:inherit;text-decoration:none">Review</a>']),
    ].filter(Boolean);
    const daysIn = +TODAY.slice(8), cum = (ym, upto) => { let t = 0; return Array.from({ length: 31 }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`; t += -sum(S.txns.filter(x => x.date === d), x => sum(E.parts(x).filter(p => E.isSpend(p.cat)), p => p.amt)); return i < upto ? t : null; }); };
    const now = cum('2026-12', daysIn), last = cum('2026-11', 30), diff = now[daysIn - 1] - last[daysIn - 1];
    return `<section class="hero"><div><h1>You can spend this before ${dt(s.until, { weekday: 'long' })}’s paycheck</h1><p class="sum">${usd0(s.safe)}</p>
      <div class="seg" role="img" aria-label="${seg.map(x => `${x[0]} ${usd0(x[1])}`).join(', ')}">${seg.map(x => `<i style="flex:${Math.max(1, x[1])} 1 0;background:${x[2]};color:${x[3]}">${x[1] / s.have > .13 ? usd0(x[1]) : ''}</i>`).join('')}</div>
      <div class="key">${seg.map(x => `<span><i style="background:${x[2]}"></i>${x[0]}${x[1] / s.have > .13 ? '' : ' ' + usd0(x[1])}</span>`).join('')}</div><p class="small" style="margin-top:12px">Out of ${usd(s.have)} in Everyday Checking.</p></div>
      <div class="todo"><h2>${todo.length ? 'Needs your attention' : 'All caught up'}</h2>${todo.length ? `<ul>${todo.map(([t, x]) => `<li><span>${t}</span>${x}</li>`).join('')}</ul>` : '<p>Bills are paid, every transaction is sorted and no category is over budget.</p>'}</div></section>
    <div class="two">${chart({ id: 'nw', kind: 'line', title: 'Net worth', h: 239, labels: nw.map(p => month(p.ym)), xt: nw.map(p => mon(p.ym)), series: [{ name: 'Net worth', color: 'var(--brand)', data: nw.map(p => p.net) }], lead: `<p style="margin-bottom:8px"><span class="big">${usd0(nw.at(-1).net)}</span> <span class="ok" style="margin-left:8px">up ${usd0(nw.at(-1).net - nw[0].net)} since January</span></p>` })}
    ${chart({ id: 'pace', kind: 'line', title: 'Spending this month', col: 'Day', h: 210, zero: true, labels: now.map((_, i) => 'Day ' + (i + 1)), xt: now.map((_, i) => i % 5 === 4 || !i ? String(i + 1) : ''), series: [{ name: 'December so far', color: 'var(--brand)', data: now }, { name: 'November', color: 'var(--axis)', data: last }], lead: `<p style="margin-bottom:8px"><span class="big">${usd0(now[daysIn - 1])}</span> <span class="soft" style="margin-left:8px">${usd0(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than by this day in November</span></p>` })}</div>
    <div class="three"><section class="panel"><header><h2>Coming up</h2><a class="link small" href="#bills">All bills</a></header><ul class="list">${E.upcoming(S).filter(b => !b.late).slice(0, 5).map(b => `<li>${whenBox(b.date)}<span class="grow"><b>${h(b.name)}</b><span class="small soft">${inDays(b.date)}</span></span><span class="num">${usd(-b.amt)}</span></li>`).join('')}</ul></section>
    <section class="panel"><header><h2>Budget watch</h2><a class="link small" href="#budget">Full budget</a></header><ul class="list">${b.rows.filter(r => r.group !== 'Debt' && r.group !== 'Saving' && r.id !== 'mortgage' && r.id !== 'giving').sort((a, c) => a.left / (a.plan + a.carry) - c.left / (c.plan + c.carry)).slice(0, 5).map(r => `<li style="display:block"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>${h(r.name)}</span><span class="num ${r.left < 0 ? 'bad' : 'soft'}">${r.left < 0 ? usd0(-r.left) + ' over' : usd0(r.left) + ' left'}</span></div>${meter(r.spent, r.plan + r.carry)}</li>`).join('')}</ul></section>
    <section class="panel"><header><h2>Latest transactions</h2><a class="link small" href="#transactions">See all</a></header><ul class="list">${S.txns.slice(0, 5).map(t => `<li><span class="dot">${icon(catById[t.cat].icon)}</span><span class="grow"><b>${h(t.payee)}</b><span class="small soft">${day(t.date)}, ${h(t.split ? 'Split' : catById[t.cat].name)}</span></span><span class="num ${t.amt > 0 ? 'ok' : ''}">${t.amt > 0 ? plus(t.amt) : usd(-t.amt)}</span></li>`).join('')}</ul></section></div>`;
  },

  transactions() {
    const f = U.tx, n = unsorted().length;
    return top_('Transactions', '', `<button class="btn" data-act="import">${icon('file')}Import a file</button><button class="btn go" data-act="add">${icon('plus')}Add transaction</button>`) +
      `<div class="filters"><input type="search" id="tx-q" data-inp="q" placeholder="Search name, note, tag or amount" aria-label="Search transactions" value="${h(f.q)}">
      <select id="tx-acct" data-chg="acct" aria-label="Account">${opt([['', 'All accounts'], ...money(S).map(a => [a.id, a.name])], f.acct)}</select>
      <select id="tx-cat" data-chg="cat" aria-label="Category">${opt([['', 'All categories'], ...catList.map(c => [c.id, c.name])], f.cat)}</select>
      <select id="tx-when" data-chg="when" aria-label="Period">${opt(PERIODS, f.when)}</select>
      <button class="btn" id="tx-need" data-act="need" aria-pressed="${f.need}" style="${f.need ? 'background:var(--warnbg);color:var(--warn)' : ''}">Needs a category (${n})</button></div>
      <section class="panel" data-part="txList">${P.txList()}</section>`;
  },

  accounts() {
    const w = E.netWorth(S), G = [['cash', 'Cash'], ['card', 'Credit cards'], ['invest', 'Investments'], ['property', 'Property'], ['loan', 'Loans']];
    return top_('Accounts', '', `<button class="btn go" data-act="addAcct">${icon('plus')}Add an account</button>`) +
      `<section class="panel figs"><div><p>Net worth</p><p class="big">${usd0(w.net)}</p></div><div><p>What you own</p><p class="big">${usd0(w.assets)}</p></div><div><p>What you owe</p><p class="big">${usd0(w.debts)}</p></div></section>` +
      G.map(([t, name]) => { const l = S.accounts.filter(a => a.type === t); return l.length ? `<section class="panel"><header><h2>${name}</h2><b class="num">${usd(sum(l, a => E.balance(S, a.id)))}</b></header><ul class="list">${l.map(a => { const b = E.balance(S, a.id), on = t === 'cash' || t === 'card'; return `<li><span class="grow"><b>${h(a.name)}</b><span class="small soft">${h(a.bank)}${a.rate ? `, ${a.rate}% interest` : ''}${a.limit ? `, ${Math.round(-b / a.limit * 100)}% of limit used` : ''}</span></span><span class="num">${usd(b)}</span>${on ? `<button class="btn sm" data-act="openAcct" data-id="${a.id}">Open</button><button class="btn sm" data-act="reconcile" data-id="${a.id}">Reconcile</button>` : ''}</li>`; }).join('')}</ul></section>` : ''; }).join('');
  },

  budget() {
    const b = E.budgetFor(S, U.ym), nowM = monthOf(TODAY), over = b.rows.filter(r => r.left < 0), none = E.spentIn(S, 'none', U.ym);
    return top_('Budget for ' + month(U.ym), 'Give every dollar a job. Change any planned amount and the rest updates.', `<button class="btn" id="m-prev" data-act="ym" data-n="-1" ${U.ym <= '2026-01' ? 'disabled style="opacity:.4"' : ''}>Previous</button><button class="btn" id="m-next" data-act="ym" data-n="1" ${U.ym >= addMonths(nowM, 1) ? 'disabled style="opacity:.4"' : ''}>Next</button><button class="btn" data-act="copyPlan">Copy last month’s plan</button>`) +
      `<section class="panel figs" style="align-items:end"><div><p>Income${b.income.due ? ` (${usd0(b.income.due)} still to come)` : ''}</p><p class="big">${usd0(b.income.all)}</p></div><div><p>Planned</p><p class="big">${usd0(b.planned)}</p></div><div><p>${b.spare < 0 ? 'Planned too much by' : 'Left to plan'}</p><p class="big ${b.spare < 0 ? 'bad' : ''}">${usd0(Math.abs(b.spare))}</p></div>${b.spare > 0 && U.ym >= nowM ? `<button class="btn" data-act="spare" style="margin-left:auto">Send ${usd0(b.spare)} to savings goals</button>` : ''}</section>
      <section class="panel"><table class="bud"><thead><tr><th>Category</th><th class="r">Planned</th><th class="r">Spent</th><th style="width:24%">Used</th><th class="r">Left</th></tr></thead><tbody>${[...new Set(b.rows.map(r => r.group))].map(g => `<tr class="sub"><td>${g}</td><td></td><td></td><td></td><td></td></tr>` + b.rows.filter(r => r.group === g).map(r => `<tr><td class="nm"><span style="display:flex;gap:10px;align-items:center">${icon(r.icon)}<span>${h(r.name)}${r.roll ? `<span class="small soft" style="display:block">Rolls over${r.carry ? `, ${usd0(r.carry)} carried in` : ''}</span>` : ''}</span></span></td><td class="r"><input class="amt" id="pl-${r.id}" data-chg="plan" data-id="${r.id}" inputmode="decimal" aria-label="Planned for ${h(r.name)}" value="${r.plan / 100}"></td><td class="r num sp">${usd0(r.spent)}</td><td class="mt">${meter(r.spent, r.plan + r.carry)}</td><td class="r num lf">${r.left < 0 ? `<button class="btn sm red" data-act="cover" data-id="${r.id}">Cover ${usd0(-r.left)}</button>` : usd0(r.left)}</td></tr>`).join('')).join('')}</tbody></table>
      ${none ? `<p class="small soft" style="margin-top:14px">${usd(none)} of spending has no category yet, so it isn’t counted above. <button class="link" data-act="unsorted">Sort it</button></p>` : ''}</section>`;
  },

  bills() {
    const up = E.upcoming(S), subs = S.recur.filter(r => r.kind === 'sub'), rise = Object.fromEntries(priceRises().map(r => [r.id, r])), yr = -sum(subs, r => r.amt) * 12;
    return top_('Bills and subscriptions', `${usd0(-sum(up, b => b.amt))} is due in the next 30 days.`, tabs('bills', [['list', 'List'], ['cal', 'Calendar']], U.bills, 'Layout') + `<button class="btn go" data-act="addBill">${icon('plus')}Add a bill</button>`) +
      (U.bills === 'cal' ? calendar() : '') + `<div class="two">${`<section class="panel"><header><h2>Next 30 days</h2></header><ul class="list">${up.map(billRow).join('')}</ul></section>`}
      <section class="panel"><header><h2>Subscriptions</h2></header><p style="margin-bottom:6px"><span class="big">${usd0(yr)}</span> <span class="soft">a year for ${many(subs.length, 'subscription')}</span></p><ul class="list">${subs.map(r => `<li><span class="grow"><b>${h(r.name)}</b><span class="small soft">${usd0(-r.amt * 12)} a year</span>${rise[r.id] ? ` <span class="pill warn">Up ${usd(rise[r.id].now - rise[r.id].was)} since ${mon(monthOf(rise[r.id].at))}</span>` : ''}</span><span class="num">${usd(-r.amt)}</span><button class="btn sm" data-act="stop" data-id="${r.id}">Stop tracking</button></li>`).join('')}</ul><p class="small soft" style="margin-top:12px">Stop tracking removes it from your forecast. You still cancel with the company yourself.</p></section></div>`;
  },

  forecast() {
    return top_('Cash forecast', 'Where Everyday Checking is heading, from your paychecks, bills and usual card spending.', tabs('days', [[30, '30 days'], [60, '60 days'], [90, '90 days']], U.days, 'How far ahead')) +
      `<section class="panel"><header><h2>What if</h2><button class="link small" data-act="resetWhat">Clear</button></header><div class="three" style="margin:0"><label class="field" style="margin:0"><span>I buy something for</span><input id="w-buy" data-inp="buy" inputmode="decimal" placeholder="0" value="${U.buy ? U.buy / 100 : ''}"></label><label class="field" style="margin:0"><span>On this date</span><input type="date" id="w-date" data-inp="buyDate" min="${TODAY}" max="${addDays(TODAY, 90)}" value="${U.buyDate}"></label><label class="field" style="margin:0"><span>My month changes by <output id="o-monthly">${plus(U.monthly).replace('.00', '')}</output></span><input type="range" id="w-monthly" data-inp="monthly" min="-1500" max="1500" step="50" value="${U.monthly / 100}"></label></div></section><div data-part="fc">${P.fc()}</div>`;
  },

  goals() {
    const sav = E.balance(S, 'sav'), free = sav - sum(S.goals, g => g.saved);
    return top_('Goals', `${usd0(free)} in High-Yield Savings isn’t set aside for anything yet.`, `<button class="btn go" data-act="addGoal">${icon('plus')}Add a goal</button>`) +
      S.goals.map(g => `<section class="panel goal"><div><div style="display:flex;gap:12px;align-items:center;margin-bottom:12px"><span class="dot">${icon(g.icon)}</span><h2 style="flex:1">${h(g.name)}</h2><span class="num soft">${Math.min(100, Math.floor(g.saved / g.target * 100))}%</span></div>${meter(Math.min(g.saved, g.target), g.target)}<p style="margin-top:10px"><b>${usd0(g.saved)}</b> <span class="soft">of ${usd0(g.target)}</span></p></div>
      <div><label class="field" style="margin:0"><span>Put in <output id="o-${g.id}">${usd0(g.monthly)}</output> a month</span><input type="range" id="r-${g.id}" data-inp="goal" data-id="${g.id}" min="0" max="1500" step="25" value="${g.monthly / 100}"></label><p data-part="g-${g.id}">${P['g-' + g.id]?.() ?? goalDate(g)}</p><div class="acts" style="margin-top:10px"><button class="btn sm" data-act="fund" data-id="${g.id}">Add money</button><button class="btn sm" data-act="dropGoal" data-id="${g.id}">Remove</button></div></div></section>`).join('');
  },

  debt() {
    return top_('Debt payoff', 'See when you’ll be debt-free and what each choice costs. Your mortgage isn’t included.') +
      `<section class="panel"><div class="two" style="margin:0;align-items:end"><label class="field" style="margin:0"><span>Extra each month <output id="o-extra">${usd0(S.debt.extra)}</output></span><input type="range" id="d-extra" data-inp="extra" min="0" max="1500" step="25" value="${S.debt.extra / 100}"></label><div><p style="font-size:14px;font-weight:500;margin-bottom:4px">Pay off first</p>${tabs('order', [['rate', 'Highest interest'], ['size', 'Smallest balance']], S.debt.order, 'Which debt to pay first')}</div></div></section><div data-part="debt">${P.debt()}</div>`;
  },

  investments() {
    const H = E.HOLDINGS, val = sum(H, E.holdingValue), cost = sum(H, x => Math.round(x.shares * x.cost)), mix = Object.keys(E.TARGET_MIX).map(k => [k, sum(H.filter(x => x.cls === k), E.holdingValue) / val * 100, E.TARGET_MIX[k]]), off = mix.slice().sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2]))[0];
    return top_('Investments', 'Prices here are samples. The full version updates them each day.') +
      `<div class="two wide">${chart({ id: 'inv', kind: 'line', title: 'Portfolio value', h: 290, labels: months12.map(month), xt: months12.map(mon), series: [{ name: 'Portfolio', color: 'var(--brand)', data: E.GROWTH.map(g => val * g) }], lead: `<p style="margin-bottom:8px"><span class="big">${usd0(val)}</span> <span class="ok" style="margin-left:8px">${usd0(val - cost)} gain, ${((val / cost - 1) * 100).toFixed(1)}%</span></p>` })}
      <section class="panel"><header><h2>Mix against your target</h2></header><ul class="list">${mix.map(([k, p, t]) => `<li style="display:block"><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span>${k}</span><span class="num">${p.toFixed(0)}% <span class="soft">target ${t}%</span></span></div><div class="meter"><i style="width:${p}%"></i><u style="left:${t}%"></u></div></li>`).join('')}</ul><p class="small soft" style="margin-top:12px">${off[0]} ${off[0] === 'Bonds' || off[0].endsWith('stocks') ? 'are' : 'is'} furthest from target, ${Math.abs(off[1] - off[2]).toFixed(0)} points ${off[1] > off[2] ? 'over' : 'under'}.</p></section></div>
      <section class="panel"><header><h2>Holdings</h2></header><div class="scroll"><table><thead><tr><th>Fund</th><th>Account</th><th class="r">Shares</th><th class="r">Price</th><th class="r">Value</th><th class="r">Gain</th></tr></thead><tbody class="hov">${H.slice().sort((a, b) => E.holdingValue(b) - E.holdingValue(a)).map(x => { const v = E.holdingValue(x), g = v - Math.round(x.shares * x.cost); return `<tr><td>${x.name}</td><td class="soft">${h(acc(x.acct).name)}</td><td class="r num">${x.shares.toLocaleString('en-US')}</td><td class="r num">${usd(x.price)}</td><td class="r num">${usd(v)}</td><td class="r num ${g < 0 ? 'bad' : g ? 'ok' : ''}">${plus(g)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td></td><td></td><td class="r num">${usd(val)}</td><td class="r num">${plus(val - cost)}</td></tr></tfoot></table></div></section>`;
  },

  reports() {
    const from = fromOf(U.when), T = [['cats', 'Spending'], ['flow', 'Income and spending'], ['trend', 'One category'], ['shops', 'Where you shop']]; let body = '';
    if (U.rep === 'cats') { const r = spendRows(from), t = sum(r, x => x[1]), mx = r[0]?.[1] || 1; body = `<section class="panel"><header><h2>${usd0(t)} spent</h2><span class="small soft">Select a category to see its transactions</span></header><div class="bars">${r.map(([c, v]) => `<button data-act="drill" data-id="${c}"><span>${h(catById[c].name)}</span><i style="width:${v / mx * 100}%"></i><span class="r num">${usd0(v)}</span></button>`).join('')}</div></section>`; }
    if (U.rep === 'flow') { const ms = months12.filter(m => m >= monthOf(from)), inc = ms.map(m => E.incomeIn(S, m).got), out = ms.map(m => sum(E.CATS.filter(c => E.isSpend(c.id)), c => E.spentIn(S, c.id, m)) + E.spentIn(S, 'none', m)), k = sum(inc, x => x) - sum(out, x => x); body = chart({ id: 'flow', kind: 'cols', title: `You kept ${usd0(k)} of ${usd0(sum(inc, x => x))} earned`, h: 300, zero: true, labels: ms.map(month), xt: ms.map(mon), series: [{ name: 'Income', color: 'var(--brand)', data: inc }, { name: 'Spending', color: 'var(--s2)', data: out }] }); }
    if (U.rep === 'trend') { const d = months12.map(m => E.spentIn(S, U.trend, m)), avg = sum(d.slice(0, -1), x => x) / 11; body = `<div class="filters"><select id="trend" data-chg="trend" aria-label="Category">${opt(E.CATS.map(c => [c.id, c.name]), U.trend)}</select></div>` + chart({ id: 'trend', kind: 'cols', title: `${h(catById[U.trend].name)}, about ${usd0(avg)} a month`, h: 300, zero: true, labels: months12.map(month), xt: months12.map(mon), series: [{ name: catById[U.trend].name, color: 'var(--brand)', data: d }] }); }
    if (U.rep === 'shops') { const m = {}; for (const t of S.txns) if (t.date >= from && t.amt < 0 && !t.rec && E.isSpend(t.cat)) { (m[t.payee] ||= { n: 0, v: 0 }).n++; m[t.payee].v -= t.amt; } const r = Object.entries(m).sort((a, b) => b[1].v - a[1].v).slice(0, 14), mx = r[0]?.[1].v || 1; body = `<section class="panel"><header><h2>Top places</h2></header><div class="bars">${r.map(([p, x]) => `<button data-act="shop" data-id="${h(p)}"><span>${h(p)}</span><i style="width:${x.v / mx * 100}%"></i><span class="r num">${usd0(x.v)}</span></button>`).join('')}</div></section>`; }
    return top_('Reports', '', `<button class="btn" data-act="copyRep">Copy for Excel</button>`) + `<div class="filters">${tabs('rep', T, U.rep, 'Report')}${U.rep === 'trend' ? '' : `<select id="rep-when" data-chg="repWhen" aria-label="Period">${opt(PERIODS, U.when)}</select>`}</div>${body}`;
  },

  business() {
    const tot = c => sum(S.txns.filter(t => t.cat === c), t => t.amt), pl = (t, r) => { const n = sum(r, x => x[1]); return `<section class="panel"><header><h2>${t}, this year</h2></header><table><tbody>${r.map(([k, v]) => `<tr><td>${k}</td><td class="r num">${usd(v)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Profit</td><td class="r num">${usd(n)}</td></tr></tfoot></table></section>`; };
    const owed = S.invoices.filter(i => !i.paid), mi = sum(S.miles, m => m.miles);
    return top_('Business and rental', 'Keep the studio and Unit B apart from household money.', `<button class="btn go" data-act="addInv">${icon('plus')}New invoice</button>`) +
      `<div class="two">${pl('Studio', [['Sales', tot('biz-income')], ['Software', tot('biz-software')], ['Supplies', tot('biz-supplies')], ['Fees', tot('biz-fees')]].filter(x => x[1]))}${pl('Rental, Unit B', [['Rent received', tot('rent-income')], ['Insurance', tot('rent-insurance')], ['Repairs', tot('rent-repairs')]])}</div>
      <section class="panel"><header><h2>Invoices</h2><span class="soft">${usd0(sum(owed, i => i.amt))} still owed to you</span></header><ul class="list">${S.invoices.map(i => `<li><span class="grow"><b>${h(i.who)}</b><span class="small soft">Number ${i.no}, ${h(i.what)}</span></span><span class="pill ${i.paid ? 'ok' : i.due < TODAY ? 'bad' : ''}">${i.paid ? 'Paid ' + day(i.paid) : i.due < TODAY ? 'Overdue since ' + day(i.due) : 'Due ' + day(i.due)}</span><span class="num">${usd(i.amt)}</span>${i.paid ? '' : `<button class="btn sm" data-act="invPaid" data-id="${i.no}">Mark paid</button>`}</li>`).join('')}</ul></section>
      <section class="panel"><header><h2>Mileage</h2><button class="btn sm" data-act="addMiles">Log a trip</button></header><div class="figs" style="margin-bottom:12px"><div><p>Miles this year</p><p class="big">${mi}</p></div><div><p>Deduction</p><p class="big">${usd(Math.round(mi * S.mileRate))}</p></div><label class="field" style="margin:0"><span>Cents per mile</span><input class="amt" id="mrate" data-chg="mrate" inputmode="decimal" value="${S.mileRate}"></label></div><ul class="list">${S.miles.map(m => `<li>${whenBox(m.date)}<span class="grow">${h(m.why)}</span><span class="num">${m.miles} mi</span></li>`).join('')}</ul><p class="small soft" style="margin-top:12px">72.5¢ is the IRS business rate set for January 2026. Check irs.gov before filing, as it can change mid-year.</p></section>`;
  },

  taxes() {
    const r = taxRows();
    return top_('Taxes', 'Your year, already sorted into the lines a tax form asks for. This is a summary, not tax advice.', `<button class="btn" data-act="copyTax">Copy for my accountant</button>`) +
      `<section class="panel">${r.map(([g, l]) => `<h2 style="margin:18px 0 4px">${g}</h2><table><tbody>${l.map(([k, v, note]) => `<tr><td>${k}${note ? `<span class="small soft" style="display:block">${note}</span>` : ''}</td><td class="r num">${usd(v)}</td></tr>`).join('')}</tbody></table>`).join('')}</section>`;
  },

  preferences() {
    return top_('Preferences') + `<div class="two"><section class="panel"><header><h2>Automatic filing</h2></header><p class="soft" style="margin-bottom:8px">New transactions with these words get filed for you.</p><ul class="list">${S.rules.map((r, i) => `<li><span class="grow">Contains “${h(r.has)}”</span><span class="pill">${h(catById[r.cat].name)}</span><button class="btn sm" data-act="dropRule" data-id="${i}">Remove</button></li>`).join('') || '<li class="soft">No rules yet. File a transaction and choose “Always do this”.</li>'}</ul></section>
      <section class="panel"><header><h2>Safe to spend</h2></header><label class="field"><span>Cushion to always keep in checking</span><input id="cush" data-chg="cushion" inputmode="decimal" value="${S.cushion / 100}"></label><p class="soft">Ledgerwren takes this off before it tells you what’s free to spend.</p>
      <h2 style="margin:22px 0 8px">Keyboard</h2><ul class="list"><li><span class="grow">Search or jump to</span><kbd>Ctrl K</kbd></li><li><span class="grow">Add a transaction</span><kbd>N</kbd></li><li><span class="grow">Undo</span><kbd>Ctrl Z</kbd></li></ul></section></div>`;
  },

  about() {
    const real = ['Add, edit, split, search and file transactions', 'Import a bank CSV file', 'Budget with rollover and cover overspending', 'Bills, calendar and subscription price rises', 'Cash forecast with what-ifs', 'Goals and debt payoff plans', 'Reports, net worth, business, rental and taxes', 'Undo, keyboard shortcuts, light and dark'];
    const next = [['Saving your data', 'An encrypted file on the PC, with automatic backups'], ['Bank connections', 'Needs a paid bank-data provider and its approval'], ['Live investment prices', 'Needs a price-data provider'], ['Windows installer and updates', 'Signed, so Windows doesn’t warn buyers'], ['License keys and payments', 'So you can sell it, with a free trial'], ['More file types', 'OFX, QFX and QIF, to bring in history from other programs'], ['Printing, PDF and receipts', 'Reports, invoices and photos attached to transactions'], ['Sharing with a partner', 'Two people, one budget, on two PCs']];
    return top_('About this preview', 'Everything here is sample data for a made-up household on December 22, 2026. Click anything. Nothing is saved, and reloading may start it over.') +
      `<div class="two"><section class="panel"><header><h2>Works in this preview</h2></header><ul class="list">${real.map(t => `<li>${t}</li>`).join('')}</ul></section><section class="panel"><header><h2>Comes with the Windows build</h2></header><ul class="list">${next.map(([a, b]) => `<li><span class="grow"><b>${a}</b><span class="small soft">${b}</span></span></li>`).join('')}</ul></section></div><button class="btn" data-act="reset">Start the sample over</button>`;
  },
};
const meter = (v, of) => `<div class="meter ${v > of ? 'over' : ''}"><i style="width:${of > 0 ? Math.max(0, Math.min(100, v / of * 100)) : v > 0 ? 100 : 0}%"></i></div>`;
const goalDate = g => { if (g.saved >= g.target) return '<span class="ok">You made it.</span>'; if (!g.monthly) return '<span class="soft">Set a monthly amount to see a date.</span>'; const n = Math.ceil((g.target - g.saved) / g.monthly); return `<span class="soft">You’ll get there in</span> <b>${month(addMonths(monthOf(TODAY), n))}</b>`; };
function calendar() {
  const ym = U.cal, first = E.weekday(ym + '-01'), n = E.lastDay(ym), ev = {}, put = (d, x) => (ev[d] ||= []).push(x);
  for (const r of S.recur.filter(r => r.kind !== 'move')) for (const d of E.datesOf(r, ym + '-01', E.onDay(ym, 31))) { const paid = S.txns.some(t => t.rec === r.id && t.date === d); put(d, [r.name, paid ? E.amtOn(r, d) : E.expected(S, r), r.kind === 'income' ? 'in' : !paid && d < TODAY && !S.txns.some(t => t.rec === r.id && monthOf(t.date) === ym) ? 'late' : '']); }
  return `<section class="panel"><header><h2>${month(ym)}</h2><div class="acts"><button class="btn sm" id="c-prev" data-act="calm" data-n="-1">Previous</button><button class="btn sm" id="c-next" data-act="calm" data-n="1">Next</button></div></header><div class="scroll" tabindex="0" aria-label="Bill calendar"><div class="cal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="soft">${d}</div>`).join('')}${'<div></div>'.repeat(first)}${Array.from({ length: n }, (_, i) => { const d = E.onDay(ym, i + 1); return `<div class="d ${d === TODAY ? 'now' : ''}"><b>${i + 1}${d === TODAY ? ' Today' : ''}</b>${(ev[d] || []).map(e => `<p class="${e[2]}">${h(e[0])} ${usd0(Math.abs(e[1]))}</p>`).join('')}</div>`; }).join('')}${'<div></div>'.repeat((7 - (first + n) % 7) % 7)}</div></div></section>`;
}
function taxRows() {
  const c = id => sum(S.txns, t => sum(E.parts(t).filter(p => p.cat === id), p => p.amt)), intr = id => E.loanOn(S, acc(id), TODAY).interest, mi = Math.round(sum(S.miles, m => m.miles) * S.mileRate);
  const sales = c('biz-income'), cost = -(c('biz-software') + c('biz-supplies') + c('biz-fees')), rent = c('rent-income'), rc = -(c('rent-insurance') + c('rent-repairs'));
  return [['Studio (Schedule C)', [['Gross receipts', sales], ['Software, supplies and fees', cost], ['Car expenses from mileage', mi], ['Net profit', sales - cost - mi]]], ['Rental (Schedule E)', [['Rents received', rent], ['Insurance and repairs', rc], ['Net before depreciation', rent - rc, 'Ask your accountant about depreciation']]], ['Interest income (Schedule B)', [['Savings interest', c('interest')]]], ['Possible deductions', [['Mortgage interest', intr('mort'), 'Worked out from your rate; use the lender’s Form 1098'], ['Student loan interest', intr('stu'), 'Income limits apply'], ['Charitable giving', -c('giving')], ['Medical and dental', -c('health'), 'Only counts above a share of income']]]];
}

/* ---------- parts that refresh without redrawing the whole screen ---------- */
const txMatch = () => { const f = U.tx, q = f.q.trim().toLowerCase(), from = fromOf(f.when); return S.txns.filter(t => (f.need || t.date >= from) && (!f.acct || t.acct === f.acct) && (!f.cat || E.parts(t).some(p => p.cat === f.cat)) && (!f.need || E.parts(t).some(p => p.cat === 'none')) && (!q || `${t.payee} ${t.note} ${t.tags.join(' ')} ${(Math.abs(t.amt) / 100).toFixed(2)}`.toLowerCase().includes(q))); };
const P = {
  txList() {
    const l = txMatch(), f = U.tx, one = f.acct, bal = {}, out = l.filter(t => t.amt < 0 && t.cat !== 'transfer'), inn = l.filter(t => t.amt > 0 && t.cat !== 'transfer');
    if (one) { let b = E.balance(S, one); for (const t of S.txns.filter(t => t.acct === one)) { bal[t.id] = b; b -= t.amt; } }
    if (!l.length) return `<p>${f.need ? 'Nothing left to sort. Every transaction has a category.' : 'No transactions match.'} <button class="link" data-act="clearTx">Clear filters</button></p>`;
    return `<header><span class="soft">${many(l.length, 'transaction')}, ${usd(-sum(out, t => t.amt))} out, ${usd(sum(inn, t => t.amt))} in</span><span class="small soft">Tick a row once it matches your bank</span></header><table class="tx"><thead><tr><th></th><th>Date</th><th>Name</th><th>Category</th><th>Account</th><th class="r">Amount</th>${one ? '<th class="r">Balance</th>' : ''}</tr></thead><tbody class="hov">${l.slice(0, f.show).map(t => `<tr><td class="a"><input type="checkbox" id="k-${t.id}" data-chg="clear" data-id="${t.id}" aria-label="${h(t.payee)} matches the bank" ${t.status !== 'pending' ? 'checked' : ''} ${t.status === 'reconciled' ? 'disabled' : ''}></td><td class="num soft day">${day(t.date)}</td><td class="pay"><button class="link" style="color:inherit;text-align:left" data-act="edit" data-id="${t.id}"><b>${h(t.payee)}</b></button>${t.note || t.tags.length ? `<span class="small soft">${h([t.note, ...t.tags.map(x => '#' + x)].filter(Boolean).join(' '))}</span>` : ''}</td><td class="cat">${t.split ? `<button class="pill" style="min-height:32px" data-act="edit" data-id="${t.id}">Split: ${h(t.split.map(p => catById[p.cat].name).join(', '))}</button>` : `<select class="pick ${t.cat === 'none' ? 'need' : ''}" id="s-${t.id}" data-chg="recat" data-id="${t.id}" aria-label="Category for ${h(t.payee)}">${catOptions(t.cat)}</select>`}</td><td class="small soft ac">${h(acc(t.acct).name)}</td><td class="r num m ${t.amt > 0 ? 'ok' : ''}">${t.amt > 0 ? plus(t.amt) : usd(-t.amt)}</td>${one ? `<td class="r num soft bal">${usd(bal[t.id])}</td>` : ''}</tr>`).join('')}</tbody></table>${l.length > f.show ? `<p style="text-align:center;margin-top:14px"><button class="btn" data-act="more">Show ${Math.min(60, l.length - f.show)} more</button></p>` : ''}`;
  },
  fc() {
    charts = charts.filter(c => c.id !== 'fc');
    const f = E.forecast(S, +U.days, { buy: U.buy, date: U.buyDate, monthly: U.monthly }), li = f.pts.findIndex(p => p.date === f.low.date), bad = f.low.bal < S.cushion;
    const w = { id: 'fc', kind: 'line', title: 'Everyday Checking', col: 'Date', h: 280, area: true, zero: true, labels: f.pts.map(p => full(p.date)), xt: f.pts.map((p, i) => i % (U.days > 40 ? 14 : 7) === 0 ? day(p.date) : ''), series: [{ name: 'Balance', color: 'var(--brand)', data: f.pts.map(p => p.bal) }], ref: { v: S.cushion, label: `Your cushion ${usd0(S.cushion)}` }, mark: { i: li, v: f.low.bal } };
    return `<section class="panel figs"><div><p>Lowest point, ${day(f.low.date)}</p><p class="big ${bad ? 'bad' : ''}">${usd0(f.low.bal)}</p></div><div><p>In ${U.days} days</p><p class="big">${usd0(f.end)}</p></div><p style="align-self:end;flex:1 1 240px" class="${bad ? 'bad' : 'soft'}">${f.low.bal < 0 ? 'You would overdraw. Move the date or trim the amount.' : bad ? `That dips below your ${usd0(S.cushion)} cushion.` : U.buy || U.monthly ? 'You can do this and stay above your cushion.' : 'You stay above your cushion the whole way.'}</p></section>${chart(w)}<section class="panel"><header><h2>What moves it</h2></header><ul class="list">${f.events.slice(0, 12).map(e => `<li>${whenBox(e.date)}<span class="grow">${h(e.name)}${e.what ? ' <span class="pill warn">What if</span>' : ''}</span><span class="num ${e.amt > 0 ? 'ok' : ''}">${plus(e.amt)}</span></li>`).join('')}</ul></section>`;
  },
  debt() {
    charts = charts.filter(c => c.id !== 'debt');
    const ds = E.debtsOf(S), a = E.payoff(ds, S.debt.extra, S.debt.order), b = E.payoff(ds, 0, null), n = Math.max(a.months, b.months) + 1, at = m => month(addMonths(monthOf(TODAY), m)), pad = p => Array.from({ length: n }, (_, i) => p[i] ?? null);
    if (!ds.length) return '<section class="panel"><p>No debts to pay off. Nice.</p></section>';
    return `<section class="panel figs"><div><p>Debt-free in</p><p class="big">${at(a.months)}</p></div><div><p>Sooner by</p><p class="big">${b.months - a.months >= 24 ? (Math.round((b.months - a.months) / 6) / 2) + ' years' : many(b.months - a.months, 'month')}</p></div><div><p>Interest you avoid</p><p class="big">${usd0(b.interest - a.interest)}</p></div></section>
      <div class="two wide">${chart({ id: 'debt', kind: 'line', title: `${usd0(sum(ds, d => d.bal))} to pay off`, h: 270, zero: true, labels: Array.from({ length: n }, (_, i) => at(i)), xt: Array.from({ length: n }, (_, i) => i % 12 === 0 ? addMonths(monthOf(TODAY), i).slice(0, 4) : ''), series: [{ name: 'Your plan', color: 'var(--brand)', data: pad(a.pts) }, { name: 'Minimum payments only', color: 'var(--s2)', data: pad(b.pts) }] })}
      <section class="panel"><header><h2>Paid off in this order</h2></header><ul class="list">${a.debts.slice().sort((x, y) => x.done - y.done).map((d, i) => `<li><span class="when"><b>${i + 1}</b></span><span class="grow"><b>${h(d.name)}</b><span class="small soft">${usd0(d.bal)} at ${d.rate}%</span></span><span class="num">${mon(addMonths(monthOf(TODAY), d.done))} ${addMonths(monthOf(TODAY), d.done).slice(0, 4)}</span></li>`).join('')}</ul><p class="small soft" style="margin-top:12px">When one is gone, its payment rolls onto the next.</p></section></div>`;
  },
};
const refresh = (...ids) => { for (const id of ids) { const el = main.querySelector(`[data-part="${id}"]`); if (el) el.innerHTML = P[id]?.() ?? goalDate(S.goals.find(g => 'g-' + g.id === id)); } draw(); };

/* ---------- frame ---------- */
const NAV = [['home', 'Home', 'home'], ['transactions', 'Transactions', 'list'], ['accounts', 'Accounts', 'bank'], ['budget', 'Budget', 'pie'], ['bills', 'Bills', 'cal'], 'Plan ahead', ['forecast', 'Cash forecast', 'wave'], ['goals', 'Goals', 'target'], ['debt', 'Debt payoff', 'down'], 'Bigger picture', ['investments', 'Investments', 'chart'], ['reports', 'Reports', 'bars'], ['business', 'Business and rental', 'brief'], ['taxes', 'Taxes', 'doc']];
const LAST = [['preferences', 'Preferences', 'gear'], ['about', 'About this preview', 'info']];
function render(jump) {
  const a = document.activeElement, id = a && main.contains(a) && a.id, sel = id && a.type !== 'date' && a.type !== 'range' && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const un = unsorted().length, late = E.upcoming(S).filter(b => b.late).length, n = { transactions: un, bills: late };
  const link = ([v, t, i]) => `<a href="#${v}" ${v === view ? 'aria-current="page"' : ''}>${icon(i)}${t}${n[v] ? `<em aria-label="${n[v]} to look at">${n[v]}</em>` : ''}</a>`;
  $('#nav').innerHTML = `<button class="add" data-act="add">${icon('plus')}Add transaction</button>` + NAV.map(x => typeof x === 'string' ? `<h2>${x}</h2>` : link(x)).join('') + `<div class="end">${LAST.map(link).join('')}</div>`;
  charts = []; tip.hidden = true; main.innerHTML = V[view](); draw();
  if (jump) main.scrollTop = 0; else if (id) { const e = document.getElementById(id); e?.focus({ preventScroll: true }); if (sel && e?.setSelectionRange) try { e.setSelectionRange(...sel); } catch { } }
}
const go = v => { if (location.hash === '#' + v) route(); else location.hash = v; };
function route() { const v = location.hash.slice(1); view = V[v] ? v : 'home'; $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', false); render(true); }

/* ---------- dialogs ---------- */
const open = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
const F = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`, foot = (ok, extra = '') => `<p class="err" id="err" role="alert"></p><div class="foot">${extra}<button type="button" class="btn" data-act="close">Cancel</button><button class="btn go">${ok}</button></div>`;
let D = null, onSave = null;
const fail = m => { $('#err').textContent = m; return false; }, val = id => $('#' + id).value.trim();
const form = (title, body, ok, save, extra) => { onSave = save; open(`<form><h2>${title}</h2>${body}${foot(ok, extra)}</form>`); };
const sortTx = () => S.txns.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const guess = payee => S.rules.find(r => payee.toLowerCase().includes(r.has.toLowerCase()))?.cat;

function txForm(t) {
  D = t ? structuredClone(t) : D || { id: null, date: TODAY, payee: '', amt: 0, acct: U.tx.acct || 'chk', cat: 'none', note: '', tags: [], split: null };
  const paint = () => form(D.id ? 'Edit transaction' : 'Add transaction', `${F('Name', `<input id="f-payee" value="${h(D.payee)}" placeholder="Who was it with?" autocomplete="off">`)}<div class="pair">${F('Amount', `<input id="f-amt" inputmode="decimal" placeholder="0.00" value="${D.amt ? (Math.abs(D.amt) / 100).toFixed(2) : ''}">`)}${F('Direction', `<select id="f-dir">${opt([['-1', 'Money out'], ['1', 'Money in']], D.amt > 0 || D.dir === 1 ? 1 : -1)}</select>`)}${F('Date', `<input type="date" id="f-date" value="${D.date}">`)}${F('Account', `<select id="f-acct">${opt(money(S).map(a => [a.id, a.name]), D.acct)}</select>`)}</div>
    ${D.split ? `<div class="field"><span>Split between</span>${D.split.map((p, i) => `<div style="display:flex;gap:8px;margin-bottom:8px"><select id="f-sc${i}" aria-label="Category ${i + 1}">${catOptions(p.cat)}</select><input class="amt" style="flex:0 0 110px" id="f-sa${i}" inputmode="decimal" aria-label="Amount ${i + 1}" value="${p.amt ? (Math.abs(p.amt) / 100).toFixed(2) : ''}"></div>`).join('')}<button type="button" class="link" data-act="splitMore">Add another part</button> <button type="button" class="link" data-act="splitOff" style="margin-left:16px">Don’t split</button></div>` : `<div class="field"><span>Category</span><select id="f-cat" aria-label="Category">${catOptions(D.cat)}</select><button type="button" class="link" data-act="splitOn" style="margin-top:8px">Split between categories</button></div>`}
    <div class="pair">${F('Note', `<input id="f-note" value="${h(D.note)}">`)}${F('Tags, separated by spaces', `<input id="f-tags" value="${h(D.tags.join(' '))}">`)}</div>`, D.id ? 'Save' : 'Add', () => {
    readTx(); if (!D.payee) return fail('Enter a name.'); if (!(Math.abs(D.amt) > 0)) return fail('Enter an amount above zero.'); if (!/^\d{4}-\d{2}-\d{2}$/.test(D.date)) return fail('Choose a date.');
    if (D.split) { D.split = D.split.filter(p => p.amt); const gap = D.amt - sum(D.split, p => p.amt); if (gap) return fail(`The parts are ${usd(Math.abs(gap))} ${Math.sign(gap) === Math.sign(D.amt) ? 'short of' : 'over'} the total.`); if (D.split.length < 2) { D.cat = D.split[0]?.cat || D.cat; D.split = null; } }
    if (D.cat === 'none' && !D.split) D.cat = guess(D.payee) || 'none'; delete D.dir; const d = D;
    act(d.id ? 'Transaction saved' : `Added ${d.payee}`, () => { if (d.id) S.txns[S.txns.findIndex(x => x.id === d.id)] = d; else S.txns.unshift({ ...d, id: 't' + S.next++, status: 'pending' }); sortTx(); });
  }, D.id ? '<button type="button" class="btn red" data-act="del">Delete</button>' : ''); D.paint = undefined; paint(); txForm.paint = paint;
}
function readTx() { const dir = +val('f-dir'), c = v => (toCents(v) || 0) * dir; Object.assign(D, { payee: val('f-payee'), amt: c(val('f-amt')), dir, date: val('f-date'), acct: val('f-acct'), note: val('f-note'), tags: val('f-tags').split(/[\s,#]+/).filter(Boolean) }); if (D.split) D.split = D.split.map((p, i) => ({ cat: val('f-sc' + i), amt: c(val('f-sa' + i)) })); else D.cat = val('f-cat'); }

function importForm() {
  const demo = 'Date,Description,Amount\n12/21/2026,Greenleaf Market,-54.20\n12/21/2026,Fairway Fuel,-41.75\n12/20/2026,"Oak and Ember, Main St",-63.10';
  form('Import a file', `<p class="soft" style="margin-bottom:14px">Download a CSV from your bank, or paste rows here. The file stays in your browser.</p>${F('CSV file', '<input type="file" id="i-file" accept=".csv,text/csv,text/plain" style="padding:8px">')}${F('Rows', `<textarea id="i-text" rows="6" data-inp="csv">${demo}</textarea>`)}${F('Into account', `<select id="i-acct">${opt(money(S).map(a => [a.id, a.name]), 'cc2')}</select>`)}<p id="i-out" class="soft"></p>`, 'Import', () => {
    const r = E.parseCSV($('#i-text').value), ac = val('i-acct'); if (r.error) return fail(r.error); if (!r.good.length) return fail('No usable rows found.');
    const left = {}; for (const t of S.txns) if (t.acct === ac) { const k = t.date + t.payee + t.amt; left[k] = (left[k] || 0) + 1; }
    const fresh = r.good.filter(x => { const k = x.date + x.payee + x.amt; if (left[k]) { left[k]--; return false; } return true; }), dup = r.good.length - fresh.length;
    if (!fresh.length) return fail('You already have all of these.');
    act(`Imported ${many(fresh.length, 'transaction')}${dup ? `, skipped ${dup} you already had` : ''}`, () => { for (const x of fresh) S.txns.unshift({ id: 't' + S.next++, note: '', tags: [], split: null, status: 'cleared', acct: ac, cat: guess(x.payee) || 'none', ...x }); sortTx(); });
  }); csvCheck();
}
const csvCheck = () => { const r = E.parseCSV($('#i-text').value); $('#i-out').textContent = r.error || `${many(r.good.length, 'row')} ready${r.bad ? `, ${r.bad} can’t be read and will be skipped` : ''}`; };

const ACT = {
  set({ k, v }) { if (k === 'order') { S.debt.order = v; } else U[k] = v; render(); },
  table({ id }) { U.tables[id] = !U.tables[id]; render(); },
  menu() { const o = $('#nav').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', o); },
  undo() { if (!undo.length) return toast('Nothing to undo'); S = JSON.parse(undo.pop()); render(); toast('Undone'); },
  close() { dlg.close(); }, add() { D = null; txForm(); }, edit({ id }) { txForm(S.txns.find(t => t.id === id)); },
  del() { const id = D.id; dlg.close(); act(`Deleted ${D.payee}`, () => S.txns = S.txns.filter(t => t.id !== id)); },
  splitOn() { readTx(); D.split = [{ cat: D.cat, amt: D.amt }, { cat: 'none', amt: 0 }]; txForm.paint(); }, splitMore() { readTx(); D.split.push({ cat: 'none', amt: 0 }); txForm.paint(); }, splitOff() { readTx(); D.cat = D.split[0].cat; D.split = null; txForm.paint(); },
  need() { U.tx.need = !U.tx.need; render(); }, clearTx() { U.tx = { ...START.tx }; render(); }, more() { U.tx.show += 60; refresh('txList'); },
  unsorted() { U.tx = { ...START.tx, need: true }; go('transactions'); }, openAcct({ id }) { U.tx = { ...START.tx, acct: id }; go('transactions'); },
  drill({ id }) { U.tx = { ...START.tx, cat: id, when: U.when }; go('transactions'); }, shop({ id }) { U.tx = { ...START.tx, q: id, when: U.when }; go('transactions'); },
  import: importForm,
  always({ id }) { const t = S.txns.find(x => x.id === id); act(`${t.payee} will always go to ${catById[t.cat].name}`, () => { S.rules.unshift({ has: t.payee, cat: t.cat }); for (const x of S.txns) if (x.cat === 'none' && x.payee === t.payee) x.cat = t.cat; }); },
  dropRule({ id }) { act('Rule removed', () => S.rules.splice(+id, 1)); },
  pay({ id }) { const r = S.recur.find(x => x.id === id); act(`${r.name} marked paid`, () => { S.txns.unshift({ id: 't' + S.next++, date: TODAY, acct: r.acct, payee: r.name, cat: r.cat, amt: E.expected(S, r), rec: r.id, loan: r.loan, note: '', tags: [], split: null, status: 'pending' }); sortTx(); }); },
  stop({ id }) { const r = S.recur.find(x => x.id === id); act(`Stopped tracking ${r.name}`, () => S.recur = S.recur.filter(x => x.id !== id)); },
  cover({ id }) {
    const ym = view === 'home' ? monthOf(TODAY) : U.ym, b = E.budgetFor(S, ym), r = b.rows.find(x => x.id === id), need = -r.left, src = b.rows.filter(x => x.left > 0 && !['Debt', 'Home'].includes(x.group)).sort((a, c) => c.left - a.left);
    form(`Cover ${h(r.name)}`, `<p style="margin-bottom:14px">You’re ${usd(need)} over. Take it from:</p>${F('Category', `<select id="v-from">${opt([...(b.spare >= need ? [['spare', `Money left to plan (${usd0(b.spare)})`]] : []), ...src.map(x => [x.id, `${x.name} (${usd0(x.left)} left)`])], src.find(x => x.left >= need)?.id)}</select>`)}`, 'Move it', () => {
      const f = val('v-from'), s = b.rows.find(x => x.id === f); if (s && s.left < need) return fail(`${s.name} only has ${usd(s.left)} left.`);
      act(`Moved ${usd(need)} to ${r.name}`, () => { const m = S.budget[ym] ||= {}; m[id] = r.plan + need; if (s) m[f] = s.plan - need; });
    });
  },
  ym({ n }) { U.ym = addMonths(U.ym, +n); render(); }, calm({ n }) { U.cal = addMonths(U.cal, +n); render(); },
  copyPlan() { const p = addMonths(U.ym, -1), src = Object.fromEntries(E.CATS.map(c => [c.id, E.plannedFor(S, c.id, p)])); act(`Copied the plan from ${month(p)}`, () => S.budget[U.ym] = src); },
  spare() { const b = E.budgetFor(S, U.ym); act(`${usd0(b.spare)} planned for savings goals`, () => (S.budget[U.ym] ||= {}).save = E.plannedFor(S, 'save', U.ym) + b.spare); },
  resetWhat() { U.buy = 0; U.monthly = 0; render(); },
  reconcile({ id }) { const a = acc(id), l = S.txns.filter(t => t.acct === id), on = a.open + sum(l.filter(t => t.status !== 'pending'), t => t.amt), pend = l.filter(t => t.status === 'pending');
    form(`Reconcile ${h(a.name)}`, `<p class="soft" style="margin-bottom:14px">Type the balance from your statement. Ticked transactions add up to ${usd(on)}, with ${many(pend.length, 'transaction')} not ticked yet.</p>${F('Statement balance', `<input id="rc" inputmode="decimal" value="${(on / 100).toFixed(2)}">`)}`, 'Check', () => { const v = toCents(val('rc').replace('−', '-')); if (isNaN(v)) return fail('Enter the balance as a number.'); if (v !== on) return fail(`That’s ${usd(Math.abs(v - on))} different. Tick or fix transactions, then try again.`); act(`${a.name} matches your statement`, () => S.txns.forEach(t => { if (t.acct === id && t.status === 'cleared') t.status = 'reconciled'; })); }); },
  addAcct() { open(`<div class="in"><h2>Add an account</h2><button class="choice" data-act="bankInfo">${icon('link')}<span><b>Connect a bank</b><span class="small soft">Balances and transactions update by themselves</span></span></button><button class="choice" data-act="import">${icon('file')}<span><b>Import a file</b><span class="small soft">Use a CSV you downloaded from your bank</span></span></button><button class="choice" data-act="manual">${icon('pen')}<span><b>Enter it yourself</b><span class="small soft">Good for cash, or to keep everything off the internet</span></span></button><div class="foot"><button class="btn" data-act="close">Cancel</button></div></div>`); },
  bankInfo() { open(`<div class="in"><h2>Connect a bank</h2><p>This comes with the Windows build. It needs an account with a bank-data provider, which charges for each connected bank, so it isn’t live in the preview.</p><p style="margin-top:10px">Importing a file and entering accounts yourself both work here now.</p><div class="foot"><button class="btn" data-act="addAcct">Back</button><button class="btn go" data-act="import">Import a file</button></div></div>`); },
  manual() { form('New account', `${F('Name', '<input id="a-name" placeholder="Cash in wallet">')}<div class="pair">${F('Type', `<select id="a-type">${opt([['cash', 'Cash or bank'], ['card', 'Credit card'], ['property', 'Property']])}</select>`)}${F('Balance today', '<input id="a-bal" inputmode="decimal" placeholder="0.00">')}</div>`, 'Add account', () => { const n = val('a-name'), b = toCents(val('a-bal') || '0'), t = val('a-type'); if (!n) return fail('Give the account a name.'); if (isNaN(b)) return fail('Enter the balance as a number.'); act(`Added ${n}`, () => S.accounts.push({ id: 'a' + S.next++, name: n, bank: 'Entered by you', type: t, open: t === 'card' ? -Math.abs(b) : b, ...(t === 'card' ? { limit: 500000 } : {}) })); }); },
  addBill() { form('Add a bill', `${F('Name', '<input id="b-name" placeholder="Piano lessons">')}<div class="pair">${F('Amount', '<input id="b-amt" inputmode="decimal" placeholder="0.00">')}${F('Day of the month', '<input id="b-day" type="number" min="1" max="31" value="28">')}${F('Kind', `<select id="b-kind">${opt([['bill', 'Bill'], ['sub', 'Subscription']])}</select>`)}${F('Paid from', `<select id="b-acct">${opt(money(S).map(a => [a.id, a.name]))}</select>`)}</div>${F('Category', `<select id="b-cat">${catOptions('kids')}</select>`)}`, 'Add bill', () => { const n = val('b-name'), a = toCents(val('b-amt')), d = +val('b-day'); if (!n) return fail('Give the bill a name.'); if (!(a > 0)) return fail('Enter an amount above zero.'); if (!(d >= 1 && d <= 31)) return fail('Choose a day from 1 to 31.'); const r = { name: n, amt: -a, day: d, kind: val('b-kind'), acct: val('b-acct'), cat: val('b-cat'), auto: false }; act(`Added ${n}`, () => S.recur.push({ id: 'r' + S.next++, ...r })); }); },
  addGoal() { form('Add a goal', `${F('What’s it for?', '<input id="g-name" placeholder="New laptop">')}<div class="pair">${F('How much?', '<input id="g-amt" inputmode="decimal" placeholder="1500">')}${F('Each month', '<input id="g-mon" inputmode="decimal" value="100">')}</div>`, 'Add goal', () => { const n = val('g-name'), a = toCents(val('g-amt')), m = toCents(val('g-mon') || '0'); if (!n) return fail('Give the goal a name.'); if (!(a > 0)) return fail('Enter an amount above zero.'); if (!(m >= 0)) return fail('Enter a monthly amount, or 0.'); act(`Added ${n}`, () => S.goals.push({ id: 'g' + S.next++, name: n, target: a, saved: 0, monthly: m, icon: 'target' })); }); },
  fund({ id }) { const g = S.goals.find(x => x.id === id), free = E.balance(S, 'sav') - sum(S.goals, x => x.saved); form(`Add money to ${h(g.name)}`, `<p class="soft" style="margin-bottom:14px">${usd(free)} in savings isn’t set aside yet.</p>${F('Amount', `<input id="u-amt" inputmode="decimal" value="${Math.max(0, Math.min(free, g.target - g.saved, 50000)) / 100}">`)}`, 'Add', () => { const a = toCents(val('u-amt')); if (!(a > 0)) return fail('Enter an amount above zero.'); if (a > free) return fail(`Only ${usd(free)} is free.`); act(`${usd(a)} set aside for ${g.name}`, () => S.goals.find(x => x.id === id).saved += a); }); },
  dropGoal({ id }) { const g = S.goals.find(x => x.id === id); act(`Removed ${g.name}`, () => S.goals = S.goals.filter(x => x.id !== id)); },
  addInv() { form('New invoice', `${F('Client', '<input id="v-who">')}${F('For', '<input id="v-what">')}<div class="pair">${F('Amount', '<input id="v-amt" inputmode="decimal" placeholder="0.00">')}${F('Due', `<input type="date" id="v-due" value="${addDays(TODAY, 30)}">`)}</div>`, 'Create invoice', () => { const w = val('v-who'), a = toCents(val('v-amt')), i = { who: w, what: val('v-what') || 'Services', amt: a, due: val('v-due'), paid: false }; if (!w) return fail('Enter the client’s name.'); if (!(a > 0)) return fail('Enter an amount above zero.'); if (!i.due) return fail('Choose a due date.'); act(`Invoice for ${w} created`, () => S.invoices.unshift({ no: Math.max(...S.invoices.map(x => x.no)) + 1, ...i })); }); },
  invPaid({ id }) { const i = S.invoices.find(x => x.no === +id); act(`${i.who} paid ${usd(i.amt)}`, () => { S.invoices.find(x => x.no === +id).paid = TODAY; S.txns.unshift({ id: 't' + S.next++, date: TODAY, acct: 'biz', payee: i.who, cat: 'biz-income', amt: i.amt, note: `Invoice ${i.no}`, tags: [], split: null, status: 'pending' }); }); },
  addMiles() { form('Log a trip', `${F('Reason', '<input id="m-why">')}<div class="pair">${F('Miles', '<input id="m-mi" inputmode="decimal">')}${F('Date', `<input type="date" id="m-date" value="${TODAY}">`)}</div>`, 'Log trip', () => { const m = { date: val('m-date'), why: val('m-why') || 'Business trip', miles: +val('m-mi') }; if (!(m.miles > 0)) return fail('Enter the miles driven.'); if (!m.date) return fail('Choose a date.'); act('Trip logged', () => S.miles.unshift(m)); }); },
  copyRep() { let r; if (U.rep === 'cats') r = [['Category', 'Spent'], ...spendRows(fromOf(U.when)).map(([c, v]) => [catById[c].name, v / 100])]; else if (U.rep === 'shops') r = [['Place', 'Spent'], ...[...main.querySelectorAll('.bars button')].map(b => [b.children[0].textContent, +b.children[2].textContent.replace(/[$,]/g, '')])]; else { const c = charts[0]; r = [['Month', ...c.series.map(s => s.name)], ...c.labels.map((l, i) => [l, ...c.series.map(s => s.data[i] / 100)])]; } copy(r); },
  copyTax() { copy([['Section', 'Line', 'Amount'], ...taxRows().flatMap(([g, l]) => l.map(([k, v]) => [g, k, v / 100]))]); },
  reset() { S = E.seed(); U = structuredClone(START); undo = []; render(); toast('Sample data is back to the start'); },
  palette() { let i = 0, hits = []; const find = q => { q = q.trim().toLowerCase(); const all = [...[...NAV, ...LAST].filter(Array.isArray).map(([v, t, ic]) => [t, 'Go to', ic, () => go(v)]), ['Add transaction', 'Do', 'plus', () => ACT.add()], ['Import a file', 'Do', 'file', importForm], ['Add a bill', 'Do', 'cal', ACT.addBill], ['Add a goal', 'Do', 'target', ACT.addGoal], ...money(S).map(a => [a.name, 'Account', 'bank', () => ACT.openAcct({ id: a.id })])]; return q ? [...all.filter(x => x[0].toLowerCase().includes(q)), ...S.txns.filter(t => t.payee.toLowerCase().includes(q)).slice(0, 6).map(t => [t.payee, `${day(t.date)}, ${usd(Math.abs(t.amt))}`, catById[t.cat].icon, () => ACT.edit({ id: t.id })])].slice(0, 9) : all.slice(0, 8); };
    const paint = () => { hits = find($('#pal').value); i = Math.min(i, Math.max(0, hits.length - 1)); $('#hits').innerHTML = hits.map((x, k) => `<button class="${k === i ? 'on' : ''}" data-hit="${k}">${icon(x[2])}<span>${h(x[0])}</span><span>${h(x[1])}</span></button>`).join('') || '<p class="soft" style="padding:12px 14px">Nothing found.</p>'; };
    open('<input id="pal" type="text" placeholder="Search or jump to" aria-label="Search or jump to" autocomplete="off"><div id="hits"></div>'); $('#pal').focus(); paint(); $('#pal').oninput = () => { i = 0; paint(); };
    const run = k => { const x = hits[k]; if (!x) return; dlg.close(); x[3](); }; $('#hits').onclick = e => { const b = e.target.closest('[data-hit]'); if (b) run(+b.dataset.hit); };
    $('#pal').onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); i = (i + d + hits.length) % hits.length; paint(); } else if (e.key === 'Enter') { e.preventDefault(); run(i); } }; },
};
const copy = rows => { const t = rows.map(r => r.join('\t')).join('\n'); (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => toast('Copied. Paste it into Excel.'), () => { open(`<div class="in"><h2>Copy these rows</h2><textarea rows="12" id="cp" readonly></textarea><div class="foot"><button class="btn" data-act="close">Close</button></div></div>`); $('#cp').value = t; $('#cp').select(); }); };

const CHG = {
  acct(e) { U.tx.acct = e.value; render(); }, cat(e) { U.tx.cat = e.value; render(); }, when(e) { U.tx.when = e.value; render(); }, repWhen(e) { U.when = e.value; render(); }, trend(e) { U.trend = e.value; render(); },
  clear(e) { S.txns.find(t => t.id === e.dataset.id).status = e.checked ? 'cleared' : 'pending'; },
  recat(e) { const id = e.dataset.id, v = e.value, t = S.txns.find(x => x.id === id), ruled = guess(t.payee) === v; act(`Filed under ${catById[v].name}`, () => S.txns.find(x => x.id === id).cat = v, v === 'none' || ruled ? '' : `<button data-act="always" data-id="${id}">Always do this</button>`); },
  plan(e) { const v = toCents(e.value || '0'), id = e.dataset.id; if (!(v >= 0)) { e.value = E.plannedFor(S, id, U.ym) / 100; return toast('Enter an amount of zero or more.'); } if (v !== E.plannedFor(S, id, U.ym)) act(`${catById[id].name} set to ${usd0(v)}`, () => (S.budget[U.ym] ||= {})[id] = v); },
  cushion(e) { const v = toCents(e.value); if (v >= 0) act('Cushion saved', () => S.cushion = v); else e.value = S.cushion / 100; }, mrate(e) { const v = parseFloat(e.value); if (v > 0) act('Rate saved', () => S.mileRate = v); else e.value = S.mileRate; },
};
const INP = {
  q(e) { U.tx.q = e.value; U.tx.show = 40; refresh('txList'); }, csv: csvCheck,
  buy(e) { U.buy = Math.max(0, toCents(e.value) || 0); refresh('fc'); }, buyDate(e) { if (e.value) { U.buyDate = e.value; refresh('fc'); } }, monthly(e) { U.monthly = e.value * 100; $('#o-monthly').textContent = plus(U.monthly).replace('.00', ''); refresh('fc'); },
  extra(e) { S.debt.extra = e.value * 100; $('#o-extra').textContent = usd0(S.debt.extra); refresh('debt'); },
  goal(e) { const g = S.goals.find(x => x.id === e.dataset.id); g.monthly = e.value * 100; $('#o-' + g.id).textContent = usd0(g.monthly); refresh('g-' + g.id); },
};

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b) { if (b.closest('#nav')) $('#nav').classList.remove('open'); return ACT[b.dataset.act](b.dataset, b); }
  if (e.target.closest('#nav a')) { const a = e.target.closest('a'); if (a.hash === location.hash) $('#nav').classList.remove('open'); } else if (!e.target.closest('#nav')) $('#nav').classList.remove('open');
  if (e.target === dlg) dlg.close();
});
document.addEventListener('change', e => { const f = e.target.dataset?.chg; if (f) CHG[f](e.target); if (e.target.id === 'i-file' && e.target.files[0]) e.target.files[0].text().then(t => { $('#i-text').value = t; csvCheck(); }); });
document.addEventListener('input', e => { const f = e.target.dataset?.inp; if (f) INP[f](e.target); });
dlg.addEventListener('submit', e => { e.preventDefault(); if (onSave && onSave() !== false) dlg.close(); });
document.addEventListener('keydown', e => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox', mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!dlg.open) ACT.palette(); }
  else if (mod && e.key.toLowerCase() === 'z' && !typing && !dlg.open) { e.preventDefault(); ACT.undo(); }
  else if (e.key.toLowerCase() === 'n' && !mod && !e.altKey && !typing && !dlg.open) { e.preventDefault(); ACT.add(); }
  else if (e.key === 'Escape') $('#nav').classList.remove('open');
});
addEventListener('hashchange', route);
let W = 0; const ro = new ResizeObserver(() => { if (main.clientWidth !== W) { W = main.clientWidth; draw(); } }); ro.observe(main);
addEventListener('claude:export', e => { if (view === 'transactions') e.detail?.setRows?.('.tx', txMatch().map(t => ({ Date: t.date, Name: t.payee, Category: E.parts(t).map(p => catById[p.cat].name).join(', '), Account: acc(t.acct).name, Amount: (t.amt / 100).toFixed(2), Note: t.note, Status: t.status }))); });
const start = d => { if (d?.S?.txns) { S = d.S; U = { ...START, ...d.U }; } route(); };
window.claude?.hot?.snapshot?.(() => ({ S, U }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
