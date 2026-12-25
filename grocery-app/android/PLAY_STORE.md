# Publishing "Bhav Book" on Google Play

Everything the app side needs is prepared. Two things can only be done by you: **signing with your own upload key** (section 2) and the **Play Console steps** (sections 3 to 5).

## 1. What is ready
| Item | File / value |
|---|---|
| Signed-release build | GitHub Actions workflow **Bhav Book release (signed, for Google Play)**. It produces `app-release.aab` (for Play) and `app-release.apk` (for direct install), version 1.0.0 (code 1), target API 36 |
| App icon 512 × 512 | `play-store/icon-512.png` |
| Feature graphic 1024 × 500 | `play-store/feature-graphic-1024x500.png` |
| Phone screenshots 1080 × 1920 | `play-store/screenshots/1_…png` to `7_…png` |
| Privacy policy | `grocery-app/web/privacy.html`, served at `https://ketansoneji-1.github.io/gst-notification-search/grocery-app/web/privacy.html`. The app also links to it from **More**. Contact shown: ca.ketansoneji@gmail.com (the same address as the Choghadiya policy; change it in that file if you prefer another) |
| Package name (permanent) | `com.kbsc.bhavbook` |

The release build was verified end to end with a throwaway test key: tests pass, lint reports 0 errors, the bundle and APK are signed, and the app's pages are inside the bundle. The throwaway key was discarded; **your real key has never been in the repository or in the build environment**.

## 2. Sign the release with your upload key

### 2a. The key
Use **one** of these:
- **Reuse** the key you already made for Choghadiya (`choghadiya-release.jks`). One upload key may sign several apps.
- **Create a new one** (JDK needed):
  ```
  keytool -genkeypair -v -keystore bhav-book-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
  ```
  It asks for a password and your name/organisation. Keep the file and the password safe and private.

### 2b. Option A — let GitHub build the signed bundle (recommended)
1. Turn the key file into text:
   - Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("bhav-book-upload.jks")) | Set-Clipboard`
   - macOS / Linux: `base64 -w0 bhav-book-upload.jks` (macOS: `base64 -i bhav-book-upload.jks`)
2. On GitHub open the repository → **Settings → Secrets and variables → Actions → New repository secret** and add four secrets:

   | Secret name | Value |
   |---|---|
   | `BHAV_KEYSTORE_BASE64` | the text from step 1 |
   | `BHAV_KEYSTORE_PASSWORD` | the keystore password |
   | `BHAV_KEY_ALIAS` | the alias (`upload` in the command above) |
   | `BHAV_KEY_PASSWORD` | the key password (same as the keystore password unless you set a different one) |

   Secrets are encrypted by GitHub and are not shown again, not even to you.
3. **Actions → Bhav Book release (signed, for Google Play) → Run workflow.**
4. When it finishes, download the **bhav-book-release** artifact. It contains `app-release.aab` (upload this to Play) and `app-release.apk`. The run's log also prints the key's SHA-256 fingerprint.

If a secret is missing the workflow stops at the first step and names it.

### 2c. Option B — build on your own computer
1. Put the key file in `grocery-app/android/` and create `grocery-app/android/keystore.properties` (both are git-ignored):
   ```
   storeFile=bhav-book-upload.jks
   storePassword=YOUR_PASSWORD
   keyAlias=upload
   keyPassword=YOUR_PASSWORD
   ```
2. `cd grocery-app/android && ./gradlew :app:bundleRelease` → `app/build/outputs/bundle/release/app-release.aab`.

## 3. Create the app in Play Console
*All apps → Create app* (the developer account is the one already used for Choghadiya; see `choghadiya-android/PLAY_STORE.md` section 2 if a new account is needed)
- App name: `Bhav Book: Grocery Rate List` (28 of 30 characters)
- Default language: English (India) – en-IN
- App or game: **App** · Free or paid: **Free**

## 4. Fill in "App content" (Policy section)
| Question | Answer |
|---|---|
| Privacy policy | The URL from section 1 |
| App access | All functionality is available without special access |
| Ads | No, the app does not contain ads |
| Content rating | Category "All other app types"; answer **No** to every question. Expected rating: Everyone / 3+ |
| Target audience | 18+ (or 13+; under-13 adds Families policy reviews) |
| News app | No |
| Data safety | "Does your app collect or share any of the required user data types?" → **No**. All data stays on the device; the app has no internet permission. |
| Government app | No |
| Financial features | None. The app only records prices the user types; it handles no payments, accounts or advice. |
| Health | None |

## 5. Testing, then production
Same as Choghadiya (`choghadiya-android/PLAY_STORE.md` section 5): a personal account created after 13 Nov 2023 needs a **closed test with at least 12 testers for 14 days** before production; an organisation account can go straight to production. Keep **Play App Signing** on when asked.

Release name `1.0.0`. Review usually takes a few days to a week.

## 6. Store listing text (copy-paste)
**Short description (78 of 80 characters):**
Grocery list with weight and rate. Remembers every rate and charts the change.

**Full description:**
Bhav Book is a grocery shopping list that remembers the rate you paid for every item. Bhav means the going rate.

• Ready item list: about 80 common Indian groceries (grains, dals, oil, spices, dairy, vegetables, fruits, dry fruits, household), searchable by English or local name. Add your own items too.
• One tap to add: the item goes on the list with its usual quantity and the last rate you paid. If there is no earlier rate, the app asks for it once.
• Change the rate any time: the new rate is saved against the date and fills in next time.
• Weights done properly: kg or g, L or ml, pieces, dozens, packs and bunches. 250 g at ₹520 per kg is ₹130.
• Running estimate of the bill, and a separate total of what is already in the basket.
• Rate chart for every item: 1 month, 3 months, 6 months, 1 year, 3 years and 5 years, with change, lowest, highest and average, and a month-wise table.
• Enter rates from old bills with any earlier date to build your history.
• Compare with online grocery stores: one tap opens the store's own search for the item, you note the price you see, and the app shows the difference against your rate.
• Past shopping: every finished trip is kept as a bill and can be repeated at the latest rates.
• Share the list as text. Back up to a file and restore.
• Light and dark mode.
• No account, no ads, no internet permission. Everything stays on your phone.

Sample rates shown on first start are examples to demonstrate the charts and can be removed in one tap. The app does not download prices and is not affiliated with any store.

**Release notes (1.0.0):**
First release: grocery list with weight and rate, automatic last-rate fill, rate charts up to 5 years, online store price notes, past shopping, backup and restore.

**Category:** Shopping · **Tags:** Shopping list, Grocery, Price tracker

**Note on screenshot 5:** it shows the names of third-party stores as they appear in the app. If Google's review objects to other brands in a screenshot, leave that one out; six remain, and Play needs only two.

## 7. Future updates
1. Increase `versionCode` (and `versionName`) in `app/build.gradle.kts`.
2. Run the release workflow again (or `./gradlew :app:bundleRelease` locally).
3. Upload the new AAB as a new release in Play Console.
4. To refresh the listing images after a design change: `play-store/make-assets.js` (instructions at the top of that file).

**Keep the upload key and its password safe.** With Play App Signing a lost upload key can be reset through Play support, but that takes time.
