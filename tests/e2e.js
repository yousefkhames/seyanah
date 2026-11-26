/* Real-browser click-through. Usage: node tests/e2e.js [baseUrl] [--shots]  (default: serves ./ locally) */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const assert = require('assert');
const root = path.join(__dirname, '..');
const arg = process.argv.slice(2).find((a) => a.startsWith('http'));
const shots = process.argv.includes('--shots');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
let server;
function serve() {
  return new Promise((res) => {
    server = http.createServer((req, rs) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root) || !fs.existsSync(f)) { rs.writeHead(404); return rs.end(); }
      rs.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); rs.end(fs.readFileSync(f));
    }).listen(0, () => res('http://127.0.0.1:' + server.address().port + '/'));
  });
}
const step = (n) => console.log('  ok -', n);
(async () => {
  const base = arg || (await serve());
  const url = base + '?today=2026-11-26';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.evaluate(() => localStorage.clear()); await page.goto(url);
  const shot = async (n) => { if (shots) { fs.mkdirSync(path.join(root, 'docs'), { recursive: true }); await page.screenshot({ path: path.join(root, 'docs', n + '.png') }); } };

  assert.equal(await page.getAttribute('html', 'dir'), 'rtl'); step('starts RTL Arabic');
  await page.click('[data-act=add-car]');
  await page.click('#fsave'); assert.match(await page.textContent('#ferr'), /اسم/); step('car form validates name');
  await page.fill('#f_name', 'لانسر 2014'); await page.fill('#f_plate', 'أ ب ج 1234'); await page.fill('#f_odo0', '10000'); await page.click('#fsave');
  assert.ok(await page.isVisible('.hero')); step('car created, dashboard shown');

  const fill = async (date, odo, l, tot, full = true) => {
    await page.click('[data-act=tab][data-tab=fuel]'); await page.click('[data-act=add-fuel]');
    await page.fill('#f_date', date); await page.fill('#f_odo', String(odo)); await page.fill('#f_liters', String(l)); await page.fill('#f_total', String(tot));
    const cb = page.locator('input[name=full]'); if ((await cb.isChecked()) !== full) await cb.click();
    await page.click('#fsave');
  };
  await fill('2026-10-01', 10500, 40, 550);
  await fill('2026-10-15', 11000, 35, 480);
  await fill('2026-11-01', 11300, 10, 140, false);
  await fill('2026-11-10', 11600, 21, 290);
  assert.equal(await page.locator('[data-testid=fuel-row]').count(), 4); step('4 fuel rows');
  await page.click('[data-act=tab][data-tab=home]');
  // segments: 11000: 35/500=7.0 ; 11600: (10+21)/600=5.1667 => total 66/1100 = 6.0
  assert.equal((await page.textContent('[data-testid=avg]')).trim(), '6.00'); step('real consumption = 6.00 L/100km (full-to-full with partial)');

  await page.click('[data-act=tab][data-tab=fuel]'); await page.click('[data-act=add-fuel]');
  await page.fill('#f_date', '2026-11-20'); await page.fill('#f_odo', '11000'); await page.fill('#f_liters', '10'); await page.fill('#f_total', '100'); await page.click('#fsave');
  assert.match(await page.textContent('#ferr'), /العداد/); step('older odometer rejected'); await page.click('#fcancel');
  await page.click('[data-act=add-fuel]'); await page.fill('#f_date', '2027-01-01'); await page.fill('#f_odo', '12000'); await page.fill('#f_liters', '10'); await page.fill('#f_total', '100'); await page.click('#fsave');
  assert.match(await page.textContent('#ferr'), /المستقبل/); step('future date rejected'); await page.click('#fcancel');
  await shot('fuel-ar');

  await page.click('[data-act=tab][data-tab=service]'); await page.click('[data-act=add-service]');
  await page.selectOption('#f_type', 'oil'); await page.fill('#f_date', '2025-06-01'); await page.fill('#f_odo', '9000'); await page.fill('#f_cost', '700'); await page.fill('#f_shop', 'ورشة الأمل'); await page.click('#fsave');
  assert.equal(await page.locator('[data-testid=svc-row]').count(), 1);
  assert.ok((await page.textContent('.view')).includes('متأخر')); step('oil service logged, overdue by date (12-month default)');

  await page.click('[data-act=tab][data-tab=papers]'); await page.click('[data-act=add-doc]');
  await page.selectOption('#f_type', 'insurance'); await page.fill('#f_expiry', '2026-12-10'); await page.click('#fsave');
  await page.click('[data-act=add-doc]'); await page.selectOption('#f_type', 'license'); await page.fill('#f_expiry', '2026-11-01'); await page.click('#fsave');
  assert.equal(await page.locator('[data-testid=doc-row]').count(), 2);
  const papers = await page.textContent('.view'); assert.ok(papers.includes('منتهي') && papers.includes('باقي 14 يوم')); step('doc countdown 14 days + expired license');
  await shot('papers-ar');
  await page.click('[data-act=tab][data-tab=home]');
  assert.ok(Number(await page.textContent('[data-testid=badge]')) >= 2); step('home alert badge');
  await shot('home-ar');

  await page.reload(); assert.equal((await page.textContent('[data-testid=avg]')).trim(), '6.00'); step('data persists after reload');

  await page.click('#langBtn'); assert.equal(await page.getAttribute('html', 'dir'), 'ltr');
  assert.ok((await page.textContent('.tabs')).includes('Fuel')); step('switch to English LTR');
  await shot('home-en');
  await page.click('[data-act=tab][data-tab=fuel]'); await shot('fuel-en');
  // edit + delete fuel
  await page.locator('[data-act=edit-fuel]').first().click(); await page.fill('#f_liters', '22'); await page.click('#fsave');
  await page.locator('[data-act=edit-fuel]').first().click(); await page.click('#fdel'); await page.click('#fdel');
  assert.equal(await page.locator('[data-testid=fuel-row]').count(), 3); step('edit + two-tap delete');

  await page.click('[data-act=tab][data-tab=settings]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=csv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(csv.startsWith('kind,date') && csv.includes('service')); step('CSV export');
  const [dj] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  const jpath = await dj.path(); const json = JSON.parse(fs.readFileSync(jpath, 'utf8')); assert.equal(json.cars.length, 1); step('JSON backup');
  page.once('dialog', (d) => d.accept()); await page.click('[data-act=clear]');
  assert.ok(await page.isVisible('.welcome')); step('clear all');
  await page.click('[data-act=tab][data-tab=settings]');
  await page.setInputFiles('#imp', jpath); await page.waitForSelector('.row [data-act=edit-car]'); step('restore backup');
  await page.click('[data-act=tab][data-tab=home]'); assert.ok(await page.isVisible('.hero'));
  const bad = path.join(require('os').tmpdir(), 'bad.json'); fs.writeFileSync(bad, '{"x":1}');
  await page.click('[data-act=tab][data-tab=settings]'); await page.setInputFiles('#imp', bad); await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-act=edit-car]').count(), 1); step('invalid backup rejected, data kept');

  // demo data
  await page.evaluate(() => localStorage.clear()); await page.goto(url); await page.click('[data-act=demo]');
  assert.ok(await page.isVisible('[data-testid=avg]')); step('demo data loads with consumption');
  await shot('demo-home-ar'); await page.click('[data-act=tab][data-tab=service]'); await shot('demo-service-ar'); await page.click('[data-act=tab][data-tab=home]'); await page.click('#langBtn'); await shot('demo-home-en');
  await page.setViewportSize({ width: 390, height: 1500 }); await shot('home-full'); 
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 391)); step('no horizontal overflow at 390px');
  assert.deepEqual(errors, []); step('no console errors');
  await browser.close(); if (server) server.close();
  console.log('E2E PASS');
})().catch((e) => { console.error('E2E FAIL', e); process.exit(1); });
