// Words, numbers, icons, charts and dialogs.
import { X } from './store.js';
import { cat, acct, sum, openAccounts } from './engine.js';
import { today, monthOf, addMonths, addDays, daysBetween, lastDay, onDay } from './dates.js';

export const $ = s => document.querySelector(s);
export const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmts = {}; const fmt = d => { const c = X.S?.set.currency || 'USD', k = c + d; return fmts[k] ||= new Intl.NumberFormat(undefined, { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', ...(d ? {} : { minimumFractionDigits: 0, maximumFractionDigits: 0 }) }); };
export const usd = c => fmt(2).format((c || 0) / 100).replace('-', '−');
export const usd0 = c => fmt(0).format(Math.round((c || 0) / 100) || 0).replace('-', '−');
export const plus = c => (c > 0 ? '+' : '') + usd(c);
export const short = c => { const v = c / 100, a = Math.abs(v); return a >= 1e4 ? new Intl.NumberFormat(undefined, { style: 'currency', currency: X.S?.set.currency || 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: a >= 1e6 ? 1 : 0 }).format(v).replace('-', '−') : usd0(c); };
const dt = (s, o) => new Date(s + 'T00:00:00Z').toLocaleDateString(undefined, { timeZone: 'UTC', ...o });
export const day = s => s ? dt(s, s.slice(0, 4) === today().slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }) : '', full = s => dt(s, { month: 'long', day: 'numeric', year: 'numeric' });
export const mon = ym => dt(ym + '-01', { month: 'short' }), month = ym => dt(ym + '-01', { month: 'long', year: 'numeric' }), dayName = s => dt(s, { weekday: 'long' });
export const many = (n, w, p = w + 's') => `${n.toLocaleString()} ${n === 1 ? w : p}`;
export const whenBox = d => `<span class="when">${dt(d, { month: 'short' })}<b>${+d.slice(8)}</b></span>`;
export const inDays = d => { const n = daysBetween(today(), d); return n < 0 ? `${many(-n, 'day')} overdue` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; };
export { cents } from './importers.js';

const I = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', bank: 'M3 10l9-6 9 6H3zM6 10v7M10 10v7M14 10v7M18 10v7M4 20h16', pie: 'M12 3v9h9a9 9 0 11-9-9zM16 3.900A9 9 0 0120.500 8H16z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', wave: 'M3 15c3-8 6-8 9-3s6 4 9-4', target: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', down: 'M4 6l6 6 4-3 6 8M20 12v5h-5', chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', bars: 'M5 20V11M12 20V4M19 20v-6', brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', doc: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8h.01', plus: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', wifi: 'M3 9c5-5 13-5 18 0M6.500 13c3-3 8-3 11 0M10 16.500c1-1 3-1 4 0M12 20h.01', tool: 'M14 7a4 4 0 015-4l-2.500 3 1.500 2 3-1a4 4 0 01-5 4L8 20l-3-3 8-8z', basket: 'M4 10h16l-2 10H6zM8 10l3-6M16 10l-3-6', fork: 'M7 3v7a2 2 0 004 0V3M9 12v9M17 3c-2 2-2 6 0 8v10', car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3', box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', heart: 'M12 20C5 15 3 12 3 9a4.500 4.500 0 019-1 4.500 4.500 0 019 1c0 3-2 6-9 11z', ball: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5 6c4 3 4 9 0 12M19 6c-4 3-4 9 0 12', paw: 'M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5zM6 11v.01M10 7v.01M14 7v.01M18 11v.01', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', repeat: 'M4 11a7 7 0 0112-4l3 3M19 5v5h-5M20 13a7 7 0 01-12 4l-3-3M5 19v-5h5', bag: 'M5 8h14l1 12H4zM9 8a3 3 0 016 0', ticket: 'M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4zM14 7v10', plane: 'M3 13l18-9-6 17-4-7z', gift: 'M4 10h16v10H4zM12 10v10M4 10V7h16v3M12 7c-5 0-5-4-2-4 2 0 2 4 2 4s0-4 2-4c3 0 3 4-2 4', hand: 'M12 20C5 15 3 12 3 9a4.500 4.500 0 019-1 4.500 4.500 0 019 1M14 16h7M17.500 12.500v7', book: 'M5 4h13v16H5zM9 4v16', card: 'M3 6h18v12H3zM3 10h18', in: 'M12 4v12M7 11l5 5 5-5M5 20h14', swap: 'M4 8h14l-3-3M20 16H6l3 3', help: 'M9 9a3 3 0 115 2c-1 1-2 1.500-2 3M12 18h.01', find: 'M11 4.500a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM16 16l4.500 4.500', link: 'M9 15l6-6M8 11l-2 2a4 4 0 006 6l2-2M16 13l2-2a4 4 0 00-6-6l-2 2', file: 'M6 3h9l4 4v14H6zM12 17v-6M9 14l3-3 3 3', pen: 'M4 20l1-5L16 4l4 4L9 19z', clip: 'M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l7-7', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', check: 'M5 13l4 4L19 7', print: 'M7 8V3h10v5M5 8h14v8H5zM8 13h8v8H8z',
};
export const ICONS = Object.keys(I);
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] || I.box}"/></svg>`;
export const bird = '<svg class="bird" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5l8 10c2-4 6-6 9-6 1-2 3-3 5-3 2 0 3 1 4 3l3 1-3 2c0 8-5 14-13 14-7 0-11-5-11-11z"/><circle cx="25" cy="10" r="1.3"/><path class="leg" d="M15 26v4M20 25v5"/></svg>';

