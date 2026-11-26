/* Seyanah core: pure logic, no DOM. Works in browser and Node. */
(function (root) {
  'use strict';
  const DAY = 86400000;

  function parseDate(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCMonth() === m - 1 ? dt : null;
  }
  function iso(dt) { return dt.toISOString().slice(0, 10); }
  function addMonths(s, n) {
    const dt = parseDate(s); if (!dt) return null;
    const day = dt.getUTCDate();
    dt.setUTCDate(1); dt.setUTCMonth(dt.getUTCMonth() + n);
    const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(day, last));
    return iso(dt);
  }
  function daysBetween(a, b) { // b - a in days
    const x = parseDate(a), y = parseDate(b);
    if (!x || !y) return null;
    return Math.round((y - x) / DAY);
  }
  const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; };

  /* Real consumption by the full-to-full method.
     Partial fills are added to the next full fill's liters. */
  function consumption(fuels) {
    const logs = fuels.slice().sort((a, b) => a.odo - b.odo || (a.date < b.date ? -1 : 1));
    const segments = [];
    let anchor = null, pending = 0;
    for (const f of logs) {
      if (anchor === null) { if (f.full) anchor = f; continue; }
      pending += f.liters;
      if (f.full) {
        const km = f.odo - anchor.odo;
        if (km > 0 && pending > 0) {
          segments.push({ id: f.id, date: f.date, odo: f.odo, km, liters: pending, l100: pending / km * 100, kmPerL: km / pending, cost: 0 });
        }
        anchor = f; pending = 0;
      }
    }
    // cost per segment
    let totalKm = 0, totalL = 0;
    segments.forEach((s) => { totalKm += s.km; totalL += s.liters; });
    return {
      segments,
      avgL100: totalKm > 0 ? totalL / totalKm * 100 : null,
      avgKmPerL: totalL > 0 ? totalKm / totalL : null,
      totalKm, totalLiters: totalL,
      last: segments.length ? segments[segments.length - 1] : null,
      best: segments.length ? segments.reduce((a, b) => (b.l100 < a.l100 ? b : a)) : null,
      worst: segments.length ? segments.reduce((a, b) => (b.l100 > a.l100 ? b : a)) : null,
    };
  }

  /* Fuel cost per km over the span covered by full-to-full segments. */
  function fuelCostPerKm(fuels) {
    const logs = fuels.slice().sort((a, b) => a.odo - b.odo);
    const firstFull = logs.findIndex((f) => f.full);
    if (firstFull < 0) return null;
    const used = logs.slice(firstFull + 1);
    const lastFullIdx = used.map((f) => f.full).lastIndexOf(true);
    if (lastFullIdx < 0) return null;
    const span = used.slice(0, lastFullIdx + 1);
    const km = span[span.length - 1].odo - logs[firstFull].odo;
    const cost = span.reduce((s, f) => s + f.total, 0);
    return km > 0 ? cost / km : null;
  }

  function currentOdo(car) {
    let m = car.odo0 || 0;
    (car.fuels || []).forEach((f) => { if (f.odo > m) m = f.odo; });
    (car.services || []).forEach((s) => { if (s.odo > m) m = s.odo; });
    return m;
  }

  /* Status of an expiry date. */
  function expiryStatus(expiry, today, warnDays) {
    const d = daysBetween(today, expiry);
    if (d === null) return { state: 'none', days: null };
    const w = warnDays == null ? 30 : warnDays;
    if (d < 0) return { state: 'expired', days: d };
    if (d <= w) return { state: 'soon', days: d };
    return { state: 'ok', days: d };
  }

  const SERVICE_TYPES = {
    oil:      { km: 10000, months: 12 },
    oilfilter:{ km: 10000, months: 12 },
    airfilter:{ km: 20000, months: 24 },
    fuelfilter:{ km: 30000, months: 36 },
    brakes:   { km: 30000, months: 24 },
    tires:    { km: 50000, months: 48 },
    battery:  { km: 0, months: 36 },
    coolant:  { km: 40000, months: 24 },
    gearbox:  { km: 60000, months: 48 },
    timing:   { km: 90000, months: 72 },
    sparkplugs:{ km: 40000, months: 36 },
    ac:       { km: 0, months: 12 },
    alignment:{ km: 15000, months: 12 },
    wash:     { km: 0, months: 0 },
    other:    { km: 0, months: 0 },
  };

  /* For each service type used: last record + next due by km and by date. */
  function serviceDue(car, today, opts) {
    const o = Object.assign({ warnKm: 1000, warnDays: 30 }, opts || {});
    const odo = currentOdo(car);
    const byType = {};
    (car.services || []).forEach((s) => {
      const cur = byType[s.type];
      if (!cur || s.odo > cur.odo || (s.odo === cur.odo && s.date > cur.date)) byType[s.type] = s;
    });
    const out = [];
    Object.keys(byType).forEach((t) => {
      const s = byType[t];
      const ik = s.intervalKm != null ? s.intervalKm : (SERVICE_TYPES[t] || {}).km || 0;
      const im = s.intervalMonths != null ? s.intervalMonths : (SERVICE_TYPES[t] || {}).months || 0;
      if (!ik && !im) return;
      const nextOdo = ik ? s.odo + ik : null;
      const nextDate = im ? addMonths(s.date, im) : null;
      const kmLeft = nextOdo != null ? nextOdo - odo : null;
      const daysLeft = nextDate ? daysBetween(today, nextDate) : null;
      let state = 'ok';
      if ((kmLeft != null && kmLeft < 0) || (daysLeft != null && daysLeft < 0)) state = 'overdue';
      else if ((kmLeft != null && kmLeft <= o.warnKm) || (daysLeft != null && daysLeft <= o.warnDays)) state = 'soon';
      out.push({ type: t, last: s, nextOdo, nextDate, kmLeft, daysLeft, state });
    });
    const rank = { overdue: 0, soon: 1, ok: 2 };
    out.sort((a, b) => rank[a.state] - rank[b.state] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
    return out;
  }

  function monthKey(d) { return d.slice(0, 7); }
  /* Spending per month: fuel vs service. */
  function monthlySpend(car, months, today) {
    const keys = [];
    let cur = today.slice(0, 7) + '-01';
    for (let i = 0; i < months; i++) { keys.unshift(monthKey(cur)); cur = addMonths(cur, -1); }
    const rows = keys.map((k) => ({ key: k, fuel: 0, service: 0 }));
    const idx = {}; rows.forEach((r, i) => (idx[r.key] = i));
    (car.fuels || []).forEach((f) => { const i = idx[monthKey(f.date)]; if (i != null) rows[i].fuel += f.total; });
    (car.services || []).forEach((s) => { const i = idx[monthKey(s.date)]; if (i != null) rows[i].service += s.cost || 0; });
    return rows;
  }

  function totals(car) {
    const fuel = (car.fuels || []).reduce((s, f) => s + f.total, 0);
    const service = (car.services || []).reduce((s, x) => s + (x.cost || 0), 0);
    const docs = (car.docs || []).reduce((s, x) => s + (x.cost || 0), 0);
    return { fuel, service, docs, all: fuel + service + docs };
  }

  /* Validation: return error key or null. */
  function validateFuel(f, car, today) {
    if (!parseDate(f.date)) return 'errDate';
    if (f.date > today) return 'errFuture';
    if (!(f.liters > 0)) return 'errLiters';
    if (!(f.total >= 0) || !isFinite(f.total)) return 'errTotal';
    if (!(f.odo >= 0) || !isFinite(f.odo)) return 'errOdo';
    const others = (car.fuels || []).filter((x) => x.id !== f.id);
    const lower = others.filter((x) => x.odo >= f.odo && x.date < f.date);
    if (lower.length) return 'errOdoOrder';
    return null;
  }
  function validateService(s, today) {
    if (!parseDate(s.date)) return 'errDate';
    if (s.date > today) return 'errFuture';
    if (!(s.odo >= 0) || !isFinite(s.odo)) return 'errOdo';
    if (s.cost != null && !(s.cost >= 0)) return 'errTotal';
    return null;
  }

  function csvEscape(v) {
    const s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(car) {
    const lines = [['kind', 'date', 'odometer', 'liters', 'price_per_liter', 'total', 'full_tank', 'type', 'note'].join(',')];
    (car.fuels || []).slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach((f) =>
      lines.push(['fuel', f.date, f.odo, f.liters, (f.total / f.liters).toFixed(2), f.total, f.full ? 1 : 0, f.grade || '', f.note || ''].map(csvEscape).join(',')));
    (car.services || []).slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach((s) =>
      lines.push(['service', s.date, s.odo, '', '', s.cost || 0, '', s.type, s.note || ''].map(csvEscape).join(',')));
    return lines.join('\n');
  }

  /* Import/migrate with sanity checks. Throws on garbage. */
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.cars)) throw new Error('bad file');
    const st = { v: 1, lang: raw.lang === 'en' ? 'en' : 'ar', active: raw.active || null, cars: [] };
    raw.cars.forEach((c) => {
      if (!c || typeof c !== 'object') return;
      const car = {
        id: String(c.id || ('c' + Math.random().toString(36).slice(2, 9))),
        name: String(c.name || '').slice(0, 60), plate: String(c.plate || '').slice(0, 20),
        fuel: String(c.fuel || '92').slice(0, 20), odo0: Math.max(0, num(c.odo0) || 0),
        fuels: [], services: [], docs: [],
      };
      (c.fuels || []).forEach((f) => { if (parseDate(f.date) && f.liters > 0) car.fuels.push({ id: String(f.id || Math.random().toString(36).slice(2, 9)), date: f.date, odo: +f.odo || 0, liters: +f.liters, total: +f.total || 0, full: !!f.full, grade: String(f.grade || '').slice(0, 20), note: String(f.note || '').slice(0, 200) }); });
      (c.services || []).forEach((s) => { if (parseDate(s.date)) car.services.push({ id: String(s.id || Math.random().toString(36).slice(2, 9)), date: s.date, odo: +s.odo || 0, type: SERVICE_TYPES[s.type] ? s.type : 'other', cost: +s.cost || 0, intervalKm: s.intervalKm == null || s.intervalKm === '' ? null : +s.intervalKm, intervalMonths: s.intervalMonths == null || s.intervalMonths === '' ? null : +s.intervalMonths, shop: String(s.shop || '').slice(0, 60), note: String(s.note || '').slice(0, 200) }); });
      (c.docs || []).forEach((d) => { car.docs.push({ id: String(d.id || Math.random().toString(36).slice(2, 9)), type: String(d.type || 'license').slice(0, 20), name: String(d.name || '').slice(0, 60), number: String(d.number || '').slice(0, 40), expiry: parseDate(d.expiry) ? d.expiry : '', cost: +d.cost || 0, note: String(d.note || '').slice(0, 200) }); });
      st.cars.push(car);
    });
    if (!st.cars.find((c) => c.id === st.active)) st.active = st.cars[0] ? st.cars[0].id : null;
    return st;
  }

  const api = { parseDate, iso, addMonths, daysBetween, num, consumption, fuelCostPerKm, currentOdo, expiryStatus, serviceDue, monthlySpend, totals, validateFuel, validateService, toCSV, csvEscape, sanitizeState, SERVICE_TYPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
