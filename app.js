(function () {
  'use strict';
  var STORE = 'visits_v1';
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var GOAL_FREQ = 90;   // frequency (share of doctors who finished all their visits) turns green at 90% or above
  var GOAL_COV = 95;    // coverage (share of doctors seen at least once) turns green at 95% or above
  var state = { doctors: [], visits: [], month: '', tab: 'home', dQuery: '', dFilter: 'all', lQuery: '', started: 0, closedDays: {}, repName: '' };

  function $(s, r) { return (r || document).querySelector(s); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function monthLabel(m) { var p = m.split('-'); return MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0]; }
  function specLabel(s) { return s === 'gyn' ? 'Gyna' : 'Derma'; }
  function specFromRaw(s) { var t = String(s || '').toLowerCase(); if (t.indexOf('gyn') >= 0 || t.indexOf('نس') >= 0) return 'gyn'; return 'derm'; }

  // colour rules: light yellow is the accent; green is a status colour only, at each metric's own threshold
  function mcolor(p, goal) { return p >= (goal || GOAL_FREQ) ? 'var(--good)' : 'var(--brand)'; }
  function barFill(p, goal) { var w = Math.min(100, Math.max(0, p)); return 'width:' + w + '%;' + (p >= (goal || GOAL_FREQ) ? 'background:var(--good)' : ''); }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ v: 1, doctors: state.doctors, visits: state.visits, started: state.started ? 1 : 0, repName: state.repName || '' })); }
    catch (e) { toast('Could not save on this device'); }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return false;
      var o = JSON.parse(raw);
      state.started = o.started ? 1 : 0;
      state.repName = o.repName || '';
      state.doctors = (o.doctors || []).map(function (d) {
        return { id: d.id || uid(), name: d.name || '', speciality: d.speciality === 'gyn' ? 'gyn' : 'derm', target: Math.max(0, parseInt(d.target, 10) || 0) };
      });
      state.visits = (o.visits || []).map(function (v) {
        return { id: v.id || uid(), doctorId: v.doctorId, date: v.date || iso(new Date()), seed: v.seed ? 1 : 0 };
      }).filter(function (v) { return v.doctorId; });
      return true;
    } catch (e) { return false; }
  }

  function monthVisits(m) { return state.visits.filter(function (v) { return String(v.date).slice(0, 7) === m; }); }
  function doneMap(m) { var map = {}; monthVisits(m).forEach(function (v) { map[v.doctorId] = (map[v.doctorId] || 0) + 1; }); return map; }
  function stats(m) {
    var map = doneMap(m), t = { target: 0, done: 0, doctors: state.doctors.length, visited: 0, completed: 0, gyn: { target: 0, done: 0, docs: 0, visited: 0, completed: 0 }, derm: { target: 0, done: 0, docs: 0, visited: 0, completed: 0 } };
    state.doctors.forEach(function (d) {
      var g = d.speciality === 'gyn' ? t.gyn : t.derm, done = map[d.id] || 0;
      t.target += d.target; t.done += done; g.target += d.target; g.done += done; g.docs++;
      if (done > 0) { t.visited++; g.visited++; }
      if (d.target > 0 && done >= d.target) { t.completed++; g.completed++; }
    });
    t.remaining = Math.max(0, t.target - t.done);
    t.pct = t.target ? Math.round(t.done / t.target * 100) : 0;
    t.cov = t.doctors ? Math.round(t.visited / t.doctors * 100) : 0;
    t.freq = t.doctors ? Math.round(t.completed / t.doctors * 100) : 0;
    return t;
  }
  function pctOf(done, target) { return target > 0 ? Math.min(100, Math.round(done / target * 100)) : 0; }
  function fmtDate(d) { var p = String(d).split('-'); return p.length === 3 ? p[2] + ' ' + MONTHS_SHORT[parseInt(p[1], 10) - 1] : d; }

  var toastTimer = null;
  function toast(msg, actionLabel, actionFn) {
    var box = $('#toast'), txt = $('#toastText'), btn = $('#toastAction');
    txt.textContent = msg;
    if (actionLabel) {
      btn.hidden = false; btn.textContent = actionLabel;
      btn.onclick = function () { btn.hidden = true; box.hidden = true; if (actionFn) actionFn(); };
    } else { btn.hidden = true; btn.onclick = null; }
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; btn.hidden = true; }, 4200);
  }
  function openSheet(html) { $('#sheet').innerHTML = html; $('#sheetWrap').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; }

  function mini(label, g) {
    var cov = g.docs ? Math.round(g.visited / g.docs * 100) : 0;
    return '<div class="mini"><div class="t">' + label + '</div><div class="v">' + g.visited + ' <span style="font-size:14px;color:var(--muted)">/ ' + g.docs + '</span></div>' +
      '<div class="bar"><i style="' + barFill(cov, GOAL_COV) + '"></i></div>' +
      '<div class="s" style="margin-top:7px"><b style="color:' + mcolor(cov, GOAL_COV) + '">' + cov + '%</b> coverage</div></div>';
  }
  var FREQ_HINT = 'Share of doctors who have had every visit their target asks for.';
  function freqCard(s) {
    return '<div class="card"><div class="ring">' + ring(s.freq, GOAL_FREQ) + '<div><div class="bigNum" style="font-size:36px;color:' + mcolor(s.freq, GOAL_FREQ) + '">' + s.freq + '%</div>' +
      '<div class="bigLbl">' + s.completed + ' of ' + s.doctors + ' doctors done</div></div></div>' +
      '<div class="statRow"><span>Doctors at their target</span><b style="color:' + mcolor(s.freq, GOAL_FREQ) + '">' + s.completed + '</b></div>' +
      '<div class="statRow"><span>Doctors still short</span><b>' + (s.doctors - s.completed) + '</b></div></div>';
  }
  function viewHome() {
    var s = stats(state.month);
    var byId = {}; state.doctors.forEach(function (d) { byId[d.id] = d; });
    var recent = monthVisits(state.month).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 5);
    var html = '';
    html += '<div class="sectionTitle"><i></i>Coverage</div>';
    html += '<div class="card"><div class="ring">' + ring(s.cov, GOAL_COV) + '<div><div class="bigNum" style="font-size:36px;color:' + mcolor(s.cov, GOAL_COV) + '">' + s.cov + '%</div>' +
      '<div class="bigLbl">' + s.visited + ' of ' + s.doctors + ' doctors visited</div></div></div>' +
      '<div class="legend"><span><i style="background:var(--brand)"></i>Visited</span><span><i style="background:var(--bad)"></i>Not visited (' + (s.doctors - s.visited) + ')</span></div></div>';
    html += '<div class="sectionTitle alt"><i></i>Frequency</div>';
    html += '<div class="hint" style="margin:-2px 2px 8px">' + FREQ_HINT + '</div>';
    html += freqCard(s);
    html += '<div class="sectionTitle"><i></i>Your list</div>';
    html += '<div class="card"><div class="big"><span class="bigNum" style="font-size:36px">' + s.doctors + '</span><span class="bigOf">doctors</span></div>' +
      '<div class="statRow"><span>Gyna</span><b>' + s.gyn.docs + '</b></div>' +
      '<div class="statRow"><span>Derma</span><b>' + s.derm.docs + '</b></div></div>';
    html += '<div class="sectionTitle alt"><i></i>By speciality</div>';
    html += '<div class="grid2">' + mini('Gyna', s.gyn) + mini('Derma', s.derm) + '</div>';
    html += '<div class="card"><h2>Recent visits<button class="seeAll" data-act="openDays" type="button">See all days ›</button></h2>';
    if (!recent.length) html += '<div class="empty">No visits logged this month</div>';
    else recent.forEach(function (v) {
      var d = byId[v.doctorId]; if (!d) return;
      html += '<div class="row st-ok"><div class="grow"><div class="nm" dir="auto">' + esc(d.name) + '</div><div class="sub">' + esc(fmtDate(v.date)) + (v.seed ? ' · carried over' : '') + '</div></div><span class="tag ' + (d.speciality === 'derm' ? 'derm' : '') + '">' + specLabel(d.speciality) + '</span></div>';
    });
    html += '</div>';
    return html;
  }
  function visitsByDay(m) {
    var map = {};
    monthVisits(m).forEach(function (v) { (map[v.date] = map[v.date] || []).push(v); });
    return Object.keys(map).sort().reverse().map(function (d) { return { date: d, visits: map[d] }; });
  }
  function dayLabel(d) {
    var today = iso(new Date()), y = new Date();
    y.setDate(y.getDate() - 1);
    var p = String(d).split('-'), dt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()];
    if (d === today) return 'Today · ' + fmtDate(d);
    if (d === iso(y)) return 'Yesterday · ' + fmtDate(d);
    return wd + ' · ' + fmtDate(d);
  }
  function viewDays() {
    var s = stats(state.month), byId = {}, map = doneMap(state.month);
    state.doctors.forEach(function (d) { byId[d.id] = d; });
    var days = visitsByDay(state.month);
    var html = '';
    html += '<div class="card"><div class="big"><span class="bigNum" style="font-size:36px">' + s.done + '</span><span class="bigOf">' + (s.done === 1 ? 'visit' : 'visits') + '</span></div>' +
      '<div class="bigLbl">on ' + days.length + (days.length === 1 ? ' day' : ' days') + ' in ' + esc(monthLabel(state.month)) + '</div></div>';
    if (!days.length) {
      html += '<div class="card"><div class="empty">No visits logged this month</div></div>';
      return html;
    }
    days.forEach(function (day) {
      var open = !state.closedDays[day.date];
      html += '<div class="card" style="padding:12px 14px">' +
        '<div class="row dayHead" data-act="toggleDay" data-day="' + day.date + '" style="border-bottom:0;padding:0">' +
        '<div class="grow"><div class="nm" style="font-size:15px">' + esc(dayLabel(day.date)) + '</div>' +
        '<div class="sub">' + day.visits.length + (day.visits.length === 1 ? ' visit' : ' visits') + '</div></div>' +
        '<span class="pill">' + (open ? '▾' : '▸') + '</span></div>';
      if (open) {
        html += '<div style="margin-top:6px">';
        day.visits.forEach(function (v) {
          var d = byId[v.doctorId];
          if (!d) return;
          var done = map[d.id] || 0;
          html += '<div class="row st-ok" data-act="openDoctor" data-id="' + d.id + '">' +
            '<div class="grow"><div class="nm" dir="auto">' + esc(d.name) + '</div>' +
            '<div class="sub"><span class="tag ' + (d.speciality === 'derm' ? 'derm' : '') + '">' + specLabel(d.speciality) + '</span>' + (v.seed ? ' · carried over' : '') + '</div></div>' +
            '<span class="pill ' + (done >= d.target && d.target > 0 ? 'done' : '') + '">' + done + ' of ' + d.target + '</span></div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    return html;
  }

  function doctorRow(d, map, mode) {
    var done = map[d.id] || 0, p = pctOf(done, d.target);
    var cls = done >= d.target && d.target > 0 ? 'done' : (done === 0 ? 'none' : '');
    var right = mode === 'log'
      ? '<button class="pill ' + cls + '" data-act="log" data-id="' + d.id + '">＋ Log</button>'
      : '<span class="pill ' + cls + '">' + done + ' of ' + d.target + '</span>';
    return '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '" data-act="openDoctor" data-id="' + d.id + '"><div class="grow"><div class="nm" dir="auto">' + esc(d.name) + '</div>' +
      '<div class="sub"><span class="tag ' + (d.speciality === 'derm' ? 'derm' : '') + '">' + specLabel(d.speciality) + '</span> · ' + Math.max(0, d.target - done) + ' left</div>' +
      '<div class="bar" style="height:5px;margin-top:6px"><i style="' + barFill(p) + '"></i></div></div>' + right + '</div>';
  }
  function viewLog() {
    var map = doneMap(state.month), q = state.lQuery.trim().toLowerCase();
    var list = state.doctors.filter(function (d) { return !q || d.name.toLowerCase().indexOf(q) >= 0; });
    list.sort(function (a, b) {
      var ra = (map[a.id] || 0) >= a.target ? 1 : 0, rb = (map[b.id] || 0) >= b.target ? 1 : 0;
      if (ra !== rb) return ra - rb;
      var pa = a.target ? (map[a.id] || 0) / a.target : 0, pb = b.target ? (map[b.id] || 0) / b.target : 0;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name, 'ar');
    });
    var html = '<input class="search" id="lSearch" placeholder="Search doctors…" value="' + esc(state.lQuery) + '">';
    html += '<div class="hint" style="margin:0 0 8px">Tap ＋ Log to count today\'s visit in one tap. Yellow = visited, red = not visited yet.</div>';
    html += '<div class="listCard">';
    if (!list.length) html += '<div class="empty">No doctors</div>';
    else list.forEach(function (d) { html += doctorRow(d, map, 'log'); });
    html += '</div>';
    return html;
  }

  function chip(f, label, kind) { return '<button class="chip ' + (state.dFilter === f ? 'on ' + (kind || '') : '') + '" data-act="filter" data-f="' + f + '">' + label + '</button>'; }
  function viewDoctors() {
    var map = doneMap(state.month), s = stats(state.month), q = state.dQuery.trim().toLowerCase();
    var list = state.doctors.filter(function (d) {
      if (q && d.name.toLowerCase().indexOf(q) < 0) return false;
      var done = map[d.id] || 0;
      if (state.dFilter === 'none') return done === 0;
      if (state.dFilter === 'done') return done > 0;
      return true;
    });
    list.sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    var html = '<input class="search" id="dSearch" placeholder="Search by name…" value="' + esc(state.dQuery) + '">';
    html += '<div class="chips">' + chip('all', 'All (' + s.doctors + ')') + chip('done', '✓ Visited (' + s.visited + ')') + chip('none', '✕ Not visited (' + (s.doctors - s.visited) + ')', 'bad') + '</div>';
    html += '<button class="btn ghost" data-act="addDoctor" style="margin-bottom:8px">＋ Add doctor</button>';
    html += '<button class="btn ghost" data-act="openImport" style="margin-bottom:12px">⇪ Import list</button>';
    html += '<div class="listCard">';
    if (!list.length) html += '<div class="empty">No matches</div>';
    else list.forEach(function (d) { html += doctorRow(d, map, 'list'); });
    html += '</div>';
    return html;
  }
  function ring(p, goal) {
    var r = 34, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, p)) / 100);
    var col = mcolor(p, goal);
    return '<svg width="86" height="86" viewBox="0 0 86 86"><circle cx="43" cy="43" r="' + r + '" fill="none" stroke="#1b2b2d" stroke-width="9"/>' +
      '<circle cx="43" cy="43" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 43 43)"/></svg>';
  }
  function viewCoverage() {
    var s = stats(state.month), map = doneMap(state.month);
    var gynCov = pctOf(s.gyn.visited, s.gyn.docs), dermCov = pctOf(s.derm.visited, s.derm.docs);
    var html = '';
    html += '<div class="sectionTitle"><i></i>Coverage</div>';
    html += '<div class="card"><div class="ring">' + ring(s.cov, GOAL_COV) + '<div><div class="bigNum" style="font-size:36px;color:' + mcolor(s.cov, GOAL_COV) + '">' + s.cov + '%</div>' +
      '<div class="bigLbl">' + s.visited + ' of ' + s.doctors + ' doctors</div></div></div>' +
      '<div class="statRow"><span>Visited</span><b style="color:var(--brand)">' + s.visited + '</b></div>' +
      '<div class="statRow"><span>Not visited</span><b style="color:var(--bad)">' + (s.doctors - s.visited) + '</b></div></div>';
    html += '<div class="grid2"><div class="mini"><div class="t">Gyna</div><div class="v">' + s.gyn.visited + ' <span style="font-size:14px;color:var(--muted)">/ ' + s.gyn.docs + '</span></div>' +
      '<div class="bar"><i style="' + barFill(gynCov, GOAL_COV) + '"></i></div><div class="s" style="margin-top:7px"><b style="color:' + mcolor(gynCov, GOAL_COV) + '">' + gynCov + '%</b> coverage</div></div>' +
      '<div class="mini"><div class="t">Derma</div><div class="v">' + s.derm.visited + ' <span style="font-size:14px;color:var(--muted)">/ ' + s.derm.docs + '</span></div>' +
      '<div class="bar"><i style="' + barFill(dermCov, GOAL_COV) + '"></i></div><div class="s" style="margin-top:7px"><b style="color:' + mcolor(dermCov, GOAL_COV) + '">' + dermCov + '%</b> coverage</div></div></div>';
    html += '<div class="sectionTitle alt"><i></i>Frequency</div>';
    html += '<div class="hint" style="margin:-2px 2px 8px">' + FREQ_HINT + '</div>';
    html += freqCard(s);
    html += '<div class="card"><h2>Each doctor\'s visits vs their target</h2>';
    var sorted = state.doctors.slice().sort(function (a, b) {
      var pa = a.target ? (map[a.id] || 0) / a.target : 1, pb = b.target ? (map[b.id] || 0) / b.target : 1;
      return pa - pb;
    });
    if (!sorted.length) html += '<div class="empty">No doctors</div>';
    sorted.forEach(function (d) {
      var done = map[d.id] || 0;
      html += '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '"><div class="grow"><div class="nm" dir="auto">' + esc(d.name) + '</div><div class="bar" style="height:5px;margin-top:6px"><i style="' + barFill(pctOf(done, d.target)) + '"></i></div></div>' +
        '<span class="pill ' + (done >= d.target && d.target > 0 ? 'done' : (done === 0 ? 'none' : '')) + '">' + done + ' of ' + d.target + '</span></div>';
    });
    html += '</div>';
    return html;
  }
  function viewStart() {
    return '<div class="card">' +
      '<div class="hint" style="margin:0">This app tracks your monthly doctor visits: put your doctors in once, then tap to log a visit.</div></div>' +
      '<div class="card"><h2>Pick your list</h2>' +
      '<div class="hint">Choose an Excel file (.xlsx) or a .csv saved on your phone. The first sheet is read and your doctors are added straight away; you can fix any of them afterwards.</div>' +
      '<input id="impFile" type="file" accept=".csv,.xlsx,.xls,.xlsm,.ods,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" style="margin-top:8px;width:100%;color:var(--ink);font:inherit"></div>' +
      '<button class="btn ghost" data-act="importGuide">How to add your list</button>' +
      '<button class="btn ghost" data-act="startEmpty" style="margin-top:8px">Start with an empty list</button>' +
      '<div class="hint" style="margin:10px 2px 0">Starting empty lets you add one doctor at a time from the Doctors tab.</div>';
  }

  function viewEmpty() {
    return '<div class="card"><h2>Start here</h2>' +
      '<div class="hint">Add your doctors one at a time, or import your whole list from an Excel or CSV file. Data is saved on this device only.</div>' +
      '<button class="btn" data-act="addDoctor" style="margin-top:12px">＋ Add doctor</button>' +
      '<button class="btn ghost" data-act="openImport" style="margin-top:8px">⇪ Import list</button></div>';
  }

  function render() {
    var titles = { home: 'Home', log: 'Log a visit', doctors: 'Doctors', days: 'Visits by day', coverage: 'Coverage' };
    var firstRun = !state.doctors.length && !state.started;
    $('#screenTitle').textContent = firstRun ? 'Add your list' : (titles[state.tab] || '');
    $('#monthBtn').textContent = monthLabel(state.month) + ' ▾';
    $('#tabs').style.display = firstRun ? 'none' : '';
    var m = $('#main');
    if (firstRun) m.innerHTML = viewStart();
    else if (!state.doctors.length) m.innerHTML = viewEmpty();
    else if (state.tab === 'home') m.innerHTML = viewHome();
    else if (state.tab === 'log') m.innerHTML = viewLog();
    else if (state.tab === 'doctors') m.innerHTML = viewDoctors();
    else if (state.tab === 'days') m.innerHTML = viewDays();
    else m.innerHTML = viewCoverage();
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === state.tab); });
  }

  function openDoctor(id) {
    var d = state.doctors.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var map = doneMap(state.month), done = map[d.id] || 0;
    var hist = monthVisits(state.month).filter(function (v) { return v.doctorId === d.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var html = '<h3 dir="auto">' + esc(d.name) + '</h3>';
    html += '<div class="card"><div class="big"><span class="bigNum" style="font-size:34px">' + done + '</span><span class="bigOf">/ ' + d.target + '</span></div>' +
      '<div class="bar"><i style="' + barFill(pctOf(done, d.target)) + '"></i></div>' +
      '<div class="bigLbl">' + Math.max(0, d.target - done) + ' visits left · ' + specLabel(d.speciality) + '</div>' +
      '<button class="btn" data-act="log" data-id="' + d.id + '" style="margin-top:12px">＋ Log today\'s visit</button></div>';
    html += '<div class="card"><h2>Edit details</h2>' +
      '<div class="field"><label>Name</label><input id="edName" dir="auto" value="' + esc(d.name) + '"></div>' +
      '<div class="inline"><div class="field"><label>Speciality</label><select id="edSpec"><option value="gyn"' + (d.speciality === 'gyn' ? ' selected' : '') + '>Gyna</option><option value="derm"' + (d.speciality === 'derm' ? ' selected' : '') + '>Derma</option></select></div>' +
      '<div class="field"><label>Monthly target</label><input id="edTarget" type="number" min="0" step="1" inputmode="numeric" value="' + d.target + '"></div></div>' +
      '<button class="btn ghost" data-act="saveDoctor" data-id="' + d.id + '">Save changes</button></div>';
    html += '<div class="card"><h2>Visits (' + hist.length + ')</h2>';
    if (!hist.length) html += '<div class="empty">No visits logged this month</div>';
    hist.forEach(function (v) {
      html += '<div class="row"><div class="grow"><div class="nm" style="font-size:14px">' + esc(fmtDate(v.date)) + (v.seed ? ' <span class="tag">carried over</span>' : '') + '</div></div>' +
        '<button class="btn small danger" data-act="delVisit" data-id="' + v.id + '">Delete</button></div>';
    });
    html += '</div>';
    html += '<button class="btn danger" data-act="delDoctor" data-id="' + d.id + '">Delete doctor and all their visits</button>';
    html += '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">Close</button>';
    openSheet(html);
  }

  function openAddDoctor() {
    openSheet('<h3>Add doctor</h3><div class="card">' +
      '<div class="field"><label>Name</label><input id="nName" dir="auto" placeholder="Doctor or clinic name"></div>' +
      '<div class="inline"><div class="field"><label>Speciality</label><select id="nSpec"><option value="gyn">Gyna</option><option value="derm">Derma</option></select></div>' +
      '<div class="field"><label>Monthly target</label><input id="nTarget" type="number" min="1" step="1" inputmode="numeric" value="1"></div></div>' +
      '<button class="btn" data-act="createDoctor">Add</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">Cancel</button>');
  }

  function openMonth() {
    openSheet('<h3>Month</h3><div class="card" style="text-align:center">' +
      '<div style="font-size:20px;font-weight:800;margin-bottom:12px">' + esc(monthLabel(state.month)) + '</div>' +
      '<div class="inline"><button class="btn ghost" data-act="shiftMonth" data-n="-1">Previous month</button>' +
      '<button class="btn ghost" data-act="shiftMonth" data-n="1">Next month</button></div>' +
      '<button class="btn ghost" data-act="nowMonth" style="margin-top:8px">This month</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">Close</button>');
  }

  function openImport() {
    openSheet('<h3>Import your list</h3>' +
      '<div class="card"><h2>Pick a file</h2>' +
      '<div class="hint">Choose an Excel file (.xlsx) or a .csv saved on your phone. The first sheet is read and the doctors are added straight away. One doctor per line: name, speciality (Gyna or Derma), target visits; a header row is fine.</div>' +
      '<input id="impFile" type="file" accept=".csv,.xlsx,.xls,.xlsm,.ods,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" style="margin-top:8px;width:100%;color:var(--ink);font:inherit"></div>' +
      '<button class="btn ghost" data-act="importGuide">How to add your list</button>' +
      '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">Cancel</button>');
  }

  function openGuide() {
    openSheet('<h3>How to add your list</h3>' +
      '<div class="card"><h2>Before you start</h2>' +
      '<div class="hint">You need one row per doctor with three things: the name, the speciality (Gyna or Derma), and the target number of visits per month (1, 2, 3…).</div></div>' +
      '<div class="card"><h2>From Excel or Google Sheets</h2>' +
      '<div class="hint" style="margin-bottom:8px"><b>1.</b> Open your list and put it in three columns: name, speciality, target.</div>' +
      '<div class="hint" style="margin-bottom:8px"><b>2.</b> Save the sheet as .xlsx, or export it as .csv.</div>' +
      '<div class="hint" style="margin-bottom:8px"><b>3.</b> Open Doctors → Import list, tap Choose File and pick it.</div>' +
      '<div class="hint"><b>4.</b> The message tells you how many doctors were added, then open any doctor to fix a name, speciality or target.</div></div>' +
      '<div class="card"><h2>From a file</h2>' +
      '<div class="hint">Same three columns saved as .xlsx or .csv. On the import screen tap Choose File, pick the file, and the doctors are added straight away. For an Excel file the first sheet is read.</div></div>' +
      '<div class="card"><h2>What it will not do</h2>' +
      '<div class="hint">Importing only adds. It never deletes a doctor or a visit you already have, and a doctor already in your list is skipped by name. Everything stays on this phone.</div></div>' +
      '<button class="btn" data-act="openImport">Open the import screen</button>' +
      '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">Close</button>');
  }

  // ---- manager link: one code per rep, pasted on the manager's device, nothing leaves the phones ----
  var TEAM = 'visits_team_v1';
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    var t = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bin = atob(t), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  // short code: 9 digits of numbers + a check digit, no server needed
  function luhnDigit(str) {
    var sum = 0, dbl = true;
    for (var i = str.length - 1; i >= 0; i--) {
      var d = str.charCodeAt(i) - 48;
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d; dbl = !dbl;
    }
    return String((10 - (sum % 10)) % 10);
  }
  function shareDigits(m) {
    var s = stats(m || state.month);
    var parts = String(m || state.month || '').split('-');
    var idx = (parseInt(parts[0], 10) - 2026) * 12 + (parseInt(parts[1], 10) - 1);
    if (!isFinite(idx) || idx < 0) idx = 0;
    if (idx > 63) idx = 63;
    var cov = Math.max(0, Math.min(100, s.cov || 0));
    var freq = Math.max(0, Math.min(100, s.freq || 0));
    var vis = Math.max(0, Math.min(511, s.done || 0));
    var n = (((idx * 128) + cov) * 128 + freq) * 512 + vis + 100000000;
    var body = String(n);
    return body + luhnDigit(body);
  }
  function buildShareCode() {
    var map = doneMap(state.month);
    var docs = state.doctors.map(function (d) { return [d.name, d.speciality === 'gyn' ? 'g' : 'd', d.target, map[d.id] || 0]; });
    return 'MYKPIS1.' + b64urlEncode(JSON.stringify({ v: 1, n: state.repName, m: state.month, t: Date.now(), d: docs }));
  }
  function loadTeam() {
    try { var raw = localStorage.getItem(TEAM); return raw ? JSON.parse(raw) : { reps: {} }; }
    catch (e) { return { reps: {} }; }
  }
  function saveTeam(o) {
    try { localStorage.setItem(TEAM, JSON.stringify(o)); } catch (e) { toast('Could not save the team on this device'); }
  }
  function repStats(rep) {
    var total = rep.d.length, visited = 0, complete = 0, visits = 0;
    rep.d.forEach(function (x) {
      var t = x[2] || 0, done = x[3] || 0;
      visits += done;
      if (done > 0) visited++;
      if (t > 0 && done >= t) complete++;
    });
    return { doctors: total, visited: visited, complete: complete, visits: visits,
      cov: total ? Math.round(visited / total * 100) : 0, freq: total ? Math.round(complete / total * 100) : 0 };
  }
  function openNameSheet() {
    openSheet('<h3>Your name</h3><div class="card">' +
      '<div class="hint">Your manager sees this name next to your numbers. It is saved on this phone.</div>' +
      '<div class="field" style="margin-top:8px"><label>Name</label><input id="repName" dir="auto" placeholder="Your name" value="' + esc(state.repName) + '"></div>' +
      '<button class="btn" data-act="saveRepName">Save and share</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">Cancel</button>');
  }
  function openShare() {
    if (!state.repName) { openNameSheet(); return; }
    var s = stats(state.month);
    openSheet('<h3>Share my month</h3>' +
      '<div class="card"><h2>' + esc(state.repName) + ' · ' + esc(monthLabel(state.month)) + '</h2>' +
      '<div class="statRow"><span>Doctors</span><b>' + s.doctors + '</b></div>' +
      '<div class="statRow"><span>Visits</span><b>' + s.done + '</b></div>' +
      '<div class="statRow"><span>Coverage</span><b style="color:' + mcolor(s.cov, GOAL_COV) + '">' + s.cov + '%</b></div>' +
      '<div class="statRow"><span>Frequency</span><b style="color:' + mcolor(s.freq, GOAL_FREQ) + '">' + s.freq + '%</b></div></div>' +
      '<div class="card"><h2>Your code</h2>' +
      '<div class="hint">Send these 10 digits to your manager on WhatsApp. He pastes them into Team on his own phone.</div>' +
      '<div class="codeBig" id="shareDigits">' + esc(shareDigits(state.month)) + '</div>' +
      '<div class="inline"><button class="btn ghost" data-act="copyShare">Copy</button><button class="btn ghost" data-act="sendShare">Send</button></div>' +
      '<div class="hint" style="margin-top:10px">The short code carries your coverage, frequency and visits. It does not carry your doctor list.</div></div>' +
      '<div class="card" id="fullCodeCard" hidden><h2>The full code</h2>' +
      '<div class="hint">This one includes every doctor. It is long, so send it only when your manager asks for the doctor detail.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="shareCode" readonly style="min-height:96px;font-size:12px">' + esc(buildShareCode()) + '</textarea></div>' +
      '<div class="inline"><button class="btn ghost" data-act="copyFull">Copy</button><button class="btn ghost" data-act="sendFull">Send</button></div></div>' +
      '<button class="btn ghost" data-act="showFull">Send the full code with my doctor list</button>' +
      '<button class="btn ghost" data-act="changeRepName">Change my name</button>' +
      '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">Close</button>');
  }
  function openTeam() {
    var team = loadTeam(), keys = Object.keys(team.reps).sort(function (a, b) {
      return String(team.reps[a].name).localeCompare(String(team.reps[b].name), 'ar');
    });
    var html = '<h3>Team</h3>';
    html += '<div class="card"><h2>Add a rep</h2>' +
      '<div class="hint">Paste the code a rep sends you. Pasting the same rep again updates his numbers.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="teamText" placeholder="MYKPIS1.…"></textarea></div>' +
      '<button class="btn" data-act="addTeam">Add to team</button></div>';
    if (!keys.length) {
      html += '<div class="card"><div class="empty">No reps yet. Paste a code above.</div></div>';
    } else {
      keys.forEach(function (k) {
        var rep = team.reps[k], st = repStats(rep);
        html += '<div class="card"><div class="row" data-act="openRep" data-rep="' + esc(k) + '" style="border-bottom:0;padding:0 0 6px">' +
          '<div class="grow"><div class="nm">' + esc(rep.name) + '</div>' +
          '<div class="sub">' + esc(monthLabel(rep.m || state.month)) + ' · ' + st.visits + (st.visits === 1 ? ' visit' : ' visits') + '</div></div>' +
          '<span class="pill">▸</span></div>' +
          '<div class="statRow"><span>Coverage</span><b style="color:' + mcolor(st.cov, GOAL_COV) + '">' + st.cov + '%</b></div>' +
          '<div class="statRow"><span>Frequency</span><b style="color:' + mcolor(st.freq, GOAL_FREQ) + '">' + st.freq + '%</b></div>' +
          '<div class="statRow"><span>Doctors</span><b>' + st.doctors + '</b></div></div>';
      });
    }
    html += '<button class="btn ghost" data-act="closeSheet">Close</button>';
    openSheet(html);
  }
  function openRep(key) {
    var team = loadTeam(), rep = team.reps[key];
    if (!rep) return;
    var st = repStats(rep);
    var html = '<h3 dir="auto">' + esc(rep.name) + '</h3>' +
      '<div class="card"><h2>' + esc(monthLabel(rep.m || state.month)) + '</h2>' +
      '<div class="statRow"><span>Coverage</span><b style="color:' + mcolor(st.cov, GOAL_COV) + '">' + st.cov + '% (' + st.visited + ' of ' + st.doctors + ')</b></div>' +
      '<div class="statRow"><span>Frequency</span><b style="color:' + mcolor(st.freq, GOAL_FREQ) + '">' + st.freq + '% (' + st.complete + ' done)</b></div>' +
      '<div class="statRow"><span>Visits</span><b>' + st.visits + '</b></div></div>' +
      '<div class="card"><h2>Doctors</h2>';
    var docs = rep.d.slice().sort(function (a, b) { return String(a[0]).localeCompare(String(b[0]), 'ar'); });
    docs.forEach(function (x) {
      var t = x[2] || 0, done = x[3] || 0;
      html += '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '"><div class="grow"><div class="nm" dir="auto">' + esc(x[0]) + '</div>' +
        '<div class="sub"><span class="tag ' + (x[1] === 'd' ? 'derm' : '') + '">' + (x[1] === 'd' ? 'Derma' : 'Gyna') + '</span></div></div>' +
        '<span class="pill ' + (t > 0 && done >= t ? 'done' : (done === 0 ? 'none' : '')) + '">' + done + ' of ' + t + '</span></div>';
    });
    html += '</div><button class="btn ghost" data-act="openTeam">Back to team</button>' +
      '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">Close</button>';
    openSheet(html);
  }
  function addTeamCodes(text) {
    var codes = String(text || '').match(/MYKPIS1\.[A-Za-z0-9\-_]+/g) || [];
    if (!codes.length) { toast('No team code found in that text'); return; }
    var team = loadTeam(), added = 0, updated = 0, stale = 0;
    codes.forEach(function (code) {
      var obj = null;
      try { obj = JSON.parse(b64urlDecode(code.slice(8))); } catch (e) { obj = null; }
      if (!obj || !obj.n || !obj.d || !obj.d.length) return;
      var key = String(obj.n).trim().toLowerCase();
      var cur = team.reps[key];
      if (cur && (cur.t || 0) > (obj.t || 0)) { stale++; return; }
      if (cur) updated++; else added++;
      team.reps[key] = { name: String(obj.n).trim(), m: obj.m || state.month, t: obj.t || Date.now(), d: obj.d };
    });
    if (!added && !updated && !stale) { toast('That code could not be read'); return; }
    saveTeam(team);
    openTeam();
    var parts = [];
    if (added) parts.push(added + ' added');
    if (updated) parts.push(updated + ' updated');
    if (stale) parts.push(stale + ' already newer');
    toast('Team: ' + parts.join(' · '));
  }

  function openSettings() {
    var data = JSON.stringify({ v: 1, doctors: state.doctors, visits: state.visits });
    var html = '<h3>Backup and import</h3>';
    html += '<div class="card"><h2>Backup (text)</h2><div class="hint">Copy this text and keep it somewhere safe.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="backupText" readonly>' + esc(data) + '</textarea></div>' +
      '<div class="inline"><button class="btn ghost" data-act="copyBackup">Copy</button><button class="btn ghost" data-act="shareBackup">Share</button></div></div>';
    html += '<div class="card"><h2>Restore / import</h2><div class="hint">Paste a backup (JSON), or a doctor list with one doctor per line: name, speciality, target.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="restoreText" placeholder=\'{"v":1,"doctors":[...],"visits":[...]}\'></textarea></div>' +
      '<button class="btn" data-act="restore">Restore</button>' +
      '<div class="hint" style="margin-top:8px">If the text is only a list of doctors, they are added to the ones you already have.</div></div>';
    html += '<div class="card"><h2>Share with your manager</h2>' +
      '<div class="hint">One code with your name and this month\'s numbers. He pastes it into Team on his phone. Nothing leaves the two phones.</div>' +
      '<button class="btn" data-act="shareMonth" style="margin-top:10px">Share my month</button>' +
      '<button class="btn ghost" data-act="openTeam" style="margin-top:8px">Team</button></div>';
    html += '<div class="card"><h2>Add your list</h2>' +
      '<div class="hint">Paste rows from Excel or a CSV, one doctor per line.</div>' +
      '<button class="btn" data-act="openImport" style="margin-top:10px">Import a list</button>' +
      '<button class="btn ghost" data-act="importGuide" style="margin-top:8px">How to add your list</button></div>';
    html += '<div class="card"><h2>Data</h2>' +
      '<div class="statRow"><span>Doctors</span><b>' + state.doctors.length + '</b></div>' +
      '<div class="statRow"><span>Visits logged</span><b>' + state.visits.length + '</b></div>' +
      '<div class="hint">All data is saved on your device only.</div>' +
      '<button class="btn danger" data-act="wipe" style="margin-top:10px">Erase all data</button></div>';
    html += '<button class="btn ghost" data-act="closeSheet">Close</button>';
    openSheet(html);
  }

  function logVisit(id) {
    var d = state.doctors.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var v = { id: uid(), doctorId: id, date: iso(new Date()), seed: 0 };
    state.visits.push(v); save(); closeSheet(); render();
    toast('Visit logged: ' + d.name, 'Undo', function () {
      state.visits = state.visits.filter(function (x) { return x.id !== v.id; });
      save(); render();
    });
  }

  function mapDoctor(d) {
    if (typeof d === 'string') return { id: uid(), name: d, speciality: 'gyn', target: 1 };
    return { id: d.id || uid(), name: String(d.name || '').trim(), speciality: (d.speciality === 'gyn' || d.speciality === 'derm') ? d.speciality : specFromRaw(d.speciality), target: Math.max(0, parseInt(d.target, 10) || 0) };
  }

  // reading a doctor list from a file: find the header row, map columns by name, never grab a number blindly
  function cellKind(cell) {
    var t = String(cell == null ? '' : cell).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!t) return '';
    if (/^(visits done|visit done|done|completed|visits completed|achieved|actual visits|المنجز|الزيارات المنجزة|الزيارات المنفذة)$/.test(t)) return 'done';
    if (/remaining|left over|left|متبقي|المتبقي|باقي|المتبقية/.test(t)) return 'ignore';
    if (/follow ?up|متابعة/.test(t)) return 'ignore';
    if (/^(rep|rep name|representative|sales rep|مندوب|اسم المندوب)$/.test(t)) return 'ignore';
    if (/^(account|account name|name|doctor|doctor name|clinic|clinic name|physician|dr|dr\.|الاسم|اسم|اسم الدكتور|الدكتور|دكتور|الطبيب|طبيب|الحساب|العيادة|عيادة)$/.test(t)) return 'name';
    if (/^(speciality|specialty|specialisation|specialization|spec|تخصص|التخصص|النوع)$/.test(t)) return 'spec';
    if (/^(number of visits|no of visits|no\. of visits|total visits|visits|visit|target|targets|target visits|visits target|plan|goal|quota|required|الهدف|هدف|عدد الزيارات|الزيارات|زيارات|المستهدف|مستهدف|تارجت|العدد المطلوب)$/.test(t)) return 'target';
    return 'ignore';
  }
  function headerMap(cells) {
    var map = { name: -1, spec: -1, target: -1, done: -1 }, found = 0;
    cells.forEach(function (c, i) {
      var kind = cellKind(c);
      if (kind !== 'name' && kind !== 'spec' && kind !== 'target' && kind !== 'done') return;
      if (map[kind] !== -1) return;
      map[kind] = i; found++;
    });
    if (map.name < 0 || (map.target < 0 && map.done < 0)) return null;
    return map;
  }
  function gridFromText(text) {
    return String(text || '').split(/\r?\n/).map(function (line) {
      return line.split(/\t|,|،|;/).map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
    });
  }
  function smallNumber(cell) {
    var t = String(cell == null ? '' : cell).trim();
    if (!/^\d+$/.test(t)) return -1;
    var n = parseInt(t, 10);
    return n >= 0 && n <= 999 ? n : -1;
  }
  function parseRows(grid) {
    var rows = [], fallback = 0, skipped = 0, map = null, headerAt = -1;
    for (var i = 0; i < Math.min(grid.length, 20); i++) {
      var probe = (grid[i] || []).map(function (c) { return String(c == null ? '' : c).trim(); });
      var hm = headerMap(probe);
      if (hm) { map = hm; headerAt = i; break; }
    }
    if (!map) { map = { name: 0, spec: -1, target: -1, done: -1 }; headerAt = -1; }
    for (var r = headerAt + 1; r < grid.length; r++) {
      var cells = (grid[r] || []).map(function (c) { return String(c == null ? '' : c).trim(); });
      while (cells.length && cells[cells.length - 1] === '') cells.pop();
      if (!cells.length || !cells.join('').trim()) continue;
      if (headerAt < 0 && cells.filter(function (c) { return c !== ''; }).length === 1 && r < 20) { skipped++; continue; }
      var name = map.name >= 0 ? cells[map.name] : '';
      name = String(name || '').trim();
      if (!name || /^\d+$/.test(name) || /^(total|totals|sum|المجموع|الإجمالي|الاجمالي)$/i.test(name)) { skipped++; continue; }
      var specCell = map.spec >= 0 ? String(cells[map.spec] || '') : '';
      if (!/gyn|derm|نس|جلد/i.test(specCell)) {
        specCell = '';
        cells.forEach(function (c) { if (!specCell && /gyn|derm|نس|جلد/i.test(c)) specCell = c; });
      }
      var target = -1;
      if (map.target >= 0) target = smallNumber(cells[map.target]);
      else {
        for (var c2 = 0; c2 < cells.length; c2++) {
          if (c2 === map.name) continue;
          var n = smallNumber(cells[c2]);
          if (n >= 0) { target = n; break; }
        }
      }
      if (target < 0) { target = 1; fallback++; }
      var done = map.done >= 0 ? Math.min(60, Math.max(0, smallNumber(cells[map.done]))) : 0;
      if (done < 0) done = 0;
      rows.push({ name: name, speciality: specCell ? specFromRaw(specCell) : 'gyn', target: Math.max(1, target), done: done });
    }
    return { rows: rows, fallback: fallback, skipped: skipped };
  }

  function parseImport(text) {
    var t = String(text || '').trim();
    if (!t) return { error: 'there is no text' };
    if (t.charAt(0) === '{' || t.charAt(0) === '[') {
      var o;
      try { o = JSON.parse(t); } catch (e) { return { error: 'the JSON is not valid' }; }
      if (Array.isArray(o)) return { doctors: o.map(mapDoctor) };
      if (o && Array.isArray(o.doctors)) return { full: { doctors: o.doctors.map(mapDoctor), visits: (o.visits || []).filter(function (v) { return v && v.doctorId; }).map(function (v) { return { id: v.id || uid(), doctorId: v.doctorId, date: v.date || iso(new Date()), seed: v.seed ? 1 : 0 }; }) } };
      return { error: 'the format is not recognised' };
    }
    var docs = [];
    t.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var p = line.split(/[,،\t;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!p.length) return;
      docs.push({ id: uid(), name: p[0], speciality: specFromRaw(p[1] || ''), target: Math.max(1, parseInt(p[2], 10) || 1) });
    });
    if (!docs.length) return { error: 'there are no readable lines' };
    return { doctors: docs };
  }

  function doRestore() {
    var txt = $('#restoreText');
    if (!txt) return;
    var r = parseImport(txt.value);
    if (r.error) { toast('Could not read that text: ' + r.error); return; }
    if (r.full) {
      state.doctors = r.full.doctors;
      state.visits = r.full.visits;
    } else {
      var known = {};
      state.doctors.forEach(function (d) { known[d.name] = 1; });
      var added = 0;
      r.doctors.forEach(function (d) { if (!known[d.name]) { state.doctors.push(d); added++; } });
      toast('Added ' + added + (added === 1 ? ' doctor' : ' doctors'));
    }
    save(); closeSheet(); render();
    toast('Restored');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Select the text and copy it by hand'); }
    document.body.removeChild(ta);
  }

  function onAction(act, node) {
    var id = node.getAttribute('data-id');
    if (act === 'log') { logVisit(id); return; }
    if (act === 'openDoctor') { openDoctor(id); return; }
    if (act === 'addDoctor') { openAddDoctor(); return; }
    if (act === 'startEmpty') { state.started = 1; save(); state.tab = 'doctors'; render(); return; }
    if (act === 'openImport') { openImport(); return; }
    if (act === 'shareMonth') { openShare(); return; }
    if (act === 'openTeam') { openTeam(); return; }
    if (act === 'saveRepName') {
      var nm = (($('#repName') || {}).value || '').trim();
      if (!nm) { toast('Type your name'); return; }
      state.repName = nm; save(); openShare(); return;
    }
    if (act === 'changeRepName') { openNameSheet(); return; }
    if (act === 'copyShare') { copyText(shareDigits(state.month)); return; }
    if (act === 'sendShare') {
      var code = shareDigits(state.month);
      if (navigator.share) navigator.share({ title: 'My KPIs - ' + state.repName, text: code }).catch(function () {});
      else copyText(code);
      return;
    }
    if (act === 'showFull') { var fc = $('#fullCodeCard'); if (fc) fc.hidden = false; node.hidden = true; return; }
    if (act === 'copyFull') { copyText(buildShareCode()); return; }
    if (act === 'sendFull') {
      var full = buildShareCode();
      if (navigator.share) navigator.share({ title: 'My KPIs - ' + state.repName, text: full }).catch(function () {});
      else copyText(full);
      return;
    }
    if (act === 'addTeam') { var tt = $('#teamText'); addTeamCodes(tt ? tt.value : ''); return; }
    if (act === 'openRep') { openRep(node.getAttribute('data-rep')); return; }
    if (act === 'openDays') { state.tab = 'days'; render(); window.scrollTo(0, 0); return; }
    if (act === 'toggleDay') { var dy = node.getAttribute('data-day'); state.closedDays[dy] = !state.closedDays[dy]; render(); return; }
    if (act === 'importGuide') { openGuide(); return; }
    if (act === 'filter') { state.dFilter = node.getAttribute('data-f'); render(); return; }
    if (act === 'createDoctor') {
      var name = ($('#nName') || {}).value || '';
      if (!name.trim()) { toast('Type a name'); return; }
      state.started = 1;
      state.doctors.push({ id: uid(), name: name.trim(), speciality: ($('#nSpec') || {}).value === 'derm' ? 'derm' : 'gyn', target: Math.max(1, parseInt(($('#nTarget') || {}).value, 10) || 1) });
      save(); closeSheet(); render(); toast('Doctor added'); return;
    }
    if (act === 'saveDoctor') {
      var d = state.doctors.filter(function (x) { return x.id === id; })[0];
      if (!d) return;
      var nm = ($('#edName') || {}).value || d.name;
      d.name = nm.trim() || d.name;
      d.speciality = ($('#edSpec') || {}).value === 'derm' ? 'derm' : 'gyn';
      d.target = Math.max(0, parseInt(($('#edTarget') || {}).value, 10) || 0);
      save(); closeSheet(); render(); toast('Saved'); return;
    }
    if (act === 'delVisit') {
      state.visits = state.visits.filter(function (v) { return v.id !== id; });
      save(); render(); openDoctor(node.getAttribute('data-doc')); return;
    }
    if (act === 'delDoctor') {
      var dd = state.doctors.filter(function (x) { return x.id === id; })[0];
      if (!dd) return;
      if (!confirm('Delete ' + dd.name + ' and all their visits?')) return;
      state.doctors = state.doctors.filter(function (x) { return x.id !== id; });
      state.visits = state.visits.filter(function (v) { return v.doctorId !== id; });
      save(); closeSheet(); render(); toast('Deleted'); return;
    }
    if (act === 'closeSheet') { closeSheet(); return; }
    if (act === 'shiftMonth') {
      var p = state.month.split('-'), y = parseInt(p[0], 10), m = parseInt(p[1], 10) + parseInt(node.getAttribute('data-n'), 10);
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      state.month = y + '-' + pad(m); closeSheet(); render(); return;
    }
    if (act === 'nowMonth') { state.month = iso(new Date()).slice(0, 7); closeSheet(); render(); return; }
    if (act === 'settings') { openSettings(); return; }
    if (act === 'copyBackup') { copyText($('#backupText').value); return; }
    if (act === 'shareBackup') {
      var txt = $('#backupText').value;
      if (navigator.share) navigator.share({ title: 'Backup - Visits', text: txt }).catch(function () {});
      else copyText(txt);
      return;
    }
    if (act === 'restore') { doRestore(); return; }
    if (act === 'wipe') {
      if (!confirm('This erases every doctor and visit from this device. Are you sure?')) return;
      state.doctors = []; state.visits = [];
      save(); closeSheet(); render(); toast('Erased'); return;
    }
  }

  document.addEventListener('click', function (e) {
    var node = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!node) return;
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') return;
    onAction(node.getAttribute('data-act'), node);
  });
  // the spreadsheet reader is bundled with the app (SheetJS, Apache-2.0) and only loaded when an Excel file is picked
  var xlsxPromise = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(true);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise(function (done) {
      var s = document.createElement('script');
      s.src = 'xlsx.full.min.js?v=1';
      s.onload = function () { done(!!window.XLSX); };
      s.onerror = function () { done(false); };
      document.head.appendChild(s);
    });
    return xlsxPromise;
  }

  // rows from a picked file go straight into the list: additive only, duplicates by name skipped
  function addRows(grid) {
    var parsed = parseRows(grid), rows = parsed.rows;
    if (!rows.length) { toast('No rows found in that file'); return 0; }
    var known = {}; state.doctors.forEach(function (d) { known[String(d.name).trim().toLowerCase()] = 1; });
    var added = 0, dup = 0, visits = 0, today = iso(new Date());
    rows.forEach(function (r) {
      var k = r.name.trim().toLowerCase();
      if (known[k]) { dup++; return; }
      known[k] = 1;
      var doc = { id: uid(), name: r.name, speciality: r.speciality, target: r.target };
      state.doctors.push(doc);
      added++;
      for (var v = 0; v < (r.done || 0); v++) {
        state.visits.push({ id: uid(), doctorId: doc.id, date: today, seed: 0 });
        visits++;
      }
    });
    state.started = 1;
    save(); closeSheet(); render();
    var extra = '';
    if (parsed.fallback > 0) extra = ' · ' + parsed.fallback + (parsed.fallback === 1 ? ' row' : ' rows') + ' set to 1 visit (no target found)';
    if (parsed.skipped > 0) extra += ' · ' + parsed.skipped + ' line' + (parsed.skipped === 1 ? '' : 's') + ' skipped';
    toast('Added ' + added + (added === 1 ? ' doctor' : ' doctors') + (visits ? ' · ' + visits + (visits === 1 ? ' visit' : ' visits') : '') + (dup ? ' · ' + dup + ' already in your list' : '') + extra);
    return added;
  }

  document.addEventListener('change', function (e) {
    if (e.target.id !== 'impFile' || !e.target.files || !e.target.files[0]) return;
    var file = e.target.files[0];
    var fb = new FileReader();
    fb.onload = function () {
      var buf = fb.result;
      var bytes = new Uint8Array(buf);
      var isZip = bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b;
      var isOle = bytes.length > 3 && bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;
      if (!isZip && !isOle) {
        // plain text (a real CSV): read it as text
        var fr = new FileReader();
        fr.onload = function () { addRows(gridFromText(fr.result)); e.target.value = ''; };
        fr.readAsText(file);
        return;
      }
      loadXlsx().then(function (ok) {
        if (!ok) { toast('Could not open the spreadsheet reader'); return; }
        try {
          var wb = XLSX.read(bytes, { type: 'array' });
          var sheet = wb.Sheets[wb.SheetNames[0]];
          addRows(XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '', blankrows: false }));
          e.target.value = '';
        } catch (err) { toast('Could not read that spreadsheet'); }
      });
    };
    fb.readAsArrayBuffer(file);
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'lSearch') { state.lQuery = e.target.value; render(); refocus('lSearch'); }
    else if (e.target.id === 'dSearch') { state.dQuery = e.target.value; render(); refocus('dSearch'); }
  });
  function refocus(id) {
    var n = document.getElementById(id);
    if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (err) {} }
  }

  $('#settingsBtn').addEventListener('click', openSettings);
  $('#monthBtn').addEventListener('click', openMonth);
  $('#sheetBackdrop').addEventListener('click', closeSheet);
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
    b.addEventListener('click', function () { state.tab = b.getAttribute('data-tab'); render(); window.scrollTo(0, 0); });
  });

  function b64ToBytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function applySeedObj(o) {
    var docs = (o.d || []).map(function (a) { return { id: uid(), name: a[0], speciality: a[1] === 'g' ? 'gyn' : 'derm', target: a[2] }; });
    var visits = (o.s || []).map(function (a) { return { id: uid(), doctorId: docs[a[0]] ? docs[a[0]].id : '', date: (o.m || '2026-12') + '-' + pad(a[1]), seed: 1 }; }).filter(function (v) { return v.doctorId; });
    state.doctors = docs; state.visits = visits; state.month = o.m || iso(new Date()).slice(0, 7);
    save();
    return true;
  }

  function applySeed(str) {
    var bytes;
    try { bytes = b64ToBytes(str); } catch (e) { return Promise.resolve(false); }
    function rawTry() {
      try { return applySeedObj(JSON.parse(new TextDecoder().decode(bytes))); } catch (e) { return false; }
    }
    if (!('DecompressionStream' in window)) return Promise.resolve(rawTry());
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')))
      .text()
      .then(function (txt) { return applySeedObj(JSON.parse(txt)); })
      .catch(function () { return rawTry(); });
  }

  function boot() {
    state.month = iso(new Date()).slice(0, 7);
    load();
    render();
    var h = location.hash || '';
    if (h.indexOf('#seed=') === 0) {
      applySeed(h.slice(6)).then(function (ok) {
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
        if (ok) { render(); toast('List loaded: ' + state.doctors.length + ' doctors'); }
        else toast('Could not load the list from the link');
      });
    }
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
      // when an update swaps the cached files, reload once so the new version shows straight away
      var hadController = !!navigator.serviceWorker.controller, reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController || reloaded) return;
        reloaded = true; location.reload();
      });
    }
  }

  boot();
})();
