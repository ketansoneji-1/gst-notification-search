/* Bhav Book — rate chart (one line, one axis), drawn as SVG with a touch/keyboard readout. */
(function (root) {
  'use strict';
  const C = root.BB.core;
  const NS = 'http://www.w3.org/2000/svg';
  const DAY = 864e5;

  function svg(tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  /** Where the date labels go under the plot: weekly, month starts, or every few months. */
  function xTicks(series, months) {
    const [t0, t1] = series.domain;
    const ticks = [];
    if (series.mode === 'entry' && months <= 1) {
      for (let t = t1; t >= t0; t -= 7 * DAY) ticks.unshift({ t, label: C.fmtDate(C.fromTime(t), false) });
      return ticks;
    }
    const first = C.parts(C.fromTime(t0)), last = C.parts(C.fromTime(t1));
    const from = first.y * 12 + first.m - 1, to = last.y * 12 + last.m - 1;
    const step = [1, 2, 3, 6, 12].find((s) => Math.ceil((to - from + 1) / s) <= 6) || 12;
    for (let idx = from; idx <= to; idx++) {
      if (idx % step) continue;
      const y = Math.floor(idx / 12), m = (idx % 12) + 1;
      const day = series.mode === 'month' ? 15 : 1;
      const t = Date.UTC(y, m - 1, day);
      if (t < t0 || t > t1) continue;
      const yy = " '" + String(y).slice(2);
      const label = series.mode === 'month'
        ? C.MONTHS[m - 1] + (m === 1 || !ticks.length ? yy : '')
        : '1 ' + C.MONTHS[m - 1];
      ticks.push({ t, label });
    }
    return ticks;
  }

  /**
   * Draw `series` (from core.buildSeries) into `host`.
   * opts: { series, months, unit, name }
   */
  function lineChart(host, opts) {
    const { series, months, unit, name } = opts;
    const pts = series.points;
    host.textContent = '';
    if (!pts.length) return;

    const yTicks = C.niceTicks(Math.min(...pts.map((p) => p.v)), Math.max(...pts.map((p) => p.v)), 4);
    const y0 = yTicks[0], y1 = yTicks[yTicks.length - 1];
    const last = pts[pts.length - 1];
    const endLabel = C.money(last.v);
    const W = Math.max(260, Math.floor(host.clientWidth || 320)), H = 228;
    const m = {
      t: 18, b: 30,
      l: 12 + Math.max(...yTicks.map((v) => C.money(v).length)) * 6.6,
      r: 16 + endLabel.length * 7.4,
    };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const [t0, t1] = series.domain;
    const X = (t) => m.l + (t1 === t0 ? pw / 2 : ((t - t0) / (t1 - t0)) * pw);
    const Y = (v) => m.t + ph - ((v - y0) / (y1 - y0)) * ph;

    const first = pts[0];
    const el = svg('svg', {
      viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'chart', tabindex: '0', role: 'img',
      'aria-label': `Rate of ${name} per ${unit}, ${first.label} to ${last.label}: ` +
        `${C.money(first.v)} to ${C.money(last.v)}. Use the left and right arrow keys to read each point.`,
    });

    // grid and value axis
    for (const v of yTicks) {
      el.append(svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: v === y0 ? 'ch-base' : 'ch-grid' }));
      el.append(svg('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'ch-tick' }, C.money(v)));
    }
    // date axis
    for (const tk of xTicks(series, months)) {
      const x = X(tk.t);
      const anchor = x < m.l + 16 ? 'start' : x > W - m.r - 16 ? 'end' : 'middle';
      el.append(svg('line', { x1: x, x2: x, y1: m.t + ph, y2: m.t + ph + 4, class: 'ch-base' }));
      el.append(svg('text', { x, y: H - 8, 'text-anchor': anchor, class: 'ch-tick' }, tk.label));
    }

    // the line, its wash, and the points
    const xy = pts.map((p) => [X(p.t), Y(p.v)]);
    if (pts.length > 1) {
      const d = xy.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
      el.append(svg('path', {
        d: `${d} L${xy[xy.length - 1][0].toFixed(1)} ${m.t + ph} L${xy[0][0].toFixed(1)} ${m.t + ph} Z`, class: 'ch-area',
      }));
      el.append(svg('path', { d, class: 'ch-line' }));
    }
    if (pts.length <= 16) for (const [x, y] of xy.slice(0, -1)) el.append(svg('circle', { cx: x, cy: y, r: 4, class: 'ch-dot' }));
    const [ex, ey] = xy[xy.length - 1];
    el.append(svg('circle', { cx: ex, cy: ey, r: 5, class: 'ch-dot ch-dot-end' }));
    el.append(svg('text', { x: ex + 10, y: ey + 4, class: 'ch-end' }, endLabel));

    // readout: crosshair + tooltip, by pointer or arrow keys
    const cross = svg('line', { y1: m.t, y2: m.t + ph, class: 'ch-cross', visibility: 'hidden' });
    const focus = svg('circle', { r: 6, class: 'ch-focus', visibility: 'hidden' });
    el.append(cross, focus);
    const tip = document.createElement('div');
    tip.className = 'ch-tip';
    tip.hidden = true;
    const tipValue = document.createElement('strong');
    const tipLabel = document.createElement('span');
    tip.append(tipValue, tipLabel);

    let at = -1;
    function show(i) {
      at = Math.max(0, Math.min(pts.length - 1, i));
      const p = pts[at], [x, y] = xy[at];
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
      focus.setAttribute('cx', x); focus.setAttribute('cy', y); focus.setAttribute('visibility', 'visible');
      tipValue.textContent = `${C.money(p.v)} per ${unit}`;
      tipLabel.textContent = p.label +
        (p.n > 1 ? ` · average of ${p.n} rates` : '') + (p.s ? ' · sample' : '');
      tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(W - tw - 4, x - tw / 2)) + 'px';
      tip.style.top = (y - th - 12 < 0 ? y + 14 : y - th - 12) + 'px';
    }
    function hide() {
      at = -1; tip.hidden = true;
      cross.setAttribute('visibility', 'hidden'); focus.setAttribute('visibility', 'hidden');
    }
    function nearest(evt) {
      const box = el.getBoundingClientRect();
      const px = ((evt.clientX - box.left) / box.width) * W;
      let best = 0;
      for (let i = 1; i < xy.length; i++) if (Math.abs(xy[i][0] - px) < Math.abs(xy[best][0] - px)) best = i;
      return best;
    }
    el.addEventListener('pointermove', (e) => show(nearest(e)));
    el.addEventListener('pointerdown', (e) => show(nearest(e)));
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    el.addEventListener('blur', hide);
    el.addEventListener('keydown', (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) { show(at < 0 ? pts.length - 1 : at + move); e.preventDefault(); }
      else if (e.key === 'Home') { show(0); e.preventDefault(); }
      else if (e.key === 'End') { show(pts.length - 1); e.preventDefault(); }
      else if (e.key === 'Escape') hide();
    });

    host.append(el, tip);
  }

  root.BB.chart = { lineChart };
})(self);
