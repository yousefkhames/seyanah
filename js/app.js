(function () {
  'use strict';
  const C = window.Core, D = window.I18N;
  const KEY = 'seyanah.v1';
  const $ = (s) => document.querySelector(s);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const q = new URLSearchParams(location.search);
  const todayISO = () => (/^\d{4}-\d{2}-\d{2}$/.test(q.get('today') || '') ? q.get('today') : (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })());

  let S = load();
  let tab = 'home';
  let warnDays = 30;

  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return C.sanitizeState(JSON.parse(raw)); } catch (e) { /* ignore */ }
    return { v: 1, lang: (navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'ar', active: null, cars: [] };
  }
  function save() { try { localStorage.setItem(KEY + '.warn', String(warnDays)); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage full or blocked'); } }
  try { const w = parseInt(localStorage.getItem(KEY + '.warn'), 10); if (w > 0 && w <= 365) warnDays = w; } catch (e) { /* ignore */ }

  const t = (k, p) => { let s = (D[S.lang] && D[S.lang][k]) || D.en[k] || k; if (p) Object.keys(p).forEach((x) => (s = s.replace('{' + x + '}', p[x]))); return s; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 0) => (n == null || !isFinite(n) ? '-' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const money = (n) => fmt(n, 0) + ' ' + t('currency');
  const fdate = (s) => { const d = C.parseDate(s); if (!d) return '-'; return d.toLocaleDateString(S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const car = () => S.cars.find((c) => c.id === S.active) || null;

  const IC = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 8h4"/>',
    service: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    papers: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M10 12h6M10 16h6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2L10 21h4l.6-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="0.6"/><circle cx="16.5" cy="16" r="0.6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-2 5.5-2 6 0M14 10h4M14 14h4"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
  };
  const svg = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>';

  /* ---------- helpers ---------- */
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1800); }
  function applyLang() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = S.lang === 'ar' ? 'صيانة | Seyanah' : 'Seyanah | صيانة';
    $('#brandName').textContent = t('appName'); $('#langBtn').textContent = t('lang');
  }
  function docIcon(type) { return type === 'insurance' ? 'shield' : type === 'driver' ? 'id' : type === 'license' ? 'car' : 'papers'; }
  const svcLabel = (k) => t('s_' + k);
  const docLabel = (d) => d.name || t('d_' + d.type);

  /* ---------- alerts ---------- */
  function alertsFor(c) {
    const today = todayISO(), out = [];
    (c.docs || []).forEach((d) => {
      if (!d.expiry) return;
      const st = C.expiryStatus(d.expiry, today, warnDays);
      if (st.state === 'soon' || st.state === 'expired') out.push({ kind: 'doc', state: st.state, title: docLabel(d), days: st.days, icon: docIcon(d.type), sort: st.days });
    });
    C.serviceDue(c, today, { warnDays }).forEach((s) => {
      if (s.state === 'ok') return;
      out.push({ kind: 'svc', state: s.state === 'overdue' ? 'overdue' : 'soon', title: svcLabel(s.type), days: s.daysLeft, kmLeft: s.kmLeft, icon: 'service', sort: Math.min(s.daysLeft == null ? 1e6 : s.daysLeft, s.kmLeft == null ? 1e6 : s.kmLeft / 30) });
    });
    out.sort((a, b) => a.sort - b.sort);
    return out;
  }
  function when(a) {
    const parts = [];
    if (a.days != null) parts.push(a.days < 0 ? t('daysAgo', { n: -a.days }) : a.days === 0 ? t('today') : t('daysLeft', { n: a.days }));
    if (a.kmLeft != null) parts.push(a.kmLeft < 0 ? t('kmOver', { n: fmt(-a.kmLeft) }) : t('kmLeft', { n: fmt(a.kmLeft) }));
    return parts.join(' · ');
  }
  const stateLabel = (s) => t(s === 'overdue' ? 'overdue' : s);

  /* ---------- charts ---------- */
  function gauge(v) {
    const lo = 4, hi = 16, r = 52, cx = 70, cy = 70;
    const frac = v == null ? 0 : Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    const pt = (f) => { const a = Math.PI * (1 - f); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    const [x0, y0] = pt(0), [x1, y1] = pt(1), [xv, yv] = pt(frac);
    const track = `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
    const val = frac > 0 ? `<path d="M${x0} ${y0} A${r} ${r} 0 0 1 ${xv.toFixed(2)} ${yv.toFixed(2)}" fill="none" stroke="url(#gg)" stroke-width="11" stroke-linecap="round"/>` : '';
    let ticks = '';
    for (let i = 0; i <= 6; i++) { const f = i / 6, a = Math.PI * (1 - f), r1 = r + 10, r2 = r + 14; ticks += `<line x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy - r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy - r2 * Math.sin(a)).toFixed(1)}" stroke="#3a414d" stroke-width="1.5"/>`; }
    return `<svg class="gauge" viewBox="0 0 140 90" role="img" aria-label="${esc(t('avgCons'))}"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#4fd1a1"/><stop offset=".55" stop-color="#ffb020"/><stop offset="1" stop-color="#ff6b5e"/></linearGradient></defs>${ticks}<path d="${track}" fill="none" stroke="#262b34" stroke-width="11" stroke-linecap="round"/>${val}<text class="v" x="70" y="66" text-anchor="middle">${v == null ? '--' : fmt(v, 1)}</text><text class="u" x="70" y="80" text-anchor="middle">${esc(t('l100'))}</text></svg>`;
  }
  function lineChart(segs) {
    if (segs.length < 2) return '';
    const W = 320, H = 120, p = 22;
    const vals = segs.map((s) => s.l100), mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1;
    const pts = segs.map((s, i) => [p + (W - 2 * p) * (i / (segs.length - 1)), H - p - (H - 2 * p) * ((s.l100 - mn) / span)]);
    const d = pts.map((x, i) => (i ? 'L' : 'M') + x[0].toFixed(1) + ' ' + x[1].toFixed(1)).join(' ');
    const dots = pts.map((x, i) => `<circle cx="${x[0].toFixed(1)}" cy="${x[1].toFixed(1)}" r="3.2" fill="#ffb020"/><text x="${x[0].toFixed(1)}" y="${(x[1] - 8).toFixed(1)}" text-anchor="middle">${fmt(segs[i].l100, 1)}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('l100'))}"><path d="${d}" fill="none" stroke="#ffb020" stroke-width="2" stroke-linejoin="round"/>${dots}</svg>`;
  }
  function spendChart(rows) {
    const W = 320, H = 130, p = 20, bw = 26;
    const mx = Math.max(1, ...rows.map((r) => r.fuel + r.service));
    const step = (W - 2 * p) / rows.length;
    let g = '';
    rows.forEach((r, i) => {
      const x = p + step * i + (step - bw) / 2, hf = (H - 2 * p) * (r.fuel / mx), hs = (H - 2 * p) * (r.service / mx);
      g += `<rect x="${x.toFixed(1)}" y="${(H - p - hf).toFixed(1)}" width="${bw}" height="${hf.toFixed(1)}" rx="4" fill="#ffb020"/>`;
      g += `<rect x="${x.toFixed(1)}" y="${(H - p - hf - hs).toFixed(1)}" width="${bw}" height="${hs.toFixed(1)}" rx="4" fill="#5b8def"/>`;
      g += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${r.key.slice(5)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('thisMonth'))}">${g}</svg><div class="legend"><span><i style="background:#ffb020"></i>${t('spendFuel')}</span><span><i style="background:#5b8def"></i>${t('spendService')}</span></div>`;
  }

  /* ---------- views ---------- */
  function renderTabs() {
    const c = car();
    const n = c ? alertsFor(c).filter((a) => a.state !== 'soon' || true).length : 0;
    const items = [['home', 'home'], ['fuel', 'fuel'], ['service', 'service'], ['papers', 'papers'], ['settings', 'settings']];
    $('#tabs').innerHTML = items.map(([k, ic]) => `<button class="tab" data-act="tab" data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${svg(ic)}<span>${t(k)}</span>${k === 'home' && n ? `<span class="badge" data-testid="badge">${n}</span>` : ''}</button>`).join('');
    const sel = $('#carSwitch');
    sel.innerHTML = S.cars.map((x) => `<option value="${esc(x.id)}" ${x.id === S.active ? 'selected' : ''}>${esc(x.name || t('carName'))}</option>`).join('');
    sel.style.display = S.cars.length ? '' : 'none';
    sel.setAttribute('aria-label', t('pickSwitch'));
  }

  function welcome() {
    return `<div class="welcome"><img src="assets/logo.svg" alt=""><h1>${t('welcomeTitle')}</h1><p>${t('welcomeText')}</p><div class="bar" style="justify-content:center"><button class="btn" data-act="add-car">${t('addCar')}</button><button class="btn ghost" data-act="demo">${t('loadDemo')}</button></div><p class="note">${t('offlineNote')}</p></div>`;
  }

  function viewHome(c) {
    const cons = C.consumption(c.fuels), cpk = C.fuelCostPerKm(c.fuels), tot = C.totals(c), odo = C.currentOdo(c);
    const al = alertsFor(c);
    const due = C.serviceDue(c, todayISO(), { warnDays });
    let h = `<div class="card hero">${gauge(cons.avgL100)}<div class="hero-t"><small>${t('avgCons')}</small>${cons.avgL100 == null ? `<small>${t('noCons')}</small>` : `<div class="big" data-testid="avg">${fmt(cons.avgL100, 2)}</div><small>${t('l100')} · ${fmt(cons.avgKmPerL, 1)} ${t('kmL')}</small>`}</div></div>`;
    h += `<div class="stats"><div class="stat"><small>${t('odoNow')}</small><b>${fmt(odo)} ${t('km')}</b></div><div class="stat"><small>${t('costKm')}</small><b>${cpk == null ? '-' : fmt(cpk, 2) + ' ' + t('currency')}</b></div><div class="stat"><small>${t('lifetime')}</small><b>${money(tot.all)}</b></div><div class="stat"><small>${t('perKmAll')}</small><b>${tot.all && odo - c.odo0 > 0 && c.fuels.length > 1 ? fmt(tot.all / (odo - c.odo0), 2) + ' ' + t('currency') : '-'}</b></div></div>`;
    h += `<div class="sec-h"><h2>${t('alerts')}</h2></div>`;
    h += al.length ? al.map((a) => `<div class="row alert ${a.state}"><div class="ic">${svg(a.icon)}</div><div class="m"><b>${esc(a.title)}</b><small>${esc(when(a))}</small></div><span class="pill ${a.state}">${stateLabel(a.state)}</span></div>`).join('') : `<div class="row alert ok"><div class="ic">${svg('check')}</div><div class="m"><b>${t('allGood')}</b></div></div>`;
    h += `<div class="bar"><button class="btn" data-act="add-fuel">${svg('fuel').replace('<svg', '<svg width="20" height="20" style="stroke:#1a1405;fill:none;stroke-width:2"')} ${t('addFuel')}</button><button class="btn ghost" data-act="add-service">${t('addService')}</button></div>`;
    h += `<h2>${t('dueTitle')}</h2>` + (due.length ? due.slice(0, 4).map(dueRow).join('') : `<div class="empty">${t('noDue')}</div>`);
    const months = C.monthlySpend(c, 6, todayISO());
    if (months.some((m) => m.fuel + m.service > 0)) h += `<h2>${t('thisMonth')}</h2><div class="card">${spendChart(months)}</div>`;
    return h;
  }
  function dueRow(s) {
    const bits = [];
    if (s.nextOdo != null) bits.push(fmt(s.nextOdo) + ' ' + t('km'));
    if (s.nextDate) bits.push(fdate(s.nextDate));
    return `<div class="row"><div class="ic">${svg('service')}</div><div class="m"><b>${esc(svcLabel(s.type))}</b><small>${t('nextAt')}: ${esc(bits.join(' · '))}</small></div><div class="e"><span class="pill ${s.state === 'overdue' ? 'overdue' : s.state}">${stateLabel(s.state)}</span><small>${esc(when({ days: s.daysLeft, kmLeft: s.kmLeft }))}</small></div></div>`;
  }

  function viewFuel(c) {
    const cons = C.consumption(c.fuels);
    const segBy = {}; cons.segments.forEach((s) => (segBy[s.id] = s));
    let h = `<div class="bar"><button class="btn block" data-act="add-fuel">${t('addFuel')}</button></div>`;
    if (cons.segments.length) {
      h += `<div class="stats"><div class="stat"><small>${t('last')}</small><b>${fmt(cons.last.l100, 1)}</b></div><div class="stat"><small>${t('avgCons')}</small><b>${fmt(cons.avgL100, 2)}</b></div><div class="stat"><small>${t('best')}</small><b style="color:var(--ok)">${fmt(cons.best.l100, 1)}</b></div><div class="stat"><small>${t('worst')}</small><b style="color:var(--bad)">${fmt(cons.worst.l100, 1)}</b></div></div>`;
      if (cons.segments.length > 1) h += `<h2>${t('l100')}</h2><div class="card">${lineChart(cons.segments.slice(-10))}</div>`;
    } else h += `<div class="note" style="margin:10px 2px">${t('noCons')}</div>`;
    h += `<h2>${t('history')}</h2>`;
    const list = c.fuels.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.odo - a.odo));
    h += list.length ? list.map((f) => { const sg = segBy[f.id]; return `<div class="row" data-testid="fuel-row"><div class="ic">${svg('fuel')}</div><div class="m"><b>${fmt(f.liters, 1)} ${t('liters')} · ${money(f.total)}</b><small>${fdate(f.date)} · ${fmt(f.odo)} ${t('km')} · ${fmt(f.total / f.liters, 2)}/L${f.full ? '' : ' · ' + (S.lang === 'ar' ? 'جزئية' : 'partial')}</small></div><div class="e">${sg ? `<span class="tag">${fmt(sg.l100, 1)}</span>` : ''}<div style="margin-top:4px"><button class="btn ghost sm" data-act="edit-fuel" data-id="${esc(f.id)}">${t('edit')}</button></div></div></div>`; }).join('') : `<div class="empty">${t('empty')}</div>`;
    return h;
  }

  function viewService(c) {
    const due = C.serviceDue(c, todayISO(), { warnDays });
    let h = `<div class="bar"><button class="btn block" data-act="add-service">${t('addService')}</button></div>`;
    h += `<h2>${t('dueTitle')}</h2>` + (due.length ? due.map(dueRow).join('') : `<div class="empty">${t('noDue')}</div>`);
    h += `<h2>${t('history')}</h2>`;
    const list = c.services.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.odo - a.odo));
    h += list.length ? list.map((s) => `<div class="row" data-testid="svc-row"><div class="ic">${svg('service')}</div><div class="m"><b>${esc(svcLabel(s.type))}${s.shop ? ' · ' + esc(s.shop) : ''}</b><small>${fdate(s.date)} · ${fmt(s.odo)} ${t('km')}${s.note ? ' · ' + esc(s.note) : ''}</small></div><div class="e">${s.cost ? money(s.cost) : ''}<div style="margin-top:4px"><button class="btn ghost sm" data-act="edit-service" data-id="${esc(s.id)}">${t('edit')}</button></div></div></div>`).join('') : `<div class="empty">${t('empty')}</div>`;
    return h;
  }

  function viewPapers(c) {
    let h = `<div class="bar"><button class="btn block" data-act="add-doc">${t('addDoc')}</button></div>`;
    const docs = c.docs.slice().sort((a, b) => (a.expiry || '9999') < (b.expiry || '9999') ? -1 : 1);
    h += docs.length ? docs.map((d) => {
      const st = C.expiryStatus(d.expiry, todayISO(), warnDays);
      const pct = st.days == null ? 0 : st.state === 'expired' ? 100 : Math.max(4, Math.min(100, 100 - (st.days / 365) * 100));
      return `<div class="row" style="flex-wrap:wrap" data-testid="doc-row"><div class="ic">${svg(docIcon(d.type))}</div><div class="m"><b>${esc(docLabel(d))}</b><small>${d.number ? esc(d.number) + ' · ' : ''}${d.expiry ? fdate(d.expiry) : t('none')}</small></div><div class="e"><span class="pill ${st.state}">${stateLabel(st.state)}</span><small>${st.days == null ? '' : st.days < 0 ? t('daysAgo', { n: -st.days }) : st.days === 0 ? t('today') : t('daysLeft', { n: st.days })}</small></div><div style="width:100%"><div class="meter ${st.state}"><i style="width:${pct}%"></i></div></div><div style="width:100%;text-align:end"><button class="btn ghost sm" data-act="edit-doc" data-id="${esc(d.id)}">${t('edit')}</button></div></div>`;
    }).join('') : `<div class="empty">${t('empty')}</div>`;
    return h;
  }

  function viewSettings() {
    let h = `<div class="sec-h"><h2>${t('cars')}</h2></div>`;
    h += S.cars.map((c) => `<div class="row"><div class="ic">${svg('car')}</div><div class="m"><b>${esc(c.name)}</b><small>${esc(c.plate)} ${c.id === S.active ? '· ' + t('active') : ''}</small></div><div class="e"><button class="btn ghost sm" data-act="edit-car" data-id="${esc(c.id)}">${t('edit')}</button></div></div>`).join('');
    h += `<div class="bar"><button class="btn ghost" data-act="add-car">${t('addCar')}</button></div>`;
    h += `<h2>${t('warnWindow')}</h2><div class="card fld"><input id="warn" type="number" min="1" max="365" value="${warnDays}" aria-label="${t('warnWindow')}"></div>`;
    h += `<h2>${t('settings')}</h2><div class="bar"><button class="btn ghost" data-act="export">${t('exportJson')}</button><button class="btn ghost" data-act="csv">${t('exportCsv')}</button><label class="btn ghost" for="imp" style="cursor:pointer">${t('importJson')}</label><input id="imp" type="file" accept="application/json,.json" hidden></div>`;
    h += `<div class="bar"><button class="btn ghost" data-act="demo">${t('loadDemo')}</button><button class="btn danger" data-act="clear">${t('clearAll')}</button></div><p class="note">${t('offlineNote')}</p>`;
    return h;
  }

  function render() {
    applyLang(); renderTabs();
    const v = $('#view'); const c = car();
    if (!c && tab !== 'settings') { v.innerHTML = welcome(); return; }
    v.innerHTML = tab === 'home' ? viewHome(c) : tab === 'fuel' ? viewFuel(c) : tab === 'service' ? viewService(c) : tab === 'papers' ? viewPapers(c) : viewSettings();
    const imp = $('#imp'); if (imp) imp.addEventListener('change', onImport);
    const w = $('#warn'); if (w) w.addEventListener('change', () => { const n = parseInt(w.value, 10); if (n > 0 && n <= 365) { warnDays = n; save(); render(); } });
  }

  /* ---------- forms ---------- */
  function openForm(title, fields, init, onSave, onDelete) {
    const dlg = $('#dlg'), f = $('#dlgForm');
    const fh = fields.map((x) => {
      const val = init[x.k] == null ? '' : init[x.k];
      if (x.type === 'check') return `<div class="fld"><label class="chk"><input type="checkbox" name="${x.k}" ${init[x.k] ? 'checked' : ''}><span>${x.label}${x.hint ? `<div class="hint">${x.hint}</div>` : ''}</span></label></div>`;
      if (x.type === 'select') return `<div class="fld"><label for="f_${x.k}">${x.label}</label><select id="f_${x.k}" name="${x.k}">${x.opts.map((o) => `<option value="${esc(o[0])}" ${String(o[0]) === String(val) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`;
      if (x.type === 'textarea') return `<div class="fld"><label for="f_${x.k}">${x.label}</label><textarea id="f_${x.k}" name="${x.k}" rows="2" maxlength="200">${esc(val)}</textarea></div>`;
      return `<div class="fld"><label for="f_${x.k}">${x.label}</label><input id="f_${x.k}" name="${x.k}" type="${x.type || 'text'}" ${x.type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} value="${esc(val)}" ${x.ph ? `placeholder="${esc(x.ph)}"` : ''} autocomplete="off"></div>`;
    });
    // pair short fields
    f.innerHTML = `<h3>${esc(title)}</h3>${fh.join('')}<div class="err" id="ferr" role="alert"></div><div class="acts">${onDelete ? `<button type="button" class="btn danger" id="fdel" style="margin-inline-end:auto">${t('del')}</button>` : ''}<button type="button" class="btn ghost" id="fcancel">${t('cancel')}</button><button type="submit" class="btn" id="fsave">${t('save')}</button></div>`;
    const read = () => { const o = {}; fields.forEach((x) => { const el = f.elements[x.k]; o[x.k] = x.type === 'check' ? el.checked : el.value.trim(); }); return o; };
    f.onsubmit = (e) => { e.preventDefault(); const err = onSave(read()); if (err) { $('#ferr').textContent = t(err); return; } dlg.close(); render(); toast(t('saved')); };
    $('#fcancel').onclick = () => dlg.close();
    if (onDelete) { const b = $('#fdel'); b.onclick = () => { if (b.dataset.sure) { onDelete(); dlg.close(); render(); toast(t('deleted')); } else { b.dataset.sure = '1'; b.textContent = t('confirmDel'); } }; }
    dlg.showModal();
    const first = f.querySelector('input,select'); if (first) first.focus();
  }

  const lastOf = (c, k) => { const a = c[k].slice().sort((x, y) => (x.date < y.date ? 1 : -1)); return a[0]; };

  function fuelForm(id) {
    const c = car(), cur = id ? c.fuels.find((x) => x.id === id) : null;
    const lf = lastOf(c, 'fuels');
    const init = cur ? { date: cur.date, odo: cur.odo, liters: cur.liters, total: cur.total, full: cur.full, grade: cur.grade, note: cur.note } : { date: todayISO(), odo: '', liters: '', total: '', full: true, grade: c.fuel, note: '' };
    openForm(t('addFuel'), [
      { k: 'date', type: 'date', label: t('date') }, { k: 'odo', type: 'number', label: t('odo') + ' (' + t('km') + ')', ph: C.currentOdo(c) ? String(C.currentOdo(c)) : '' },
      { k: 'liters', type: 'number', label: t('liters') }, { k: 'total', type: 'number', label: t('total') + ' (' + t('currency') + ')' },
      { k: 'full', type: 'check', label: t('fullTank'), hint: t('fullHint') }, { k: 'grade', label: t('grade') }, { k: 'note', type: 'textarea', label: t('note') },
    ], init, (v) => {
      const rec = { id: cur ? cur.id : uid(), date: v.date, odo: C.num(v.odo), liters: C.num(v.liters), total: C.num(v.total), full: v.full, grade: v.grade, note: v.note };
      const err = C.validateFuel(rec, c, todayISO()); if (err) return err;
      if (cur) Object.assign(cur, rec); else c.fuels.push(rec);
      save(); return null;
    }, cur ? () => { c.fuels = c.fuels.filter((x) => x.id !== cur.id); save(); } : null);
    void lf;
  }
  function svcForm(id) {
    const c = car(), cur = id ? c.services.find((x) => x.id === id) : null;
    const init = cur ? { date: cur.date, odo: cur.odo, type: cur.type, cost: cur.cost, intervalKm: cur.intervalKm, intervalMonths: cur.intervalMonths, shop: cur.shop, note: cur.note } : { date: todayISO(), odo: C.currentOdo(c) || '', type: 'oil', cost: '', intervalKm: '', intervalMonths: '', shop: '', note: '' };
    openForm(t('addService'), [
      { k: 'type', type: 'select', label: t('type'), opts: Object.keys(C.SERVICE_TYPES).map((k) => [k, svcLabel(k)]) },
      { k: 'date', type: 'date', label: t('date') }, { k: 'odo', type: 'number', label: t('odo') + ' (' + t('km') + ')' },
      { k: 'cost', type: 'number', label: t('cost') + ' (' + t('currency') + ')' }, { k: 'shop', label: t('shop') },
      { k: 'intervalKm', type: 'number', label: t('intervalKm') }, { k: 'intervalMonths', type: 'number', label: t('intervalMonths') }, { k: 'note', type: 'textarea', label: t('note') },
    ], init, (v) => {
      const rec = { id: cur ? cur.id : uid(), date: v.date, odo: C.num(v.odo), type: v.type, cost: v.cost === '' ? 0 : C.num(v.cost), intervalKm: v.intervalKm === '' ? null : C.num(v.intervalKm), intervalMonths: v.intervalMonths === '' ? null : C.num(v.intervalMonths), shop: v.shop, note: v.note };
      const err = C.validateService(rec, todayISO()); if (err) return err;
      if (cur) Object.assign(cur, rec); else c.services.push(rec);
      save(); return null;
    }, cur ? () => { c.services = c.services.filter((x) => x.id !== cur.id); save(); } : null);
  }
  function docForm(id) {
    const c = car(), cur = id ? c.docs.find((x) => x.id === id) : null;
    const init = cur ? Object.assign({}, cur) : { type: 'insurance', name: '', number: '', expiry: '', cost: '', note: '' };
    openForm(t('addDoc'), [
      { k: 'type', type: 'select', label: t('type'), opts: ['license', 'driver', 'insurance', 'inspection', 'other'].map((k) => [k, t('d_' + k)]) },
      { k: 'name', label: t('docName') }, { k: 'number', label: t('docNumber') }, { k: 'expiry', type: 'date', label: t('expiry') }, { k: 'cost', type: 'number', label: t('cost') + ' (' + t('currency') + ')' },
    ], init, (v) => {
      if (!C.parseDate(v.expiry)) return 'errDate';
      const rec = { id: cur ? cur.id : uid(), type: v.type, name: v.name, number: v.number, expiry: v.expiry, cost: v.cost === '' ? 0 : C.num(v.cost), note: '' };
      if (cur) Object.assign(cur, rec); else c.docs.push(rec);
      save(); return null;
    }, cur ? () => { c.docs = c.docs.filter((x) => x.id !== cur.id); save(); } : null);
  }
  function carForm(id) {
    const cur = id ? S.cars.find((x) => x.id === id) : null;
    const init = cur ? { name: cur.name, plate: cur.plate, fuel: cur.fuel, odo0: cur.odo0 } : { name: '', plate: '', fuel: '92', odo0: '' };
    openForm(cur ? t('edit') : t('addCar'), [
      { k: 'name', label: t('carName'), ph: t('carNamePh') }, { k: 'plate', label: t('plate') }, { k: 'fuel', label: t('fuelType') }, { k: 'odo0', type: 'number', label: t('startOdo') },
    ], init, (v) => {
      if (!v.name) return 'errName';
      const o = v.odo0 === '' ? 0 : C.num(v.odo0); if (!(o >= 0)) return 'errOdo';
      if (cur) Object.assign(cur, { name: v.name, plate: v.plate, fuel: v.fuel || '92', odo0: o });
      else { const n = { id: uid(), name: v.name, plate: v.plate, fuel: v.fuel || '92', odo0: o, fuels: [], services: [], docs: [] }; S.cars.push(n); S.active = n.id; tab = 'home'; }
      save(); return null;
    }, cur ? () => { S.cars = S.cars.filter((x) => x.id !== cur.id); if (S.active === cur.id) S.active = S.cars[0] ? S.cars[0].id : null; save(); } : null);
  }

  /* ---------- data ops ---------- */
  function demo() {
    const today = todayISO(), id = 'demo' + uid();
    const ago = (d) => { const x = C.parseDate(today); x.setUTCDate(x.getUTCDate() - d); return C.iso(x); };
    const fuels = [], seeds = [[150, 38.2, 1.0], [120, 36.0, 1.0], [95, 35.1, 1.0], [70, 40.5, 1.0], [45, 33.8, 1.0], [20, 37.0, 1.0], [5, 31.4, 1.0]];
    let odo = 84200; const kms = [0, 520, 480, 560, 470, 510, 490];
    seeds.forEach((s, i) => { odo += kms[i]; fuels.push({ id: uid(), date: ago(s[0]), odo, liters: s[1], total: Math.round(s[1] * 13.75), full: true, grade: '92', note: '' }); });
    const c = { id, name: S.lang === 'ar' ? 'لانسر 2014 (تجريبي)' : 'Lancer 2014 (demo)', plate: 'أ ب ج 1234', fuel: '92', odo0: 84000, fuels,
      services: [
        { id: uid(), date: ago(200), odo: 79800, type: 'oil', cost: 650, intervalKm: null, intervalMonths: null, shop: '', note: '' },
        { id: uid(), date: ago(60), odo: 83500, type: 'oil', cost: 700, intervalKm: 5000, intervalMonths: 6, shop: 'ورشة الأمل', note: '' },
        { id: uid(), date: ago(400), odo: 70000, type: 'brakes', cost: 1500, intervalKm: null, intervalMonths: null, shop: '', note: '' },
        { id: uid(), date: ago(300), odo: 75000, type: 'battery', cost: 2200, intervalKm: null, intervalMonths: null, shop: '', note: '' }],
      docs: [{ id: uid(), type: 'insurance', name: '', number: 'INS-48213', expiry: C.iso(new Date(C.parseDate(today).getTime() + 12 * 864e5)), cost: 3200, note: '' },
        { id: uid(), type: 'license', name: '', number: '', expiry: C.addMonths(today, 9), cost: 1100, note: '' },
        { id: uid(), type: 'driver', name: '', number: '', expiry: C.iso(new Date(C.parseDate(today).getTime() - 5 * 864e5)), cost: 0, note: '' }] };
    S.cars.push(c); S.active = id; tab = 'home'; save(); render();
  }
  function download(name, text, mime) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function onImport(e) {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => { try { const n = C.sanitizeState(JSON.parse(r.result)); n.lang = S.lang; S = n; save(); render(); toast(t('importOk')); } catch (x) { toast(t('importBad')); } };
    r.readAsText(file);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'tab') { tab = b.dataset.tab; render(); window.scrollTo(0, 0); }
    else if (a === 'add-car') carForm();
    else if (a === 'edit-car') carForm(id);
    else if (a === 'add-fuel') fuelForm(); else if (a === 'edit-fuel') fuelForm(id);
    else if (a === 'add-service') svcForm(); else if (a === 'edit-service') svcForm(id);
    else if (a === 'add-doc') docForm(); else if (a === 'edit-doc') docForm(id);
    else if (a === 'demo') demo();
    else if (a === 'export') download('seyanah-backup.json', JSON.stringify(S, null, 2), 'application/json');
    else if (a === 'csv') { const c = car(); if (c) download('seyanah-' + (c.plate || 'car').replace(/\W+/g, '_') + '.csv', C.toCSV(c), 'text/csv'); }
    else if (a === 'clear') { if (confirm(t('confirmClear'))) { S.cars = []; S.active = null; tab = 'home'; save(); render(); } }
  });
  $('#carSwitch').addEventListener('change', (e) => { S.active = e.target.value; save(); render(); });
  $('#langBtn').addEventListener('click', () => { S.lang = S.lang === 'ar' ? 'en' : 'ar'; save(); render(); });
  window.__seyanah = { state: () => S };
  render();
})();
