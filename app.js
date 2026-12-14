(function () {
  'use strict';
  var STORE = 'visits_v1';
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var state = { doctors: [], visits: [], month: '', tab: 'home', dQuery: '', dFilter: 'all', lQuery: '' };

  function $(s, r) { return (r || document).querySelector(s); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function monthLabel(m) { var p = m.split('-'); return MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0]; }
  function specLabel(s) { return s === 'gyn' ? 'نسا' : 'جلدية'; }
  function specFromRaw(s) { var t = String(s || '').toLowerCase(); if (t.indexOf('gyn') >= 0 || t.indexOf('نس') >= 0) return 'gyn'; return 'derm'; }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ v: 1, doctors: state.doctors, visits: state.visits })); }
    catch (e) { toast('تعذر الحفظ على الجهاز'); }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return false;
      var o = JSON.parse(raw);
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
    var map = doneMap(m), t = { target: 0, done: 0, doctors: state.doctors.length, visited: 0, gyn: { target: 0, done: 0, docs: 0, visited: 0 }, derm: { target: 0, done: 0, docs: 0, visited: 0 } };
    state.doctors.forEach(function (d) {
      var g = d.speciality === 'gyn' ? t.gyn : t.derm, done = map[d.id] || 0;
      t.target += d.target; t.done += done; g.target += d.target; g.done += done; g.docs++;
      if (done > 0) { t.visited++; g.visited++; }
    });
    t.remaining = Math.max(0, t.target - t.done);
    t.pct = t.target ? Math.round(t.done / t.target * 100) : 0;
    t.cov = t.doctors ? Math.round(t.visited / t.doctors * 100) : 0;
    return t;
  }
  function pctOf(done, target) { return target > 0 ? Math.min(100, Math.round(done / target * 100)) : 0; }
  function fmtDate(d) { var p = String(d).split('-'); return p.length === 3 ? p[2] + ' ' + MONTHS[parseInt(p[1], 10) - 1] : d; }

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
    var p = pctOf(g.done, g.target), cov = g.docs ? Math.round(g.visited / g.docs * 100) : 0;
    return '<div class="mini"><div class="t">' + label + '</div><div class="v">' + g.done + ' <span style="font-size:14px;color:var(--muted)">/ ' + g.target + '</span></div>' +
      '<div class="bar"><i style="width:' + p + '%"></i></div>' +
      '<div class="s" style="margin-top:7px">' + p + '% من الزيارات</div>' +
      '<div class="s">' + g.visited + ' من ' + g.docs + ' دكتور (' + cov + '%)</div></div>';
  }
  function viewHome() {
    var s = stats(state.month);
    var byId = {}; state.doctors.forEach(function (d) { byId[d.id] = d; });
    var recent = monthVisits(state.month).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 5);
    var html = '';
    html += '<div class="sectionTitle"><i></i>هدف ' + esc(monthLabel(state.month)) + '</div>';
    html += '<div class="card"><div class="ring">' + ring(s.pct) + '<div><div class="bigNum">' + s.done + '</div>' +
      '<div class="bigLbl">من <b>' + s.target + '</b> زيارة · ' + s.pct + '%</div></div></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, s.pct) + '%"></i></div>' +
      '<div class="bigLbl" style="margin-top:9px">متبقي <b style="color:var(--ink)">' + s.remaining + '</b> زيارة</div></div>';
    html += '<div class="sectionTitle"><i></i>التغطية</div>';
    html += '<div class="card"><div class="ring">' + ring(s.cov, 'var(--good)') + '<div><div class="bigNum" style="font-size:36px">' + s.cov + '%</div>' +
      '<div class="bigLbl">' + s.visited + ' من ' + s.doctors + ' دكتور تمت زيارتهم</div></div></div>' +
      '<div class="legend"><span><i style="background:var(--good)"></i>تمت زيارته</span><span><i style="background:var(--bad)"></i>لم تتم زيارته (' + (s.doctors - s.visited) + ')</span></div></div>';
    html += '<div class="sectionTitle alt"><i></i>التقسيم حسب التخصص</div>';
    html += '<div class="grid2">' + mini('نسا', s.gyn) + mini('جلدية', s.derm) + '</div>';
    html += '<div class="card"><h2>آخر الزيارات</h2>';
    if (!recent.length) html += '<div class="empty">لا توجد زيارات مسجلة هذا الشهر</div>';
    else recent.forEach(function (v) {
      var d = byId[v.doctorId]; if (!d) return;
      html += '<div class="row st-ok"><div class="grow"><div class="nm">' + esc(d.name) + '</div><div class="sub">' + esc(fmtDate(v.date)) + (v.seed ? ' · مرحّل' : '') + '</div></div><span class="tag ' + (d.speciality === 'derm' ? 'derm' : '') + '">' + specLabel(d.speciality) + '</span></div>';
    });
    html += '</div>';
    return html;
  }
  function doctorRow(d, map, mode) {
    var done = map[d.id] || 0, p = pctOf(done, d.target);
    var cls = done >= d.target && d.target > 0 ? 'done' : (done === 0 ? 'none' : '');
    var right = mode === 'log'
      ? '<button class="pill ' + cls + '" data-act="log" data-id="' + d.id + '">＋ سجّل</button>'
      : '<span class="pill ' + cls + '">' + done + ' من ' + d.target + '</span>';
    return '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '" data-act="openDoctor" data-id="' + d.id + '"><div class="grow"><div class="nm">' + esc(d.name) + '</div>' +
      '<div class="sub"><span class="tag ' + (d.speciality === 'derm' ? 'derm' : '') + '">' + specLabel(d.speciality) + '</span> · متبقي ' + Math.max(0, d.target - done) + '</div>' +
      '<div class="bar" style="height:5px;margin-top:6px"><i style="width:' + p + '%"></i></div></div>' + right + '</div>';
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
    var html = '<input class="search" id="lSearch" placeholder="دوّر على دكتور…" value="' + esc(state.lQuery) + '">';
    html += '<div class="hint" style="margin:0 0 8px">دوس «＋ سجّل» عشان تحسب زيارة النهاردة بضغطة واحدة. الأخضر اتزار، الأحمر لسه.</div>';
    html += '<div class="listCard">';
    if (!list.length) html += '<div class="empty">لا يوجد دكاترة</div>';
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
    var html = '<input class="search" id="dSearch" placeholder="بحث بالاسم…" value="' + esc(state.dQuery) + '">';
    html += '<div class="chips">' + chip('all', 'الكل (' + s.doctors + ')') + chip('done', '✓ تمت زيارتهم (' + s.visited + ')', 'good') + chip('none', '✕ لم تتم زيارتهم (' + (s.doctors - s.visited) + ')', 'bad') + '</div>';
    html += '<button class="btn ghost" data-act="addDoctor" style="margin-bottom:12px">＋ إضافة دكتور</button>';
    html += '<div class="listCard">';
    if (!list.length) html += '<div class="empty">مفيش نتائج</div>';
    else list.forEach(function (d) { html += doctorRow(d, map, 'list'); });
    html += '</div>';
    return html;
  }
  function ring(p, color) {
    var r = 34, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, p)) / 100);
    var col = color || 'var(--brand)';
    return '<svg width="86" height="86" viewBox="0 0 86 86"><circle cx="43" cy="43" r="' + r + '" fill="none" stroke="#1b2b2d" stroke-width="9"/>' +
      '<circle cx="43" cy="43" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 43 43)"/></svg>';
  }
  function viewCoverage() {
    var s = stats(state.month), map = doneMap(state.month);
    var html = '';
    html += '<div class="sectionTitle"><i></i>التغطية — كم دكتور شفته</div>';
    html += '<div class="card"><div class="ring">' + ring(s.cov, 'var(--good)') + '<div><div class="bigNum" style="font-size:36px">' + s.cov + '%</div>' +
      '<div class="bigLbl">' + s.visited + ' من ' + s.doctors + ' دكتور</div></div></div>' +
      '<div class="statRow"><span>تمت زيارتهم</span><b style="color:var(--good)">' + s.visited + '</b></div>' +
      '<div class="statRow"><span>لم تتم زيارتهم</span><b style="color:var(--bad)">' + (s.doctors - s.visited) + '</b></div></div>';
    html += '<div class="grid2"><div class="mini"><div class="t">نسا</div><div class="v">' + s.gyn.visited + ' <span style="font-size:14px;color:var(--muted)">/ ' + s.gyn.docs + '</span></div>' +
      '<div class="bar"><i style="width:' + pctOf(s.gyn.visited, s.gyn.docs) + '%"></i></div><div class="s" style="margin-top:7px">' + pctOf(s.gyn.visited, s.gyn.docs) + '% تغطية</div></div>' +
      '<div class="mini"><div class="t">جلدية</div><div class="v">' + s.derm.visited + ' <span style="font-size:14px;color:var(--muted)">/ ' + s.derm.docs + '</span></div>' +
      '<div class="bar"><i style="width:' + pctOf(s.derm.visited, s.derm.docs) + '%"></i></div><div class="s" style="margin-top:7px">' + pctOf(s.derm.visited, s.derm.docs) + '% تغطية</div></div></div>';
    html += '<div class="sectionTitle alt"><i></i>التكرار — كم مرة زرت</div>';
    html += '<div class="card"><div class="ring">' + ring(s.pct) + '<div><div class="bigNum" style="font-size:36px">' + s.done + '</div>' +
      '<div class="bigLbl">من ' + s.target + ' زيارة · ' + s.pct + '%</div></div></div>' +
      '<div class="statRow"><span>زيارات مسجلة</span><b>' + s.done + '</b></div>' +
      '<div class="statRow"><span>الهدف الشهري</span><b>' + s.target + '</b></div>' +
      '<div class="statRow"><span>متبقي</span><b>' + s.remaining + ' زيارة</b></div>' +
      '<div class="statRow"><span>متوسط الزيارات للدكتور اللي تمت زيارته</span><b>' + (s.visited ? (s.done / s.visited).toFixed(1) : '0') + '</b></div></div>';
    html += '<div class="grid2">' + mini('نسا', s.gyn) + mini('جلدية', s.derm) + '</div>';
    html += '<div class="card"><h2>التكرار مقابل هدف كل دكتور</h2>';
    var sorted = state.doctors.slice().sort(function (a, b) {
      var pa = a.target ? (map[a.id] || 0) / a.target : 1, pb = b.target ? (map[b.id] || 0) / b.target : 1;
      return pa - pb;
    });
    if (!sorted.length) html += '<div class="empty">لا يوجد دكاترة</div>';
    sorted.forEach(function (d) {
      var done = map[d.id] || 0;
      html += '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '"><div class="grow"><div class="nm">' + esc(d.name) + '</div><div class="bar" style="height:5px;margin-top:6px"><i style="width:' + pctOf(done, d.target) + '%"></i></div></div>' +
        '<span class="pill ' + (done >= d.target && d.target > 0 ? 'done' : (done === 0 ? 'none' : '')) + '">' + done + ' من ' + d.target + '</span></div>';
    });
    html += '</div>';
    return html;
  }
  function viewEmpty() {
    return '<div class="card"><h2>ابدأ من الأول</h2>' +
      '<div class="hint">ضيف دكاترتك وحدّد هدف كل واحد، أو الصق ليستة جاهزة من الإعدادات. البيانات بتتحفظ على الجهاز ده بس.</div>' +
      '<button class="btn" data-act="addDoctor" style="margin-top:12px">＋ إضافة دكتور</button>' +
      '<button class="btn ghost" data-act="settings" style="margin-top:8px">استيراد / استعادة</button></div>';
  }

  function render() {
    var titles = { home: 'الرئيسية', log: 'تسجيل زيارة', doctors: 'الدكاترة', coverage: 'التغطية' };
    $('#screenTitle').textContent = titles[state.tab] || '';
    $('#monthBtn').textContent = monthLabel(state.month) + ' ▾';
    var m = $('#main');
    if (!state.doctors.length) m.innerHTML = viewEmpty();
    else if (state.tab === 'home') m.innerHTML = viewHome();
    else if (state.tab === 'log') m.innerHTML = viewLog();
    else if (state.tab === 'doctors') m.innerHTML = viewDoctors();
    else m.innerHTML = viewCoverage();
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === state.tab); });
  }

  function openDoctor(id) {
    var d = state.doctors.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var map = doneMap(state.month), done = map[d.id] || 0;
    var hist = monthVisits(state.month).filter(function (v) { return v.doctorId === d.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var html = '<h3>' + esc(d.name) + '</h3>';
    html += '<div class="card"><div class="big"><span class="bigNum" style="font-size:34px">' + done + '</span><span class="bigOf">/ ' + d.target + '</span></div>' +
      '<div class="bar"><i style="width:' + pctOf(done, d.target) + '%"></i></div>' +
      '<div class="bigLbl">متبقي ' + Math.max(0, d.target - done) + ' زيارة · ' + specLabel(d.speciality) + '</div>' +
      '<button class="btn" data-act="log" data-id="' + d.id + '" style="margin-top:12px">＋ تسجيل زيارة النهاردة</button></div>';
    html += '<div class="card"><h2>تعديل البيانات</h2>' +
      '<div class="field"><label>الاسم</label><input id="edName" value="' + esc(d.name) + '"></div>' +
      '<div class="inline"><div class="field"><label>التخصص</label><select id="edSpec"><option value="gyn"' + (d.speciality === 'gyn' ? ' selected' : '') + '>نسا</option><option value="derm"' + (d.speciality === 'derm' ? ' selected' : '') + '>جلدية</option></select></div>' +
      '<div class="field"><label>الهدف الشهري</label><input id="edTarget" type="number" min="0" step="1" inputmode="numeric" value="' + d.target + '"></div></div>' +
      '<button class="btn ghost" data-act="saveDoctor" data-id="' + d.id + '">حفظ التعديلات</button></div>';
    html += '<div class="card"><h2>الزيارات (' + hist.length + ')</h2>';
    if (!hist.length) html += '<div class="empty">لا زيارات مسجلة هذا الشهر</div>';
    hist.forEach(function (v) {
      html += '<div class="row"><div class="grow"><div class="nm" style="font-size:14px">' + esc(fmtDate(v.date)) + (v.seed ? ' <span class="tag">مرحّل</span>' : '') + '</div></div>' +
        '<button class="btn small danger" data-act="delVisit" data-id="' + v.id + '">حذف</button></div>';
    });
    html += '</div>';
    html += '<button class="btn danger" data-act="delDoctor" data-id="' + d.id + '">حذف الدكتور وكل زياراته</button>';
    html += '<button class="btn ghost" data-act="closeSheet" style="margin-top:8px">إغلاق</button>';
    openSheet(html);
  }

  function openAddDoctor() {
    openSheet('<h3>إضافة دكتور</h3><div class="card">' +
      '<div class="field"><label>الاسم</label><input id="nName" placeholder="اسم الدكتور أو المركز"></div>' +
      '<div class="inline"><div class="field"><label>التخصص</label><select id="nSpec"><option value="gyn">نسا</option><option value="derm">جلدية</option></select></div>' +
      '<div class="field"><label>الهدف الشهري</label><input id="nTarget" type="number" min="1" step="1" inputmode="numeric" value="1"></div></div>' +
      '<button class="btn" data-act="createDoctor">إضافة</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">إلغاء</button>');
  }

  function openMonth() {
    openSheet('<h3>الشهر</h3><div class="card" style="text-align:center">' +
      '<div style="font-size:20px;font-weight:800;margin-bottom:12px">' + esc(monthLabel(state.month)) + '</div>' +
      '<div class="inline"><button class="btn ghost" data-act="shiftMonth" data-n="-1">الشهر السابق</button>' +
      '<button class="btn ghost" data-act="shiftMonth" data-n="1">الشهر التالي</button></div>' +
      '<button class="btn ghost" data-act="nowMonth" style="margin-top:8px">الشهر الحالي</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">إغلاق</button>');
  }

  function openSettings() {
    var data = JSON.stringify({ v: 1, doctors: state.doctors, visits: state.visits });
    var html = '<h3>النسخ الاحتياطي والاستيراد</h3>';
    html += '<div class="card"><h2>نسخة احتياطية (نص)</h2><div class="hint">انسخ النص ده واحفظه في مكان آمن.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="backupText" readonly>' + esc(data) + '</textarea></div>' +
      '<div class="inline"><button class="btn ghost" data-act="copyBackup">نسخ</button><button class="btn ghost" data-act="shareBackup">مشاركة</button></div></div>';
    html += '<div class="card"><h2>استعادة / استيراد</h2><div class="hint">الصق نسخة احتياطية (JSON)، أو ليستة دكاترة سطر لكل واحد: الاسم، التخصص، الهدف.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="restoreText" placeholder=\'{"v":1,"doctors":[...],"visits":[...]}\'></textarea></div>' +
      '<button class="btn" data-act="restore">استعادة</button>' +
      '<div class="hint" style="margin-top:8px">لو النص ليستة دكاترة بس، بيتضافوا للموجود من غير مسح.</div></div>';
    html += '<div class="card"><h2>البيانات</h2>' +
      '<div class="statRow"><span>عدد الدكاترة</span><b>' + state.doctors.length + '</b></div>' +
      '<div class="statRow"><span>عدد الزيارات المسجلة</span><b>' + state.visits.length + '</b></div>' +
      '<div class="hint">كل البيانات محفوظة على جهازك بس.</div>' +
      '<button class="btn danger" data-act="wipe" style="margin-top:10px">مسح كل البيانات</button></div>';
    html += '<button class="btn ghost" data-act="closeSheet">إغلاق</button>';
    openSheet(html);
  }

  function logVisit(id) {
    var d = state.doctors.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var v = { id: uid(), doctorId: id, date: iso(new Date()), seed: 0 };
    state.visits.push(v); save(); closeSheet(); render();
    toast('تم تسجيل زيارة: ' + d.name, 'تراجع', function () {
      state.visits = state.visits.filter(function (x) { return x.id !== v.id; });
      save(); render();
    });
  }

  function mapDoctor(d) {
    if (typeof d === 'string') return { id: uid(), name: d, speciality: 'gyn', target: 1 };
    return { id: d.id || uid(), name: String(d.name || '').trim(), speciality: (d.speciality === 'gyn' || d.speciality === 'derm') ? d.speciality : specFromRaw(d.speciality), target: Math.max(0, parseInt(d.target, 10) || 0) };
  }

  function parseImport(text) {
    var t = String(text || '').trim();
    if (!t) return { error: 'مفيش نص' };
    if (t.charAt(0) === '{' || t.charAt(0) === '[') {
      var o;
      try { o = JSON.parse(t); } catch (e) { return { error: 'صيغة JSON غير سليمة' }; }
      if (Array.isArray(o)) return { doctors: o.map(mapDoctor) };
      if (o && Array.isArray(o.doctors)) return { full: { doctors: o.doctors.map(mapDoctor), visits: (o.visits || []).filter(function (v) { return v && v.doctorId; }).map(function (v) { return { id: v.id || uid(), doctorId: v.doctorId, date: v.date || iso(new Date()), seed: v.seed ? 1 : 0 }; }) } };
      return { error: 'الصيغة غير معروفة' };
    }
    var docs = [];
    t.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var p = line.split(/[,،\t;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!p.length) return;
      docs.push({ id: uid(), name: p[0], speciality: specFromRaw(p[1] || ''), target: Math.max(1, parseInt(p[2], 10) || 1) });
    });
    if (!docs.length) return { error: 'مفيش سطور مفهومة' };
    return { doctors: docs };
  }

  function doRestore() {
    var txt = $('#restoreText');
    if (!txt) return;
    var r = parseImport(txt.value);
    if (r.error) { toast('مش فاهم النص: ' + r.error); return; }
    if (r.full) {
      state.doctors = r.full.doctors;
      state.visits = r.full.visits;
    } else {
      var known = {};
      state.doctors.forEach(function (d) { known[d.name] = 1; });
      var added = 0;
      r.doctors.forEach(function (d) { if (!known[d.name]) { state.doctors.push(d); added++; } });
      toast('تمت إضافة ' + added + ' دكتور');
    }
    save(); closeSheet(); render();
    toast('تمت الاستعادة');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('تم النسخ'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('اختار النص وانسخه يدوي'); }
    document.body.removeChild(ta);
  }

  function onAction(act, node) {
    var id = node.getAttribute('data-id');
    if (act === 'log') { logVisit(id); return; }
    if (act === 'openDoctor') { openDoctor(id); return; }
    if (act === 'addDoctor') { openAddDoctor(); return; }
    if (act === 'filter') { state.dFilter = node.getAttribute('data-f'); render(); return; }
    if (act === 'createDoctor') {
      var name = ($('#nName') || {}).value || '';
      if (!name.trim()) { toast('اكتب الاسم'); return; }
      state.doctors.push({ id: uid(), name: name.trim(), speciality: ($('#nSpec') || {}).value === 'derm' ? 'derm' : 'gyn', target: Math.max(1, parseInt(($('#nTarget') || {}).value, 10) || 1) });
      save(); closeSheet(); render(); toast('تمت إضافة الدكتور'); return;
    }
    if (act === 'saveDoctor') {
      var d = state.doctors.filter(function (x) { return x.id === id; })[0];
      if (!d) return;
      var nm = ($('#edName') || {}).value || d.name;
      d.name = nm.trim() || d.name;
      d.speciality = ($('#edSpec') || {}).value === 'derm' ? 'derm' : 'gyn';
      d.target = Math.max(0, parseInt(($('#edTarget') || {}).value, 10) || 0);
      save(); closeSheet(); render(); toast('تم الحفظ'); return;
    }
    if (act === 'delVisit') {
      state.visits = state.visits.filter(function (v) { return v.id !== id; });
      save(); render(); openDoctor(node.getAttribute('data-doc')); return;
    }
    if (act === 'delDoctor') {
      var dd = state.doctors.filter(function (x) { return x.id === id; })[0];
      if (!dd) return;
      if (!confirm('تحذف ' + dd.name + ' وكل زياراته؟')) return;
      state.doctors = state.doctors.filter(function (x) { return x.id !== id; });
      state.visits = state.visits.filter(function (v) { return v.doctorId !== id; });
      save(); closeSheet(); render(); toast('تم الحذف'); return;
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
      if (navigator.share) navigator.share({ title: 'نسخة احتياطية - الزيارات', text: txt }).catch(function () {});
      else copyText(txt);
      return;
    }
    if (act === 'restore') { doRestore(); return; }
    if (act === 'wipe') {
      if (!confirm('هتمسح كل الدكاترة والزيارات من الجهاز. متأكد؟')) return;
      state.doctors = []; state.visits = [];
      save(); closeSheet(); render(); toast('تم المسح'); return;
    }
  }

  document.addEventListener('click', function (e) {
    var node = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!node) return;
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') return;
    onAction(node.getAttribute('data-act'), node);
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
        if (ok) { render(); toast('تم تحميل الليستة: ' + state.doctors.length + ' دكتور'); }
        else toast('تعذر تحميل الليستة من اللينك');
      });
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    }
  }
  boot();
})();
