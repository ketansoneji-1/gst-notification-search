// Regenerates the Google Play listing images from the real app.
//   1. Serve the web app:   (cd grocery-app/web && python3 -m http.server 8765)
//   2. Run:                 node grocery-app/android/play-store/make-assets.js [http://localhost:8765/]
// Needs Node with Playwright (npm i playwright). The rates shown are the app's built-in sample figures.
const { chromium } = require('playwright');
const path = require('path');
const base = process.argv[2] || 'http://localhost:8765/';
const out = (f) => path.join(__dirname, f);

const SHEET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
  <rect width="108" height="108" fill="#2346c7"/>
  <rect x="27" y="22" width="54" height="64" rx="6" fill="#fff"/>
  <path d="M39 22v64" stroke="#eeb0b8" stroke-width="2"/>
  <path d="M45 38h28M45 49h28M45 60h18" stroke="#c9d3ee" stroke-width="3" stroke-linecap="round"/>
  <path d="M45 78l8-9 7 5 13-14" fill="none" stroke="#2346c7" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const FEATURE = `<!DOCTYPE html><html><head><link rel="stylesheet" href="styles.css"><style>
  html, body { height: 100%; }
  body { display: grid; grid-template-columns: 1fr 370px; align-items: center; gap: 40px; padding: 0 60px 0 60px; background: #2346c7; color: #fff; overflow: hidden; }
  h1 { font-size: 112px; white-space: nowrap; line-height: 0.92; font-weight: 800; font-stretch: 75%; text-transform: uppercase; letter-spacing: 0.01em; }
  p.strap { margin-top: 20px; font-size: 32px; line-height: 1.25; font-weight: 500; max-width: 14em; color: #dfe6ff; text-wrap: balance; }
  .bill { background: linear-gradient(to right, transparent 43px, #eeb0b8 43px, #eeb0b8 45px, transparent 45px) #fff; border-radius: 18px; padding: 10px 0 14px; color: #141d38; box-shadow: 0 24px 60px rgb(8 16 60 / 0.45); transform: rotate(2.5deg); }
  .bill div { display: flex; justify-content: space-between; padding: 13px 24px 13px 62px; border-bottom: 2px solid #d7def2; font-size: 25px; font-weight: 600; }
  .bill div b { font-stretch: 78%; font-weight: 700; }
  .bill svg { display: block; margin: 12px 24px 0 62px; }
  .bill .tot { border-bottom: 0; padding-top: 16px; font-size: 22px; color: #566182; }
  .bill .tot b { color: #141d38; font-size: 36px; font-weight: 800; border-bottom: 6px double #2346c7; }
</style></head><body>
  <section><h1>Bhav Book</h1><p class="strap">The grocery list that remembers every rate</p></section>
  <section class="bill">
    <div><span>Toor dal · 1 kg</span><b>₹167.00</b></div>
    <div><span>Wheat flour · 5 kg</span><b>₹235.00</b></div>
    <div><span>Cumin · 100 g</span><b>₹52.00</b></div>
    <svg width="294" height="74" viewBox="0 0 294 74"><path d="M4 62 L46 54 L88 58 L130 40 L172 44 L214 24 L256 28 L290 8" fill="none" stroke="#2346c7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="290" cy="8" r="7" fill="#2346c7"/></svg>
    <div class="tot"><span>Estimate</span><b>₹454.00</b></div>
  </section>
</body></html>`;

(async () => {
  const browser = await chromium.launch();

  // Icon 512 x 512 (full square; Play rounds the corners itself) and feature graphic 1024 x 500.
  let page = await (await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })).newPage();
  await page.setContent(`<body style="margin:0">${SHEET.replace('<svg ', '<svg width="512" height="512" style="display:block" ')}</body>`);
  await page.screenshot({ path: out('icon-512.png') });
  page = await (await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 })).newPage();
  await page.route('**/__feature.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: FEATURE }));
  await page.goto(base + '__feature.html');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out('feature-graphic-1024x500.png') });

  // Phone screenshots, 1080 x 1920.
  async function phone(colorScheme) {
    const ctx = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, colorScheme });
    const p = await ctx.newPage();
    await p.goto(base + 'index.html');
    await p.waitForSelector('#list-total');
    await p.evaluate(() => { // a tidy example book: the built-in sample figures, without the first-run notice
      const C = BB.core, CAT = BB.catalogue, today = C.todayISO();
      const s = JSON.parse(localStorage.getItem('bhavbook.v1'));
      s.sample = false;
      for (const it of CAT.ITEMS) s.rates[it.id] = C.sampleEntries(it, today).map(({ d, r }) => ({ d, r }));
      s.list.forEach((l, i) => { delete l.s; l.done = i === 1 || i === 2; });
      s.trips.forEach((t) => delete t.s);
      const r = C.latestRate(s.rates['toor-dal']).r;
      s.online = { 'toor-dal': { blinkit: { d: today, r: r + 9 }, bigbasket: { d: today, r: r + 3 }, amazon: { d: today, r: r - 5 } } };
      localStorage.setItem('bhavbook.v1', JSON.stringify(s));
    });
    await p.reload();
    await p.waitForSelector('#list-total');
    await p.evaluate(() => document.fonts.ready);
    return p;
  }
  const shot = (p, name) => p.waitForTimeout(250).then(() => p.screenshot({ path: out('screenshots/' + name) }));
  const tab = (p, t) => p.click(`.tabs a[data-tab=${t}]`);
  const scrollTo = (p, sel, gap = 12) => p.evaluate(([s, g]) => {
    const v = document.getElementById('view'), el = document.querySelector(s);
    v.scrollTop = el.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - g;
  }, [sel, gap]);

  let p = await phone('light');
  await shot(p, '1_shopping_list.png');
  await tab(p, 'items');
  await shot(p, '2_item_list.png');
  await tab(p, 'rates');
  await p.selectOption('#rate-item', 'toor-dal');
  await shot(p, '3_rate_chart_1_year.png');
  await p.click('.seg button:text-is("5Y")');
  await scrollTo(p, '.seg');
  const box = await p.locator('svg.chart').boundingBox();
  await p.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
  await shot(p, '4_rate_chart_5_years.png');
  await p.mouse.move(2, 2);
  await scrollTo(p, '.card:has(#online-store)');
  await shot(p, '5_compare_online_stores.png');
  await tab(p, 'more');
  await p.click('.trip-head');
  await shot(p, '6_past_shopping.png');

  p = await phone('dark');
  await tab(p, 'rates');
  await p.selectOption('#rate-item', 'onion');
  await p.click('.seg button:text-is("3Y")');
  await shot(p, '7_dark_mode.png');

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
