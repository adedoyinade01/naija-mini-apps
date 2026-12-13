/*
 * Detty Forecast admin dashboard.
 * Log in with the admin email and password you made in Supabase (Authentication > Users).
 * The page is public, the data isn't: the database only returns rows to emails listed in sapa_admins.
 */
(function () {
  'use strict';
  var CFG = window.SAPA_CONFIG || {}, D = window.SAPA_DATA, M = window.SapaModel;
  var BASE = (CFG.supabaseUrl || '').replace(/\/+$/, ''), KEY = CFG.supabaseKey || '';
  var SITE = CFG.siteUrl || '';
  var main = document.getElementById('main');
  var SESSION = 'sapa_admin_session';
  var COLS = 'id,created_at,device_id,handle,hidden,crew,traveller,wallet_ngn,money_in_ngn,damage_ngn,sapa_date,days_broke,verdict,detty_score,club_title,club_spend_ngn,clubs,shows,mint_bundles,parades,talk,site,via';
  var state = { session: null, rows: { feed: [], fame: [], shame: [] }, seen: null, updated: 0, timer: null, tick: null, busy: false };

  var TITLE = { odogwu: 'Odogwu', big_baller: 'Big Baller', baller: 'Baller', settings: 'Settings', no_clubs: 'No clubs' };
  var VIA = { snap: 'Snapchat', wa: 'WhatsApp', x: 'X', status: 'Status', group: 'Group chat link', link: 'Copied link', direct: 'Typed it or a bookmark', other: 'Other sites' };
  var SITE_NAME = { github: 'Old GitHub link', pages: 'dettyforecast.pages.dev or the old sapa link', netlify: 'Netlify', vercel: 'Vercel', custom: 'Your own domain', local: 'Local testing', other: 'Other' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return M.fmtNaira(+n || 0); }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function crewName(k) { return D.crews[k] ? D.crews[k].label : k || 'Unknown'; }
  function who(r) { return r.handle ? '@' + r.handle : 'Anonymous #' + String(r.device_id || '').slice(0, 4); }
  function ago(iso) {
    var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
  }
  var toastTimer;
  function toast(msg) {
    var t = document.querySelector('.toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // ---------- login ----------
  function loadSession() { try { return JSON.parse(sessionStorage.getItem(SESSION) || 'null'); } catch (e) { return null; } }
  function saveSession(s) {
    state.session = s;
    try { if (s) sessionStorage.setItem(SESSION, JSON.stringify(s)); else sessionStorage.removeItem(SESSION); } catch (e) { /* private mode */ }
  }
  function tokenRequest(grant, body) {
    return fetch(BASE + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var e = new Error(j.error_description || j.msg || j.message || 'Login failed'); e.status = r.status; throw e; }
          var s = { access: j.access_token, refresh: j.refresh_token, email: j.user && j.user.email,
            exp: j.expires_at ? j.expires_at * 1000 : Date.now() + (j.expires_in || 3600) * 1000 };
          saveSession(s);
          return s;
        });
      });
  }
  function current() {
    var s = state.session;
    if (!s) return Promise.reject(new Error('Logged out.'));
    return s.exp - Date.now() > 60000 ? Promise.resolve(s) : tokenRequest('refresh_token', { refresh_token: s.refresh });
  }
  function api(path, opts) {
    opts = opts || {};
    return current().then(function (s) {
      var h = { apikey: KEY, Authorization: 'Bearer ' + s.access };
      if (opts.body) h['Content-Type'] = 'application/json';
      if (opts.prefer) h.Prefer = opts.prefer;
      if (opts.accept) h.Accept = opts.accept;
      return fetch(BASE + path, { method: opts.method || 'GET', headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined });
    }).then(function (r) {
      if (r.status === 401) { var x = new Error('Your login expired. Log in again.'); x.expired = true; throw x; }
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var e = new Error(j.message || 'Request failed (' + r.status + ')'); e.code = j.code; throw e;
        });
      }
      if (opts.raw) return r;
      return r.status === 204 ? null : r.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }
  function notAdmin(e) { return e && (e.code === '42501' || /not an admin/i.test(e.message || '')); }
  function stop() { clearInterval(state.timer); clearInterval(state.tick); state.timer = state.tick = null; }
  function logout(msg) {
    var s = state.session;
    if (s) fetch(BASE + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.access } }).catch(function () {});
    saveSession(null); stop(); renderLogin(msg || '');
  }

  function renderLogin(msg) {
    document.title = 'Detty Forecast admin';
    if (!BASE || !KEY) {
      main.innerHTML = '<section class="login"><h1>Not set up yet</h1><p>Add your Supabase project URL and publishable key to <b>sapa/config.js</b>, push, then come back here. The steps are in sapa/README.md.</p></section>';
      return;
    }
    main.innerHTML = '<form class="login" id="login" novalidate><h1>Detty Forecast admin</h1>' +
      '<label>Email<input class="textfield" id="email" type="email" autocomplete="username" required></label>' +
      '<label>Password<input class="textfield" id="pw" type="password" autocomplete="current-password" required></label>' +
      '<p class="login-err" role="alert">' + esc(msg) + '</p>' +
      '<button class="btn btn-primary" type="submit">Log in</button>' +
      '<p class="fine">Only emails on the admin list see anything here.</p></form>';
    document.getElementById('email').focus();
  }
  function onLogin(form) {
    var email = form.querySelector('#email').value.trim(), pw = form.querySelector('#pw').value;
    var err = form.querySelector('.login-err'), btn = form.querySelector('button');
    if (!email || !pw) { err.textContent = 'Enter your email and password.'; return; }
    btn.disabled = true; btn.textContent = 'Logging in…'; err.textContent = '';
    tokenRequest('password', { email: email, password: pw })
      .then(function () { return api('/rest/v1/rpc/sapa_admin_overview', { method: 'POST', body: { n_days: 30 } }); })
      .then(function () { renderDash(); })
      .catch(function (e) {
        if (notAdmin(e)) { logout(email + ' can log in, but it isn’t on the admin list yet. Run the last line of schema.sql with this email.'); return; }
        saveSession(null);
        btn.disabled = false; btn.textContent = 'Log in';
        err.textContent = /invalid|credentials/i.test(e.message) ? 'Wrong email or password.' : e.message;
      });
  }

  // ---------- dashboard ----------
  function renderDash() {
    stop();
    state.seen = null;
    main.innerHTML =
      '<header class="adm-top"><h1 class="adm-title">Detty Forecast admin</h1>' +
        '<p class="adm-status"><span class="adm-dot" id="dot"></span><span id="upd">Loading…</span></p>' +
        '<button class="btn btn-quiet" data-act="csv" type="button">Export CSV</button>' +
        '<button class="btn btn-quiet" data-act="logout" type="button">Log out</button></header>' +
      '<section id="kpis" aria-label="Totals"></section>' +
      '<div class="grid">' +
        '<section class="card wide"><h2>Plans per day</h2><div id="chart"></div></section>' +
        '<section class="card wide"><h2>Live feed</h2><div class="scroll" id="feed"></div>' +
          '<p class="fine">New plans arrive every 15 seconds. Hide takes a plan off the public ticker and out of the Lagos-wide numbers. Nothing gets deleted.</p></section>' +
        '<section class="card"><h2>Hall of Fame</h2><ul class="hall" id="fame"></ul><p class="fine">Biggest plans this week.</p></section>' +
        '<section class="card"><h2>Hall of Shame</h2><ul class="hall" id="shame"></ul><p class="fine">Earliest sapa landfall this week.</p></section>' +
        '<section class="card"><h2>Titles</h2><ul class="bars" id="b-titles"></ul></section>' +
        '<section class="card"><h2>Detty or Dirty</h2><ul class="bars" id="b-verdicts"></ul></section>' +
        '<section class="card"><h2>Top clubs</h2><ul class="bars" id="b-clubs"></ul></section>' +
        '<section class="card"><h2>Top shows</h2><ul class="bars" id="b-shows"></ul></section>' +
        '<section class="card"><h2>Crews</h2><ul class="bars" id="b-crews"></ul></section>' +
        '<section class="card"><h2>Where they came from</h2><ul class="bars" id="b-vias"></ul></section>' +
        '<section class="card"><h2>Which link worked</h2><ul class="bars" id="b-sites"></ul><p class="fine">If a network blocks GitHub, its people show up on the mirror.</p></section>' +
      '</div>';
    refresh();
    state.timer = setInterval(function () { if (document.visibilityState !== 'hidden') refresh(); }, 15000);
    state.tick = setInterval(status, 5000);
  }
  function status(err) {
    var upd = document.getElementById('upd'), dot = document.getElementById('dot');
    if (!upd) return;
    if (err) { upd.textContent = err; dot.classList.add('is-off'); return; }
    dot.classList.remove('is-off');
    var s = Math.round((Date.now() - state.updated) / 1000);
    upd.textContent = state.updated ? 'Live. Updated ' + (s < 5 ? 'just now' : s + 's ago') + ' as ' + (state.session && state.session.email || 'admin') : 'Loading…';
  }

  function refresh() {
    if (state.busy || !state.session) return;
    state.busy = true;
    var week = encodeURIComponent(new Date(Date.now() - 7 * 864e5).toISOString());
    Promise.all([
      api('/rest/v1/rpc/sapa_admin_overview', { method: 'POST', body: { n_days: 30 } }),
      api('/rest/v1/forecasts?select=' + COLS + '&order=created_at.desc&limit=50'),
      api('/rest/v1/forecasts?select=' + COLS + '&hidden=is.false&created_at=gte.' + week + '&order=damage_ngn.desc&limit=5'),
      api('/rest/v1/forecasts?select=' + COLS + '&hidden=is.false&sapa_date=not.is.null&created_at=gte.' + week + '&order=sapa_date.asc,wallet_ngn.asc&limit=5')
    ]).then(function (res) {
      var o = res[0] || {};
      state.rows = { feed: res[1] || [], fame: res[2] || [], shame: res[3] || [] };
      kpis(o); chart(o.by_day || []); feed(state.rows.feed); hall('fame', state.rows.fame); hall('shame', state.rows.shame);
      bars('b-titles', ['odogwu', 'big_baller', 'baller', 'settings', 'no_clubs'].filter(function (k) { return (o.titles || {})[k]; }).map(function (k) { return [TITLE[k], o.titles[k]]; }));
      bars('b-verdicts', Object.keys(o.verdicts || {}).map(function (k) { return [M.VERDICTS[k] ? M.VERDICTS[k].name : 'None', o.verdicts[k]]; }));
      bars('b-clubs', (o.top_clubs || []).map(function (x) { return [M.CLUBS[x.id] ? M.CLUBS[x.id].name : x.id, x.n]; }));
      bars('b-shows', (o.top_shows || []).map(function (x) { return [M.EVENTS[x.id] ? M.EVENTS[x.id].short : x.id, x.n]; }));
      bars('b-crews', Object.keys(o.crews || {}).map(function (k) { return [crewName(k), o.crews[k]]; }));
      bars('b-vias', Object.keys(o.vias || {}).map(function (k) { return [VIA[k] || k, o.vias[k]]; }));
      bars('b-sites', Object.keys(o.sites || {}).map(function (k) { return [SITE_NAME[k] || k, o.sites[k]]; }));
      state.updated = Date.now(); status();
    }).catch(function (e) {
      if (e.expired) { logout(e.message); return; }
      if (notAdmin(e)) { logout('This login isn’t on the admin list.'); return; }
      status('Couldn’t refresh: ' + e.message + '. Trying again in 15 seconds.');
    }).then(function () { state.busy = false; });
  }

  function kpis(o) {
    var f = o.funnel || {}, conv = f.opened ? Math.round(100 * (f.finished || 0) / f.opened) : 0;
    var list = [
      ['Plans', num(o.plans), num(o.plans_today) + ' today'],
      ['People', num(o.people), num(o.people_today) + ' today, counted by phone'],
      ['Live now', num(o.live_now), 'on the app in the last 5 minutes', 'is-live'],
      ['Visitors', num(o.visitors), num(o.visitors_today) + ' opened it today'],
      ['Finished', conv + '%', num(f.finished) + ' of ' + num(f.opened) + ' who opened it'],
      ['Shared', num(f.shared), 'shared their card or link, ' + num(f.checkedin) + ' came back to check in'],
      ['Typical damage', money(o.median_damage), 'typical wallet ' + money(o.median_wallet)],
      ['Broke before Christmas', (o.pct_before_xmas || 0) + '%', num(o.mint_bundles) + ' mint bundles planned']
    ];
    document.getElementById('kpis').innerHTML = '<dl class="kpis">' + list.map(function (k) {
      return '<div class="kpi ' + (k[3] || '') + '"><dt>' + esc(k[0]) + '</dt><dd>' + esc(k[1]) + '<small>' + esc(k[2]) + '</small></dd></div>';
    }).join('') + '</dl>';
  }

  function bars(id, pairs) {
    var el = document.getElementById(id); if (!el) return;
    pairs = pairs.filter(function (p) { return +p[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    var max = Math.max.apply(null, pairs.map(function (p) { return +p[1]; }).concat([1]));
    el.innerHTML = pairs.length ? pairs.map(function (p) {
      return '<li><span class="lbl" title="' + esc(p[0]) + '">' + esc(p[0]) + '</span><span class="bar" style="width:' + Math.max(1, Math.round(100 * p[1] / max)) + '%"></span><span class="n">' + num(p[1]) + '</span></li>';
    }).join('') : '<li class="empty">Nothing yet.</li>';
  }

  function chart(byDay) {
    var end = M.todayLagos(), start = M.addDays(end, -29), map = {};
    byDay.forEach(function (d) { map[String(d.day).slice(0, 10)] = d; });
    var days = M.dateRange(start, end).map(function (d) { return { day: d, plans: map[d] ? +map[d].plans : 0, people: map[d] ? +map[d].people : 0 }; });
    var W = 720, H = 190, L = 6, B = 22, T = 18, bw = (W - L) / days.length;
    var max = Math.max.apply(null, days.map(function (d) { return d.plans; }).concat([1]));
    var best = days.reduce(function (a, d) { return d.plans > a.plans ? d : a; }, days[0]);
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Plans per day for the last 30 days. Busiest: ' + esc(M.fmtDate(best.day)) + ' with ' + best.plans + '.">' +
      '<line class="ax" x1="' + L + '" x2="' + W + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>' +
      '<text x="' + L + '" y="12">' + num(max) + ' plans</text>';
    days.forEach(function (d, i) {
      var h = Math.round((H - B - T) * d.plans / max), x = L + i * bw;
      if (h > 0) svg += '<rect class="b" x="' + (x + 2).toFixed(1) + '" y="' + (H - B - h) + '" width="' + Math.max(2, bw - 4).toFixed(1) + '" height="' + h + '" rx="3"><title>' + esc(M.fmtDate(d.day)) + ': ' + d.plans + ' plans, ' + d.people + ' people</title></rect>';
      var lastOne = i === days.length - 1;
      if (i % 5 === 0 && i < days.length - 3 || lastOne) svg += '<text x="' + (lastOne ? W : x + 2).toFixed(1) + '" y="' + (H - 6) + '"' + (lastOne ? ' text-anchor="end"' : '') + '>' + esc(M.fmtDayMonth(d.day)) + '</text>';
    });
    document.getElementById('chart').innerHTML = svg + '</svg>';
  }

  function feed(rows) {
    var first = !state.seen;
    state.seen = state.seen || {};
    var html = rows.length ? '<table class="feed-table"><thead><tr><th>When</th><th>Who</th><th class="hide-sm">Crew</th><th>Wallet</th><th>Damage</th><th>Sapa lands</th><th>Title</th><th class="hide-sm">What the app said</th><th><span class="visually-hidden">Actions</span></th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        var cls = (!first && !state.seen[r.id] ? 'is-new ' : '') + (r.hidden ? 'is-hidden' : '');
        return '<tr class="' + cls + '"><td class="num">' + esc(ago(r.created_at)) + '</td><td class="who">' + esc(who(r)) + '</td><td class="hide-sm">' + esc(crewName(r.crew)) + '</td>' +
          '<td class="num">' + esc(money(r.wallet_ngn)) + '</td><td class="num">' + esc(money(r.damage_ngn)) + '</td>' +
          '<td class="num">' + esc(r.sapa_date ? M.fmtDate(r.sapa_date) : 'Survives') + '</td>' +
          '<td>' + (r.club_title ? '<span class="pill' + (r.club_title === 'odogwu' ? '' : ' is-quiet') + '">' + esc(TITLE[r.club_title]) + '</span>' : '') + '</td>' +
          '<td class="say hide-sm">' + esc(r.talk || '') + '</td>' +
          '<td><div class="acts"><button type="button" data-act="hide" data-src="feed" data-i="' + i + '">' + (r.hidden ? 'Unhide' : 'Hide') + '</button>' +
          '<button type="button" data-act="post" data-src="feed" data-i="' + i + '">Post</button></div></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="empty">No plans yet. Share the link and watch this fill up.</p>';
    document.getElementById('feed').innerHTML = html;
    rows.forEach(function (r) { state.seen[r.id] = true; });
  }

  function hall(kind, rows) {
    var el = document.getElementById(kind);
    el.innerHTML = rows.length ? rows.map(function (r, i) {
      return '<li><p>' + esc(M.tickerLine(r)) + '</p><p class="meta">' + esc(who(r)) + ', ' + esc(ago(r.created_at)) + ', wallet ' + esc(money(r.wallet_ngn)) + '</p>' +
        '<div class="acts"><button type="button" data-act="post" data-src="' + kind + '" data-i="' + i + '">Post on X</button>' +
        '<button type="button" data-act="copy" data-src="' + kind + '" data-i="' + i + '">Copy</button></div></li>';
    }).join('') : '<li><p class="empty">Nobody yet this week.</p></li>';
  }

  function postText(src, i) {
    var r = state.rows[src][i];
    var head = src === 'fame' ? (i === 0 ? 'Odogwu of the week:' : 'Hall of Fame:') : src === 'shame' ? 'Hall of Shame:' : '';
    return r ? M.xPost(r, SITE, head) : '';
  }
  function exportCsv() {
    var cols = COLS + ',days_broke,top_threat,persona,horizon,stay,transport,food,events';
    api('/rest/v1/forecasts?select=' + cols + '&order=created_at.desc&limit=5000', { accept: 'text/csv', raw: true })
      .then(function (r) { return r.blob(); })
      .then(function (b) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(b); a.download = 'sapa-plans-' + M.todayLagos() + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        toast('Downloaded the latest 5,000 plans.');
      })
      .catch(function (e) { toast('Couldn’t export: ' + e.message); });
  }

  main.addEventListener('submit', function (ev) { if (ev.target.id === 'login') { ev.preventDefault(); onLogin(ev.target); } });
  main.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act'), src = el.getAttribute('data-src'), i = +el.getAttribute('data-i');
    if (act === 'logout') logout('');
    else if (act === 'csv') exportCsv();
    else if (act === 'hide') {
      var r = state.rows[src][i]; if (!r) return;
      el.disabled = true;
      api('/rest/v1/forecasts?id=eq.' + encodeURIComponent(r.id), { method: 'PATCH', body: { hidden: !r.hidden }, prefer: 'return=minimal' })
        .then(function () { toast(r.hidden ? 'Back on the ticker.' : 'Hidden from the ticker and the stats.'); refresh(); })
        .catch(function (e) { el.disabled = false; toast('Couldn’t change it: ' + e.message); });
    } else if (act === 'post') {
      var text = postText(src, i);
      var w = window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text), '_blank');
      if (w) { try { w.opener = null; } catch (e) { /* fine */ } } else toast('Your browser blocked the pop-up. Use Copy instead.');
    } else if (act === 'copy') {
      var t = postText(src, i);
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')))
        .then(function () { toast('Copied. Paste it on X.'); })
        .catch(function () { window.prompt('Copy this:', t); });
    }
  });

  state.session = loadSession();
  if (state.session && BASE && KEY) renderDash(); else renderLogin('');
})();