/* ---------- small pieces ---------- */
export const opt = (list, sel) => list.map(([v, t]) => `<option value="${h(v)}"${String(v) === String(sel) ? ' selected' : ''}>${h(t)}</option>`).join('');
export const acctOpts = (sel, f = a => ['cash', 'card'].includes(a.type)) => opt(openAccounts(X.S).filter(a => f(a) || a.id === sel).map(a => [a.id, a.name]), sel);
export function catOptions(sel, f = () => true, none = 'Choose a category') {
  const l = X.S.cats.filter(c => (!c.hide || c.id === sel) && f(c)); return (none ? `<option value="none"${sel === 'none' ? ' selected' : ''}>${none}</option>` : '') + [...new Set(l.map(c => c.group))].map(g => `<optgroup label="${h(g)}">${l.filter(c => c.group === g).map(c => `<option value="${h(c.id)}"${c.id === sel ? ' selected' : ''}>${h(c.name)}</option>`).join('')}</optgroup>`).join('');
}
export const useCat = c => (X.rights.business && X.S.ents.length) || !/^(biz|rent)-/.test(c.kind);
export const tabs = (name, list, sel, label) => `<div class="tabs" role="group" aria-label="${label}">${list.map(([v, t]) => `<button id="tab-${name}-${v}" data-act="set" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(sel)}">${t}</button>`).join('')}</div>`;
export const head = (t, p = '', a = '') => `<div class="top"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="acts">${a}</div></div>`;
export const btn = (label, act, { ic, go, id, sm, red, x = '' } = {}) => `<button type="button" class="btn${go ? ' go' : ''}${sm ? ' sm' : ''}${red ? ' red' : ''}" data-act="${act}"${id !== undefined ? ` data-id="${h(id)}"` : ''} ${x}>${ic ? icon(ic) : ''}${label}</button>`;
export const meter = (v, of) => `<div class="meter ${v > of ? 'over' : ''}"><i style="width:${of > 0 ? Math.max(0, Math.min(100, v / of * 100)) : v > 0 ? 100 : 0}%"></i></div>`;
export const empty = (ic, title, text, buttons = '') => `<section class="panel empty">${icon(ic)}<h2>${title}</h2><p>${text}</p><div class="acts">${buttons}</div></section>`;
export const catName = id => h(cat(X.S, id).name), acctName = id => h(acct(X.S, id)?.name || 'Removed account');

export const PERIODS = [['month', 'This month'], ['last', 'Last month'], ['three', 'Last 3 months'], ['year', 'This year'], ['lastyear', 'Last year'], ['all', 'All time'], ['custom', 'Choose dates']];
export function range(w) {
  const n = monthOf(today()), y = +today().slice(0, 4);
  return { month: [n + '-01', onDay(n, 31)], last: [addMonths(n, -1) + '-01', onDay(addMonths(n, -1), 31)], three: [addMonths(n, -2) + '-01', onDay(n, 31)], year: [`${y}-01-01`, `${y}-12-31`], lastyear: [`${y - 1}-01-01`, `${y - 1}-12-31`], all: ['1900-01-01', '2999-12-31'], custom: [X.U.from || addDays(today(), -30), X.U.to || today()] }[w] || [n + '-01', `${n}-${lastDay(n)}`];
}

