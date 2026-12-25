/* Bhav Book — screens and storage. Everything is kept on the device in localStorage. */
(function () {
  'use strict';
  const C = BB.core, CAT = BB.catalogue, chart = BB.chart;
  const KEY = 'bhavbook.v1';
  const TABS = ['list', 'items', 'rates', 'more'];
  const SAMPLE_DEF = Object.fromEntries(CAT.ITEMS.map((i) => [i.id, i]));

  /* ---------- tiny DOM helpers ---------- */
  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else if (['checked', 'disabled', 'hidden', 'open', 'selected', 'readOnly'].includes(k)) n[k] = !!v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(3)) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : String(kid));
    return n;
  }
  const ICONS = {
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    items: 'M3.5 9h17l-1.6 9.2a2 2 0 0 1-2 1.8H7.1a2 2 0 0 1-2-1.8L3.5 9Zm4.5 0 3.5-5.5M16 9l-3.5-5.5',
    rates: 'M4 20h16M5 15.5l4.5-5.5 4 3L19 6',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5',
    close: 'M6 6l12 12M18 6 6 18',
    chev: 'M9 6l6 6-6 6',
    up: 'M12 6l7 12H5z',
    down: 'M12 18 5 6h14z',
    out: 'M14 5h5v5M19 5l-8 8M11 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-5',
  };
  function icon(name, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'ic' + (name === 'up' || name === 'down' ? ' ic-solid' : '') + (cls ? ' ' + cls : ''));
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONS[name]);
    s.append(p);
    return s;
  }
  const $ = (id) => document.getElementById(id);
  /** Number typed by the user ('1,250.50' is fine); NaN when it is not a number. */
  const num = (s) => { const v = parseFloat(String(s).replace(/[, ₹]/g, '')); return isFinite(v) ? v : NaN; };
  const dateShort = (d) => C.fmtDate(d, d.slice(0, 4) !== today.slice(0, 4));

  /* ---------- state ---------- */
  let state, today = C.todayISO(), storageOK = true;
  const mem = { tab: 'list', cat: 'all', q: '', rateItem: null, range: '1Y', openTrip: null };
  const cache = new Map();

  const strip = (i) => ({ id: i.id, name: i.name, alt: i.alt || '', cat: i.cat, unit: i.unit, dq: i.dq, du: i.du });
  const nid = () => 'n' + (state.seq++);
  const itemById = (id) => state.items.find((i) => i.id === id);

  /** Rates for an item: the user's own entries, plus the labelled sample history while it is switched on. */
  function ratesOf(id, s = state) {
    if (s === state && cache.has(id)) return cache.get(id);
    const item = s.items.find((i) => i.id === id), def = SAMPLE_DEF[id];
    const sample = s.sample && def && item && item.unit === def.unit ? C.sampleEntries(def, today) : [];
    const merged = C.mergeEntries(s.rates[id], sample);
    if (s === state) cache.set(id, merged);
    return merged;
  }

  function freshState(withSample) {
    const s = { v: 1, seq: 1, sample: !!withSample, items: CAT.ITEMS.map(strip), gone: [], rates: {}, online: {}, list: [], trips: [] };
    if (!withSample) return s;
    const lineFor = (id, on) => {
      const it = s.items.find((i) => i.id === id), r = C.latestRate(ratesOf(id, s), on);
      return { item: id, name: it.name, unit: it.unit, qty: it.dq, qu: it.du, rate: r ? r.r : null };
    };
    s.list = CAT.SAMPLE_LIST.map((id) => {
      const l = lineFor(id, today);
      return { id: 'n' + (s.seq++), item: id, qty: l.qty, qu: l.qu, rate: l.rate, done: false, s: 1 };
    });
    s.trips = CAT.SAMPLE_TRIPS.map((t) => {
      const d = C.addDays(today, -t.daysAgo), lines = t.items.map((id) => lineFor(id, d));
      const total = C.round2(lines.reduce((a, l) => a + (C.lineAmount(l.qty, l.qu, l.unit, l.rate) || 0), 0));
      return { id: 'n' + (s.seq++), d, total, lines, s: 1 };
    });
    return s;
  }

  function valid(s) {
    return s && s.v === 1 && Array.isArray(s.items) && Array.isArray(s.list) && Array.isArray(s.trips) &&
      s.rates && typeof s.rates === 'object';
  }
  function load(hot) {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { storageOK = false; }
    if (!valid(s)) s = valid(hot) ? hot : freshState(true);
    s.gone = s.gone || [];
    s.online = s.online || {}; // added in 1.0: prices noted from online stores
    const have = new Set(s.items.map((i) => i.id)), gone = new Set(s.gone);
    for (const it of CAT.ITEMS) if (!have.has(it.id) && !gone.has(it.id)) s.items.push(strip(it)); // items added by an app update
    s.list = s.list.filter((l) => s.items.some((i) => i.id === l.item));
    return s;
  }
  function save() {
    cache.clear();
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; } catch (e) { storageOK = false; }
  }

  /* ---------- toast and bottom sheet ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2800);
  }
  function openSheet(title, ...body) {
    const d = $('sheet');
    $('sheet-title').textContent = title;
    $('sheet-body').replaceChildren(...body.flat().filter(Boolean));
    if (!d.open) d.showModal();
  }
  function closeSheet() { const d = $('sheet'); if (d.open) d.close(); }
  const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint && h('span', { class: 'field-hint' }, hint));

  /* ---------- shared bits ---------- */
  function trendChip(pct, onclick, label) {
    if (pct == null) return null;
    const flat = Math.abs(pct) < 0.05, up = pct > 0;
    const text = flat ? 'No change' : `${Math.abs(pct).toFixed(1)}%`;
    const kids = [flat ? null : icon(up ? 'up' : 'down'), text];
    const cls = 'chip ' + (flat ? 'flat' : up ? 'up' : 'down');
    const aria = flat ? 'No change' : `${up ? 'Up' : 'Down'} ${text}`;
    return onclick
      ? h('button', { type: 'button', class: cls, 'aria-label': `${aria}. ${label || 'See rate chart'}`, onclick }, kids)
      : h('span', { class: cls, 'aria-label': aria }, kids);
  }
  const sampleTag = () => h('span', { class: 'tag' }, 'Sample');

  function sampleBanner() {
    if (!state.sample) return null;
    return h('aside', { class: 'banner' },
      h('p', null, h('strong', null, 'Sample rates are loaded'), ' so you can try the list and the charts. They are examples, not market prices.'),
      h('button', { type: 'button', class: 'btn small', onclick: removeSample }, 'Remove sample data'));
  }
  function removeSample() {
    state.sample = false;
    state.list = state.list.filter((l) => !l.s);
    state.trips = state.trips.filter((t) => !t.s);
    save(); render();
    toast('Sample data removed. Your own entries are kept.');
  }

  /* ---------- shopping list ---------- */
  function lineInfo(line) {
    const item = itemById(line.item);
    const prev = C.previousRate(ratesOf(line.item), today);
    return {
      item, prev,
      amount: C.lineAmount(line.qty, line.qu, item.unit, line.rate),
      pct: prev && line.rate > 0 ? C.pctChange(prev.r, line.rate) : null,
    };
  }
  function listTotals() {
    let total = 0, basket = 0, done = 0, noRate = 0;
    for (const l of state.list) {
      const a = lineInfo(l).amount;
      if (a == null) noRate++; else { total += a; if (l.done) basket += a; }
      if (l.done) done++;
    }
    return { total: C.round2(total), basket: C.round2(basket), done, noRate, n: state.list.length };
  }
  function addLine(item, qty, qu, rate) {
    state.list.push({ id: nid(), item: item.id, qty, qu, rate: rate > 0 ? C.round2(rate) : null, done: false });
  }
  function recordRate(id, d, r) { state.rates[id] = C.upsertRate(state.rates[id], d, r); }

  function metaFor(line, info) {
    const open = () => openRates(line.item);
    if (!(line.rate > 0)) {
      return [h('span', { class: 'warn' }, 'Enter the rate'),
        info.prev ? ` · last ${C.money(info.prev.r)} on ${dateShort(info.prev.d)}` : ' · no earlier rate'];
    }
    if (!info.prev) return ['First rate for this item'];
    return [trendChip(info.pct, open), ` since ${dateShort(info.prev.d)} (${C.money(info.prev.r)})`];
  }

  function renderList(view) {
    const t = listTotals();
    const totalEl = h('output', { class: 'hero-num', id: 'list-total' }, C.money(t.total, true));
    const subEl = h('p', { class: 'hero-sub', id: 'list-sub' });
    const finishBtn = h('button', { type: 'button', class: 'btn primary wide', onclick: confirmFinish });
    function refreshSummary() {
      const s = listTotals();
      totalEl.textContent = C.money(s.total, true);
      subEl.replaceChildren(
        `${s.n} ${s.n === 1 ? 'item' : 'items'}`,
        s.done ? ` · ${s.done} in basket ${C.money(s.basket, true)}` : '',
        s.noRate ? h('span', { class: 'warn' }, ` · ${s.noRate} without rate`) : '');
      finishBtn.disabled = !s.done;
      finishBtn.textContent = s.done ? `Finish shopping (${s.done} bought)` : 'Tick items as you buy them';
    }

    view.append(h('section', { class: 'hero' },
      h('div', null,
        h('p', { class: 'eyebrow' }, `Estimate · ${C.fmtDate(today)}`),
        totalEl, subEl),
      h('button', { type: 'button', class: 'btn primary', onclick: () => go('items') }, icon('plus'), 'Add items')));
    const banner = sampleBanner();
    if (banner) view.append(banner);

    if (!state.list.length) {
      const lastTrip = state.trips[0];
      view.append(h('section', { class: 'empty' },
        h('h2', null, 'Your list is empty'),
        h('p', null, 'Pick items from the ready list. The last rate you paid fills in by itself, and you can change it.'),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn primary', onclick: () => go('items') }, 'Choose items'),
          lastTrip && h('button', { type: 'button', class: 'btn', onclick: () => repeatTrip(lastTrip) }, 'Repeat last shopping'))));
      refreshSummary();
      return;
    }

    const ul = h('ul', { class: 'bill' });
    for (const line of state.list) {
      const info = lineInfo(line), item = info.item;
      const amt = h('output', { class: 'amt' }, info.amount == null ? '—' : C.money(info.amount, true));
      const meta = h('p', { class: 'line-meta' }, metaFor(line, info));
      const qtyIn = h('input', {
        id: 'qty-' + line.id, class: 'qty', type: 'text', inputmode: 'decimal', autocomplete: 'off',
        value: String(line.qty), 'aria-label': `Quantity of ${item.name} in ${line.qu}`,
      });
      const rateIn = h('input', {
        id: 'rate-' + line.id, class: 'rate-in' + (line.rate > 0 ? '' : ' missing'), type: 'text', inputmode: 'decimal',
        autocomplete: 'off', placeholder: 'rate', value: line.rate > 0 ? String(line.rate) : '',
        'aria-label': `Rate of ${item.name} in rupees per ${item.unit}`,
      });
      function refresh() {
        const i = lineInfo(line);
        amt.textContent = i.amount == null ? '—' : C.money(i.amount, true);
        meta.replaceChildren(...metaFor(line, i).filter(Boolean));
        rateIn.classList.toggle('missing', !(line.rate > 0));
        refreshSummary();
      }
      function setQty(q) {
        if (!(q > 0)) { qtyIn.value = String(line.qty); return; }
        line.qty = Math.round(q * 1000) / 1000; delete line.s;
        qtyIn.value = String(line.qty);
        save(); refresh();
      }
      qtyIn.addEventListener('change', () => setQty(num(qtyIn.value)));
      qtyIn.addEventListener('focus', () => qtyIn.select());
      rateIn.addEventListener('focus', () => rateIn.select());
      rateIn.addEventListener('change', () => {
        const r = num(rateIn.value);
        if (rateIn.value.trim() === '') line.rate = null;
        else if (r > 0) { line.rate = C.round2(r); recordRate(line.item, today, line.rate); }
        rateIn.value = line.rate > 0 ? String(line.rate) : '';
        delete line.s;
        save(); refresh();
      });
      const step = C.qtyStep(line.qu);
      const units = C.qtyUnitsFor(item.unit);
      const unitCtl = units.length > 1
        ? h('button', {
            type: 'button', class: 'unit', 'aria-label': `Quantity is in ${line.qu}. Change to ${units.find((u) => u !== line.qu)}`,
            onclick: () => {
              const to = units.find((u) => u !== line.qu);
              line.qty = C.convertQty(line.qty, line.qu, to, item.unit); line.qu = to; delete line.s;
              save(); render();
            },
          }, line.qu)
        : h('span', { class: 'unit fixed' }, line.qu);

      ul.append(h('li', { class: 'line' + (line.done ? ' done' : '') },
        h('label', { class: 'tick' },
          h('input', {
            type: 'checkbox', id: 'done-' + line.id, checked: line.done, 'aria-label': `${item.name} bought`,
            onchange: (e) => { line.done = e.target.checked; delete line.s; save(); render(); },
          }),
          h('span', { class: 'box' }, icon('check'))),
        h('div', { class: 'line-main' },
          h('div', { class: 'line-top' },
            h('button', { type: 'button', class: 'line-name', onclick: () => openRates(item.id) }, item.name),
            amt),
          h('div', { class: 'line-ctl' },
            h('div', { class: 'stepper' },
              h('button', { type: 'button', 'aria-label': `Less ${item.name}`, onclick: () => setQty(Math.max(step, line.qty - step)) }, icon('minus')),
              qtyIn, unitCtl,
              h('button', { type: 'button', 'aria-label': `More ${item.name}`, onclick: () => setQty(line.qty + step) }, icon('plus'))),
            h('label', { class: 'rate' }, h('span', null, '₹'), rateIn, h('span', null, '/' + item.unit))),
          h('div', { class: 'line-foot' },
            meta,
            h('button', {
              type: 'button', class: 'link', 'aria-label': `Remove ${item.name} from the list`,
              onclick: () => { state.list = state.list.filter((l) => l !== line); save(); render(); },
            }, 'Remove')))));
    }
    view.append(ul);
    view.append(h('div', { class: 'actions' },
      finishBtn,
      h('button', { type: 'button', class: 'btn wide', onclick: shareList }, icon('share'), 'Share list')));
    refreshSummary();
  }

  function listAsText() {
    const t = listTotals();
    const rows = state.list.map((l, i) => {
      const info = lineInfo(l);
      const rate = l.rate > 0 ? ` @ ${C.money(l.rate)}/${info.item.unit} = ${C.money(info.amount, true)}` : '';
      return `${i + 1}. ${info.item.name} - ${C.fmtQty(l.qty, l.qu)}${rate}${l.done ? ' (bought)' : ''}`;
    });
    return [`Shopping list - ${C.fmtDate(today)}`, ...rows, `Estimated total: ${C.money(t.total, true)}`].join('\n');
  }
  function copyText(text, okMsg, title) {
    const manual = () => {
      const ta = h('textarea', { id: 'copy-text', class: 'code', rows: 10, readOnly: true, value: text });
      openSheet(title, h('p', null, 'Select the text below and copy it.'), ta);
      ta.focus(); ta.select();
    };
    try { navigator.clipboard.writeText(text).then(() => toast(okMsg), manual); } catch (e) { manual(); }
  }
  function shareList() {
    if (!state.list.length) return toast('The list is empty.');
    const text = listAsText();
    if (window.BhavBridge && window.BhavBridge.share) return window.BhavBridge.share(text);
    copyText(text, 'List copied. Paste it in WhatsApp or a message.', 'Share list');
  }

  function confirmFinish() {
    const t = listTotals();
    if (!t.done) return;
    openSheet('Finish shopping',
      h('p', null, `${t.done} bought ${t.done === 1 ? 'item' : 'items'}, ${C.money(t.basket, true)}.`),
      h('p', { class: 'muted' }, 'They move to Past shopping, and today’s rates are saved so they fill in next time. Unticked items stay on the list.'),
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'btn', onclick: closeSheet }, 'Not yet'),
        h('button', { type: 'button', class: 'btn primary', onclick: finishShopping }, 'Save and clear bought items')));
  }
  function finishShopping() {
    const bought = state.list.filter((l) => l.done);
    const lines = bought.map((l) => {
      const it = itemById(l.item);
      if (l.rate > 0) recordRate(l.item, today, l.rate);
      return { item: l.item, name: it.name, unit: it.unit, qty: l.qty, qu: l.qu, rate: l.rate > 0 ? l.rate : null };
    });
    const total = C.round2(lines.reduce((a, l) => a + (C.lineAmount(l.qty, l.qu, l.unit, l.rate) || 0), 0));
    state.trips.unshift({ id: nid(), d: today, total, lines });
    state.list = state.list.filter((l) => !l.done);
    save(); closeSheet(); render();
    toast(`Saved to Past shopping · ${C.money(total, true)}`);
  }
  function repeatTrip(trip) {
    let added = 0;
    for (const l of trip.lines) {
      const it = itemById(l.item);
      if (!it || state.list.some((x) => x.item === l.item)) continue;
      const latest = C.latestRate(ratesOf(l.item));
      const sameUnit = it.unit === l.unit;
      addLine(it, sameUnit ? l.qty : it.dq, sameUnit ? l.qu : it.du, latest ? latest.r : sameUnit ? l.rate : null);
      added++;
    }
    save(); go('list');
    toast(added ? `${added} ${added === 1 ? 'item' : 'items'} added with the latest rates` : 'Those items are already on the list');
  }

  /* ---------- items ---------- */
  function toggleInList(item) {
    const at = state.list.findIndex((l) => l.item === item.id);
    if (at >= 0) {
      state.list.splice(at, 1); save(); renderItemResults();
      return toast(`${item.name} removed from the list`);
    }
    const latest = C.latestRate(ratesOf(item.id));
    if (!latest) return askRate(item);
    addLine(item, item.dq, item.du, latest.r);
    save(); renderItemResults();
    toast(`${item.name} added at ${C.money(latest.r)} per ${item.unit}`);
  }

  /** No rate on record: ask for it before the item goes on the list. */
  function askRate(item) {
    const rate = h('input', { id: 'ask-rate', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'e.g. 120' });
    const qty = h('input', { id: 'ask-qty', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(item.dq) });
    const qu = h('select', { id: 'ask-qu' }, C.qtyUnitsFor(item.unit).map((u) => h('option', { value: u }, u)));
    qu.value = item.du;
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const add = (needRate) => {
      const r = num(rate.value), q = num(qty.value);
      if (!(q > 0)) { err.textContent = 'Enter a quantity above zero.'; err.hidden = false; return qty.focus(); }
      if (needRate && !(r > 0)) { err.textContent = 'Enter the rate, or use "Add without rate".'; err.hidden = false; return rate.focus(); }
      if (r > 0) recordRate(item.id, today, r);
      addLine(item, q, qu.value, r > 0 ? r : null);
      save(); closeSheet(); render();
      toast(r > 0 ? `${item.name} added at ${C.money(r)} per ${item.unit}` : `${item.name} added. Enter its rate on the list.`);
    };
    openSheet(`${item.name}: what is the rate?`,
      h('p', { class: 'muted' }, 'There is no earlier rate for this item. Enter it once and it fills in by itself next time.'),
      h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); add(true); } },
        field(`Rate in ₹ per ${item.unit}`, rate),
        h('div', { class: 'grid2' }, field('Quantity', qty), field('Unit', qu)),
        err,
        h('div', { class: 'row end' },
          h('button', { type: 'button', class: 'btn', onclick: () => add(false) }, 'Add without rate'),
          h('button', { type: 'submit', class: 'btn primary' }, 'Add to list'))));
    rate.focus();
  }

  /** New item, or edit an existing one. */
  function itemSheet(item, presetName) {
    const isNew = !item;
    const cur = item || { name: presetName || '', alt: '', cat: mem.cat !== 'all' && mem.cat !== 'inlist' ? mem.cat : 'other', unit: 'kg', dq: 1, du: 'kg' };
    const hasOwnRates = !isNew && (state.rates[cur.id] || []).length > 0;
    const name = h('input', { id: 'item-name', type: 'text', autocomplete: 'off', value: cur.name, required: true, maxlength: 60 });
    const alt = h('input', { id: 'item-alt', type: 'text', autocomplete: 'off', value: cur.alt || '', maxlength: 80, placeholder: 'e.g. local name' });
    const cat = h('select', { id: 'item-cat' }, CAT.CATEGORIES.map((c) => h('option', { value: c.id }, c.name)));
    cat.value = cur.cat;
    const unit = h('select', { id: 'item-unit', disabled: hasOwnRates }, Object.keys(C.UNITS).map((u) => h('option', { value: u }, 'per ' + u)));
    unit.value = cur.unit;
    const dq = h('input', { id: 'item-dq', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(cur.dq) });
    const du = h('select', { id: 'item-du' });
    const fillDu = (keep) => {
      du.replaceChildren(...C.qtyUnitsFor(unit.value).map((u) => h('option', { value: u }, u)));
      du.value = C.qtyUnitsFor(unit.value).includes(keep) ? keep : unit.value;
    };
    fillDu(cur.du);
    unit.addEventListener('change', () => fillDu(du.value));
    const rate = h('input', { id: 'item-rate', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'optional' });
    const toList = h('input', { id: 'item-tolist', type: 'checkbox', checked: true });
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const fail = (msg, el) => { err.textContent = msg; err.hidden = false; el.focus(); };

    function submit(e) {
      e.preventDefault();
      const nm = name.value.trim(), q = num(dq.value), r = num(rate.value);
      if (!nm) return fail('Give the item a name.', name);
      if (state.items.some((i) => i !== item && i.name.toLowerCase() === nm.toLowerCase())) return fail(`"${nm}" is already in your items.`, name);
      if (!(q > 0)) return fail('Usual quantity must be above zero.', dq);
      if (rate.value.trim() && !(r > 0)) return fail('Rate must be a number above zero, or left blank.', rate);
      const target = item || { id: 'c' + nid() };
      if (item && item.unit !== unit.value) delete state.online[item.id]; // noted online prices were per the old unit
      Object.assign(target, { name: nm, alt: alt.value.trim(), cat: cat.value, unit: unit.value, dq: q, du: du.value });
      if (isNew) state.items.push(target);
      for (const l of state.list) { // keep list lines consistent if the unit changed
        if (l.item === target.id && !C.qtyUnitsFor(target.unit).includes(l.qu)) { l.qty = target.dq; l.qu = target.du; l.rate = null; }
      }
      if (r > 0) recordRate(target.id, today, r);
      if (isNew && toList.checked) addLine(target, q, du.value, r > 0 ? r : null);
      save(); closeSheet(); render();
      toast(isNew ? `${nm} added${toList.checked ? ' and put on the list' : ''}` : `${nm} saved`);
    }
    let armed = false;
    const del = !isNew && h('button', {
      type: 'button', class: 'btn danger', onclick: (e) => {
        if (!armed) { armed = true; e.target.textContent = 'Tap again to delete with its rates'; return; }
        state.items = state.items.filter((i) => i !== item);
        state.list = state.list.filter((l) => l.item !== item.id);
        delete state.rates[item.id];
        delete state.online[item.id];
        if (SAMPLE_DEF[item.id]) state.gone.push(item.id);
        if (mem.rateItem === item.id) mem.rateItem = null;
        save(); closeSheet(); render();
        toast(`${item.name} deleted`);
      },
    }, 'Delete item');

    openSheet(isNew ? 'New item' : 'Edit item',
      h('form', { class: 'form', onsubmit: submit },
        field('Name', name),
        field('Other names', alt, 'Helps you find it when you search.'),
        h('div', { class: 'grid2' },
          field('Category', cat),
          field('Rate is quoted', unit, hasOwnRates ? 'Fixed, because rates are already recorded.' : null)),
        h('div', { class: 'grid2' }, field('Usual quantity', dq), field('Unit', du)),
        field(isNew ? 'Rate today in ₹' : 'New rate today in ₹', rate, 'Leave blank if you do not know it yet.'),
        isNew && h('label', { class: 'check' }, toList, 'Put it on the shopping list'),
        err,
        h('div', { class: 'row end' },
          del,
          !isNew && h('button', { type: 'button', class: 'btn', onclick: () => { closeSheet(); openRates(item.id); } }, 'Rate chart'),
          h('button', { type: 'submit', class: 'btn primary' }, isNew ? 'Add item' : 'Save'))));
    if (isNew) name.focus();
  }

  let renderItemResults = () => {};
  function renderItems(view) {
    const search = h('input', {
      id: 'item-search', type: 'search', placeholder: 'Search items', autocomplete: 'off', value: mem.q, 'aria-label': 'Search items',
      oninput: (e) => { mem.q = e.target.value; renderItemResults(); },
    });
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Show category' });
    const results = h('div', { class: 'results' });
    view.append(h('div', { class: 'toolbar' }, search,
      h('button', { type: 'button', class: 'btn', onclick: () => itemSheet(null, '') }, icon('plus'), 'New item')), chips, results);

    renderItemResults = function () {
      const inList = new Map(state.list.map((l) => [l.item, l]));
      const cats = [{ id: 'all', name: 'All' }, { id: 'inlist', name: `On the list (${inList.size})` }, ...CAT.CATEGORIES];
      chips.replaceChildren(...cats.map((c) => h('button', {
        type: 'button', class: 'pill' + (mem.cat === c.id ? ' on' : ''), 'aria-pressed': String(mem.cat === c.id),
        onclick: () => { mem.cat = c.id; renderItemResults(); },
      }, c.name)));

      const q = mem.q.trim().toLowerCase();
      const match = (i) => (!q || (i.name + ' ' + i.alt).toLowerCase().includes(q)) &&
        (q || mem.cat === 'all' || (mem.cat === 'inlist' ? inList.has(i.id) : i.cat === mem.cat));
      const found = state.items.filter(match);
      results.replaceChildren();
      if (!found.length) {
        results.append(h('section', { class: 'empty' },
          h('h2', null, q ? `No item matches "${mem.q.trim()}"` : mem.cat === 'inlist' ? 'Nothing on the list yet' : 'No items in this category'),
          h('p', null, q ? 'Add it once with its rate and it stays in your item list.' : 'Tap Add on any item to put it on the shopping list.'),
          h('button', { type: 'button', class: 'btn primary', onclick: () => itemSheet(null, mem.q.trim()) },
            q ? `Add "${mem.q.trim()}" as a new item` : 'New item')));
        return;
      }
      for (const c of CAT.CATEGORIES) {
        const rows = found.filter((i) => i.cat === c.id).sort((a, b) => a.name.localeCompare(b.name));
        if (!rows.length) continue;
        results.append(h('h2', { class: 'group' }, c.name, h('span', null, String(rows.length))));
        results.append(h('ul', { class: 'items' }, rows.map((item) => {
          const latest = C.latestRate(ratesOf(item.id)), line = inList.get(item.id);
          return h('li', { class: 'item' },
            h('button', { type: 'button', class: 'item-main', 'aria-label': `Edit ${item.name}`, onclick: () => itemSheet(item) },
              h('span', { class: 'item-name' }, item.name),
              h('span', { class: 'item-sub' },
                latest ? `${C.money(latest.r)} per ${item.unit} · ${dateShort(latest.d)}` : h('span', { class: 'warn' }, 'No rate yet'),
                item.alt ? ` · ${item.alt}` : '')),
            h('button', {
              type: 'button', class: 'add' + (line ? ' on' : ''), 'aria-pressed': String(!!line),
              'aria-label': line ? `${item.name} is on the list. Remove it` : `Add ${item.name} to the list`,
              onclick: () => toggleInList(item),
            }, line ? [icon('check'), C.fmtQty(line.qty, line.qu)] : [icon('plus'), 'Add']));
        })));
      }
    };
    renderItemResults();
  }

  /* ---------- rates and chart ---------- */
  function openRates(id) { mem.rateItem = id; go('rates'); }

  function renderRates(view) {
    if (!itemById(mem.rateItem)) {
      const pick = state.list.find((l) => ratesOf(l.item).length) || null;
      mem.rateItem = pick ? pick.item : (state.items.find((i) => ratesOf(i.id).length) || state.items[0] || {}).id;
    }
    const item = itemById(mem.rateItem);
    if (!item) { view.append(h('section', { class: 'empty' }, h('h2', null, 'No items yet'))); return; }
    const entries = ratesOf(item.id);
    const latest = C.latestRate(entries);
    const range = C.RANGES.find((r) => r.key === mem.range) || C.RANGES[3];
    const series = C.buildSeries(entries, range.months, today);
    const st = C.seriesStats(series.points);
    const hasSample = series.points.some((p) => p.s);

    const select = h('select', { id: 'rate-item', 'aria-label': 'Item', onchange: (e) => { mem.rateItem = e.target.value; render(); } },
      CAT.CATEGORIES.map((c) => {
        const rows = state.items.filter((i) => i.cat === c.id).sort((a, b) => a.name.localeCompare(b.name));
        return rows.length ? h('optgroup', { label: c.name }, rows.map((i) => h('option', { value: i.id }, i.name))) : null;
      }));
    select.value = item.id;

    view.append(h('section', { class: 'hero rate-hero' },
      h('div', null,
        h('p', { class: 'eyebrow' }, latest ? `Latest rate · ${dateShort(latest.d)}` : 'No rate recorded yet'),
        h('p', { class: 'hero-num' }, latest ? C.money(latest.r) : '—', h('small', null, ` per ${item.unit}`)),
        select)));

    // period filter: one row above everything it scopes
    view.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Period' }, C.RANGES.map((r) => h('button', {
      type: 'button', class: r.key === range.key ? 'on' : '', 'aria-pressed': String(r.key === range.key), 'aria-label': r.label,
      onclick: () => { mem.range = r.key; render(); },
    }, r.key))));

    const fromTo = st ? `${st.first.label} to ${st.last.label}` : '';
    if (st && st.n > 1) {
      const tile = (label, value, extra) => h('div', { class: 'stat' }, h('p', { class: 'stat-label' }, label), h('p', { class: 'stat-value' }, value), extra);
      view.append(h('div', { class: 'stats' },
        tile(`Change in ${range.label}`, (st.change > 0 ? '+' : st.change < 0 ? '−' : '') + C.money(Math.abs(st.change)), trendChip(st.pct)),
        tile('Average', C.money(st.avg)),
        tile('Lowest', C.money(st.min)),
        tile('Highest', C.money(st.max))));
    }

    const card = h('section', { class: 'card' },
      h('div', { class: 'card-head' },
        h('div', null,
          h('h2', null, series.mode === 'month' ? 'Monthly average rate' : 'Recorded rates'),
          h('p', { class: 'muted' }, `₹ per ${item.unit}${fromTo ? ' · ' + fromTo : ''}`)),
        hasSample && sampleTag()));
    const plot = h('div', { class: 'plot' });
    card.append(plot);
    if (!st) {
      plot.append(h('p', { class: 'plot-empty' }, latest
        ? `No rate was recorded in the last ${range.label}. Choose a longer period, or record a rate below.`
        : 'Record the first rate below. Each rate you enter while shopping is added here by itself.'));
    } else if (st.n === 1) {
      card.append(h('p', { class: 'muted note' }, `Only one rate in the last ${range.label}. The line appears once there are two.`));
    }
    view.append(card);
    const draw = () => chart.lineChart(plot, { series, months: range.months, unit: item.unit, name: item.name });
    if (st) { draw(); redraw = draw; } else redraw = null;

    // record a rate for any date (today or an old bill)
    const dateIn = h('input', { id: 'rate-date', type: 'date', value: today, max: today, required: true });
    const rateIn = h('input', { id: 'rate-new', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: `₹ per ${item.unit}`, required: true });
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    view.append(h('section', { class: 'card' },
      h('h2', null, 'Record a rate'),
      h('p', { class: 'muted' }, 'Use an old date to enter rates from earlier bills.'),
      h('form', {
        class: 'form inline', onsubmit: (e) => {
          e.preventDefault();
          const r = num(rateIn.value), d = dateIn.value;
          if (!C.isISO(d) || d > today) { err.textContent = 'Choose today or an earlier date.'; err.hidden = false; return; }
          if (!(r > 0)) { err.textContent = 'Enter a rate above zero.'; err.hidden = false; return rateIn.focus(); }
          recordRate(item.id, d, r);
          for (const l of state.list) if (l.item === item.id && d === today && !l.done) l.rate = C.round2(r);
          save(); render();
          toast(`${C.money(r)} per ${item.unit} saved for ${C.fmtDate(d)}`);
        },
      },
        field('Date', dateIn), field('Rate', rateIn),
        h('button', { type: 'submit', class: 'btn primary' }, 'Save rate')),
      err));

    view.append(onlineCard(item, latest));

    // the same numbers as a table
    if (st) {
      const rows = series.points.slice().reverse().map((p, i, arr) => {
        const prev = arr[i + 1];
        const diff = prev ? C.round2(p.v - prev.v) : null;
        return h('tr', null,
          h('th', { scope: 'row' }, p.label, p.s ? h('span', { class: 'tag tiny' }, 'S') : null),
          h('td', null, C.money(p.v)),
          h('td', null, diff == null ? '—' : [diff ? (diff > 0 ? '+' : '−') + C.money(Math.abs(diff)) + ' ' : '', trendChip(C.pctChange(prev.v, p.v))]));
      });
      view.append(h('details', { class: 'card', open: series.points.length <= 13 },
        h('summary', null, series.mode === 'month' ? 'Month-wise rates' : 'Date-wise rates', h('span', { class: 'muted' }, ` ${series.points.length}`)),
        h('div', { class: 'table-wrap' },
          h('table', null,
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, series.mode === 'month' ? 'Month' : 'Date'),
              h('th', { scope: 'col' }, `₹ per ${item.unit}`),
              h('th', { scope: 'col' }, 'Change'))),
            h('tbody', null, rows))),
        hasSample && h('p', { class: 'muted note' }, 'S marks sample figures.')));
    }

    const own = (state.rates[item.id] || []).slice().reverse();
    view.append(h('details', { class: 'card' },
      h('summary', null, 'Rates you recorded', h('span', { class: 'muted' }, ` ${own.length}`)),
      own.length
        ? h('ul', { class: 'entries' }, own.map((e) => h('li', null,
            h('span', null, C.fmtDate(e.d)),
            h('strong', null, C.money(e.r)),
            h('button', {
              type: 'button', class: 'link', 'aria-label': `Delete the rate of ${C.fmtDate(e.d)}`,
              onclick: () => { state.rates[item.id] = C.removeRate(state.rates[item.id], e.d); save(); render(); toast('Rate deleted'); },
            }, 'Delete'))))
        : h('p', { class: 'muted note' }, 'None yet. Rates you type on the shopping list are saved here.')));
    view.append(h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn wide', onclick: () => itemSheet(item) }, 'Edit item details')));
  }
  let redraw = null;

  /**
   * Compare with online stores. The app has no internet access of its own: a store button opens
   * that store's search for the item in the browser (or the store's app), and the price seen
   * there is noted here by hand so it can be set against the user's own rate.
   */
  function onlineCard(item, latest) {
    const quotes = state.online[item.id] || {};
    const term = encodeURIComponent(item.name.replace(/\(.*?\)/g, '').trim());
    const noted = CAT.STORES.filter((s) => quotes[s.id]).sort((a, b) => quotes[a.id].r - quotes[b.id].r);
    const lowest = noted.length > 1 ? quotes[noted[0].id].r : null;

    const store = h('select', { id: 'online-store' }, CAT.STORES.map((s) => h('option', { value: s.id }, s.name)));
    const price = h('input', { id: 'online-price', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'e.g. 92' });
    const qty = h('input', { id: 'online-qty', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(item.dq) });
    const qu = h('select', { id: 'online-qu' }, C.qtyUnitsFor(item.unit).map((u) => h('option', { value: u }, u)));
    qu.value = item.du;
    const works = h('p', { class: 'muted note', 'aria-live': 'polite' });
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const rateNow = () => C.rateFromPack(num(price.value), num(qty.value), qu.value, item.unit);
    const show = () => { const r = rateNow(); works.textContent = r ? `That is ${C.money(r)} per ${item.unit}.` : ''; };
    for (const el of [price, qty, qu]) el.addEventListener('input', show);

    const versus = (r) => {
      if (!latest) return '';
      const diff = C.round2(r - latest.r), pct = C.pctChange(latest.r, r);
      if (!diff) return `Same as your rate`;
      return `${C.money(Math.abs(diff))} (${Math.abs(pct).toFixed(1)}%) ${diff > 0 ? 'more' : 'less'} than your ${C.money(latest.r)}`;
    };

    return h('section', { class: 'card' },
      h('h2', null, 'Compare with online stores'),
      h('p', { class: 'muted' }, `Open a store to see today's price of ${item.name}, then note it here.`),
      h('div', { class: 'chips wrap' }, CAT.STORES.map((s) => h('a', {
        class: 'pill out', href: s.url.replace('{q}', term), target: '_blank', rel: 'noopener noreferrer',
        'aria-label': `Search ${item.name} on ${s.name} (opens the store)`,
      }, s.name, icon('out')))),
      noted.length ? h('ul', { class: 'quotes' }, noted.map((s) => {
        const q = quotes[s.id];
        return h('li', null,
          h('span', { class: 'quote-store' }, s.name, q.r === lowest ? h('span', { class: 'tag good' }, 'Lowest') : null),
          h('strong', null, `${C.money(q.r)}/${item.unit}`),
          h('span', { class: 'muted' }, [versus(q.r), versus(q.r) ? ' · ' : '', dateShort(q.d)]),
          h('button', {
            type: 'button', class: 'link', 'aria-label': `Delete the ${s.name} price`,
            onclick: () => { delete quotes[s.id]; save(); render(); },
          }, 'Delete'));
      })) : null,
      h('form', {
        class: 'form', onsubmit: (e) => {
          e.preventDefault();
          const r = rateNow();
          if (!r) { err.textContent = 'Enter the price shown in the store and the pack size it is for.'; err.hidden = false; return price.focus(); }
          (state.online[item.id] = quotes)[store.value] = { d: today, r };
          save(); render();
          toast(`${CAT.STORES.find((s) => s.id === store.value).name}: ${C.money(r)} per ${item.unit} noted`);
        },
      },
        h('div', { class: 'grid2' }, field('Store', store), field('Price shown in ₹', price)),
        h('div', { class: 'grid2' }, field('For pack of', qty), field('Unit', qu)),
        works, err,
        h('button', { type: 'submit', class: 'btn' }, 'Note online price')),
      h('p', { class: 'muted note' }, 'Bhav Book only opens the store; it does not read prices from it. Online prices change with pin code, pack size and offers.'));
  }

  /* ---------- more: past shopping and data ---------- */
  function renderMore(view) {
    view.append(h('h2', { class: 'group' }, 'Past shopping', h('span', null, String(state.trips.length))));
    if (!state.trips.length) {
      view.append(h('section', { class: 'empty' }, h('p', null, 'When you finish shopping, the bill is kept here with its rates.')));
    } else {
      view.append(h('ul', { class: 'trips' }, state.trips.map((t) => {
        const open = mem.openTrip === t.id;
        return h('li', { class: 'trip' + (open ? ' open' : '') },
          h('button', {
            type: 'button', class: 'trip-head', 'aria-expanded': String(open),
            onclick: () => { mem.openTrip = open ? null : t.id; render(); },
          },
            h('span', { class: 'trip-date' }, C.fmtDate(t.d), t.s ? sampleTag() : null),
            h('span', { class: 'muted' }, `${t.lines.length} ${t.lines.length === 1 ? 'item' : 'items'}`),
            h('strong', null, C.money(t.total, true)),
            icon('chev')),
          open && h('div', { class: 'trip-body' },
            h('ul', { class: 'trip-lines' }, t.lines.map((l) => {
              const a = C.lineAmount(l.qty, l.qu, l.unit, l.rate);
              return h('li', null,
                h('span', null, l.name),
                h('span', { class: 'muted' }, `${C.fmtQty(l.qty, l.qu)}${l.rate > 0 ? ` × ${C.money(l.rate)}/${l.unit}` : ''}`),
                h('strong', null, a == null ? '—' : C.money(a, true)));
            })),
            h('div', { class: 'row end' },
              h('button', { type: 'button', class: 'link', onclick: () => { state.trips = state.trips.filter((x) => x !== t); save(); render(); toast('Bill deleted'); } }, 'Delete bill'),
              h('button', { type: 'button', class: 'btn', onclick: () => repeatTrip(t) }, 'Add these to the list'))));
      })));
    }

    view.append(h('h2', { class: 'group' }, 'Your data'));
    view.append(h('section', { class: 'card' },
      h('p', storageOK ? null : { class: 'warn' }, storageOK
        ? 'Everything is saved on this device only. There is no account and nothing is sent anywhere.'
        : 'This browser is not letting the app save. Your entries will be lost when you close it. Take a backup below.'),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', onclick: backup }, 'Back up'),
        h('button', { type: 'button', class: 'btn', onclick: restoreSheet }, 'Restore'),
        state.sample
          ? h('button', { type: 'button', class: 'btn', onclick: removeSample }, 'Remove sample data')
          : h('button', { type: 'button', class: 'btn', onclick: () => { state.sample = true; save(); render(); toast('Sample rates loaded'); } }, 'Load sample rates'),
        h('button', { type: 'button', class: 'btn danger', onclick: eraseSheet }, 'Erase everything'))));
    view.append(h('p', { class: 'muted about' }, 'Bhav Book 1.0 · bhav means the going rate. · ', h('a', { href: 'privacy.html' }, 'Privacy policy')));
  }

  function backup() {
    const text = JSON.stringify({ app: 'bhav-book', exported: today, state });
    if (window.BhavBridge && window.BhavBridge.saveBackup) return window.BhavBridge.saveBackup(`bhav-book-backup-${today}.json`, text);
    copyText(text, 'Backup copied. Paste it somewhere safe, such as a note or an email to yourself.', 'Back up');
  }
  function restoreSheet() {
    const ta = h('textarea', { id: 'restore-text', class: 'code', rows: 6, placeholder: 'Paste the backup text here' });
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const file = h('input', {
      id: 'restore-file', type: 'file', accept: '.json,application/json,text/plain',
      onchange: () => {
        const f = file.files && file.files[0];
        if (f) f.text().then((t) => { ta.value = t; err.hidden = true; }, () => { err.textContent = 'That file could not be read.'; err.hidden = false; });
      },
    });
    openSheet('Restore from a backup',
      h('p', { class: 'muted' }, 'This replaces everything now in the app with the backup.'),
      field('Backup file', file), field('Or paste the backup text', ta), err,
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'btn', onclick: closeSheet }, 'Cancel'),
        h('button', {
          type: 'button', class: 'btn primary', onclick: () => {
            let s = null;
            try { const j = JSON.parse(ta.value); s = j && j.state ? j.state : j; } catch (e) { /* handled below */ }
            if (!valid(s)) { err.textContent = 'That is not a Bhav Book backup. Paste the full text from Back up.'; err.hidden = false; return; }
            try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* load() falls back to memory */ }
            state = load(s); save(); closeSheet(); go('list');
            toast('Backup restored');
          },
        }, 'Replace my data')));
  }
  function eraseSheet() {
    openSheet('Erase everything?',
      h('p', null, 'Your list, your rates, past shopping and the items you added will be deleted. The ready item list comes back without any rates.'),
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'btn', onclick: closeSheet }, 'Keep my data'),
        h('button', { type: 'button', class: 'btn danger', onclick: () => { state = freshState(false); save(); closeSheet(); go('list'); toast('Everything erased'); } }, 'Erase everything')));
  }

  /* ---------- shell ---------- */
  const RENDER = { list: renderList, items: renderItems, rates: renderRates, more: renderMore };
  function render() {
    const view = $('view'), keep = view.dataset.tab === mem.tab ? view.scrollTop : 0;
    redraw = null;
    view.dataset.tab = mem.tab;
    view.replaceChildren();
    RENDER[mem.tab](view);
    view.scrollTop = keep;
    for (const a of document.querySelectorAll('.tabs a')) {
      const on = a.dataset.tab === mem.tab;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const n = state.list.filter((l) => !l.done).length;
    $('tab-count').textContent = n ? String(n) : '';
  }
  function go(tab) {
    mem.tab = TABS.includes(tab) ? tab : 'list';
    try { if (location.hash !== '#' + mem.tab) history.replaceState(null, '', '#' + mem.tab); } catch (e) { /* hash is optional */ }
    render();
  }
  /** Android back button: close a sheet, then return to the list, then let the app close. */
  window.BBToast = toast; // lets the Android app report "Backup file saved"
  window.BBBack = function () {
    if ($('sheet').open) { closeSheet(); return true; }
    if (mem.tab !== 'list') { go('list'); return true; }
    return false;
  };

  function start(hot) {
    state = load(hot);
    save();
    for (const a of document.querySelectorAll('.tabs a')) a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.tab); });
    addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t) && t !== mem.tab) go(t); });
    $('sheet-close').addEventListener('click', closeSheet);
    $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && C.todayISO() !== today) { today = C.todayISO(); cache.clear(); render(); }
    });
    let w = 0;
    new ResizeObserver(() => { const nw = $('view').clientWidth; if (nw !== w) { w = nw; if (redraw) redraw(); } }).observe($('view'));
    go(location.hash.slice(1));
    const hotApi = window.claude && window.claude.hot;
    if (hotApi && hotApi.snapshot) hotApi.snapshot(() => state);
    try { // offline cache for the web version; optional, and not used inside the Android app
      if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.BhavBridge) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }
    } catch (e) { /* not allowed here */ }
  }
  const hotApi = window.claude && window.claude.hot;
  if (hotApi && hotApi.ready) hotApi.ready(start); else start(hotApi && hotApi.data);
})();
