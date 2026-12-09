/*
 * AAD founders' page (founders.html).
 *
 * The plan is published only encrypted (data/founders.enc.json, made by tools/seal.cjs from
 * data/founders.json, which stays on the founders' computer). The page checks the password by
 * decrypting it, then this browser keeps the key for UNLOCK_DAYS.
 *
 * Ticks, outreach statuses and notes are kept in this browser (localStorage). Backup → Save a
 * backup moves them to another browser. Every change can be undone: tick again, press Undo on
 * the message at the bottom, or Ctrl+Z.
 */
(function () {
  'use strict';

  var SEALED = 'data/founders.enc.json', OUTREACH = 'data/outreach.json', RUNS = 'data/outreach-runs.json';
  var UNLOCK_DAYS = 30, TZ = 'America/Toronto';
  var K_UNLOCK = 'aad-founders-unlocked', K_TICKS = 'aad-founders-ticks', K_OUT = 'aad-founders-outreach', K_UI = 'aad-founders-ui';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var STATUSES = [['todo', 'To do'], ['contacted', 'Contacted'], ['posted', 'Posted'], ['replied', 'They replied'], ['partner', 'Partner'], ['no', 'Not a fit']];

  var $ = function (id) { return document.getElementById(id); };
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }

  var ticks = load(K_TICKS, {});     // id -> { s: 'done' | 'skip' | 'todo', at: ISO }   ('todo' undoes a preset tick)
  var outs = load(K_OUT, {});        // outreach id -> { status, note, at }
  var ui = load(K_UI, { tab: 'plan', hideDone: false, open: {}, out: { type: 'all', area: 'all', status: 'all', past: false } });
  ui.open = ui.open || {}; ui.out = ui.out || { type: 'all', area: 'all', status: 'all', past: false };
  var plan = null, outreach = { items: [] }, runsDb = { schedule: [], runs: [] };
  var tasks = [], taskById = {}, expanded = {}, history = [];

  /* ---------- dates (Toronto) ---------- */
  function dayOf(t) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)); }
  function today() { return dayOf(new Date()); }
  function parse(d) { return new Date(d + 'T12:00:00Z'); }
  function iso(t) { return t.toISOString().slice(0, 10); }
  function addDays(d, n) { var t = parse(d); t.setUTCDate(t.getUTCDate() + n); return iso(t); }
  function short(d) { var t = parse(d); return MONTHS[t.getUTCMonth()].slice(0, 3) + ' ' + t.getUTCDate(); }
  function withDay(d) { return DAYS[parse(d).getUTCDay()] + ', ' + short(d); }
  function dueText(d) { var y = d.slice(0, 4); return short(d) + (y !== today().slice(0, 4) ? ', ' + y : ''); }
  function monthName(id) { var p = id.split('-'); return MONTHS[+p[1] - 1] + ' ' + p[0]; }
  function monthShort(id) { return MONTHS[+id.split('-')[1] - 1].slice(0, 3); }
  function weekStart(d) { var dow = parse(d).getUTCDay(); return addDays(d, -((dow + 6) % 7)); }
  function lastSunday(monthId) {
    var p = monthId.split('-'), t = new Date(Date.UTC(+p[0], +p[1], 0, 12));
    t.setUTCDate(t.getUTCDate() - t.getUTCDay());
    return iso(t);
  }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); }

  /* ---------- password gate ---------- */
  function canCrypt() { return !!(window.crypto && crypto.subtle && window.isSecureContext !== false); }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function keyFromPassword(pw, box) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(box.salt), iterations: box.iter }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
    });
  }
  function openBox(key, box) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)).then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }
  function fetchJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); });
  }
  function gate() {
    var root = document.documentElement, f = $('gateForm'), input = $('gatePw'), err = $('gateErr'), btn = f.querySelector('button');
    function go(p) { plan = p; root.classList.remove('locked'); start(); }
    function ask(box) {
      root.classList.add('locked');
      if (!canCrypt()) { err.innerHTML = 'This page can only be unlocked over <code>https://</code> or on <code>http://localhost</code>.'; return; }
      setTimeout(function () { input.focus(); }, 50);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (btn.disabled) return;
        err.textContent = ''; btn.disabled = true; btn.textContent = 'Checking…';
        keyFromPassword(input.value.trim(), box).then(function (key) {
          return openBox(key, box).then(function (p) {
            return crypto.subtle.exportKey('raw', key).then(function (raw) {
              store(K_UNLOCK, { k: b64(raw), salt: box.salt, until: Date.now() + UNLOCK_DAYS * 864e5 });
              return p;
            });
          });
        }).then(function (p) { input.value = ''; btn.disabled = false; btn.textContent = 'Enter'; go(p); },
          function () { btn.disabled = false; btn.textContent = 'Enter'; err.textContent = 'That is not the password.'; input.select(); });
      });
    }
    fetchJson(SEALED).then(function (box) {
      var u = load(K_UNLOCK, null);
      if (!(u && u.k && u.salt === box.salt && u.until > Date.now() && canCrypt())) return ask(box);
      crypto.subtle.importKey('raw', unb64(u.k), 'AES-GCM', false, ['decrypt'])
        .then(function (key) { return openBox(key, box); })
        .then(go, function () { try { localStorage.removeItem(K_UNLOCK); } catch (e) {} ask(box); });
    }, function (e) {
      root.classList.add('locked');
      btn.disabled = true;
      err.innerHTML = location.protocol === 'file:'
        ? 'This page was opened as a file. Open it on <code>https://www.aadteaching.com/founders.html</code>, or run <code>python -m http.server</code> in this folder and open <code>http://localhost:8000/founders.html</code>.'
        : 'The page could not load (' + esc(e.message) + '). Refresh to try again.';
    });
  }
  function lock() { try { localStorage.removeItem(K_UNLOCK); } catch (e) {} location.reload(); }

  /* ---------- the plan's tasks ---------- */
  function index() {
    tasks = []; taskById = {};
    plan.months.forEach(function (m) {
      m.groups.forEach(function (g) {
        g.tasks.forEach(function (t) { t.month = m.id; t.group = g.title; tasks.push(t); taskById[t.id] = t; });
      });
    });
    (plan.triggers || []).forEach(function (t) { t.month = 'when'; taskById[t.id] = t; });
    (plan.later || []).forEach(function (t) { t.month = 'later'; taskById[t.id] = t; });
  }
  function stateOf(id) {
    var t = taskById[id], k = ticks[id];
    if (k) return k.s;
    return t && t.done ? 'done' : 'todo';
  }
  function doneAt(id) {
    var k = ticks[id];
    if (k && k.s !== 'todo') return k.at ? dayOf(k.at) : '';
    var t = taskById[id];
    return t && t.done && !k ? t.done : '';
  }
  function finished(id) { var s = stateOf(id); return s === 'done' || s === 'skip'; }
  function currentMonth() {
    var c = today().slice(0, 7), first = plan.months[0].id, last = plan.months[plan.months.length - 1].id;
    return c < first ? first : c > last ? last : c;
  }
  function carried() {
    var cm = currentMonth();
    return tasks.filter(function (t) { return t.month < cm && !finished(t.id); });
  }
  function monthStats(m) {
    var list = tasks.filter(function (t) { return t.month === m.id; });
    var done = list.filter(function (t) { return finished(t.id); }).length;
    return { total: list.length, done: done };
  }

  /* ---------- changes, with undo ---------- */
  function setTick(id, s, label) {
    var before = ticks[id] ? Object.assign({}, ticks[id]) : null;
    var t = taskById[id], preset = !!(t && t.done);
    // Back to the state the plan starts with: no override needed.
    if ((s === 'todo' && !preset) || (s === 'done' && preset)) delete ticks[id];
    else ticks[id] = { s: s, at: new Date().toISOString() };
    store(K_TICKS, ticks);
    history.push({ kind: 'tick', id: id, before: before });
    if (history.length > 60) history.shift();
    var verb = s === 'done' ? 'Done' : s === 'skip' ? 'Marked not needed' : 'Back to to-do';
    toast(verb + ': ' + label);
    refresh(id);
  }
  function setOut(id, patch, label) {
    var before = outs[id] ? Object.assign({}, outs[id]) : null;
    outs[id] = Object.assign({}, outs[id] || {}, patch, { at: new Date().toISOString() });
    if (outs[id].status === 'todo' && !outs[id].note) delete outs[id];
    store(K_OUT, outs);
    history.push({ kind: 'out', id: id, before: before });
    if (history.length > 60) history.shift();
    if (label) toast(label);
  }
  function undo() {
    var h = history.pop();
    if (!h) { toast('Nothing to undo.', true); return; }
    if (h.kind === 'tick') {
      if (h.before) ticks[h.id] = h.before; else delete ticks[h.id];
      store(K_TICKS, ticks);
    } else {
      if (h.before) outs[h.id] = h.before; else delete outs[h.id];
      store(K_OUT, outs);
    }
    toast('Undone.', true);
    renderAll();
  }
  var toastTimer;
  function toast(text, noUndo) {
    var el = $('toast');
    $('toastText').textContent = text;
    $('toastUndo').hidden = !!noUndo;
    el.hidden = false;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.hidden = true; }, 250); }, noUndo ? 2200 : 7000);
  }
  // Tick in place first (so the check animates), then redraw the counts a moment later.
  var redrawTimer;
  function refresh(id) {
    document.querySelectorAll('[data-task="' + id + '"], [data-tickid="' + id + '"]').forEach(function (el) {
      var s = stateOf(id);
      el.classList.toggle('done', s === 'done');
      el.classList.toggle('skip', s === 'skip');
      var b = el.querySelector('.tick');
      if (b) b.setAttribute('aria-pressed', s === 'done' ? 'true' : 'false');
    });
    clearTimeout(redrawTimer);
    redrawTimer = setTimeout(renderAll, 650);
  }

  /* ---------- drawing helpers ---------- */
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  function ring(done, total, size) {
    var r = size / 2 - 5, c = 2 * Math.PI * r, p = total ? done / total : 0;
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" class="ring-bg"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" class="ring-fg" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/></svg>';
  }
  function bar(done, total) { var p = total ? Math.round(100 * done / total) : 0; return '<span class="bar"><span style="width:' + p + '%"></span></span>'; }

  function taskRow(t, opts) {
    opts = opts || {};
    var s = stateOf(t.id), td = today(), open = !!expanded[t.id];
    var cls = 'task' + (s === 'done' ? ' done' : s === 'skip' ? ' skip' : '');
    var chips = [];
    if (opts.from) chips.push('<span class="chip from">from ' + esc(monthShort(t.month)) + '</span>');
    if (s === 'done' && doneAt(t.id)) chips.push('<span class="chip ok">Done ' + esc(dueText(doneAt(t.id))) + '</span>');
    else if (s === 'skip') chips.push('<span class="chip">Not needed</span>');
    else if (t.due) {
      if (t.due < td) chips.push('<span class="chip late">Overdue · ' + esc(dueText(t.due)) + '</span>');
      else if (daysBetween(td, t.due) <= 7) chips.push('<span class="chip soon">by ' + esc(dueText(t.due)) + '</span>');
      else chips.push('<span class="chip">by ' + esc(dueText(t.due)) + '</span>');
    }
    if (t.likely && s === 'todo') chips.push('<span class="chip">' + esc(t.likely) + '</span>');
    if (opts.group) chips.push('<span class="chip ghost">' + esc(t.group) + '</span>');
    var more = '';
    if (t.trigger) more += '<p class="trig"><b>When:</b> ' + esc(t.trigger) + '</p>';
    if (t.why) more += '<p>' + esc(t.why) + '</p>';
    if (t.steps && t.steps.length) more += '<ol>' + t.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    more += '<div class="t-actions">' + (s === 'skip'
      ? '<button class="lnk" data-act="todo">Back to to-do</button>'
      : s === 'done' ? '<button class="lnk" data-act="todo">Not done after all</button>'
        : '<button class="lnk" data-act="skip">Not needed</button>') + '</div>';
    return '<div class="' + cls + '" data-task="' + esc(t.id) + '">' +
      '<button class="tick" aria-pressed="' + (s === 'done') + '" aria-label="Done: ' + esc(t.title) + '">' + CHECK + '</button>' +
      '<div class="t-body"><button class="t-title" aria-expanded="' + open + '">' + esc(t.title) + '</button>' +
      (chips.length ? '<div class="t-meta">' + chips.join('') + '</div>' : '') +
      '<div class="t-more"' + (open ? '' : ' hidden') + '>' + more + '</div></div></div>';
  }
  function milestone(m) {
    var hit = stateOf(m.id) === 'done', td = today(), late = !hit && m.date < td;
    return '<button class="ms' + (hit ? ' done' : '') + (late ? ' late' : '') + '" data-tickid="' + esc(m.id) + '" data-ms="' + esc(m.id) + '" aria-pressed="' + hit + '">' +
      '<span class="ms-dot">' + CHECK + '</span><span class="ms-t">' + esc(m.text) + '</span><span class="ms-d">' + esc(dueText(m.date)) + '</span></button>';
  }

  /* ---------- Plan ---------- */
  function renderPlan() {
    var td = today(), cm = currentMonth(), carry = carried();
    var all = tasks.length, done = tasks.filter(function (t) { return finished(t.id); }).length;
    var pct = all ? Math.round(100 * done / all) : 0;
    var h = '';
    h += '<div class="hero"><div class="hero-l"><p class="eyebrow">' + esc(withDay(td)) + ' · Toronto</p>' +
      '<h1>The plan, <em>month by month.</em></h1><p class="lead">' + esc(plan.goal) + '</p>' +
      '<div class="targets">' + (plan.targets || []).map(function (x) {
        return '<div class="target"><b>' + esc(x.value) + '</b><span>' + esc(x.label) + '</span><small>' + esc(/^\d{4}-\d{2}-\d{2}$/.test(x.by) ? 'by ' + dueText(x.by) : x.by) + '</small></div>';
      }).join('') + '</div></div>' +
      '<div class="hero-r">' + ring(done, all, 132) + '<div class="hero-pct"><b>' + pct + '%</b><span>' + done + ' of ' + all + ' tasks</span></div></div></div>';

    // The year at a glance
    h += '<nav class="strip" aria-label="Months">' + plan.months.map(function (m) {
      var st = monthStats(m), cls = m.id === cm ? ' now' : m.id < cm ? ' past' : '';
      var left = m.id < cm && st.done < st.total;
      return '<a class="pill' + cls + '" href="#m-' + m.id + '" data-month="' + m.id + '"><span class="p-m">' + monthShort(m.id) + '</span><span class="p-y">' + m.id.slice(2, 4) + '</span>' +
        bar(st.done, st.total) + (left ? '<span class="p-dot" title="Unfinished tasks moved to ' + esc(monthName(cm)) + '"></span>' : '') + '</a>';
    }).join('') + '<a class="pill extra" href="#m-when" data-month="when"><span class="p-m">When</span><span class="p-y">it\'s time</span></a>' +
      '<a class="pill extra" href="#m-later" data-month="later"><span class="p-m">Later</span><span class="p-y">gausyn</span></a></nav>';

    // Next up: overdue first, then the soonest due.
    var next = tasks.filter(function (t) { return !finished(t.id) && t.due; }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; }).slice(0, 6);
    h += '<section class="next"><div class="sec-h"><h2>Next up</h2><span class="muted">' + (next.length ? 'The six most pressing, overdue first' : 'Nothing due. Well done.') + '</span></div>' +
      next.map(function (t) { return taskRow(t, { group: true, from: t.month < cm }); }).join('') + '</section>';

    h += '<div class="toolbar"><label class="switch"><input type="checkbox" id="hideDone"' + (ui.hideDone ? ' checked' : '') + '><span></span>Hide done</label>' +
      '<span class="sp"></span><button class="lnk" id="expandAll">Open all months</button><button class="lnk" id="collapseAll">Close all</button></div>';

    plan.months.forEach(function (m) {
      var st = monthStats(m), isNow = m.id === cm, past = m.id < cm;
      var open = ui.open[m.id] != null ? ui.open[m.id] : isNow;
      var moved = past ? tasks.filter(function (t) { return t.month === m.id && !finished(t.id); }) : [];
      var badge = isNow ? '<span class="badge now">Now</span>' : st.total && st.done === st.total ? '<span class="badge ok">Done</span>' : past ? '<span class="badge">Past</span>' : '';
      h += '<details class="month' + (isNow ? ' is-now' : '') + '" id="m-' + m.id + '" data-month="' + m.id + '"' + (open ? ' open' : '') + '>' +
        '<summary><span class="m-name">' + esc(monthName(m.id)) + '</span>' + badge +
        '<span class="m-prog">' + bar(st.done, st.total) + '<span>' + st.done + '/' + st.total + '</span></span>' +
        '<span class="m-phase">' + esc(m.phase) + '</span></summary><div class="m-body">';
      if (m.goal) h += '<p class="m-goal">' + esc(m.goal) + '</p>';
      if (m.milestones && m.milestones.length) h += '<div class="mss"><span class="mss-h">Milestones</span>' + m.milestones.map(milestone).join('') + '</div>';
      if (isNow && carry.length) {
        h += '<div class="group carried"><h3>Carried over <span class="muted">' + carry.length + ' unfinished from earlier months</span></h3>' +
          carry.map(function (t) { return taskRow(t, { from: true }); }).join('') + '</div>';
      }
      if (moved.length) h += '<p class="moved">' + moved.length + ' unfinished task' + (moved.length > 1 ? 's' : '') + ' moved to <a href="#m-' + cm + '" data-month="' + cm + '">' + esc(monthName(cm)) + '</a>.</p>';
      m.groups.forEach(function (g) {
        var list = g.tasks.filter(function (t) { return !(past && !finished(t.id)); });
        if (!list.length) return;
        var gd = list.filter(function (t) { return finished(t.id); }).length;
        h += '<div class="group"><h3>' + esc(g.title) + ' <span class="muted">' + gd + '/' + list.length + '</span></h3>' + list.map(function (t) { return taskRow(t); }).join('') + '</div>';
      });
      h += '</div></details>';
    });

    var trig = plan.triggers || [], later = plan.later || [];
    h += '<details class="month" id="m-when" data-month="when"' + (ui.open.when ? ' open' : '') + '><summary><span class="m-name">When it\'s time</span>' +
      '<span class="m-prog"><span>' + trig.filter(function (t) { return finished(t.id); }).length + '/' + trig.length + '</span></span>' +
      '<span class="m-phase">Hiring, the business number and HST: do these when their trigger is hit, not on a date</span></summary><div class="m-body"><div class="group">' +
      trig.map(function (t) { return taskRow(t); }).join('') + '</div></div></details>';
    h += '<details class="month" id="m-later" data-month="later"' + (ui.open.later ? ' open' : '') + '><summary><span class="m-name">Later</span>' +
      '<span class="m-prog"><span>' + later.filter(function (t) { return finished(t.id); }).length + '/' + later.length + '</span></span>' +
      '<span class="m-phase">After gausyn is incorporated</span></summary><div class="m-body"><div class="group">' +
      later.map(function (t) { return taskRow(t); }).join('') + '</div></div></details>';

    h += '<p class="foot">Plan updated ' + esc(dueText(plan.updated)) + '. Tick a circle to mark a task done; tick again, press Undo, or Ctrl+Z to undo. Click a task for the how and why. Unfinished tasks from past months move to the current month by themselves.</p>';
    var v = $('view-plan');
    v.innerHTML = h;
    v.classList.toggle('hide-done', !!ui.hideDone);
  }

  /* ---------- This week ---------- */
  function renderWeek() {
    var td = today(), ws = weekStart(td), we = addDays(ws, 6), cm = td.slice(0, 7);
    var h = '<div class="page-h"><p class="eyebrow">Week of ' + esc(withDay(ws)) + ' – ' + esc(withDay(we)) + '</p><h1>This <em>week.</em></h1>' +
      '<p class="lead">The weekly rhythm. These ticks start fresh every Monday.</p></div>';
    var wk = plan.weekly || [];
    var wdone = wk.filter(function (w) { return stateOf('w:' + ws + ':' + w.id) === 'done'; }).length;
    h += '<section class="card-sec"><div class="sec-h"><h2>Routine</h2><span class="muted">' + wdone + ' of ' + wk.length + ' this week</span></div><div class="routine">' +
      wk.map(function (w) {
        var id = 'w:' + ws + ':' + w.id, on = stateOf(id) === 'done';
        return '<button class="rt' + (on ? ' done' : '') + '" data-tickid="' + esc(id) + '" data-rt="' + esc(id) + '" aria-pressed="' + on + '">' +
          '<span class="tick">' + CHECK + '</span><span class="rt-day">' + esc(w.day) + '<small>' + esc(w.time) + '</small></span><span class="rt-t">' + esc(w.text) + '</span></button>';
      }).join('') + '</div></section>';

    var due = tasks.filter(function (t) { return !finished(t.id) && t.due && t.due <= we; })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    h += '<section class="card-sec"><div class="sec-h"><h2>Due by Sunday</h2><span class="muted">' + (due.length ? due.length + ' task' + (due.length > 1 ? 's' : '') + ', overdue first' : 'Nothing due this week.') + '</span></div>' +
      due.map(function (t) { return taskRow(t, { group: true, from: t.month < currentMonth() }); }).join('') + '</section>';

    var ls = lastSunday(cm);
    h += '<section class="card-sec"><div class="sec-h"><h2>Monthly review</h2><span class="muted">' + esc(monthName(cm)) + ' · last Sunday is ' + esc(withDay(ls)) + '</span></div><div class="routine">' +
      (plan.monthly || []).map(function (q) {
        var id = 'mo:' + cm + ':' + q.id, on = stateOf(id) === 'done';
        return '<button class="rt' + (on ? ' done' : '') + '" data-tickid="' + esc(id) + '" data-rt="' + esc(id) + '" aria-pressed="' + on + '">' +
          '<span class="tick">' + CHECK + '</span><span class="rt-t">' + esc(q.text) + '</span></button>';
      }).join('') + '</div></section>';

    var sc = plan.scorecard;
    if (sc) h += '<section class="card-sec"><div class="sec-h"><h2>Scorecard</h2><span class="muted">Update every Monday</span></div>' + table(sc) +
      (sc.note ? '<p class="muted note">' + esc(sc.note) + '</p>' : '') + '</section>';
    $('view-week').innerHTML = h;
  }
  function table(tb) {
    return '<div class="tbl-wrap"><table><thead><tr>' + tb.head.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      tb.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- Outreach ---------- */
  function scanStatus() {
    var sched = (runsDb.schedule || []).filter(function (s) { return s.active; });
    var runs = runsDb.runs || [], last = runs[runs.length - 1];
    if (!sched.length) return { cls: 'off', text: 'The daily outreach scan isn\'t set up yet. When you\'re ready, ask Claude: “Set up the AAD outreach routine from ROUTINES.md.”' + (last ? ' Last update: ' + whenText(last.at) + '.' : '') };
    if (!last) return { cls: 'warn', text: 'Waiting for the first scan.' };
    var hrs = (Date.now() - new Date(last.at).getTime()) / 36e5;
    if (hrs <= 30) return { cls: 'ok', text: 'Daily scan on time. Last run ' + whenText(last.at) + '.' };
    if (hrs <= 54) return { cls: 'warn', text: 'The daily scan is due. Last run ' + whenText(last.at) + '.' };
    return { cls: 'bad', text: 'The daily scan hasn\'t reported since ' + whenText(last.at) + '. Open claude.ai/code/routines to see why.' };
  }
  function whenText(at) {
    var d = new Date(at), day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    var time = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(d);
    return withDay(day) + ', ' + time;
  }
  var SEG = { A: 'Grade 11–12 Ontario', B: 'IB / AP', grad: 'Grad & research', all: 'All' };
  function renderOutreach() {
    var td = today(), items = outreach.items || [], f = ui.out;
    var types = []; items.forEach(function (i) { if (types.indexOf(i.type) === -1) types.push(i.type); });
    var areas = []; items.forEach(function (i) { if (i.area && areas.indexOf(i.area) === -1) areas.push(i.area); });
    var st = scanStatus();
    var h = '<div class="page-h"><p class="eyebrow">Where to post · whom to contact</p><h1>Out<em>reach.</em></h1>' +
      '<p class="lead">Groups, events, libraries and partners for the current phase. A daily scan can add to this list; your statuses and notes stay in this browser.</p></div>' +
      '<div class="status ' + st.cls + '"><span class="dot"></span>' + esc(st.text) + '</div>';
    h += '<div class="filters"><div class="chips">' + [['all', 'All']].concat(types.map(function (t) { return [t, t]; })).map(function (p) {
      return '<button class="fchip' + (f.type === p[0] ? ' on' : '') + '" data-ftype="' + esc(p[0]) + '">' + esc(p[1]) + '</button>';
    }).join('') + '</div><div class="fsel">' +
      '<select id="fArea" aria-label="Area"><option value="all">All areas</option>' + areas.map(function (a) { return '<option' + (f.area === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select>' +
      '<select id="fStatus" aria-label="Status"><option value="all">Any status</option>' + STATUSES.map(function (s) { return '<option value="' + s[0] + '"' + (f.status === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select>' +
      '<label class="switch"><input type="checkbox" id="fPast"' + (f.past ? ' checked' : '') + '><span></span>Past events</label></div></div>';
    var shown = items.filter(function (i) {
      var s = (outs[i.id] && outs[i.id].status) || 'todo';
      return (f.type === 'all' || i.type === f.type) && (f.area === 'all' || i.area === f.area) && (f.status === 'all' || s === f.status) && (f.past || !i.past);
    }).sort(function (a, b) {
      var pa = a.priority || 'B', pb = b.priority || 'B';
      if (pa !== pb) return pa < pb ? -1 : 1;
      return (b.added || '') < (a.added || '') ? -1 : 1;
    });
    h += '<p class="muted count">' + shown.length + ' of ' + items.length + ' shown</p><div class="cards">' + (shown.length ? shown.map(function (i) {
      var mine = outs[i.id] || {}, s = mine.status || 'todo', url = safeUrl(i.url), src = safeUrl(i.contact_source);
      var isNew = i.added && daysBetween(i.added, td) <= 3;
      return '<article class="ocard s-' + esc(s) + (i.past ? ' past' : '') + '" data-out="' + esc(i.id) + '">' +
        '<div class="o-top"><span class="o-type">' + esc(i.type) + '</span>' + (isNew ? '<span class="o-new">New</span>' : '') +
        '<span class="o-pri p' + esc(i.priority || 'B') + '" title="Priority">' + esc(i.priority || 'B') + '</span></div>' +
        '<h3>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(i.name) + ' ↗</a>' : esc(i.name)) + '</h3>' +
        '<p class="o-meta">' + [i.area, SEG[i.segment] || '', i.phase || '', i.date ? (i.past ? 'was ' : '') + withDay(i.date) : ''].filter(Boolean).map(esc).join(' · ') + '</p>' +
        '<p>' + esc(i.why) + '</p>' +
        (i.how ? '<p class="o-how"><b>How:</b> ' + esc(i.how) + '</p>' : '') +
        (i.rules ? '<p class="o-rules">' + esc(i.rules) + '</p>' : '') +
        (i.contact ? '<p class="o-contact"><b>Contact:</b> ' + esc(i.contact) + (src ? ' · <a href="' + esc(src) + '" target="_blank" rel="noopener noreferrer">source</a>' : '') + '</p>' : '') +
        '<div class="o-mine"><select data-ostatus aria-label="Status">' + STATUSES.map(function (x) { return '<option value="' + x[0] + '"' + (s === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>' +
        '<textarea data-onote rows="1" placeholder="Note (who, when, what they said)">' + esc(mine.note || '') + '</textarea></div>' +
        '<p class="o-foot">Added ' + esc(dueText(i.added || td)) + (i.checked && i.checked !== i.added ? ' · checked ' + esc(dueText(i.checked)) : '') + '</p></article>';
    }).join('') : '<p class="empty">Nothing matches these filters.</p>') + '</div>';
    var runs = (runsDb.runs || []).slice(-10).reverse();
    h += '<section class="card-sec"><div class="sec-h"><h2>Updates</h2><span class="muted">Every scan is logged, including the quiet ones</span></div>' +
      (runs.length ? '<ul class="runs">' + runs.map(function (r) {
        var n = (r.added || []).length, u = (r.updated || []).length;
        return '<li><b>' + esc(whenText(r.at)) + '</b> <span class="muted">' + esc(r.by) + (n ? ' · ' + n + ' new' : '') + (u ? ' · ' + u + ' updated' : '') + '</span><br>' + esc(r.note || '') + '</li>';
      }).join('') + '</ul>' : '<p class="muted">No scans yet.</p>') + '</section>';
    $('view-outreach').innerHTML = h;
  }

  /* ---------- Playbook ---------- */
  function renderPlaybook() {
    var secs = plan.playbook || [], tpls = plan.templates || [];
    var h = '<div class="page-h"><p class="eyebrow">Reference</p><h1>The <em>playbook.</em></h1><p class="lead">Prices, places, partners, scripts and ready-to-send messages. Starting points to test, not facts.</p></div>';
    h += '<nav class="toc">' + secs.map(function (s) { return '<a href="#pb-' + esc(s.id) + '">' + esc(s.title) + '</a>'; }).join('') + '<a href="#pb-templates">Templates</a></nav>';
    secs.forEach(function (s) {
      h += '<section class="card-sec" id="pb-' + esc(s.id) + '"><div class="sec-h"><h2>' + esc(s.title) + '</h2></div>';
      if (s.table) h += table(s.table);
      if (s.bullets) h += '<ul class="pb-list">' + s.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';
      h += '</section>';
    });
    h += '<section class="card-sec" id="pb-templates"><div class="sec-h"><h2>Templates</h2><span class="muted">Replace anything in [brackets]</span></div><div class="tpls">' +
      tpls.map(function (t) {
        return '<div class="tpl"><div class="tpl-h"><b>' + esc(t.title) + '</b><button class="copy" data-copy="' + esc(t.id) + '">Copy</button></div><pre>' + esc(t.text) + '</pre></div>';
      }).join('') + '</div></section>';
    $('view-playbook').innerHTML = h;
  }

  /* ---------- tabs, events ---------- */
  function renderAll() {
    renderPlan(); renderWeek(); renderOutreach(); renderPlaybook();
  }
  function showTab(tab) {
    ui.tab = tab; store(K_UI, ui);
    document.querySelectorAll('.tab').forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + tab; });
    window.scrollTo(0, 0);
  }
  function titleOf(id) {
    if (taskById[id]) return taskById[id].title;
    var m; plan.months.some(function (mo) { return (mo.milestones || []).some(function (x) { if (x.id === id) { m = x.text; return true; } }); });
    if (m) return m;
    var key = id.split(':').pop();
    var w = (plan.weekly || []).concat(plan.monthly || []).filter(function (x) { return x.id === key; })[0];
    return w ? w.text : id;
  }
  function bind() {
    document.querySelector('.tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (b) showTab(b.getAttribute('data-tab'));
    });
    $('lockBtn').addEventListener('click', lock);
    $('toastUndo').addEventListener('click', undo);
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
        if (typing || document.documentElement.classList.contains('locked')) return;
        e.preventDefault(); undo();
      }
      if (e.key === 'Escape') closeMenu();
    });

    // Plan and week: ticks, details, milestones, months
    document.querySelector('main').addEventListener('click', function (e) {
      var tick = e.target.closest('.task .tick');
      if (tick) {
        var id = tick.closest('.task').getAttribute('data-task'), s = stateOf(id);
        setTick(id, s === 'done' || s === 'skip' ? 'todo' : 'done', taskById[id].title);
        return;
      }
      var act = e.target.closest('[data-act]');
      if (act) { var tid = act.closest('.task').getAttribute('data-task'); setTick(tid, act.getAttribute('data-act'), taskById[tid].title); return; }
      var title = e.target.closest('.t-title');
      if (title) {
        var row = title.closest('.task'), more = row.querySelector('.t-more'), k = row.getAttribute('data-task');
        expanded[k] = more.hidden; more.hidden = !more.hidden; title.setAttribute('aria-expanded', String(!more.hidden));
        document.querySelectorAll('[data-task="' + k + '"]').forEach(function (r) { if (r !== row) { r.querySelector('.t-more').hidden = more.hidden; } });
        return;
      }
      var ms = e.target.closest('[data-ms], [data-rt]');
      if (ms) { var mid = ms.getAttribute('data-ms') || ms.getAttribute('data-rt'); setTick(mid, stateOf(mid) === 'done' ? 'todo' : 'done', titleOf(mid)); return; }
      var jump = e.target.closest('a[data-month]');
      if (jump) {
        var mk = jump.getAttribute('data-month'), d = $('m-' + mk);
        if (d) { e.preventDefault(); d.open = true; ui.open[mk] = true; store(K_UI, ui); d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        return;
      }
      if (e.target.id === 'expandAll' || e.target.id === 'collapseAll') {
        var open = e.target.id === 'expandAll';
        document.querySelectorAll('details.month').forEach(function (d) { d.open = open; ui.open[d.getAttribute('data-month')] = open; });
        store(K_UI, ui); return;
      }
      var fch = e.target.closest('[data-ftype]');
      if (fch) { ui.out.type = fch.getAttribute('data-ftype'); store(K_UI, ui); renderOutreach(); return; }
      var cp = e.target.closest('[data-copy]');
      if (cp) {
        var tpl = (plan.templates || []).filter(function (t) { return t.id === cp.getAttribute('data-copy'); })[0];
        if (tpl && navigator.clipboard) navigator.clipboard.writeText(tpl.text).then(function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy'; }, 1500); });
      }
    });
    // Remember which months are open
    document.querySelector('main').addEventListener('toggle', function (e) {
      var d = e.target;
      if (d.matches && d.matches('details.month')) { ui.open[d.getAttribute('data-month')] = d.open; store(K_UI, ui); }
    }, true);
    document.querySelector('main').addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'hideDone') { ui.hideDone = t.checked; store(K_UI, ui); $('view-plan').classList.toggle('hide-done', t.checked); return; }
      if (t.id === 'fArea') { ui.out.area = t.value; store(K_UI, ui); renderOutreach(); return; }
      if (t.id === 'fStatus') { ui.out.status = t.value; store(K_UI, ui); renderOutreach(); return; }
      if (t.id === 'fPast') { ui.out.past = t.checked; store(K_UI, ui); renderOutreach(); return; }
      if (t.hasAttribute('data-ostatus')) {
        var card = t.closest('[data-out]'), oid = card.getAttribute('data-out');
        var item = (outreach.items || []).filter(function (i) { return i.id === oid; })[0];
        setOut(oid, { status: t.value }, (item ? item.name : oid) + ': ' + t.options[t.selectedIndex].text);
        card.className = card.className.replace(/\bs-\w+/, 's-' + t.value);
      }
    });
    document.querySelector('main').addEventListener('focusout', function (e) {
      var t = e.target;
      if (t.hasAttribute && t.hasAttribute('data-onote')) {
        var oid = t.closest('[data-out]').getAttribute('data-out');
        if ((t.value || '') !== ((outs[oid] && outs[oid].note) || '')) setOut(oid, { note: t.value.trim() }, 'Note saved');
      }
    });

    // Backup menu
    $('menuBtn').addEventListener('click', function (e) { e.stopPropagation(); var p = $('menuPop'); p.hidden = !p.hidden; $('menuBtn').setAttribute('aria-expanded', String(!p.hidden)); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.menu')) closeMenu(); });
    $('saveBtn').addEventListener('click', function () {
      var data = { app: 'aad-founders', v: 1, saved: new Date().toISOString(), ticks: ticks, outreach: outs };
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      a.download = 'aad-founders-backup-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      closeMenu(); toast('Backup saved to your downloads.', true);
    });
    $('restoreBtn').addEventListener('click', function () { $('restoreFile').click(); });
    $('restoreFile').addEventListener('change', function () {
      var file = this.files && this.files[0]; this.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var d = JSON.parse(text);
        if (!d || d.app !== 'aad-founders') throw new Error('not a backup');
        if (!confirm('Replace the ticks and notes in this browser with the backup from ' + new Date(d.saved).toLocaleString() + '?')) return;
        ticks = d.ticks || {}; outs = d.outreach || {}; history = [];
        store(K_TICKS, ticks); store(K_OUT, outs);
        closeMenu(); renderAll(); toast('Backup restored.', true);
      }).catch(function () { toast('That file isn\'t an AAD founders backup.', true); });
    });
  }
  function closeMenu() { var p = $('menuPop'); if (p && !p.hidden) { p.hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false'); } }

  function start() {
    index();
    bind();
    renderAll();
    showTab(ui.tab || 'plan');
    // The outreach list is public data; load it after unlocking.
    Promise.all([fetchJson(OUTREACH).catch(function () { return { items: [] }; }), fetchJson(RUNS).catch(function () { return { schedule: [], runs: [] }; })])
      .then(function (r) { outreach = r[0]; runsDb = r[1]; renderOutreach(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gate); else gate();
})();