/* ---------- charts ---------- */
export const charts = { list: [] };
const nice = (lo, hi, n = 4) => { if (lo === hi) hi = lo + 100; const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw), a = Math.floor(lo / st) * st, out = []; for (let v = a; v < hi + st * .999; v += st) out.push(Math.round(v)); return out; };
// {id, kind: 'line' | 'cols', title, labels, xt, series: [{name, color, data}], h, zero, ref: {v, label}, area, lead}
export function chart(c) {
  charts.list.push(c); const t = X.U.tables[c.id];
  const lg = c.series.length > 1 ? `<div class="lg">${c.series.map(s => `<span><i class="${c.kind === 'cols' ? 'sq' : ''}" style="background:${s.color}"></i>${h(s.name)}</span>`).join('')}</div>` : '';
  const tbl = () => `<div class="scroll tall"><table><thead><tr><th>${c.col || 'Month'}</th>${c.series.map(s => `<th class="r">${h(s.name)}</th>`).join('')}</tr></thead><tbody>${c.labels.map((l, i) => `<tr><td>${h(l)}</td>${c.series.map(s => `<td class="r num">${s.data[i] == null ? '' : usd0(s.data[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<section class="panel"><header><h2>${c.title}</h2><button class="link small noprint" id="tb-${c.id}" data-act="table" data-id="${c.id}">${t ? 'Show chart' : 'Show as table'}</button></header>${c.lead || ''}${t ? tbl() : `${lg}<div class="chart" id="c-${c.id}" tabindex="0" role="img" aria-label="${c.title}. Use the left and right arrow keys to read values." style="height:${c.h}px"></div>`}</section>`;
}
export function draw() { for (const c of charts.list) { const el = $('#c-' + c.id); if (el && el.clientWidth) drawOne(el, c); } }
function drawOne(el, c) {
  const tip = $('#tip'), W = el.clientWidth, H = c.h, all = c.series.flatMap(s => s.data).filter(v => v != null).concat(c.ref ? c.ref.v : [], c.zero ? 0 : []), n = c.labels.length;
  const ticks = nice(Math.min(...all), Math.max(...all), H < 180 ? 3 : 4), lo = ticks[0], hi = ticks.at(-1), names = ticks.map(short), L = 14 + Math.max(...names.map(s => s.length)) * 7.6, R = 14, T = 10, B = 26;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B), band = (W - L - R) / n, x = c.kind === 'cols' ? i => L + band * (i + .5) : i => L + (W - L - R) * i / Math.max(1, n - 1);
  let s = ticks.map((t, i) => `<path d="M${L} ${y(t)}H${W - R}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${names[i]}</text>`).join('');
  const xl = c.xt || c.labels, idx = xl.map((l, i) => l ? i : -1).filter(i => i >= 0), skip = Math.ceil(idx.length / Math.max(2, Math.floor((W - L) / 56)));
  s += idx.filter((_, k) => k % skip === 0).map(i => `<text x="${Math.min(W - R - 12, Math.max(L + 8, x(i)))}" y="${H - 6}" text-anchor="middle">${h(xl[i])}</text>`).join('') + '<path class="cross" stroke="var(--axis)" stroke-width="1" d=""/>';
  if (c.kind === 'cols') {
    const k = c.series.length, bw = Math.max(2, Math.min(24, (band * .72 - 2 * (k - 1)) / k)), y0 = y(0);
    s += c.labels.map((_, i) => c.series.map((z, j) => { const v = z.data[i] || 0, X0 = x(i) + (j - k / 2) * (bw + 2) + 1, Y = y(v), up = v >= 0 ? 1 : -1, r = Math.min(4, bw / 2, Math.abs(y0 - Y)) || 0; return v ? `<path fill="${z.color}" d="M${X0} ${y0}V${Y + r * up}q0 ${-r * up} ${r} ${-r * up}h${bw - 2 * r}q${r} 0 ${r} ${r * up}V${y0}z"/>` : ''; }).join('')).join('');
  } else {
    if (c.ref) s += `<path d="M${L} ${y(c.ref.v)}H${W - R}" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="lab" x="${W - R}" y="${y(c.ref.v) - 7}" text-anchor="end">${h(c.ref.label)}</text>`;
    for (const z of c.series) {
      const p = z.data.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean); if (!p.length) continue; const d = 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'), e = p.at(-1), base = y(Math.max(lo, 0));
      if (c.area) s += `<path d="${d}L${e[0]} ${base}L${p[0][0]} ${base}z" fill="${z.color}" opacity=".1"/>`;
      s += `<path d="${d}" fill="none" stroke="${z.color}" stroke-width="2"/><circle cx="${e[0]}" cy="${e[1]}" r="4.500" fill="${z.color}" stroke="var(--panel)" stroke-width="2"/>`;
    }
    if (c.mark) s += `<circle cx="${x(c.mark.i)}" cy="${y(c.mark.v)}" r="5.500" fill="var(--coral)" stroke="var(--panel)" stroke-width="2"/>`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" aria-hidden="true">${s}</svg>`; let cur = n - 1;
  const show = (i, px, py) => {
    cur = i; el.querySelector('.cross').setAttribute('d', `M${x(i)} ${T}V${H - B}`);
    tip.innerHTML = `${h(c.labels[i])}${c.series.filter(z => z.data[i] != null).map(z => `<div><i style="background:${z.color}"></i><b>${usd0(z.data[i])}</b> ${h(z.name)}</div>`).join('')}${c.ref ? `<div>${h(c.ref.label)}</div>` : ''}`;
    tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, px + 14 + w > innerWidth ? px - w - 14 : px + 14)) + 'px'; tip.style.top = Math.max(8, py - tip.offsetHeight - 10) + 'px';
  };
  const hide = () => { tip.hidden = true; el.querySelector('.cross')?.setAttribute('d', ''); };
  el.onpointermove = el.onpointerdown = e => { const q = e.clientX - el.getBoundingClientRect().left; show(Math.max(0, Math.min(n - 1, c.kind === 'cols' ? Math.floor((q - L) / band) : Math.round((q - L) / (W - L - R) * (n - 1)))), e.clientX, e.clientY); };
  el.onpointerleave = el.onblur = hide;
  el.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); const r = el.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, cur + k)); show(i, r.left + x(i), r.top + 40); };
}

