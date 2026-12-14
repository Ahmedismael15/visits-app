(function () {
  'use strict';
  var TEAM = 'visits_team_v1';
  var GOAL_COV = 95, GOAL_FREQ = 90;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function monthLabel(m) {
    var p = String(m || '').split('-');
    if (p.length !== 2) return '';
    return MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function mcolor(p, goal) { return p >= goal ? 'var(--good)' : 'var(--brand)'; }

  var toastTimer = null;
  function toast(msg) {
    var box = $('#toast');
    $('#toastText').textContent = msg;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; }, 4200);
  }
  function openSheet(html) { $('#sheet').innerHTML = html; $('#sheetWrap').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; }

  // ---- codes shared with the rep app ----
  function b64urlDecode(str) {
    var t = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var bin = atob(t), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function loadTeam() {
    try { var raw = localStorage.getItem(TEAM); return raw ? JSON.parse(raw) : { reps: {} }; }
    catch (e) { return { reps: {} }; }
  }
  function saveTeam(o) {
    try { localStorage.setItem(TEAM, JSON.stringify(o)); }
    catch (e) { toast('Could not save on this device'); }
  }
  function repStats(rep) {
    if (!rep.d.length && rep.s) {
      return { doctors: 0, visited: 0, complete: 0, visits: rep.s.visits || 0, target: 0,
        cov: rep.s.cov || 0, freq: rep.s.freq || 0, summary: true };
    }
    var total = rep.d.length, visited = 0, complete = 0, visits = 0, target = 0;
    rep.d.forEach(function (x) {
      var t = x[2] || 0, done = x[3] || 0;
      visits += done; target += t;
      if (done > 0) visited++;
      if (t > 0 && done >= t) complete++;
    });
    return {
      doctors: total, visited: visited, complete: complete, visits: visits, target: target,
      cov: total ? Math.round(visited / total * 100) : 0,
      freq: total ? Math.round(complete / total * 100) : 0
    };
  }

  // names arrive from codes and from a roster, spelled differently: compare them loosely
  function normName(v) {
    var t = String(v || '').toLowerCase().trim();
    t = t.replace(/^(dr|doctor|د|دكتور|الدكتور)[ .]*/i, '');
    t = t.replace(/[\u064B-\u0652\u0640]/g, '');
    t = t.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
    t = t.replace(/[_.\-،,()\[\]]/g, ' ');
    return t.replace(/\s+/g, ' ').trim();
  }
  function repAliases(rep) {
    var list = (rep && rep.alias) || [];
    return list.map(normName);
  }
  function findRepKey(team, name) {
    var n = normName(name);
    if (!n) return null;
    var keys = Object.keys(team.reps);
    for (var i = 0; i < keys.length; i++) {
      if (normName(team.reps[keys[i]].name) === n) return keys[i];
    }
    for (var j = 0; j < keys.length; j++) {
      if (repAliases(team.reps[keys[j]]).indexOf(n) >= 0) return keys[j];
    }
    var part = keys.filter(function (k) {
      var a = normName(team.reps[k].name);
      return a && (a.indexOf(n) >= 0 || n.indexOf(a) >= 0);
    });
    return part.length === 1 ? part[0] : null;
  }
  function addRosterNames(names) {
    var team = loadTeam(), added = 0;
    names.forEach(function (raw) {
      var name = String(raw || '').trim();
      if (!name) return;
      if (findRepKey(team, name)) return;
      var key = normName(name) || name.toLowerCase();
      if (team.reps[key]) return;
      team.reps[key] = { name: name, m: '', t: 0, d: [] };
      added++;
    });
    saveTeam(team);
    closeSheet();
    render();
    toast(added ? 'Roster: ' + added + ' added' : 'Roster: everyone is already listed');
  }
  // a rep typed his name differently from the roster: fold his numbers into the right entry
  function linkRep(fromKey, toKey) {
    var team = loadTeam(), from = team.reps[fromKey], to = team.reps[toKey];
    if (!from || !to || fromKey === toKey) return;
    var alias = (to.alias || []).slice();
    [from.name].concat(from.alias || []).forEach(function (a) {
      if (a && normName(a) !== normName(to.name) && alias.indexOf(a) < 0) alias.push(a);
    });
    to.alias = alias;
    if ((from.t || 0) > (to.t || 0) && ((from.d && from.d.length) || from.s)) { to.d = from.d || []; to.m = from.m; to.t = from.t; to.s = from.s || null; }
    delete team.reps[fromKey];
    saveTeam(team);
    closeSheet();
    render();
    toast('Linked to ' + to.name);
  }
  function openLink(key) {
    var team = loadTeam(), rep = team.reps[key];
    if (!rep) return;
    var others = Object.keys(team.reps).filter(function (k) { return k !== key; });
    var html = '<h3>Link to a team member</h3>' +
      '<div class="card"><div class="hint">Pick the name this code belongs to. The numbers move to that person and his name stops appearing twice.</div></div>';
    others.forEach(function (k) {
      var o = team.reps[k];
      html += '<button class="btn ghost repBtn" data-act="linkRep" data-from="' + esc(key) + '" data-to="' + esc(k) + '">' + esc(o.name) + '</button>';
    });
    html += '<button class="btn ghost" data-act="closeSheet">Cancel</button>';
    openSheet(html);
  }

  function namesFromGrid(grid) {
    var out = [];
    grid.forEach(function (row) {
      var cells = (row || []).map(function (c) { return String(c == null ? '' : c).trim(); }).filter(function (c) { return c !== ''; });
      if (!cells.length) return;
      var first = cells[0];
      if (/^(name|names|rep|reps|rep name|employee|employees|doctor|الاسم|اسم|المندوب|اسم المندوب|الموظف)$/i.test(first)) return;
      if (/^\d+$/.test(first) && cells[1]) { out.push(cells[1]); return; }
      out.push(first);
    });
    return out;
  }
  // first run: ask for the team once, keep it on this device only
  function openSetup(prefill) {
    openSheet('<h3>Your team</h3>' +
      '<div class="card"><h2>Add your reps once</h2>' +
      '<div class="hint">One name per line. This stays on this phone, it is not published anywhere. Every rep then appears in the list from the start and his numbers fill in when he sends his code.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="rosterText" placeholder="One name per line">' + esc(prefill || '') + '</textarea></div>' +
      '<button class="btn" data-act="saveSetup">Save team</button></div>' +
      '<button class="btn ghost" data-act="skipSetup">Skip for now</button>');
  }
  function markSetup() {
    var team = loadTeam();
    team.setupDone = true;
    saveTeam(team);
    try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  function openRoster() {
    var team = loadTeam();
    var listed = Object.keys(team.reps).length;
    openSheet('<h3>Roster</h3>' +
      '<div class="card"><h2>Paste your team</h2>' +
      '<div class="hint">One name per line. Every rep then appears in the list from the start; his numbers fill in when he sends his code. ' + (listed ? listed + ' already listed.' : '') + '</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="rosterText" placeholder="One name per line"></textarea></div>' +
      '<button class="btn" data-act="saveRoster">Save roster</button></div>' +
      '<div class="card"><h2>Or pick a file</h2>' +
      '<div class="hint">An Excel or CSV file with the names in the first column.</div>' +
      '<input id="rosterFile" type="file" accept=".csv,.xlsx,.xls,.xlsm,.ods,text/csv" style="margin-top:8px;width:100%;color:var(--ink);font:inherit"></div>' +
      '<button class="btn ghost" data-act="closeSheet">Close</button>');
  }
  var xlsxPromise = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(true);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise(function (done) {
      var s = document.createElement('script');
      s.src = '../xlsx.full.min.js';
      s.onload = function () { done(!!window.XLSX); };
      s.onerror = function () { done(false); };
      document.head.appendChild(s);
    });
    return xlsxPromise;
  }

  // short code from the rep app: 9 digits of numbers plus a check digit
  function luhnOk(str) {
    var sum = 0, dbl = false;
    for (var i = str.length - 1; i >= 0; i--) {
      var d = str.charCodeAt(i) - 48;
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d; dbl = !dbl;
    }
    return sum % 10 === 0;
  }
  function parseShortCode(str) {
    if (!/^\d{10}$/.test(str) || !luhnOk(str)) return null;
    var n = parseInt(str.slice(0, 9), 10) - 100000000;
    if (!(n >= 0)) return null;
    var vis = n % 512; n = (n - vis) / 512;
    var freq = n % 128; n = (n - freq) / 128;
    var cov = n % 128; n = (n - cov) / 128;
    var idx = n;
    if (cov > 100 || freq > 100 || idx < 0 || idx > 63) return null;
    var y = 2026 + Math.floor(idx / 12), mo = (idx % 12) + 1;
    return { m: y + '-' + (mo < 10 ? '0' : '') + mo, cov: cov, freq: freq, visits: vis };
  }
  var pendingSummary = null;
  function askWho(sum) {
    pendingSummary = sum;
    var team = loadTeam();
    var keys = Object.keys(team.reps);
    var html = '<h3>Who sent this code?</h3>' +
      '<div class="card"><div class="hint">' + esc(monthLabel(sum.m)) + ' · coverage ' + sum.cov + '% · frequency ' + sum.freq + '% · ' + sum.visits + (sum.visits === 1 ? ' visit' : ' visits') +
      '. The short code does not carry a name, so pick the rep it came from.</div></div>';
    if (keys.length) {
      keys.forEach(function (k) {
        html += '<button class="btn ghost repBtn" data-act="pickRep" data-key="' + esc(k) + '">' + esc(team.reps[k].name) + '</button>';
      });
    } else {
      html += '<div class="card"><div class="field"><label>Rep name</label><input id="newRepName" dir="auto" placeholder="Name"></div>' +
        '<button class="btn" data-act="pickNewRep">Save</button></div>';
    }
    html += '<button class="btn ghost" data-act="closeSheet">Cancel</button>';
    openSheet(html);
  }
  function applySummary(key, name) {
    var sum = pendingSummary;
    if (!sum) { closeSheet(); return; }
    var team = loadTeam();
    var cur = team.reps[key];
    if (cur && cur.m && cur.m > sum.m) { toast('Already newer on this phone'); closeSheet(); return; }
    var hadList = !!(cur && cur.d && cur.d.length);
    team.reps[key] = { name: name, m: sum.m, t: Date.now(), d: [], s: { cov: sum.cov, freq: sum.freq, visits: sum.visits } };
    pendingSummary = null;
    saveTeam(team);
    closeSheet();
    render();
    toast(hadList ? 'Saved for ' + name + ' · doctor list replaced' : 'Saved for ' + name);
  }

  function addCodes(text) {
    var raw = String(text || '');
    if (!/MYKPIS1\./.test(raw)) {
      var nums = raw.match(/\d{10}/g) || [];
      for (var i = 0; i < nums.length; i++) {
        var sum = parseShortCode(nums[i]);
        if (sum) { askWho(sum); return; }
      }
      if (nums.length) { toast('That number is not a valid code'); return; }
    }
    var codes = String(text || '').match(/MYKPIS1\.[A-Za-z0-9\-_]+/g) || [];
    if (!codes.length) { toast('No team code found in that text'); return; }
    var team = loadTeam(), added = 0, updated = 0, stale = 0;
    codes.forEach(function (code) {
      var obj = null;
      try { obj = JSON.parse(b64urlDecode(code.slice(8))); } catch (e) { obj = null; }
      if (!obj || !obj.n || !obj.d || !obj.d.length) return;
      var found = findRepKey(team, obj.n);
      var key = found || String(obj.n).trim().toLowerCase();
      var cur = team.reps[key];
      if (cur && cur.m && obj.m && cur.m > obj.m) { stale++; return; }
      if (cur && cur.d && cur.d.length) updated++; else added++;
      team.reps[key] = { name: cur ? cur.name : String(obj.n).trim(), m: obj.m || '', t: obj.t || Date.now(), d: obj.d };
    });
    if (!added && !updated && !stale) { toast('That code could not be read'); return; }
    saveTeam(team);
    closeSheet();
    render();
    var parts = [];
    if (added) parts.push(added + ' added');
    if (updated) parts.push(updated + ' updated');
    if (stale) parts.push(stale + ' already newer');
    toast('Team: ' + parts.join(' · '));
  }

  function openAdd() {
    openSheet('<h3>Add a rep</h3>' +
      '<div class="card"><div class="hint">Paste the code a rep sends you on WhatsApp. Pasting the same rep again updates his numbers, it does not duplicate him.</div>' +
      '<div class="field" style="margin-top:8px"><textarea id="teamText" placeholder="10 digits, or MYKPIS1.…"></textarea></div>' +
      '<button class="btn" data-act="addTeam">Add to team</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">Cancel</button>');
  }

  function openRep(key) {
    var team = loadTeam(), rep = team.reps[key];
    if (!rep) return;
    var st = repStats(rep);
    var html = '<h3 dir="auto">' + esc(rep.name) + '</h3>' +
      '<div class="card"><h2>' + esc(monthLabel(rep.m)) + '</h2>' +
      '<div class="statRow"><span>Coverage</span><b style="color:' + mcolor(st.cov, GOAL_COV) + '">' + st.cov + '%' + (st.summary ? '' : ' (' + st.visited + ' of ' + st.doctors + ')') + '</b></div>' +
      '<div class="statRow"><span>Frequency</span><b style="color:' + mcolor(st.freq, GOAL_FREQ) + '">' + st.freq + '%' + (st.summary ? '' : ' (' + st.complete + ' done)') + '</b></div>' +
      '<div class="statRow"><span>Visits</span><b>' + st.visits + '</b></div>' +
      (st.summary ? '' : '<div class="statRow"><span>Target</span><b>' + st.target + '</b></div>') + '</div>' +
      (st.summary ? '<div class="card"><div class="hint">He sent the short code, so the doctor list is not included. Ask him for the full code if you need to see every doctor.</div></div>' : '<div class="card"><h2>Doctors</h2>');
    rep.d.slice().sort(function (a, b) { return String(a[0]).localeCompare(String(b[0]), 'ar'); }).forEach(function (x) {
      var t = x[2] || 0, done = x[3] || 0;
      html += '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '"><div class="grow"><div class="nm" dir="auto">' + esc(x[0]) + '</div>' +
        '<div class="sub"><span class="tag ' + (x[1] === 'd' ? 'derm' : '') + '">' + (x[1] === 'd' ? 'Derma' : 'Gyna') + '</span></div></div>' +
        '<span class="pill ' + (t > 0 && done >= t ? 'done' : (done === 0 ? 'none' : '')) + '">' + done + ' of ' + t + '</span></div>';
    });
    if (!st.summary) html += '</div>';
    if (!st.summary && Object.keys(team.reps).length > 1) {
      html += '<button class="btn ghost" data-act="openLink" data-rep="' + esc(key) + '">Wrong name? Link to a team member</button>';
    }
    html += '<button class="btn ghost" data-act="closeSheet">Close</button>';
    openSheet(html);
  }

  function render() {
    var team = loadTeam();
    var keys = Object.keys(team.reps);
    var main = $('#main');
    if (!keys.length) {
      $('#subtitle').textContent = 'No reps yet';
      main.innerHTML = '<div class="card"><h2>No reps yet</h2>' +
        '<div class="hint">Add your team once, then every rep appears by name. His numbers fill in when he sends his code.</div>' +
        '<button class="btn" data-act="openRoster" style="margin-top:12px">Add the team roster</button>' +
        '<button class="btn ghost" data-act="openAdd" style="margin-top:8px">Paste a rep code</button></div>';
      return;
    }
    var all = keys.map(function (k) { var rp = team.reps[k]; return { key: k, rep: rp, st: repStats(rp), has: !!((rp.d && rp.d.length) || rp.s) }; });
    var reported = all.filter(function (r) { return r.has; });
    var waiting = all.filter(function (r) { return !r.has; });
    var totalVisits = 0, covSum = 0, freqSum = 0, months = {};
    reported.forEach(function (r) { totalVisits += r.st.visits; covSum += r.st.cov; freqSum += r.st.freq; if (r.rep.m) months[r.rep.m] = 1; });
    var avgCov = reported.length ? Math.round(covSum / reported.length) : 0;
    var avgFreq = reported.length ? Math.round(freqSum / reported.length) : 0;
    var monthTxt = Object.keys(months).length === 1 ? monthLabel(Object.keys(months)[0]) : (reported.length ? 'latest from each rep' : 'waiting for codes');
    $('#subtitle').textContent = monthTxt;

    var html = '<div class="card hero">' +
      '<div class="heroRow">' +
      '<div class="heroCell"><div class="n">' + all.length + '</div><div class="l">' + (all.length === 1 ? 'rep' : 'reps') + '</div></div>' +
      '<div class="heroCell"><div class="n">' + totalVisits + '</div><div class="l">visits</div></div>' +
      '</div>' +
      '<div class="statRow"><span>Average coverage</span><b' + (reported.length ? ' style="color:' + mcolor(avgCov, GOAL_COV) + '"' : ' class="muted"') + '>' + (reported.length ? avgCov + '%' : '—') + '</b></div>' +
      '<div class="statRow"><span>Average frequency</span><b' + (reported.length ? ' style="color:' + mcolor(avgFreq, GOAL_FREQ) + '"' : ' class="muted"') + '>' + (reported.length ? avgFreq + '%' : '—') + '</b></div>' +
      '<div class="statRow"><span>Reported</span><b>' + reported.length + ' of ' + all.length + '</b></div></div>';

    if (reported.length) {
      html += '<div class="sortHint">Lowest coverage first</div>';
      reported.sort(function (a, b) { return a.st.cov - b.st.cov || String(a.rep.name).localeCompare(String(b.rep.name), 'ar'); });
      reported.forEach(function (r) {
        html += '<div class="card repCard" data-act="openRep" data-rep="' + esc(r.key) + '">' +
          '<div class="row" style="border-bottom:0;padding:0">' +
          '<div class="grow"><div class="nm" style="font-size:16px">' + esc(r.rep.name) + '</div>' +
          '<div class="sub">' + esc(monthLabel(r.rep.m)) + ' · ' + r.st.visits + (r.st.visits === 1 ? ' visit' : ' visits') + (r.st.summary ? ' · short code' : ' · ' + r.st.doctors + ' doctors') + '</div></div>' +
          '<span class="pill">▸</span></div>' +
          '<div class="metricRow">' +
          '<div class="metric"><div class="t">Coverage</div><div class="v" style="color:' + mcolor(r.st.cov, GOAL_COV) + '">' + r.st.cov + '%</div>' +
          '<div class="bar"><i style="width:' + Math.min(100, r.st.cov) + '%;' + (r.st.cov >= GOAL_COV ? 'background:var(--good)' : '') + '"></i></div></div>' +
          '<div class="metric"><div class="t">Frequency</div><div class="v" style="color:' + mcolor(r.st.freq, GOAL_FREQ) + '">' + r.st.freq + '%</div>' +
          '<div class="bar"><i style="width:' + Math.min(100, r.st.freq) + '%;' + (r.st.freq >= GOAL_FREQ ? 'background:var(--good)' : '') + '"></i></div></div>' +
          '</div></div>';
      });
    }

    if (waiting.length) {
      html += '<div class="sectionTitle"><i></i>Not reported yet (' + waiting.length + ')</div>';
      waiting.forEach(function (r) {
        html += '<div class="card repCard" data-act="openRep" data-rep="' + esc(r.key) + '" style="padding:12px 14px">' +
          '<div class="row" style="border-bottom:0;padding:0">' +
          '<div class="grow"><div class="nm" style="font-size:15px">' + esc(r.rep.name) + '</div>' +
          '<div class="sub">No data yet</div></div>' +
          '<span class="pill none">—</span></div></div>';
      });
    }

    html += '<div class="inline" style="margin-top:4px">' +
      '<button class="btn ghost" data-act="openAdd">＋ Paste a code</button>' +
      '<button class="btn ghost" data-act="openRoster">Roster</button></div>';
    main.innerHTML = html;
  }

  function onAction(act, node) {
    if (act === 'openAdd') { openAdd(); return; }
    if (act === 'addTeam') { var t = $('#teamText'); addCodes(t ? t.value : ''); return; }
    if (act === 'openRep') { openRep(node.getAttribute('data-rep')); return; }
    if (act === 'openRoster') { openRoster(); return; }
    if (act === 'saveRoster') {
      var ta = $('#rosterText');
      var names = String(ta ? ta.value : '').split(/\r?\n|،|;/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (!names.length) { toast('Add at least one name'); return; }
      addRosterNames(names);
      return;
    }
    if (act === 'openLink') { openLink(node.getAttribute('data-rep')); return; }
    if (act === 'linkRep') { linkRep(node.getAttribute('data-from'), node.getAttribute('data-to')); return; }
    if (act === 'saveSetup') {
      var st = $('#rosterText');
      var list = String(st ? st.value : '').split(/\r?\n|،|;/).map(function (x) { return x.trim(); }).filter(Boolean);
      markSetup();
      if (!list.length) { closeSheet(); render(); return; }
      addRosterNames(list);
      return;
    }
    if (act === 'skipSetup') { markSetup(); closeSheet(); render(); return; }
    if (act === 'pickRep') {
      var pk = node.getAttribute('data-key');
      var tm = loadTeam();
      applySummary(pk, (tm.reps[pk] || {}).name || pk);
      return;
    }
    if (act === 'pickNewRep') {
      var nn = (($('#newRepName') || {}).value || '').trim();
      if (!nn) { toast('Type a name'); return; }
      var team2 = loadTeam(), existing = findRepKey(team2, nn);
      applySummary(existing || normName(nn) || nn.toLowerCase(), nn);
      return;
    }
    if (act === 'closeSheet') { closeSheet(); return; }
  }

  document.addEventListener('click', function (e) {
    var node = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!node) return;
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') return;
    onAction(node.getAttribute('data-act'), node);
  });
  $('#addBtn').addEventListener('click', openAdd);
  $('#sheetBackdrop').addEventListener('click', closeSheet);

  document.addEventListener('change', function (e) {
    if (e.target.id !== 'rosterFile' || !e.target.files || !e.target.files[0]) return;
    var file = e.target.files[0];
    var fb = new FileReader();
    fb.onload = function () {
      var bytes = new Uint8Array(fb.result);
      var isZip = bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b;
      var isOle = bytes.length > 3 && bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;
      if (!isZip && !isOle) {
        var fr = new FileReader();
        fr.onload = function () {
          addRosterNames(String(fr.result || '').split(/\r?\n/).map(function (l) { return l.split(/[,،;\t]/)[0]; }));
          e.target.value = '';
        };
        fr.readAsText(file);
        return;
      }
      loadXlsx().then(function (ok) {
        if (!ok) { toast('Could not open the spreadsheet reader'); return; }
        try {
          var wb = XLSX.read(bytes, { type: 'array' });
          var rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '', blankrows: false });
          addRosterNames(namesFromGrid(rows));
          e.target.value = '';
        } catch (err) { toast('Could not read that spreadsheet'); }
      });
    };
    fb.readAsArrayBuffer(file);
  });

  var bootTeam = loadTeam();
  if (!bootTeam.setupDone) {
    var pre = '';
    try {
      var mm = (location.hash || '').match(/^#r=(.+)$/);
      if (mm) pre = (JSON.parse(b64urlDecode(mm[1])) || []).join('\n');
    } catch (e) { pre = ''; }
    openSetup(pre);
  }
  render();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;
      reloaded = true; location.reload();
    });
  }
})();
