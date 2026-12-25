// Run with: node --test grocery-app/test
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../web/core.js');
const { ITEMS, CATEGORIES, SAMPLE_LIST, SAMPLE_TRIPS, STORES } = require('../web/catalogue.js');

test('dates: month arithmetic clamps to the month end', () => {
  assert.equal(C.addMonths('2026-12-25', -1), '2026-11-25');
  assert.equal(C.addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(C.addMonths('2024-03-31', -1), '2024-02-29');
  assert.equal(C.addMonths('2026-01-15', -60), '2021-01-15');
  assert.equal(C.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(C.isISO('2026-02-30'), false);
  assert.equal(C.isISO('2026-02-28'), true);
  assert.equal(C.fmtDate('2026-12-05'), '5 Dec 2026');
  assert.equal(C.fmtMonth('2026-12'), 'Dec 2026');
});

test('money uses Indian digit grouping', () => {
  assert.equal(C.money(123456.5, true), '₹1,23,456.50');
  assert.equal(C.money(170), '₹170');
  assert.equal(C.money(62.5), '₹62.5');
  assert.equal(C.money(null), '—');
});

test('amount = quantity x rate, with grams and millilitres against per-kg and per-litre rates', () => {
  assert.equal(C.lineAmount(1, 'kg', 'kg', 170), 170);
  assert.equal(C.lineAmount(250, 'g', 'kg', 520), 130);
  assert.equal(C.lineAmount(500, 'ml', 'L', 150), 75);
  assert.equal(C.lineAmount(2, 'dozen', 'dozen', 90), 180);
  assert.equal(C.lineAmount(0.35, 'kg', 'kg', 99.99), 35);     // 34.9965 rounds to paise
  assert.equal(C.lineAmount(1, 'kg', 'kg', null), null);       // rate not known yet
  assert.equal(C.convertQty(0.25, 'kg', 'g', 'kg'), 250);
  assert.equal(C.convertQty(1250, 'g', 'kg', 'kg'), 1.25);
  assert.deepEqual(C.qtyUnitsFor('kg'), ['kg', 'g']);
  assert.deepEqual(C.qtyUnitsFor('pc'), ['pc']);
});

test('rate history: one rate per day, latest and previous lookups', () => {
  let e = [];
  e = C.upsertRate(e, '2026-11-10', 160);
  e = C.upsertRate(e, '2026-12-01', 165);
  e = C.upsertRate(e, '2026-10-05', 150);
  e = C.upsertRate(e, '2026-12-01', 168);                      // same day replaces
  assert.deepEqual(e.map((x) => x.d), ['2026-10-05', '2026-11-10', '2026-12-01']);
  assert.equal(C.latestRate(e).r, 168);
  assert.equal(C.latestRate(e, '2026-11-30').r, 160);
  assert.equal(C.latestRate(e, '2026-01-01'), null);
  assert.equal(C.previousRate(e, '2026-12-01').r, 160);
  assert.equal(C.previousRate(e, '2026-10-05'), null);
  assert.equal(C.removeRate(e, '2026-11-10').length, 2);
  assert.equal(C.latestRate([]), null);
});

test('the user’s own rate wins over a sample rate on the same date', () => {
  const merged = C.mergeEntries([{ d: '2026-12-01', r: 99 }], [{ d: '2026-12-01', r: 50, s: 1 }, { d: '2026-11-01', r: 48, s: 1 }]);
  assert.deepEqual(merged, [{ d: '2026-11-01', r: 48, s: 1 }, { d: '2026-12-01', r: 99 }]);
});

test('series: short periods plot every entry, long periods one average per month', () => {
  const e = [
    { d: '2026-06-10', r: 100 }, { d: '2026-10-02', r: 110 }, { d: '2026-10-20', r: 120 },
    { d: '2026-12-05', r: 130 }, { d: '2026-12-20', r: 140 }, { d: '2027-01-01', r: 999 }, // future entry ignored
  ];
  const m1 = C.buildSeries(e, 1, '2026-12-25');
  assert.equal(m1.mode, 'entry');
  assert.deepEqual(m1.points.map((p) => p.v), [130, 140]);
  const m3 = C.buildSeries(e, 3, '2026-12-25');
  assert.deepEqual(m3.points.map((p) => p.v), [110, 120, 130, 140]);
  const y1 = C.buildSeries(e, 12, '2026-12-25');
  assert.equal(y1.mode, 'month');
  assert.deepEqual(y1.points.map((p) => [p.key, p.v]), [['2026-06', 100], ['2026-10', 115], ['2026-12', 135]]);
  assert.equal(y1.points[1].n, 2);
  assert.equal(y1.start, '2025-12-01');
  const st = C.seriesStats(y1.points);
  assert.equal(st.change, 35);
  assert.equal(st.pct, 35);
  assert.equal(st.min, 100);
  assert.equal(st.max, 135);
  assert.equal(C.seriesStats([]), null);
  assert.equal(C.buildSeries([], 12, '2026-12-25').points.length, 0);
});

test('a 5-year view never reaches further back than 5 years', () => {
  const e = [{ d: '2021-11-30', r: 50 }, { d: '2021-12-01', r: 60 }, { d: '2026-12-25', r: 90 }];
  const s = C.buildSeries(e, 60, '2026-12-25');
  assert.deepEqual(s.points.map((p) => p.key), ['2021-12', '2026-12']);
});

test('axis ticks are round numbers that cover the data', () => {
  const t = C.niceTicks(155, 168, 4);
  assert.ok(t[0] <= 155 && t[t.length - 1] >= 168);
  assert.deepEqual(t, [155, 160, 165, 170]);
  const flat = C.niceTicks(40, 40, 4);
  assert.ok(flat[0] < 40 && flat[flat.length - 1] > 40);
});

test('sample history is repeatable, positive, five years long and marked as sample', () => {
  const toor = ITEMS.find((i) => i.id === 'toor-dal');
  const a = C.sampleEntries(toor, '2026-12-25'), b = C.sampleEntries(toor, '2026-12-25');
  assert.deepEqual(a, b);
  assert.ok(a.every((x) => x.s === 1 && x.r > 0 && x.d <= '2026-12-25'));
  assert.equal(a[a.length - 1].d, '2026-12-25');
  assert.equal(C.buildSeries(a, 60, '2026-12-25').points.length, 61);
  assert.ok(C.buildSeries(a, 1, '2026-12-25').points.length >= 4);
  assert.deepEqual(C.sampleEntries({ id: 'x', unit: 'kg' }, '2026-12-25'), []);  // items the user adds get no sample
});

test('catalogue: unique ids, known categories and units, usable default quantities', () => {
  const ids = new Set(ITEMS.map((i) => i.id));
  assert.equal(ids.size, ITEMS.length);
  const cats = new Set(CATEGORIES.map((c) => c.id));
  for (const i of ITEMS) {
    assert.ok(cats.has(i.cat), i.id);
    assert.ok(C.UNITS[i.unit], i.id);
    assert.ok(C.qtyUnitsFor(i.unit).includes(i.du), i.id);
    assert.ok(i.dq > 0 && i.p > 0, i.id);
    assert.ok(C.sampleEntries(i, '2026-12-25').every((x) => x.r > 0), i.id);
  }
  for (const id of [...SAMPLE_LIST, ...SAMPLE_TRIPS.flatMap((t) => t.items)]) assert.ok(ids.has(id), id);
});

test('online pack price converts to the rate unit', () => {
  assert.equal(C.rateFromPack(92, 500, 'g', 'kg'), 184);
  assert.equal(C.rateFromPack(245, 5, 'kg', 'kg'), 49);
  assert.equal(C.rateFromPack(33, 500, 'ml', 'L'), 66);
  assert.equal(C.rateFromPack(84, 12, 'pc', 'pc'), 7);
  assert.equal(C.rateFromPack(0, 500, 'g', 'kg'), null);
  assert.equal(C.rateFromPack(92, 0, 'g', 'kg'), null);
  assert.equal(C.rateFromPack(NaN, 1, 'kg', 'kg'), null);
});

test('online store links are https searches with a place for the item name', () => {
  assert.ok(STORES.length >= 4);
  assert.equal(new Set(STORES.map((s) => s.id)).size, STORES.length);
  for (const s of STORES) {
    assert.ok(s.url.startsWith('https://'), s.id);
    assert.equal(s.url.split('{q}').length, 2, s.id);
    assert.doesNotThrow(() => new URL(s.url.replace('{q}', encodeURIComponent('toor dal'))));
  }
});