/* ---------- messages and dialogs ---------- */
let tt; export function toast(msg, canUndo, more = '') { clearTimeout(tt); $('#toast').innerHTML = `<span>${h(msg)}</span>${more}${canUndo ? '<button data-act="undo">Undo</button>' : ''}`; tt = setTimeout(() => { $('#toast').innerHTML = ''; }, more ? 9000 : 5000); }
export const F = (label, html, note = '') => `<label class="field"><span>${label}</span>${html}${note ? `<small>${note}</small>` : ''}</label>`;
export const pair = (...f) => `<div class="pair">${f.join('')}</div>`;
export const val = id => $('#' + id)?.value.trim() ?? '', on = id => !!$('#' + id)?.checked;
export const tick = (id, label, checked) => `<label class="tick"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;
export const fail = m => { const e = $('#err'); e.textContent = m; e.scrollIntoView({ block: 'nearest' }); return false; };
export const dlg = { save: null, el: () => $('#dlg') };
export function open(html) { const d = dlg.el(); d.innerHTML = html; dlg.save = null; if (!d.open) d.showModal(); d.scrollTop = 0; }
export const close = () => { const d = dlg.el(); if (d.open) d.close(); if (d.contains(document.activeElement)) document.activeElement.blur(); }; // a closed box must not keep the cursor, or the next shortcut key goes missing
export function form(title, body, ok, save, { extra = '', cancel = 'Cancel' } = {}) { open(`<form novalidate><h2>${title}</h2>${body}<p class="err" id="err" role="alert"></p><div class="foot">${extra}${cancel ? `<button type="button" class="btn" data-act="close">${cancel}</button>` : ''}<button class="btn go" id="ok">${ok}</button></div></form>`); dlg.save = save; }
export const info = (title, body, buttons = '<button type="button" class="btn go" data-act="close">OK</button>') => open(`<div class="in"><h2>${title}</h2>${body}<div class="foot">${buttons}</div></div>`);
export const confirm = (title, text, ok, fn, red = true) => { form(title, `<p>${text}</p>`, ok, fn); if (red) $('#ok').classList.add('danger'); };
export const total = l => sum(l, t => t.amt);
