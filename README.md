<p align="center"><img src="assets/logo.svg" width="96" alt="Seyanah logo"></p>
<h1 align="center">Seyanah | صيانة</h1>
<p align="center"><b>A car log that tells you your real fuel consumption and what is due next.</b><br>Fuel, services, license and insurance expiry. Arabic and English, RTL, mobile first.</p>
<p align="center"><a href="https://yousefkhames.github.io/seyanah/"><b>Open the live demo</b></a></p>

<p align="center">
<img src="docs/demo-home-ar.png" width="230" alt="Dashboard in Arabic">
<img src="docs/demo-home-en.png" width="230" alt="Dashboard in English">
<img src="docs/demo-service-ar.png" width="230" alt="Service schedule">
</p>

## Screenshots

Captured from the live site (https://yousefkhames.github.io/seyanah/).

<p>
  <img src="docs/screenshots/live-desktop.png" alt="seyanah desktop view" width="640">
  <img src="docs/screenshots/live-mobile.png" alt="seyanah mobile view" width="200">
</p>

## Pitch

Most people guess their car's consumption from the dashboard and forget when the insurance ends. Seyanah keeps one clean record per car: every fill-up, every service, every paper with an expiry date. It computes consumption the honest way (full tank to full tank), and warns you before something runs out or comes due.

## Features

- **Real consumption** by the full-to-full method. Partial fills are added to the next full fill, so the number stays correct. Shows L/100 km, km/L, best, worst, last, and a trend chart.
- **Fuel cost per km** and all-in cost per km (fuel + services + papers).
- **Service log** with 15 types (oil, filters, brakes, tires, battery, timing belt and more). Each type has a default interval in km and months, which you can override per record. The app shows what is overdue, what is soon, and what is fine, by km and by date.
- **Papers**: car license, driver license, insurance, inspection. Countdown, expired state, configurable warning window.
- **Alerts** on the home screen and a badge on the tab.
- **Multiple cars**, monthly spending chart, edit and delete (two-tap confirm).
- **Backup and restore** (JSON), **CSV export** (formula-safe), demo data to try it.
- Arabic and English with full RTL/LTR switching. Works on a phone first.

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, no server, no external requests, no fonts or analytics. Data is stored in `localStorage`. The logic is in `js/core.js` (pure functions, unit-tested in Node). The UI is in `js/app.js`.

## Tests

```bash
npm test                  # 13 unit tests (node:test): consumption, due dates, validation, CSV, import
npm i --no-save playwright-core
node tests/e2e.js         # real Chrome click-through on a local server
node tests/e2e.js https://yousefkhames.github.io/seyanah/   # same, on the live site
```

The click-through creates a car, logs fills (including a partial one), checks the real consumption number, rejects bad input, logs a service and papers, reloads, switches language, edits and deletes, exports, restores, and checks for horizontal overflow and console errors at 390 px.

## Honest limits

- GitHub Pages is a demo host. This is not a production service.
- Data lives **only in the browser you use**. No account, no sync between phone and laptop. Clearing site data erases it. Use the backup button.
- No push notifications: alerts show when you open the app.
- Default service intervals are generic. Follow your manual and edit the interval per record.
- Consumption needs at least two full-tank fills to appear.
- Currency label is EGP; the app does not convert currencies.

## License

MIT


## Demo / portfolio project

Static GitHub Pages site. Data stays in your browser. Sample data is fictional and results are not professional, legal, medical or financial advice.

By Yousef Khames · من تطوير يوسف خميس
