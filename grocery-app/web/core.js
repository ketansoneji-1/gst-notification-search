/* Bhav Book — calculation core.
 * Pure functions only (no DOM, no storage), so the same file runs in the app and in `node --test`.
 * Dates are plain 'YYYY-MM-DD' strings in the phone's local calendar; a rate entry is { d, r }.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.BB = root.BB || {}).core = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- dates ---------- */
  const DAY = 864e5;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const parts = (s) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) });
  const toTime = (s) => { const p = parts(s); return Date.UTC(p.y, p.m - 1, p.d); };
  const fromTime = (t) => { const x = new Date(t); return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

  function todayISO(now) {
    const t = now || new Date();
    return iso(t.getFullYear(), t.getMonth() + 1, t.getDate());
  }
  function addDays(s, n) { return fromTime(toTime(s) + n * DAY); }
  /** Same day n months away; the 31st falls back to the month's last day. */
  function addMonths(s, n) {
    const p = parts(s);
    const idx = p.y * 12 + (p.m - 1) + n;
    const y = Math.floor(idx / 12), m = (idx % 12) + 1;
    return iso(y, m, Math.min(p.d, daysIn(y, m)));
  }
  function isISO(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromTime(toTime(s)) === s;
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** '2026-12-05' -> '5 Dec 2026' */
  function fmtDate(s, withYear = true) {
    const p = parts(s);
    return `${p.d} ${MONTHS[p.m - 1]}${withYear ? ' ' + p.y : ''}`;
  }
  /** '2026-12' or '2026-12-05' -> 'Dec 2026' */
  function fmtMonth(s) { return `${MONTHS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`; }

  /* ---------- money and quantity ---------- */
  const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
  /** Indian digit grouping: 1,23,456.50. `fixed` keeps two decimals (bill amounts). */
  function money(v, fixed = false) {
    if (v == null || !isFinite(v)) return '—';
    const opts = fixed
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { minimumFractionDigits: 0, maximumFractionDigits: 2 };
    return '₹' + Number(v).toLocaleString('en-IN', opts);
  }
  /** Units a rate can be quoted in, and the smaller unit a quantity may be typed in. */
  const UNITS = {
    kg: { label: 'kg', sub: 'g' },
    L: { label: 'L', sub: 'ml' },
    pc: { label: 'pc' },
    dozen: { label: 'dozen' },
    pack: { label: 'pack' },
    bunch: { label: 'bunch' },
  };
  const SUB_PER_UNIT = 1000; // g per kg, ml per L
  const isSubUnit = (unit, qu) => !!UNITS[unit] && UNITS[unit].sub === qu;
  const qtyUnitsFor = (unit) => (UNITS[unit] && UNITS[unit].sub ? [unit, UNITS[unit].sub] : [unit]);

  /** Quantity expressed in the unit the rate is quoted in (250 g at a per-kg rate -> 0.25). */
  function qtyInRateUnit(qty, qu, unit) {
    const q = Number(qty);
    if (!isFinite(q)) return 0;
    return isSubUnit(unit, qu) ? q / SUB_PER_UNIT : q;
  }
  function convertQty(qty, from, to, unit) {
    if (from === to) return qty;
    const base = qtyInRateUnit(qty, from, unit);
    return isSubUnit(unit, to) ? round2(base * SUB_PER_UNIT) : Math.round(base * 1000) / 1000;
  }
  /** Line amount = quantity x rate; null while the rate is not known. */
  function lineAmount(qty, qu, unit, rate) {
    if (!(rate > 0) || !(qty > 0)) return null;
    return round2(qtyInRateUnit(qty, qu, unit) * rate);
  }
  /** Rate per rate-unit from a pack price: ₹92 for a 500 g pack, at a per-kg rate, is ₹184. */
  function rateFromPack(price, qty, qu, unit) {
    const base = qtyInRateUnit(qty, qu, unit);
    if (!(price > 0) || !(base > 0)) return null;
    return round2(price / base);
  }
  const qtyStep = (qu) => ({ kg: 0.25, g: 50, L: 0.5, ml: 100 }[qu] || 1);
  function fmtQty(qty, qu) {
    const n = Math.round(Number(qty) * 1000) / 1000;
    return `${n} ${qu}`;
  }

  /* ---------- rate history ---------- */
  const byDate = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0);

  /** One rate per item per day: a second entry on the same date replaces the first. */
  function upsertRate(entries, d, r) {
    const out = (entries || []).filter((e) => e.d !== d);
    out.push({ d, r: round2(r) });
    return out.sort(byDate);
  }
  const removeRate = (entries, d) => (entries || []).filter((e) => e.d !== d);

  /** Latest entry on or before `onOrBefore` (any date when omitted); null when none. */
  function latestRate(entries, onOrBefore) {
    let best = null;
    for (const e of entries || []) {
      if (onOrBefore && e.d > onOrBefore) continue;
      if (!best || e.d >= best.d) best = e;
    }
    return best;
  }
  /** Latest entry strictly before `d` — what the rate was last time. */
  function previousRate(entries, d) {
    let best = null;
    for (const e of entries || []) if (e.d < d && (!best || e.d >= best.d)) best = e;
    return best;
  }
  /** The user's own entries win over sample entries on the same date. */
  function mergeEntries(user, sample) {
    const map = new Map();
    for (const e of sample || []) map.set(e.d, e);
    for (const e of user || []) map.set(e.d, e);
    return [...map.values()].sort(byDate);
  }
  function pctChange(from, to) {
    if (!(from > 0) || to == null) return null;
    return ((to - from) / from) * 100;
  }

  /* ---------- chart series ---------- */
  const RANGES = [
    { key: '1M', months: 1, label: '1 month' },
    { key: '3M', months: 3, label: '3 months' },
    { key: '6M', months: 6, label: '6 months' },
    { key: '1Y', months: 12, label: '1 year' },
    { key: '3Y', months: 36, label: '3 years' },
    { key: '5Y', months: 60, label: '5 years' },
  ];

  /**
   * Points to plot for the last `months` months.
   *  - up to 3 months: every recorded rate (mode 'entry')
   *  - longer: one point per month, the average of that month's recorded rates (mode 'month')
   * Months with no recorded rate get no point; nothing is filled in or estimated.
   */
  function buildSeries(entries, months, today) {
    const start = addMonths(today, -months);
    const list = (entries || []).slice().sort(byDate);
    if (months <= 3) {
      const points = list
        .filter((e) => e.d >= start && e.d <= today)
        .map((e) => ({ t: toTime(e.d), key: e.d, label: fmtDate(e.d), v: e.r, s: !!e.s }));
      return { mode: 'entry', points, domain: [toTime(start), toTime(today)], start, end: today };
    }
    const first = start.slice(0, 7) + '-01';
    const tp = parts(today);
    const last = iso(tp.y, tp.m, daysIn(tp.y, tp.m));
    const buckets = new Map();
    for (const e of list) {
      if (e.d < first || e.d > today) continue;
      const k = e.d.slice(0, 7);
      const b = buckets.get(k) || { sum: 0, n: 0, s: false };
      b.sum += e.r; b.n += 1; b.s = b.s || !!e.s;
      buckets.set(k, b);
    }
    const points = [...buckets.entries()].sort().map(([k, b]) => ({
      t: toTime(k + '-15'), key: k, label: fmtMonth(k), v: round2(b.sum / b.n), n: b.n, s: b.s,
    }));
    return { mode: 'month', points, domain: [toTime(first), toTime(last)], start: first, end: today };
  }

  function seriesStats(points) {
    if (!points || !points.length) return null;
    const vals = points.map((p) => p.v);
    const first = points[0], last = points[points.length - 1];
    return {
      n: points.length,
      first, last,
      change: round2(last.v - first.v),
      pct: pctChange(first.v, last.v),
      min: Math.min(...vals),
      max: Math.max(...vals),
      avg: round2(vals.reduce((a, b) => a + b, 0) / vals.length),
    };
  }

  /** Round axis values (1, 2, 2.5, 5 x 10^n) covering [min, max]. */
  function niceTicks(min, max, count = 4) {
    if (!isFinite(min) || !isFinite(max)) return [0, 1];
    if (min === max) { const padBy = Math.abs(min) * 0.1 || 1; min -= padBy; max += padBy; }
    const raw = (max - min) / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return ticks;
  }

  /* ---------- sample price history (demo only, clearly labelled in the app) ---------- */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  /** Repeatable pseudo-random number in [-1, 1) for a name and a counter. */
  function noise(seed, n) {
    let a = (hash(seed) + Math.imul(n | 0, 2654435761)) >>> 0;
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  }
  const SAMPLE_ANCHOR = 2026 * 12 + 11; // the catalogue's sample price `p` is its Dec 2026 level

  /**
   * Made-up but plausible history for a catalogue item: one rate a month for five years
   * (gentle inflation, a seasonal swing for vegetables, small noise) plus weekly rates for
   * the last three months. Deterministic, so the same item always shows the same history.
   */
  function sampleEntries(item, today) {
    if (!item || !(item.p > 0)) return [];
    const t = parts(today), nowIdx = t.y * 12 + t.m - 1;
    const vol = item.vol == null ? 0.02 : item.vol;
    const snap = (v) => (item.p >= 100 ? Math.round(v) : Math.max(0.5, Math.round(v * 2) / 2));
    const monthValue = (idx) => {
      const mo = ((idx % 12) + 12) % 12;
      const trend = Math.pow(1 + (item.g == null ? 0.06 : item.g), (idx - SAMPLE_ANCHOR) / 12);
      const season = 1 + (item.sea || 0) * Math.cos((2 * Math.PI * (mo - (item.peak || 0))) / 12);
      return item.p * trend * season * (1 + vol * noise(item.id, idx));
    };
    const out = new Map();
    for (let idx = nowIdx - 60; idx <= nowIdx; idx++) {
      const y = Math.floor(idx / 12), m = (idx % 12) + 1;
      let d = 3 + (hash(item.id + ':' + idx) % 22);
      if (idx === nowIdx) d = Math.min(d, t.d);
      out.set(iso(y, m, d), snap(monthValue(idx)));
    }
    for (let w = 12; w >= 0; w--) {
      const d = addDays(today, -7 * w), p = parts(d);
      const wobble = 1 + Math.max(0.006, vol * 0.5) * noise(item.id + 'w', Math.floor(toTime(d) / DAY));
      out.set(d, snap(monthValue(p.y * 12 + p.m - 1) * wobble));
    }
    return [...out].map(([d, r]) => ({ d, r, s: 1 })).sort(byDate);
  }

  return {
    todayISO, addDays, addMonths, isISO, toTime, fromTime, fmtDate, fmtMonth, parts, MONTHS,
    round2, money, UNITS, qtyUnitsFor, qtyInRateUnit, convertQty, lineAmount, rateFromPack, qtyStep, fmtQty,
    upsertRate, removeRate, latestRate, previousRate, mergeEntries, pctChange,
    RANGES, buildSeries, seriesStats, niceTicks, sampleEntries,
  };
});
