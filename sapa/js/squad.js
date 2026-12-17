/*
 * Detty Forecast: "Who's going" and "Find your squad".
 *
 * No login. For a show you're going to, you type your X handle and/or your Snapchat username, and you see the
 * others who did the same for that show. "Find your squad" is the same list, only the people who said they don't
 * want to go alone. The database functions in supabase/update-2026-12-17-squad.sql do the checking: a show's list
 * only goes to phones that joined that show, until the show ends; after that it's kept privately for the admin.
 *
 * Profile pictures come from unavatar.io (free: about 25 new pictures a day for each person viewing). When a
 * picture can't load, a coloured first letter shows instead.
 */
(function (root) {
  'use strict';
  var D = root.SAPA_DATA, M = root.SapaModel, S = root.SapaStats, CFG = root.SAPA_CONFIG || {};
  var G = S && S.going;
  var MEM = 'sapa_going', PAGE = 20;
  var deps = { toast: function () {}, openLink: function (u) { root.open(u, '_blank'); }, today: M.todayLagos(), site: CFG.siteUrl || '',
    handle: function () { return ''; }, myShows: function () { return []; }, onClose: function () {} };
  var available = !!(S && S.enabled && G), counts = null, countsAt = 0, loadingCounts = null;
  var ov = null, st = null, opener = null, openerKey = null, searchTimer = null, keyHandler = null;

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function lastDate(e) { return e.dates[e.dates.length - 1]; }
  function isOver(e) { return lastDate(e) < deps.today; }
  function cleanX(v) { var h = String(v || '').trim().replace(/^@+/, ''); return h; }
  function cleanSnap(v) { return String(v || '').trim().replace(/^@+/, '').toLowerCase(); }
  var X_OK = /^[A-Za-z0-9_]{1,15}$/, SNAP_OK = /^[a-z][a-z0-9._-]{1,13}[a-z0-9]$/;
  function xUrl(h) { return 'https://x.com/' + encodeURIComponent(h); }
  function snapUrl(u) { return 'https://www.snapchat.com/add/' + encodeURIComponent(u); }
  function avatarUrl(p) { return p.x ? 'https://unavatar.io/x/' + encodeURIComponent(p.x) + '?fallback=false' : 'https://unavatar.io/snapchat/' + encodeURIComponent(p.snap) + '?fallback=false'; }
  var SHADES = ['#FFC20E', '#9ED3FF', '#FF9A5C', '#C9849E', '#A68AC0', '#7FD1AE'];
  function shade(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return SHADES[h % SHADES.length]; }
  function showWhen(e) {
    return e.dates.length > 1 ? M.fmtShort(e.dates[0]) + ' to ' + M.fmtDate(lastDate(e)) : M.fmtDate(e.dates[0]);
  }
  function badge(t) { return '<span class="gw-plat" aria-hidden="true">' + t + '</span>'; }

  // What this phone remembers: the handles it used last, and which shows it joined (the database has the real list)
  function mem() { try { var m = JSON.parse(localStorage.getItem(MEM) || 'null'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }
  function saveMem(m) { try { localStorage.setItem(MEM, JSON.stringify(m)); } catch (e) { /* private mode */ } }
  function remember(eventId, me) {
    var m = mem(); m.shows = m.shows || {};
    if (me) { m.shows[eventId] = { x: me.x || null, snap: me.snap || null, squad: !!me.squad }; if (me.x) m.x = me.x; if (me.snap) m.snap = me.snap; }
    else delete m.shows[eventId];
    saveMem(m);
  }
  function joinedHere(eventId) { var m = mem(); return !!(m.shows && m.shows[eventId]); }

  // ---------- counts: how many are planning each show, sharing, and going solo ----------
  function loadCounts(force) {
    if (!available) return Promise.resolve(null);
    if (counts && !force && Date.now() - countsAt < 60000) { paint(); return Promise.resolve(counts); }
    if (loadingCounts) return loadingCounts;
    loadingCounts = G.counts().then(function (res) {
      loadingCounts = null;
      if (!res.ok) { if (res.error === 'missing') available = false; paint(); return counts; }
      counts = res.data || {}; countsAt = Date.now(); paint(); return counts;
    });
    return loadingCounts;
  }
  function countOf(id) { var c = counts && counts[id]; return { planning: c ? +c.planning || 0 : 0, sharing: c ? +c.sharing || 0 : 0, squad: c ? +c.squad || 0 : 0 }; }
  function countText(id, kind) {
    if (!counts) return kind === 'squad' ? 'For anyone who doesn’t want to go alone' : kind === 'line' ? '' : 'See who else is going';
    var c = countOf(id);
    if (kind === 'squad') return c.squad ? plural(c.squad, 'person', 'people') + ' going solo' : 'For anyone who doesn’t want to go alone';
    if (kind === 'line') return [c.planning ? c.planning + ' planning' : '', c.sharing ? c.sharing + ' sharing' : '', c.squad ? c.squad + ' going solo' : ''].filter(Boolean).join(' · ');
    if (kind === 'meta') return c.planning >= 3 ? c.planning + ' people on Detty Forecast are going.' : '';
    return c.planning ? c.planning + ' planning · ' + c.sharing + ' sharing' : 'Be the first to share';
  }
  // Fill in every count on the page, and hide the buttons if the database update isn't there
  function paint() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-gcount]'), function (el) {
      var t = countText(el.getAttribute('data-gcount'), el.getAttribute('data-gk'));
      if (el.textContent !== t) el.textContent = t;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-gonly]'), function (el) { el.hidden = !available; });
  }

  // ---------- the buttons the planner and the results page show ----------
  function buttons(e) {
    if (!available || !e || e.soldOut || isOver(e)) return '';
    return '<div class="gw-entry" data-gonly>' +
      '<button type="button" class="gw-btn" data-action="gw" data-id="' + esc(e.id) + '" data-t="all"><span class="gw-btn-t">Who’s going</span>' +
        '<span class="gw-btn-s" data-gcount="' + esc(e.id) + '" data-gk="all">' + esc(countText(e.id, 'all')) + '</span></button>' +
      '<button type="button" class="gw-btn" data-action="gw" data-id="' + esc(e.id) + '" data-t="squad"><span class="gw-btn-t">Find your squad</span>' +
        '<span class="gw-btn-s" data-gcount="' + esc(e.id) + '" data-gk="squad">' + esc(countText(e.id, 'squad')) + '</span></button></div>';
  }
  function section(ids) {
    if (!available) return '';
    var shows = ids.map(function (id) { return M.EVENTS[id]; }).filter(function (e) { return e && !e.soldOut && !isOver(e); })
      .sort(function (x, y) { return x.dates[0] < y.dates[0] ? -1 : 1; });
    if (!shows.length) return '';
    var anyJoined = shows.some(function (e) { return joinedHere(e.id); });
    return '<section class="gw-shows" data-gonly><h2 class="r-h">Who’s going?</h2>' +
      '<p class="gw-intro">See who else is going to your shows, or find a squad if you don’t want to go alone. Share your X or Snapchat to see theirs.</p>' +
      '<ul class="gw-showlist">' + shows.map(function (e) {
        return '<li class="gw-show"><div class="gw-show-top"><p class="gw-sname">' + esc(e.short) + (joinedHere(e.id) ? ' <span class="gw-in">You’re in</span>' : '') + '</p>' +
          '<p class="gw-smeta">' + esc(showWhen(e)) + '<span class="gw-dot" data-gcount="' + esc(e.id) + '" data-gk="line">' + esc(countText(e.id, 'line')) + '</span></p></div>' +
          '<div class="gw-sbtns"><button type="button" class="btn btn-quiet" data-action="gw" data-id="' + esc(e.id) + '" data-t="all">Who’s going</button>' +
          '<button type="button" class="btn btn-quiet" data-action="gw" data-id="' + esc(e.id) + '" data-t="squad">Find your squad</button></div></li>';
      }).join('') + '</ul>' +
      (anyJoined ? '<p class="fine gw-fine">Want your handles off every show? <button type="button" class="linkish" data-action="gw-removeall">Remove me from all shows</button></p>' : '') +
      '</section>';
  }
  function removeAll(btn) {
    if (btn.getAttribute('data-sure') !== '1') {
      btn.setAttribute('data-sure', '1'); btn.textContent = 'Tap again to remove everywhere';
      setTimeout(function () { if (btn.isConnected) { btn.removeAttribute('data-sure'); btn.textContent = 'Remove me from all shows'; } }, 3500);
      return Promise.resolve(false);
    }
    btn.disabled = true;
    return G.remove(null).then(function (res) {
      btn.disabled = false;
      if (!res.ok) { deps.toast(res.error === 'missing' ? 'Who’s going isn’t switched on yet.' : res.error); return false; }
      var m = mem(); m.shows = {}; saveMem(m);
      deps.toast('Done. Your handles are deleted from every show.');
      loadCounts(true);
      return true;
    });
  }

  // ---------- the sheet ----------
  function open(eventId, tab, from) {
    var e = M.EVENTS[eventId];
    if (!available || !e) return;
    close(true);
    opener = from || document.activeElement; openerKey = { id: eventId, t: tab === 'squad' ? 'squad' : 'all' };
    st = { e: e, tab: tab === 'squad' ? 'squad' : 'all', view: 'loading', me: null, items: [], total: 0, q: '', qRaw: '', busy: false, error: '', editing: false };
    ov = document.createElement('div');
    ov.className = 'gw-ov';
    ov.innerHTML = '<div class="gw-sheet" role="dialog" aria-modal="true" aria-labelledby="gw-title"></div>';
    ov.addEventListener('click', onClick);
    ov.addEventListener('submit', onSubmit);
    ov.addEventListener('input', onInput);
    ov.addEventListener('error', function (ev) { var t = ev.target; if (t && t.tagName === 'IMG') t.remove(); }, true); // no picture: keep the letter
    keyHandler = function (ev) { if (ev.key === 'Escape' && ov) back(); };
    document.addEventListener('keydown', keyHandler);
    document.body.appendChild(ov);
    document.body.classList.add('gw-open');
    try { history.pushState({ sapa: 'gw', under: history.state }, ''); } catch (err) { /* sandboxed */ }
    draw();
    load();
    loadCounts(true);
  }
  // Close from the sheet: go back one step, so the phone's back button and the close button do the same thing
  function back() { if (history.state && history.state.sapa === 'gw') history.back(); else close(); }
  function close(silent) {
    if (!ov) return;
    ov.remove(); ov = null; st = null;
    document.body.classList.remove('gw-open');
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
    try { deps.onClose(); } catch (e) { /* the page moved on */ }
    paint();
    if (!silent) {
      var back = opener && opener.isConnected ? opener : openerKey && document.querySelector('[data-action="gw"][data-id="' + openerKey.id + '"][data-t="' + openerKey.t + '"]');
      if (back) { try { back.focus({ preventScroll: true }); } catch (e) { /* old browser */ } }
    }
    opener = null; openerKey = null;
  }
  // The app asks this first on the back button: if the sheet was open, closing it is all the back button does
  function handlePop() { if (!ov) return false; close(); return true; }

  function load(append) {
    if (!st) return;
    var my = st, offset = append ? my.items.length : 0, wasList = my.view === 'list';
    my.busy = true;
    if (wasList) drawResults(); else { my.view = 'loading'; draw(); }
    G.list(my.e.id, my.tab === 'squad', my.q, offset, PAGE).then(function (res) {
      if (st !== my) return; // closed or moved on
      my.busy = false;
      if (!res.ok) {
        if (res.error === 'missing') { available = false; back(); deps.toast('Who’s going isn’t switched on yet.'); return; }
        if (wasList && append) { deps.toast(res.error); drawResults(); return; }
        my.view = 'error'; my.error = res.error; draw(); return;
      }
      var d = res.data || {};
      if (!d.joined) { my.view = 'join'; my.me = null; remember(my.e.id, null); }
      else if (d.over) my.view = 'over';
      else if (d.hidden) { my.view = 'hidden'; my.me = d.me; }
      else {
        my.me = d.me; my.total = +d.total || 0; my.loadedQ = my.q;
        my.items = append ? my.items.concat(d.items || []) : (d.items || []);
        remember(my.e.id, d.me);
        if (!my.editing) { my.view = 'list'; if (wasList) { drawResults(); return; } } else my.view = 'join';
      }
      draw();
    });
  }

  function draw() {
    if (!ov || !st) return;
    var e = st.e, c = countOf(e.id), sheet = ov.querySelector('.gw-sheet');
    var line = counts ? [c.planning + ' planning', c.sharing + ' sharing', c.squad + ' going solo'].join(' · ') : '';
    var focused = document.activeElement && ov.contains(document.activeElement) ? document.activeElement.getAttribute('data-g') : null;
    sheet.innerHTML =
      '<header class="gw-head"><div><p class="gw-kicker">' + esc(e.short + ' · ' + showWhen(e) + ' · ' + e.venue) + '</p>' +
        '<h2 class="gw-title" id="gw-title">' + (st.tab === 'squad' ? 'Find your squad' : 'Who’s going') + '</h2></div>' +
        '<button type="button" class="gw-x" data-g="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></header>' +
      '<div class="gw-tabs" role="tablist" aria-label="Who to show">' +
        '<button type="button" role="tab" class="gw-tab" data-g="tab" data-t="all" aria-selected="' + (st.tab === 'all') + '">Who’s going</button>' +
        '<button type="button" role="tab" class="gw-tab" data-g="tab" data-t="squad" aria-selected="' + (st.tab === 'squad') + '">Find your squad</button></div>' +
      (line ? '<p class="gw-counts">' + esc(line) + '</p>' : '') +
      '<div class="gw-body">' + body() + '</div>';
    busyMark();
    if (focused) { var f = sheet.querySelector('[data-g="' + focused + '"]'); if (f) { try { f.focus({ preventScroll: true }); } catch (err) { /* old browser */ } } }
    else if (!sheet.getAttribute('data-shown')) { sheet.setAttribute('data-shown', '1'); var x = sheet.querySelector('.gw-x'); if (x) x.focus({ preventScroll: true }); }
  }

  function body() {
    var e = st.e;
    if (st.view === 'loading') return '<p class="gw-wait">Checking who’s going…</p>';
    if (st.view === 'error') return '<p class="gw-err">' + esc(st.error) + '</p><button type="button" class="btn btn-quiet btn-block" data-g="retry">Try again</button>';
    if (st.view === 'over') return '<p class="gw-note">' + esc(e.short) + ' is over, so its lists are closed.</p>';
    if (st.view === 'hidden') return '<p class="gw-note">Your entry for ' + esc(e.short) + ' was reported, so it’s hidden from the lists while it gets checked. You can’t see the list in the meantime.</p>' +
      '<button type="button" class="btn btn-quiet btn-block" data-g="remove">Remove me from ' + esc(e.short) + '</button>';
    if (st.view === 'join') return joinForm();
    return listView();
  }

  function joinForm() {
    var e = st.e, m = mem(), me = st.me || {}, editing = !!st.me;
    var x = editing ? me.x || '' : m.x || deps.handle() || '', snap = editing ? me.snap || '' : m.snap || '';
    var squad = editing ? !!me.squad : st.tab === 'squad';
    return '<form class="gw-form" novalidate>' +
      '<p class="gw-lede">' + (editing ? 'Change what people going to ' + esc(e.short) + ' see.' : st.tab === 'squad'
        ? 'Don’t want to go to ' + esc(e.short) + ' alone? Share your X or Snapchat and see the others going solo.'
        : 'See who else is going to ' + esc(e.short) + '. Share your X or Snapchat to see theirs.') + '</p>' +
      '<label class="gw-field"><span class="mini">Your X handle</span><span class="handle-box"><span aria-hidden="true">@</span>' +
        '<input class="textfield" name="x" data-g="x" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="yourhandle" value="' + esc(x) + '"></span></label>' +
      '<label class="gw-field"><span class="mini">Your Snapchat username</span><span class="handle-box gw-snapbox"><span aria-hidden="true">Snap</span>' +
        '<input class="textfield" name="snap" data-g="snap" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="yourusername" value="' + esc(snap) + '"></span></label>' +
      '<p class="gw-hint">Add one or both.</p>' +
      '<label class="check"><input type="checkbox" name="squad"' + (squad ? ' checked' : '') + '><span>I don’t want to go alone. Put me in Find your squad too.</span></label>' +
      '<p class="gw-err" role="alert"' + (st.error ? '' : ' hidden') + '>' + esc(st.error) + '</p>' +
      '<button type="submit" class="btn btn-primary btn-block"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Saving…' : editing ? 'Save changes' : 'Share and see who’s going') + '</button>' +
      (editing ? '<button type="button" class="btn btn-quiet btn-block" data-g="cancel-edit">Cancel</button>' : '') +
      '<p class="fine gw-consent">Only people who also share for ' + esc(e.short) + ' on Detty Forecast see your handle, and only until the show ends. ' +
        'After that it comes off the lists, but Detty Forecast keeps a private record of who shared for which show, which only the person who runs the site can see. ' +
        'Tap “Remove me” any time to delete yours for good.</p>' +
      '<p class="fine gw-consent">Handles are typed in by users and aren’t checked, so make sure it’s really them before you link up.</p>' +
      '</form>';
  }

  function listView() {
    var e = st.e, me = st.me || {}, squadTab = st.tab === 'squad';
    var meBits = [me.x ? '<b>@' + esc(me.x) + '</b> on X' : '', me.snap ? '<b>' + esc(me.snap) + '</b> on Snapchat' : ''].filter(Boolean).join(' and ');
    var html = '<div class="gw-me"><p>You’re in as ' + meBits + (me.squad ? ', looking for a squad' : '') + '.</p>' +
      '<p class="gw-me-acts"><button type="button" class="linkish" data-g="edit">Change</button><button type="button" class="linkish" data-g="remove">Remove me</button></p></div>';
    if (squadTab && !me.squad) html += '<div class="gw-note gw-join-squad"><p>You’re not in Find your squad, so people going solo can’t see you’re looking.</p>' +
      '<button type="button" class="btn btn-quiet btn-block" data-g="squad-on">Add me to Find your squad</button></div>';
    var others = otherShows();
    if (others.length) html += '<div class="gw-note gw-others"><p>Going to ' + esc(names(others)) + ' too? Share there as well, so people going to ' + (others.length > 1 ? 'those' : 'that one') + ' can find you, and you see who’s going to more than one of your shows.</p>' +
      '<button type="button" class="btn btn-quiet btn-block" data-g="others"' + (st.busy ? ' disabled' : '') + '>Share for ' + (others.length > 1 ? 'all ' + others.length : esc(M.EVENTS[others[0]].short)) + ' too</button>' +
      '<p class="gw-hint">Same handles' + (me.squad ? ', and you’re in Find your squad there too' : '') + '. Remove yourself from any show later.</p></div>';
    html += '<label class="pk-search gw-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>' +
      '<span class="visually-hidden">Search handles</span><input type="search" data-g="search" value="' + esc(st.qRaw || '') + '" placeholder="Search a handle" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>';
    html += '<div class="gw-results" aria-live="polite">' + results() + '</div>';
    if (squadTab) html += safety();
    html += '<p class="fine gw-consent">Handles are typed in by users and aren’t checked. If anything is off, tap Report: the person is hidden straight away.</p>';
    return html;
  }

  function otherShows() {
    var here = st.e.id;
    return (deps.myShows() || []).filter(function (id, i, all) {
      var e = M.EVENTS[id];
      return id !== here && all.indexOf(id) === i && e && !e.soldOut && !isOver(e) && !joinedHere(id);
    }).slice(0, 12);
  }
  function names(ids) {
    var n = ids.map(function (id) { return M.EVENTS[id].short; });
    return n.length > 2 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n.join(' and ');
  }
  function joinOthers() {
    var my = st, me = my.me || {}, ids = otherShows(), done = [], failed = '';
    if (!ids.length) return;
    my.busy = true; draw();
    var next = function (i) {
      if (st !== my) return Promise.resolve();
      if (i >= ids.length) return Promise.resolve();
      var e = M.EVENTS[ids[i]];
      return G.join(e.id, lastDate(e), me.x || null, me.snap || null, !!me.squad).then(function (res) {
        if (res.ok) { done.push(e.id); remember(e.id, res.data); } else if (!failed) failed = e.short + ': ' + res.error;
        return next(i + 1);
      });
    };
    next(0).then(function () {
      if (st !== my) return;
      if (done.length) deps.toast('Shared for ' + names(done) + ' too.' + (failed ? ' ' + failed : ''));
      else deps.toast(failed || 'Couldn’t share for those. Try again.');
      draw(); load(); loadCounts(true);
    });
  }

  function results() {
    var e = st.e, squadTab = st.tab === 'squad', who = squadTab ? 'going solo' : 'sharing', html = '';
    if (st.busy && !st.items.length) return '<p class="gw-wait">Loading…</p>';
    var q = st.loadedQ || '';
    html += '<p class="gw-total">' + (st.busy ? 'Loading…' : q ? plural(st.total, 'person', 'people') + ' matching “' + esc(q) + '”' : st.total ? plural(st.total, 'other person', 'other people') + ' ' + who : '') + '</p>';
    if (!st.items.length) {
      return html + '<p class="gw-note">' + (q ? 'Nobody with that handle. Check the spelling.' : squadTab
        ? 'Nobody going solo to ' + esc(e.short) + ' has shared yet. Check back closer to the day.'
        : 'Nobody else has shared for ' + esc(e.short) + ' yet. You’re early: check back closer to the day.') + '</p>';
    }
    html += '<ul class="gw-list">' + st.items.map(person).join('') + '</ul>';
    if (st.items.length < st.total) html += '<button type="button" class="btn btn-quiet btn-block gw-more" data-g="more"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Loading…' : 'Show ' + Math.min(PAGE, st.total - st.items.length) + ' more') + '</button>';
    return html;
  }
  function drawResults() {
    var box = ov && ov.querySelector('.gw-results');
    if (!box || st.view !== 'list') { draw(); return; }
    box.innerHTML = results(); busyMark();
  }
  function busyMark() { var sh = ov && ov.querySelector('.gw-sheet'); if (sh && st) { if (st.busy) sh.setAttribute('data-busy', '1'); else sh.removeAttribute('data-busy'); } }

  function person(p, i) {
    var name = p.x || p.snap, letter = esc(String(name).charAt(0).toUpperCase());
    var shared = (p.shared || []).map(function (id) { return M.EVENTS[id] ? M.EVENTS[id].short : null; }).filter(Boolean);
    var links = (p.x ? '<a class="gw-h" href="' + esc(xUrl(p.x)) + '" target="_blank" rel="noopener noreferrer">' + badge('X') + '@' + esc(p.x) + '<span class="visually-hidden"> on X</span></a>' : '') +
      (p.snap ? '<a class="gw-h gw-h-snap" href="' + esc(snapUrl(p.snap)) + '" target="_blank" rel="noopener noreferrer">' + badge('Snap') + esc(p.snap) + '<span class="visually-hidden"> on Snapchat</span></a>' : '');
    var hi = p.squad ? (p.x ? '<button type="button" class="gw-hi" data-g="hi" data-i="' + i + '">Say hi</button>'
      : '<a class="gw-hi" href="' + esc(snapUrl(p.snap)) + '" target="_blank" rel="noopener noreferrer">Add on Snap</a>') : '';
    return '<li class="gw-person">' +
      '<span class="gw-av" style="background:' + shade(name) + '" aria-hidden="true">' + letter + '<img src="' + esc(avatarUrl(p)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" decoding="async"></span>' +
      '<div class="gw-who"><p class="gw-handles">' + links + '</p>' +
        ((p.squad || shared.length) ? '<p class="gw-tags">' + (p.squad ? '<span class="gw-tag">Going solo</span>' : '') +
          (shared.length ? '<span class="gw-also">Also going to ' + esc(shared.slice(0, 3).join(', ') + (shared.length > 3 ? ' and ' + (shared.length - 3) + ' more' : '')) + '</span>' : '') + '</p>' : '') + '</div>' +
      '<div class="gw-acts">' + hi + '<button type="button" class="gw-report" data-g="report" data-i="' + i + '" aria-label="Report ' + esc(p.x ? '@' + p.x : p.snap) + '">Report</button></div></li>';
  }

  function safety() {
    return '<div class="gw-safe"><p class="gw-safe-t">Linking up with someone new</p><ul>' +
      '<li>Meet at the venue or another busy, public spot first, not at anyone’s house or car.</li>' +
      '<li>Tell a friend who you’re meeting, where and when.</li>' +
      '<li>On Snapchat, turn on Ghost Mode on Snap Map (tap the settings on the map) so people you’ve just added can’t see where you are.</li>' +
      '<li>Never send money for tickets, rides or a table to someone you haven’t met.</li>' +
      '<li>Anyone acting funny? Tap Report and they’re hidden straight away.</li></ul></div>';
  }

  // ---------- what happens on the sheet ----------
  function onClick(ev) {
    if (ev.target === ov) { back(); return; }
    var el = ev.target.closest('[data-g]');
    if (!el || el.disabled || !st) return;
    var g = el.getAttribute('data-g'), i = +el.getAttribute('data-i');
    if (g === 'close') back();
    else if (g === 'tab') {
      var t = el.getAttribute('data-t');
      if (t !== st.tab) { st.tab = t; st.q = ''; st.qRaw = ''; st.items = []; st.error = ''; st.busy = st.view === 'list'; draw(); if (st.view !== 'join') load(); }
    }
    else if (g === 'retry') { st.view = 'loading'; load(); }
    else if (g === 'more') load(true);
    else if (g === 'edit') { st.editing = true; st.error = ''; st.view = 'join'; draw(); focusField('x'); }
    else if (g === 'cancel-edit') { st.editing = false; st.error = ''; st.view = 'list'; draw(); }
    else if (g === 'squad-on') join({ x: (st.me || {}).x, snap: (st.me || {}).snap, squad: true });
    else if (g === 'remove') confirmThen(el, 'Tap again to remove', removeMe);
    else if (g === 'report') confirmThen(el, 'Tap again', function () { report(i, el); });
    else if (g === 'hi') sayHi(st.items[i]);
    else if (g === 'others') joinOthers();
  }
  // Anything that can't be undone asks for a second tap
  function confirmThen(el, label, fn) {
    if (el.getAttribute('data-sure') === '1') { fn(); return; }
    var was = el.textContent;
    el.setAttribute('data-sure', '1'); el.textContent = label;
    setTimeout(function () { if (el.isConnected) { el.removeAttribute('data-sure'); el.textContent = was; } }, 3500);
  }
  function focusField(name) { var f = ov && ov.querySelector('[data-g="' + name + '"]'); if (f) { try { f.focus(); } catch (e) { /* old browser */ } } }

  function onSubmit(ev) {
    ev.preventDefault();
    if (!st || st.busy) return;
    var f = ev.target, x = cleanX(f.x.value), snap = cleanSnap(f.snap.value);
    var err = !x && !snap ? 'Add your X handle or your Snapchat username.'
      : x && !X_OK.test(x) ? 'That X handle doesn’t look right: letters, numbers and _ only, up to 15.'
      : snap && !SNAP_OK.test(snap) ? 'That Snapchat username doesn’t look right: 3 to 15 letters, numbers, - _ or ., starting with a letter.' : '';
    if (err) { showErr(err, !x && !snap ? 'x' : x && !X_OK.test(x) ? 'x' : 'snap'); return; }
    join({ x: x, snap: snap, squad: f.squad.checked });
  }
  function showErr(msg, field) {
    var p = ov.querySelector('.gw-err'); if (p) { p.textContent = msg; p.hidden = false; }
    st.error = msg; if (field) focusField(field);
  }
  function join(v) {
    var my = st, e = my.e;
    my.busy = true; my.error = ''; draw();
    G.join(e.id, lastDate(e), v.x || null, v.snap || null, v.squad).then(function (res) {
      if (st !== my) return;
      my.busy = false;
      if (!res.ok) {
        if (res.error === 'missing') { available = false; back(); deps.toast('Who’s going isn’t switched on yet.'); return; }
        if (my.view !== 'join') { deps.toast(res.error); draw(); return; }
        my.error = res.error; draw(); return;
      }
      var was = !!my.me, fromList = my.view === 'list' || my.editing;
      my.me = res.data; my.editing = false; my.q = ''; my.qRaw = '';
      remember(e.id, res.data);
      deps.toast(was ? 'Saved.' : 'You’re in. Here’s who’s going.');
      if (fromList) { my.view = 'list'; my.busy = true; draw(); } else my.view = 'loading';
      load(); loadCounts(true);
    });
  }
  function removeMe() {
    var my = st, e = my.e;
    my.busy = true;
    G.remove(e.id).then(function (res) {
      if (st !== my) return;
      my.busy = false;
      if (!res.ok) { deps.toast(res.error === 'missing' ? 'Who’s going isn’t switched on yet.' : res.error); return; }
      remember(e.id, null);
      my.me = null; my.items = []; my.total = 0; my.view = 'join'; my.editing = false;
      deps.toast('Removed. Your handle is deleted from ' + e.short + '.');
      draw(); loadCounts(true);
    });
  }
  function report(i, el) {
    var my = st, p = my.items[i]; if (!p) return;
    el.disabled = true;
    G.report(p.id).then(function (res) {
      if (st !== my) return;
      if (!res.ok) { el.disabled = false; deps.toast(res.error === 'missing' ? 'Who’s going isn’t switched on yet.' : res.error); return; }
      my.items.splice(i, 1); my.total = Math.max(0, my.total - 1);
      deps.toast('Reported. They’re hidden from the lists while it gets checked.');
      drawResults(); loadCounts(true);
    });
  }
  function sayHi(p) {
    if (!p || !p.x) return;
    var text = '@' + p.x + ' saw you’re going to ' + st.e.short + ' solo on Detty Forecast, let’s link 🙌🏾';
    deps.openLink('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + (deps.site ? '&url=' + encodeURIComponent(deps.site) : ''));
  }
  function onInput(ev) {
    var el = ev.target;
    if (el.getAttribute('data-g') === 'search' && st) {
      st.qRaw = el.value.slice(0, 24); st.q = el.value.trim().replace(/^@+/, '').slice(0, 20);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { if (st) load(); }, 300);
    } else if (st && st.error && (el.name === 'x' || el.name === 'snap')) {
      st.error = ''; var p = ov.querySelector('.gw-err'); if (p) p.hidden = true;
    }
  }

  function init(opts) { Object.keys(opts || {}).forEach(function (k) { deps[k] = opts[k]; }); }

  root.SapaSquad = {
    init: init, available: function () { return available; }, loadCounts: loadCounts, paint: paint, countText: countText,
    buttons: buttons, section: section, open: open, handlePop: handlePop, removeAll: removeAll, joinedHere: joinedHere, isOpen: function () { return !!ov; }
  };
})(typeof window !== 'undefined' ? window : this);
