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

  function addCodes(text) {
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
      team.reps[key] = { name: String(obj.n).trim(), m: obj.m || '', t: obj.t || Date.now(), d: obj.d };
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
      '<div class="field" style="margin-top:8px"><textarea id="teamText" placeholder="MYKPIS1.…"></textarea></div>' +
      '<button class="btn" data-act="addTeam">Add to team</button></div>' +
      '<button class="btn ghost" data-act="closeSheet">Cancel</button>');
  }

  function openRep(key) {
    var team = loadTeam(), rep = team.reps[key];
    if (!rep) return;
    var st = repStats(rep);
    var html = '<h3 dir="auto">' + esc(rep.name) + '</h3>' +
      '<div class="card"><h2>' + esc(monthLabel(rep.m)) + '</h2>' +
      '<div class="statRow"><span>Coverage</span><b style="color:' + mcolor(st.cov, GOAL_COV) + '">' + st.cov + '% (' + st.visited + ' of ' + st.doctors + ')</b></div>' +
      '<div class="statRow"><span>Frequency</span><b style="color:' + mcolor(st.freq, GOAL_FREQ) + '">' + st.freq + '% (' + st.complete + ' done)</b></div>' +
      '<div class="statRow"><span>Visits</span><b>' + st.visits + '</b></div>' +
      '<div class="statRow"><span>Target</span><b>' + st.target + '</b></div></div>' +
      '<div class="card"><h2>Doctors</h2>';
    rep.d.slice().sort(function (a, b) { return String(a[0]).localeCompare(String(b[0]), 'ar'); }).forEach(function (x) {
      var t = x[2] || 0, done = x[3] || 0;
      html += '<div class="row ' + (done > 0 ? 'st-ok' : 'st-none') + '"><div class="grow"><div class="nm" dir="auto">' + esc(x[0]) + '</div>' +
        '<div class="sub"><span class="tag ' + (x[1] === 'd' ? 'derm' : '') + '">' + (x[1] === 'd' ? 'Derma' : 'Gyna') + '</span></div></div>' +
        '<span class="pill ' + (t > 0 && done >= t ? 'done' : (done === 0 ? 'none' : '')) + '">' + done + ' of ' + t + '</span></div>';
    });
    html += '</div><button class="btn ghost" data-act="closeSheet">Close</button>';
    openSheet(html);
  }

  function render() {
    var team = loadTeam();
    var keys = Object.keys(team.reps);
    var main = $('#main');
    if (!keys.length) {
      $('#subtitle').textContent = 'No reps yet';
      main.innerHTML = '<div class="card"><h2>No reps yet</h2>' +
        '<div class="hint">Tap ＋ and paste the code a rep sends you. Each code carries his name, his month, his doctors and their visits.</div>' +
        '<button class="btn" data-act="openAdd" style="margin-top:12px">Add a rep</button></div>';
      return;
    }
    var reps = keys.map(function (k) { return { key: k, rep: team.reps[k], st: repStats(team.reps[k]) }; });
    var totalVisits = 0, covSum = 0, freqSum = 0, months = {};
    reps.forEach(function (r) { totalVisits += r.st.visits; covSum += r.st.cov; freqSum += r.st.freq; if (r.rep.m) months[r.rep.m] = 1; });
    var avgCov = Math.round(covSum / reps.length), avgFreq = Math.round(freqSum / reps.length);
    var monthTxt = Object.keys(months).length === 1 ? monthLabel(Object.keys(months)[0]) : 'latest from each rep';
    $('#subtitle').textContent = monthTxt;

    var html = '<div class="card hero">' +
      '<div class="heroRow">' +
      '<div class="heroCell"><div class="n">' + reps.length + '</div><div class="l">' + (reps.length === 1 ? 'rep' : 'reps') + '</div></div>' +
      '<div class="heroCell"><div class="n">' + totalVisits + '</div><div class="l">visits</div></div>' +
      '</div>' +
      '<div class="statRow"><span>Average coverage</span><b style="color:' + mcolor(avgCov, GOAL_COV) + '">' + avgCov + '%</b></div>' +
      '<div class="statRow"><span>Average frequency</span><b style="color:' + mcolor(avgFreq, GOAL_FREQ) + '">' + avgFreq + '%</b></div></div>';

    html += '<div class="sortHint">Lowest coverage first</div>';
    reps.sort(function (a, b) { return a.st.cov - b.st.cov || String(a.rep.name).localeCompare(String(b.rep.name), 'ar'); });
    reps.forEach(function (r) {
      html += '<div class="card repCard" data-act="openRep" data-rep="' + esc(r.key) + '">' +
        '<div class="row" style="border-bottom:0;padding:0">' +
        '<div class="grow"><div class="nm" style="font-size:16px">' + esc(r.rep.name) + '</div>' +
        '<div class="sub">' + esc(monthLabel(r.rep.m)) + ' · ' + r.st.visits + (r.st.visits === 1 ? ' visit' : ' visits') + ' · ' + r.st.doctors + ' doctors</div></div>' +
        '<span class="pill">▸</span></div>' +
        '<div class="metricRow">' +
        '<div class="metric"><div class="t">Coverage</div><div class="v" style="color:' + mcolor(r.st.cov, GOAL_COV) + '">' + r.st.cov + '%</div>' +
        '<div class="bar"><i style="width:' + Math.min(100, r.st.cov) + '%;' + (r.st.cov >= GOAL_COV ? 'background:var(--good)' : '') + '"></i></div></div>' +
        '<div class="metric"><div class="t">Frequency</div><div class="v" style="color:' + mcolor(r.st.freq, GOAL_FREQ) + '">' + r.st.freq + '%</div>' +
        '<div class="bar"><i style="width:' + Math.min(100, r.st.freq) + '%;' + (r.st.freq >= GOAL_FREQ ? 'background:var(--good)' : '') + '"></i></div></div>' +
        '</div></div>';
    });
    html += '<button class="btn ghost" data-act="openAdd" style="margin-top:4px">＋ Add a rep</button>';
    main.innerHTML = html;
  }

  function onAction(act, node) {
    if (act === 'openAdd') { openAdd(); return; }
    if (act === 'addTeam') { var t = $('#teamText'); addCodes(t ? t.value : ''); return; }
    if (act === 'openRep') { openRep(node.getAttribute('data-rep')); return; }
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
