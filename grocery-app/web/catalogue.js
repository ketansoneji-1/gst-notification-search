/* Bhav Book — the ready item list.
 * Each row: id, name, other names (searchable), rate unit, usual quantity, usual quantity unit,
 * then the SAMPLE price used only for the demo history: p = sample rate (Dec 2026 level),
 * sea = seasonal swing, vol = month-to-month noise, peak = dearest month (0 = Jan).
 * The sample figures are illustrative, not market data.
 */
(function (root) {
  'use strict';
  const CATEGORIES = [
    { id: 'grain', name: 'Grains & flours', g: 0.06 },
    { id: 'dal', name: 'Dals & pulses', g: 0.07 },
    { id: 'oil', name: 'Oil & ghee', g: 0.05 },
    { id: 'basic', name: 'Sugar, salt & tea', g: 0.05 },
    { id: 'spice', name: 'Spices', g: 0.07 },
    { id: 'dairy', name: 'Dairy, eggs & bread', g: 0.06 },
    { id: 'veg', name: 'Vegetables', g: 0.05 },
    { id: 'fruit', name: 'Fruits', g: 0.05 },
    { id: 'dry', name: 'Dry fruits & nuts', g: 0.06 },
    { id: 'home', name: 'Household', g: 0.04 },
    { id: 'other', name: 'Other', g: 0.05 },
  ];

  //        id            name                 other names                  unit    qty  qtyUnit  p     sea   vol   peak
  const ROWS = {
    grain: [
      ['atta', 'Wheat flour', 'atta, gehu no lot', 'kg', 5, 'kg', 48, 0, 0.02],
      ['wheat', 'Wheat', 'gehun, ghau', 'kg', 10, 'kg', 38, 0.04, 0.02, 1],
      ['rice-basmati', 'Basmati rice', 'chawal, chokha', 'kg', 5, 'kg', 125, 0, 0.02],
      ['rice-kolam', 'Kolam rice', 'chawal, chokha', 'kg', 5, 'kg', 68, 0, 0.02],
      ['poha', 'Poha', 'flattened rice, pauva', 'kg', 1, 'kg', 62, 0, 0.02],
      ['rava', 'Rava', 'sooji, semolina', 'kg', 1, 'kg', 52, 0, 0.02],
      ['maida', 'Maida', 'refined flour', 'kg', 1, 'kg', 46, 0, 0.02],
      ['besan', 'Besan', 'gram flour, chana no lot', 'kg', 1, 'kg', 110, 0, 0.03],
      ['bajra-flour', 'Bajra flour', 'bajri no lot', 'kg', 1, 'kg', 48, 0, 0.02],
      ['jowar-flour', 'Jowar flour', 'juvar no lot', 'kg', 1, 'kg', 62, 0, 0.02],
      ['sabudana', 'Sabudana', 'sago', 'kg', 500, 'g', 92, 0, 0.03],
    ],
    dal: [
      ['toor-dal', 'Toor dal', 'arhar, tuver dal', 'kg', 1, 'kg', 165, 0, 0.035],
      ['moong-dal', 'Moong dal', 'mag ni dal', 'kg', 1, 'kg', 130, 0, 0.03],
      ['chana-dal', 'Chana dal', 'bengal gram', 'kg', 1, 'kg', 98, 0, 0.03],
      ['urad-dal', 'Urad dal', 'adad ni dal', 'kg', 1, 'kg', 140, 0, 0.03],
      ['masoor-dal', 'Masoor dal', 'red lentil', 'kg', 1, 'kg', 105, 0, 0.03],
      ['moong-whole', 'Moong (whole)', 'green gram, mag', 'kg', 1, 'kg', 125, 0, 0.03],
      ['matki', 'Matki', 'moth beans, math', 'kg', 500, 'g', 120, 0, 0.03],
      ['kabuli-chana', 'Kabuli chana', 'chole, chickpeas', 'kg', 1, 'kg', 150, 0, 0.03],
      ['rajma', 'Rajma', 'kidney beans', 'kg', 1, 'kg', 160, 0, 0.03],
    ],
    oil: [
      ['oil-groundnut', 'Groundnut oil', 'sing tel, peanut oil', 'L', 1, 'L', 195, 0, 0.03],
      ['oil-sunflower', 'Sunflower oil', 'surajmukhi tel', 'L', 1, 'L', 150, 0, 0.035],
      ['oil-mustard', 'Mustard oil', 'sarson tel', 'L', 1, 'L', 175, 0, 0.03],
      ['ghee', 'Ghee', 'clarified butter', 'kg', 500, 'g', 680, 0, 0.015],
      ['butter', 'Butter (100 g)', 'makhan', 'pack', 1, 'pack', 62, 0, 0.01],
    ],
    basic: [
      ['sugar', 'Sugar', 'chini, khand, sakar', 'kg', 2, 'kg', 46, 0, 0.02],
      ['jaggery', 'Jaggery', 'gud, gol', 'kg', 1, 'kg', 68, 0.05, 0.025, 8],
      ['salt', 'Salt', 'namak, mithu', 'kg', 1, 'kg', 28, 0, 0.005],
      ['tea', 'Tea', 'chai patti, cha', 'kg', 500, 'g', 520, 0, 0.015],
      ['coffee', 'Coffee powder', 'kaapi', 'kg', 200, 'g', 900, 0, 0.02],
    ],
    spice: [
      ['haldi', 'Turmeric powder', 'haldi, haldar', 'kg', 200, 'g', 290, 0, 0.035],
      ['chilli-powder', 'Red chilli powder', 'lal mirch, marchu', 'kg', 200, 'g', 380, 0, 0.035],
      ['dhania-powder', 'Coriander powder', 'dhania, dhana jiru', 'kg', 200, 'g', 240, 0, 0.03],
      ['jeera', 'Cumin', 'jeera, jiru', 'kg', 100, 'g', 520, 0, 0.05],
      ['rai', 'Mustard seeds', 'rai, sarson', 'kg', 100, 'g', 130, 0, 0.03],
      ['garam-masala', 'Garam masala', 'masala', 'kg', 100, 'g', 720, 0, 0.02],
      ['pepper', 'Black pepper', 'kali mirch, mari', 'kg', 50, 'g', 950, 0, 0.04],
      ['elaichi', 'Cardamom', 'elaichi', 'kg', 50, 'g', 3200, 0, 0.06],
      ['imli', 'Tamarind', 'imli, ambli', 'kg', 250, 'g', 190, 0, 0.03],
      ['hing', 'Asafoetida (small)', 'hing', 'pack', 1, 'pack', 95, 0, 0.01],
    ],
    dairy: [
      ['milk', 'Milk', 'doodh, dudh', 'L', 1, 'L', 70, 0, 0.004],
      ['curd', 'Curd', 'dahi', 'kg', 500, 'g', 90, 0, 0.01],
      ['paneer', 'Paneer', 'cottage cheese', 'kg', 250, 'g', 440, 0, 0.015],
      ['eggs', 'Eggs', 'anda, inda', 'dozen', 1, 'dozen', 90, 0.08, 0.03, 0],
      ['bread', 'Bread', 'pav, double roti', 'pack', 1, 'pack', 50, 0, 0.005],
    ],
    veg: [
      ['onion', 'Onion', 'kanda, pyaz, dungli', 'kg', 2, 'kg', 40, 0.32, 0.12, 10],
      ['potato', 'Potato', 'batata, aloo', 'kg', 2, 'kg', 34, 0.18, 0.08, 9],
      ['tomato', 'Tomato', 'tamatar, tameta', 'kg', 1, 'kg', 45, 0.4, 0.16, 6],
      ['garlic', 'Garlic', 'lasun, lasan', 'kg', 250, 'g', 220, 0.18, 0.08, 11],
      ['ginger', 'Ginger', 'adrak, aadu', 'kg', 250, 'g', 140, 0.2, 0.08, 5],
      ['green-chilli', 'Green chilli', 'hari mirch, marcha', 'kg', 250, 'g', 90, 0.25, 0.12, 5],
      ['coriander', 'Coriander leaves', 'kothmir, dhania patta', 'bunch', 1, 'bunch', 20, 0.35, 0.15, 5],
      ['lemon', 'Lemon', 'nimbu, limbu', 'pc', 6, 'pc', 6, 0.4, 0.12, 4],
      ['cabbage', 'Cabbage', 'kobi, patta gobhi', 'kg', 1, 'kg', 40, 0.25, 0.1, 6],
      ['cauliflower', 'Cauliflower', 'phool gobhi, flower', 'kg', 1, 'kg', 60, 0.3, 0.1, 6],
      ['brinjal', 'Brinjal', 'vangi, baingan, ringan', 'kg', 500, 'g', 60, 0.2, 0.1, 5],
      ['bhindi', 'Okra', 'bhindi, bhinda', 'kg', 500, 'g', 80, 0.2, 0.1, 0],
      ['carrot', 'Carrot', 'gajar', 'kg', 500, 'g', 60, 0.25, 0.08, 6],
      ['peas', 'Green peas', 'matar, vatana', 'kg', 500, 'g', 100, 0.4, 0.1, 6],
      ['dudhi', 'Bottle gourd', 'dudhi, lauki', 'kg', 1, 'kg', 50, 0.2, 0.1, 11],
      ['cucumber', 'Cucumber', 'kakdi, kheera', 'kg', 500, 'g', 50, 0.2, 0.1, 11],
      ['palak', 'Spinach', 'palak', 'bunch', 1, 'bunch', 25, 0.3, 0.12, 5],
      ['methi', 'Fenugreek leaves', 'methi', 'bunch', 1, 'bunch', 25, 0.35, 0.12, 5],
    ],
    fruit: [
      ['banana', 'Banana', 'kela', 'dozen', 1, 'dozen', 60, 0.08, 0.05, 3],
      ['apple', 'Apple', 'seb, safarjan', 'kg', 1, 'kg', 180, 0.18, 0.06, 5],
      ['orange', 'Orange', 'santra', 'kg', 1, 'kg', 90, 0.25, 0.08, 6],
      ['pomegranate', 'Pomegranate', 'anar, dadam', 'kg', 1, 'kg', 160, 0.15, 0.06, 4],
      ['papaya', 'Papaya', 'papita', 'kg', 1, 'kg', 50, 0.12, 0.08, 6],
      ['coconut', 'Coconut', 'nariyal, naliyer', 'pc', 1, 'pc', 40, 0.06, 0.04, 8],
    ],
    dry: [
      ['groundnut', 'Groundnuts', 'shengdana, sing, moongphali', 'kg', 500, 'g', 150, 0, 0.03],
      ['almond', 'Almonds', 'badam', 'kg', 250, 'g', 880, 0, 0.025],
      ['cashew', 'Cashew', 'kaju', 'kg', 250, 'g', 950, 0, 0.025],
      ['raisin', 'Raisins', 'kishmish, draksh', 'kg', 250, 'g', 360, 0, 0.03],
      ['dates', 'Dates', 'khajur', 'kg', 500, 'g', 240, 0, 0.03],
    ],
    home: [
      ['detergent', 'Detergent powder', 'washing powder', 'kg', 1, 'kg', 130, 0, 0.01],
      ['dish-bar', 'Dish wash bar', 'vim bar', 'pc', 2, 'pc', 25, 0, 0.01],
      ['bath-soap', 'Bath soap', 'sabun', 'pc', 4, 'pc', 42, 0, 0.01],
      ['toothpaste', 'Toothpaste', '', 'pc', 1, 'pc', 110, 0, 0.01],
      ['floor-cleaner', 'Floor cleaner', 'phenyl', 'L', 1, 'L', 190, 0, 0.01],
    ],
  };

  const growth = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.g]));
  const ITEMS = [];
  for (const [cat, rows] of Object.entries(ROWS)) {
    for (const [id, name, alt, unit, dq, du, p, sea, vol, peak] of rows) {
      ITEMS.push({ id, name, alt, cat, unit, dq, du, p, sea: sea || 0, vol, peak: peak || 0, g: growth[cat] });
    }
  }
  /** First-run example list and example past shopping trips (removed with the sample data). */
  const SAMPLE_LIST = ['toor-dal', 'atta', 'sugar', 'oil-groundnut', 'onion', 'tomato', 'jeera', 'milk'];
  const SAMPLE_TRIPS = [
    { daysAgo: 12, items: ['atta', 'rice-kolam', 'toor-dal', 'moong-dal', 'oil-sunflower', 'sugar', 'tea', 'haldi', 'detergent'] },
    { daysAgo: 43, items: ['atta', 'rice-basmati', 'toor-dal', 'chana-dal', 'oil-groundnut', 'sugar', 'ghee', 'jeera', 'bath-soap', 'onion', 'potato'] },
  ];

  /** Online stores the app can open a search in ({q} = the item name). The app never reads prices from them. */
  const STORES = [
    { id: 'blinkit', name: 'Blinkit', url: 'https://blinkit.com/s/?q={q}' },
    { id: 'zepto', name: 'Zepto', url: 'https://www.zeptonow.com/search?query={q}' },
    { id: 'instamart', name: 'Instamart', url: 'https://www.swiggy.com/instamart/search?query={q}' },
    { id: 'bigbasket', name: 'BigBasket', url: 'https://www.bigbasket.com/ps/?q={q}' },
    { id: 'amazon', name: 'Amazon', url: 'https://www.amazon.in/s?k={q}' },
    { id: 'jiomart', name: 'JioMart', url: 'https://www.jiomart.com/search/{q}' },
  ];

  const api = { STORES, CATEGORIES: CATEGORIES.map(({ id, name }) => ({ id, name })), ITEMS, SAMPLE_LIST, SAMPLE_TRIPS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.BB = root.BB || {}).catalogue = api;
})(typeof self !== 'undefined' ? self : this);
