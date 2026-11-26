const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/core.js');

const f = (id, date, odo, liters, total, full = true) => ({ id, date, odo, liters, total, full });

test('full-to-full consumption', () => {
  const r = C.consumption([f(1, '2026-01-01', 1000, 40, 400), f(2, '2026-01-10', 1500, 35, 350), f(3, '2026-01-20', 2000, 30, 300)]);
  assert.equal(r.segments.length, 2);
  assert.ok(Math.abs(r.segments[0].l100 - 7) < 1e-9);
  assert.ok(Math.abs(r.segments[1].l100 - 6) < 1e-9);
  assert.ok(Math.abs(r.avgL100 - 6.5) < 1e-9);
  assert.equal(r.best.id, 3);
  assert.equal(r.worst.id, 2);
});
test('partial fills accumulate into next full', () => {
  const r = C.consumption([f(1, '2026-01-01', 1000, 40, 0), f(2, '2026-01-05', 1200, 10, 0, false), f(3, '2026-01-10', 1500, 25, 0)]);
  assert.equal(r.segments.length, 1);
  assert.equal(r.segments[0].liters, 35);
  assert.ok(Math.abs(r.avgL100 - 7) < 1e-9);
});
test('first fill alone gives no consumption', () => {
  assert.equal(C.consumption([f(1, '2026-01-01', 1000, 40, 0)]).avgL100, null);
  assert.equal(C.consumption([]).avgL100, null);
});
test('unsorted input is sorted by odometer', () => {
  const r = C.consumption([f(3, '2026-01-20', 2000, 30, 0), f(1, '2026-01-01', 1000, 40, 0), f(2, '2026-01-10', 1500, 35, 0)]);
  assert.equal(r.segments.length, 2);
});
test('fuel cost per km', () => {
  const c = C.fuelCostPerKm([f(1, '2026-01-01', 1000, 40, 400), f(2, '2026-01-10', 1500, 35, 350), f(3, '2026-01-20', 2000, 30, 300)]);
  assert.ok(Math.abs(c - 0.65) < 1e-9);
});
test('dates', () => {
  assert.equal(C.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(C.addMonths('2026-11-30', 3), '2027-02-28');
  assert.equal(C.addMonths('2026-03-15', -4), '2025-11-15');
  assert.equal(C.daysBetween('2026-11-26', '2026-12-01'), 5);
  assert.equal(C.parseDate('2026-02-30'), null);
  assert.equal(C.parseDate('bad'), null);
});
test('expiry status', () => {
  assert.equal(C.expiryStatus('2026-11-20', '2026-11-26').state, 'expired');
  assert.equal(C.expiryStatus('2026-12-10', '2026-11-26').state, 'soon');
  assert.equal(C.expiryStatus('2027-12-10', '2026-11-26').state, 'ok');
  assert.equal(C.expiryStatus('', '2026-11-26').state, 'none');
  assert.equal(C.expiryStatus('2026-11-26', '2026-11-26').state, 'soon');
});
test('service due by km and date', () => {
  const car = { odo0: 0, fuels: [f(1, '2026-06-01', 19500, 40, 0)], services: [
    { id: 1, type: 'oil', date: '2026-01-01', odo: 10000, cost: 500 },
    { id: 2, type: 'oil', date: '2026-05-01', odo: 18000, cost: 500 },
    { id: 3, type: 'brakes', date: '2024-01-01', odo: 1000, cost: 800 },
    { id: 4, type: 'wash', date: '2026-05-01', odo: 18000, cost: 50 } ] };
  const d = C.serviceDue(car, '2026-06-02');
  const oil = d.find((x) => x.type === 'oil');
  assert.equal(oil.last.odo, 18000);
  assert.equal(oil.nextOdo, 28000);
  assert.equal(oil.state, 'ok');
  assert.equal(d.find((x) => x.type === 'brakes').state, 'overdue');
  assert.equal(d.find((x) => x.type === 'wash'), undefined);
  assert.equal(d[0].type, 'brakes');
  car.fuels.push(f(2, '2026-06-02', 27500, 40, 0));
  assert.equal(C.serviceDue(car, '2026-06-03').find((x) => x.type === 'oil').state, 'soon');
});
test('custom interval overrides default', () => {
  const car = { odo0: 0, fuels: [], services: [{ id: 1, type: 'oil', date: '2026-01-01', odo: 1000, intervalKm: 5000, intervalMonths: 6 }] };
  const o = C.serviceDue(car, '2026-02-01')[0];
  assert.equal(o.nextOdo, 6000); assert.equal(o.nextDate, '2026-07-01');
});
test('monthly spend', () => {
  const car = { fuels: [f(1, '2026-11-05', 1, 1, 100), f(2, '2026-10-05', 1, 1, 50), f(3, '2025-01-01', 1, 1, 999)], services: [{ date: '2026-11-10', cost: 200 }] };
  const m = C.monthlySpend(car, 3, '2026-11-26');
  assert.deepEqual(m.map((x) => x.key), ['2026-09', '2026-10', '2026-11']);
  assert.equal(m[2].fuel, 100); assert.equal(m[2].service, 200); assert.equal(m[1].fuel, 50);
});
test('validation', () => {
  const car = { fuels: [f(1, '2026-01-01', 1000, 40, 400)] };
  assert.equal(C.validateFuel(f(2, '2026-02-01', 1500, 30, 300), car, '2026-11-26'), null);
  assert.equal(C.validateFuel(f(2, '2027-02-01', 1500, 30, 300), car, '2026-11-26'), 'errFuture');
  assert.equal(C.validateFuel(f(2, '2026-02-01', 1500, 0, 300), car, '2026-11-26'), 'errLiters');
  assert.equal(C.validateFuel(f(2, '2026-02-01', 900, 30, 300), car, '2026-11-26'), 'errOdoOrder');
  assert.equal(C.validateFuel(f(1, '2026-01-01', 1000, 40, 400), car, '2026-11-26'), null);
  assert.equal(C.validateService({ date: 'x', odo: 1 }, '2026-11-26'), 'errDate');
});
test('csv escaping and formula guard', () => {
  assert.equal(C.csvEscape('a,b'), '"a,b"');
  assert.equal(C.csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(C.csvEscape('=SUM(A1)'), '"\'=SUM(A1)"');
  const csv = C.toCSV({ fuels: [f(1, '2026-01-01', 1000, 40, 400)], services: [{ date: '2026-01-02', odo: 1000, type: 'oil', cost: 500, note: 'x,y' }] });
  assert.equal(csv.split('\n').length, 3);
});
test('sanitizeState', () => {
  assert.throws(() => C.sanitizeState(null));
  assert.throws(() => C.sanitizeState({}));
  const s = C.sanitizeState({ lang: 'zz', cars: [{ name: 'A', fuels: [{ date: 'bad', liters: 1 }, { date: '2026-01-01', liters: 5, total: 50, odo: 10 }], services: [{ date: '2026-01-01', type: 'nope' }], docs: [{ expiry: 'x' }] }] });
  assert.equal(s.lang, 'ar'); assert.equal(s.cars[0].fuels.length, 1);
  assert.equal(s.cars[0].services[0].type, 'other'); assert.equal(s.cars[0].docs[0].expiry, '');
  assert.equal(s.active, s.cars[0].id);
});
