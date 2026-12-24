# Bahi

Voice-first expense manager. Say "200 ka petrol aur 50 ki chai" and both entries are written down.
Web app (installable PWA) and Android app from one codebase. All data stays on the device.

## Run

    npm start          # http://localhost:5180
    npm test           # parser and money logic
    npm run assets     # after any change in www/: rebuilds icons, fonts and the offline file list

## Android

    npm install
    npx cap sync android
    cd android && ./gradlew assembleDebug

Needs Android SDK 37 and JDK 21. On Windows keep the project in a short path (the build fails past 260 characters).

## Where things are

- `www/js/parser.js` text and bank SMS to entries (English, Hinglish, Hindi). Add category words in `CATEGORY_WORDS`.
- `www/js/logic.js` totals, budgets, udhaar, repeating entries, CSV, backup checks
- `www/js/store.js` IndexedDB storage
- `www/js/platform.js` browser vs. Android differences: voice, sharing, reminders
- `www/js/views.js` screens, `forms.js` sheets, `app.js` routing, PIN and first run, `i18n.js` the three languages
- `scripts/sw.template.js` offline support; `www/sw.js` is generated

## Put it online

Every push to `main` runs the tests and publishes `www/` to GitHub Pages: https://parthkhatri2611.github.io/bahi/

Icons: Lucide (ISC). Font: Anek (OFL).
