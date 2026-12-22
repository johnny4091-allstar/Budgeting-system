// Dates are 'YYYY-MM-DD' strings and months are 'YYYY-MM' strings, so they sort and compare as text.
const pad = n => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const toUTC = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const fromUTC = t => { const d = new Date(t); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
let fixed = null;
export const setToday = d => { fixed = d; }; // tests only
export const today = () => { if (fixed) return fixed; const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUTC(toUTC(s)) === s;
export const addDays = (s, n) => fromUTC(toUTC(s) + n * 864e5);
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
export const weekday = s => new Date(toUTC(s)).getUTCDay();
export const monthOf = s => s.slice(0, 7);
export const yearOf = s => s.slice(0, 4);
export const lastDay = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
export const addMonths = (ym, n) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
export const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
export const onDay = (ym, day) => `${ym}-${pad(Math.min(day, lastDay(ym)))}`;
export const monthsBack = (n, end = monthOf(today())) => Array.from({ length: n }, (_, i) => addMonths(end, i - n + 1));
export const monthRange = (a, b) => { const out = []; for (let m = a; m <= b; m = addMonths(m, 1)) out.push(m); return out; };
