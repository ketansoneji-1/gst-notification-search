# Bhav Book — grocery list with rates

A mobile app for preparing a grocery shopping list with **quantity / weight and rate**, which
remembers the rate paid for every item and charts how each rate has moved.
*Bhav* means the going rate.

- **Ready item list** — about 80 common Indian groceries (grains, dals, oil, spices, dairy,
  vegetables, fruits, dry fruits, household), searchable by English or local name. New items can be added.
- **One-tap add** — an item goes on the list with its usual quantity and its **last recorded rate**.
  If there is no earlier rate, the app asks for it once.
- **Rate can be changed** on the list; the new rate is saved against today's date and fills in next time.
- **Weights** — quantity in kg or g, L or ml, pieces, dozens, packs or bunches; amount = quantity × rate
  (250 g at ₹520 per kg = ₹130.00).
- **Rate chart** per item for the last **1 month, 3 months, 6 months, 1 year, 3 years or 5 years**, with
  change, lowest, highest and average, and the same figures as a month-wise table.
- **Compare with online stores** — a button opens the store's own search for the item (Blinkit, Zepto,
  Instamart, BigBasket, Amazon, JioMart); the price seen there is noted in the app, converted to the
  same unit, and shown against your own rate. See "Online prices" below for why this is not automatic.
- **Past shopping** — finishing a shopping trip saves the bill; a past bill can be put back on the list
  at the latest rates.
- **Private and offline** — everything is stored on the device. No account, no internet permission.
- **Back up / restore** to a file.

## What is in this folder

| Path | What it is |
|------|------------|
| `web/` | The app itself: plain HTML, CSS and JavaScript, no build step, no libraries. |
| `android/` | A thin Android wrapper that packages `web/` into an APK (a WebView with no internet permission). |
| `test/` | Unit tests for the calculation rules (`node --test grocery-app/test/*.test.js`). |

The Android app and the web version run the **same code**: `android/app/build.gradle.kts` copies
`web/` into the APK at build time, so a change is made once, in `web/`.

## Getting the Android app (APK)

1. Open the repository's **Actions** tab on GitHub and choose **Bhav Book (grocery app)**.
2. Open the latest successful run and download the **bhav-book-debug-apk** artifact.
3. Unzip it, copy `app-debug.apk` to the phone and open it (allow "install unknown apps" when asked).

To build it yourself: Android Studio → *Open* → `grocery-app/android`, or
`cd grocery-app/android && ./gradlew :app:assembleDebug` (JDK 17 and the Android SDK needed).

**Google Play release:** the signed bundle is built by the *Bhav Book release (signed, for Google Play)*
workflow once your signing key is added as repository secrets. Steps, listing text and store images
are in [android/PLAY_STORE.md](android/PLAY_STORE.md).

## Using it in a browser instead

Open `grocery-app/web/index.html` through any web server, for example GitHub Pages at
`https://<your-username>.github.io/gst-notification-search/grocery-app/web/`.
On a phone, the browser's **Add to Home screen** installs it like an app and it works offline.

## How rates are stored and charted

- One rate per item per day. Entering a second rate on the same day replaces the first.
- A rate is recorded when you type it on the list, when you finish shopping, or from
  **Rates → Record a rate** (any earlier date can be used, to enter rates from old bills).
- **1 month / 3 months** plot every recorded rate. **6 months and longer** plot one point per month:
  the average of the rates recorded in that month. A month with no recorded rate has no point;
  nothing is estimated or filled in.
- "Change" compares the first and last points of the period shown.

## Online prices

The app does not fetch prices from online stores, and the Android app has no internet permission.

- Blinkit, Zepto, BigBasket and JioMart publish **no public price API**, and reading their sites or
  private app endpoints automatically is against their terms of use. An app doing that could be
  blocked by the store at any time and risks removal from Google Play.
- Amazon's affiliate product API (now the Creators API) and Swiggy's Builders Club are official, but
  both need an approved account in your name and a server to hold the keys; a key cannot safely be
  put inside an app.

So the app does the part that needs no permission from anyone: it opens the store's own search for the
item in your browser or the store's app, and you note the price you see.

## Sample data

On first start the app loads **sample rates** (five years of made-up but plausible history) and a
short example list, so the list and charts can be tried straight away. Everything from the sample is
marked **Sample**, and **Remove sample data** clears it in one tap while keeping anything you entered.
The sample figures are illustrations, not market prices.

## Data and privacy

Data is kept in the app's local storage on the device (key `bhavbook.v1`). The Android app declares
no permissions. Use **More → Back up** before changing phones; **Restore** reads the file back.
