/*
 * Detty Forecast (formerly Sapa Forecast): the planner, the live forecast bar, the results dashboard and sharing.
 */
(function () {
  'use strict';
  var D = window.SAPA_DATA, M = window.SapaModel, ART = window.SapaArt, S = window.SapaStats, SQ = window.SapaSquad;
  var CFG = window.SAPA_CONFIG || {};
  var app = document.getElementById('main');

  var params = new URLSearchParams(location.search);
  var TODAY = /^\d{4}-\d{2}-\d{2}$/.test(params.get('today') || '') ? params.get('today') : M.todayLagos();
  var NOW = TODAY > D.season.dettyEnd ? D.season.start : TODAY; // after the season it becomes a look back
  // Share links always use the short link (dettyforecast.pages.dev), wherever the app was opened.
  var SITE = CFG.siteUrl || (location.origin + location.pathname.replace(/index\.html$/, ''));
  var DISPLAY = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');
  var OPTS = { today: NOW };

  var state = {
    a: fresh(), index: 0, result: null, card: null, cardBlob: null, cardUrl: null,
    live: null, group: readGroup(), tab: 'forecast', filter: 'all',
    plan: null, planTarget: null, planOn: [], original: null, alertsAll: false, edit: null,
    checkin: null, ciAmount: null, swapAvoid: [], liveMsg: null,
    ptab: 'shows', popen: null, q: '', sheet: false, evOpen: null, everydayTouched: false, openDays: null, janSeen: false
  };
  // in-app browsers (Snapchat, Instagram, TikTok, Facebook) can't download files, so cards open full screen to save
  var IN_APP = /Snapchat|Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok/i.test(navigator.userAgent || '');

  // A new plan: Lagos, nothing picked, nothing coming in, money that has to last till January salary (all changeable)
  function fresh() {
    return { traveller: 'local', currency: 'NGN', arrival: null, crew: null, wallet: null,
      inflowWhen: 'none', inflowAmount: null, payday: '2027-01-25', horizon: 'payday', qhorizon: 'salary', plans: {},
      picks: {}, noShows: true, clubs: {},
      beachPlan: { tarkwa: 0, tarkwaDates: [], tarkwaLevel: 1, ilashe: 0, ilasheDates: [], ilasheRole: 'split', ilasheGroup: 10, bclub: 0, bclubDates: [], bclubVenue: 'nautica', bclubMode: 'entry', bclubSplit: 4 },
      boatKind: null, boatTrips: null, boatSplit: null, jams: 0, jamDrink: null, owambes: 0, owambeStyle: null,
      slNights: [], slCount: 0, slBeds: 1, slArea: 'lekki', slShare: 1,
      impromptu: null, lateFood: null, boredRuns: null,
      stay: null, transport: null, food: null, fits: null, glam: null, family: null, partnerGift: null, crossover: 'sleep', friend: null,
      name: '', handle: '', share: true, vibe: null };
  }

  // The vibe sets how you go out (outfits, grooming, last-minute nights, late food runs). Where you sleep, food,
  // getting around, family and gifts are the person's own answers on the "day to day" step, never the vibe's guess.
  var LIFE_KEYS = ['stay', 'food', 'transport', 'family', 'partnerGift'];
  function applyVibe(a, vibe) {
    var b = M.vibeStyle(a, vibe);
    LIFE_KEYS.forEach(function (k) { b[k] = a[k]; });
    return b;
  }

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function val(x, a) { return typeof x === 'function' ? x(a) : x; }
  function travelling(a) { return a.traveller === 'ijgb' || a.traveller === 'visitor'; }
  function startDate(a) { return travelling(a) && a.arrival && a.arrival > NOW ? a.arrival : NOW; }
  function hasPersona(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(M.PERSONAS, id); }
  function setSky(k) { document.documentElement.setAttribute('data-sky', k); }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function recall(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function money(n) { return M.fmtNaira(n); }
  var toastTimer;
  function toast(msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // ---------- options ----------
  function landingOptions() {
    var out = [{ v: NOW, label: 'Already here' }];
    ['2026-12-05', '2026-12-12', '2026-12-17', '2026-12-20', '2026-12-23'].forEach(function (d) { if (d > NOW) out.push({ v: d, label: M.fmtDate(d) }); });
    return out;
  }
  function quickAdds(cur, kind) {
    if (cur && cur !== 'NGN') return kind === 'in' ? [50, 100, 250, 500] : [50, 100, 500, 1000];
    return kind === 'in' ? [50000, 100000, 250000, 500000] : [10000, 50000, 100000, 500000, 1000000];
  }
  function curSym(a) { return D.currencySymbol[a.currency || 'NGN'] || '₦'; }
  function fmtInt(n) { return n == null || n === '' ? '' : Math.round(n).toLocaleString('en-US'); }
  function short(n, a) { return a.currency && a.currency !== 'NGN' ? curSym(a) + fmtInt(n) : money(n); }
  function planned(a, k) { return !!(a.plans && a.plans[k]); }
  function getPath(o, path) { return path.split('.').reduce(function (x, k) { return x == null ? x : x[k]; }, o); }
  function setPath(o, path, v) { var ks = path.split('.'), last = ks.pop(); ks.reduce(function (x, k) { return x[k] = x[k] || {}; }, o)[last] = v; }
  function homeKind(a) { return a.stay === 'family' ? 'family' : (!travelling(a) || a.stay === 'home') ? 'home' : 'away'; }

  // a money box: exact amount, commas as you type, quick-add chips
  function moneyBox(field, a) {
    var v = field === 'wallet' ? a.wallet : a.inflowAmount;
    var naira = a.currency && a.currency !== 'NGN' ? '<p class="money-hint" data-for="' + field + '">' + (v != null ? 'About ' + money(M.toNaira(v, a.currency)) + ' at street rate.' : 'We convert at street rate.') + '</p>' : '';
    return '<div class="money"><span class="money-cur" aria-hidden="true">' + esc(curSym(a)) + '</span>' +
      '<input class="money-input" inputmode="numeric" autocomplete="off" data-field="' + field + '" placeholder="0" value="' + esc(fmtInt(v)) + '" aria-label="Amount in ' + esc(a.currency || 'NGN') + '"></div>' + naira +
      '<div class="chips quick" role="group" aria-label="Add to the amount">' + quickAdds(a.currency, field === 'wallet' ? 'wallet' : 'in').map(function (q) {
        return '<button type="button" class="chip" data-action="addamt" data-field="' + field + '" data-v="' + q + '">+' + esc(short(q, a)) + '</button>';
      }).join('') + (v ? '<button type="button" class="chip chip-quiet" data-action="clearamt" data-field="' + field + '">Clear</button>' : '') + '</div>';
  }
  function stepper(path, value, min, max, label, unit) {
    return '<div class="stepper" role="group" aria-label="' + esc(label) + '"><span class="stepper-label">' + esc(label) + '</span>' +
      '<button type="button" class="step-btn" data-action="num" data-path="' + path + '" data-d="-1" data-min="' + min + '" data-max="' + max + '" aria-label="Less"' + (value <= min ? ' disabled' : '') + '>−</button>' +
      '<span class="stepper-val">' + esc(value + (unit ? ' ' + unit : '')) + '</span>' +
      '<button type="button" class="step-btn" data-action="num" data-path="' + path + '" data-d="1" data-min="' + min + '" data-max="' + max + '" aria-label="More"' + (value >= max ? ' disabled' : '') + '>+</button></div>';
  }
  function chipSet(path, current, opts, label) {
    return '<div class="chips" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      return '<button type="button" class="chip" data-action="set" data-path="' + path + '" data-v="' + esc(JSON.stringify(o[0])) + '" aria-pressed="' + (current === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }

  // ---------- the planner ----------
  // Five screens: who's with you, the money, how detty, then everything on in Lagos to tap what you're going to,
  // then everything else, already filled in from the vibe. Nothing is picked for anyone.
  function inflowOptions() {
    return [{ v: 'none', label: 'Nothing else is coming' }].concat(
      [['2026-12-18', 'Before the big weekend'], ['2026-12-24', 'Christmas Eve'], ['2026-12-31', 'End of the month']]
        .filter(function (x) { return x[0] >= NOW; }).map(function (x) { return { v: x[0], label: x[1], sub: M.fmtDate(x[0]) }; }));
  }
  var VIBE_OPTIONS = [
    { v: 'calm', label: 'Calm', sub: 'Home most nights. Out for the few things that matter.' },
    { v: 'steady', label: 'Steady', sub: 'Out most weekends, home most weekdays.' },
    { v: 'detty', label: 'Detty', sub: 'Out every weekend and some weekdays. New fits for the big nights.' },
    { v: 'odogwu', label: 'Odogwu', sub: 'Every night is an event. Bolt everywhere, a new fit every outing, full glam.' }];
  var STEPS = [
    { id: 'crew', auto: true, title: 'Who’s rolling with you this December?', quip: 'This changes the maths. Literally.',
      groups: function () { return [{ key: 'crew', options: [
        { v: 'solo', label: 'Just me', sub: 'Single and outside. I pay for myself.' },
        { v: 'couple', label: 'Me and my babe', sub: 'I’m paying for two. Tickets, food, everything.' },
        { v: 'sponsored', label: 'My partner is sponsoring', sub: 'They cover the outings. I handle the glam.' },
        { v: 'independent', label: 'Independent babe', sub: 'My money, my plans. A FOLA concert is the whole agenda.' },
        { v: 'settings', label: 'Settings babe', sub: 'I honour every invitation. Free food, free drinks, a setting for the gram.' },
        { v: 'squad', label: 'The squad', sub: 'We split tables, shortlets and Bolt between us.' }] }]; } },

    { id: 'wallet', custom: 'money', title: 'How much is in your December wallet?',
      quip: function (a) { return a.traveller === 'ijgb' ? 'Everything you’re bringing to spend, after your flight. Type it exactly.' : 'Money you have now, after rent and bills. Type it exactly. Salary still coming goes on the last screen.'; },
      complete: function (a) { return a.wallet != null && a.wallet >= 0 && !!a.currency && (a.traveller === 'local' || !!a.arrival); } },

    { id: 'vibe', auto: true, title: 'How detty do you want your December to be?',
      quip: 'This sets how you go out: outfits, grooming and the nights nobody plans. Food, rides and family are your call on the next screen.',
      groups: function () { return [{ key: 'vibe', options: VIBE_OPTIONS }]; } },

    { id: 'basics', custom: 'basics', title: 'Your day to day',
      quip: 'Nothing here is counted until you pick it. Choose what’s true for you.',
      complete: function (a) { return basicsRows(a).every(function (row) { return rowDone(row, a); }); } },

    { id: 'picker', custom: 'picker', title: 'Pick what you’re going to',
      quip: 'Everything on in Lagos this December. Tap “I’m going”, then choose your ticket, table or days.', complete: function () { return true; } },

    { id: 'everyday', custom: 'everyday', last: true, title: 'Everything else, filled in from your vibe',
      quip: function (a) { return a.vibe ? 'Set for a ' + M.VIBE_NAMES[a.vibe].toLowerCase() + ' December. Change anything that’s wrong, then see your forecast.' : 'Change anything that’s wrong, then see your forecast.'; },
      complete: function (a) { return everydayRows(a).every(function (row) { return rowDone(row, a); }); } }
  ];
  var STEP_NAMES = { wallet: 'Money', basics: 'Your day to day', picker: 'Your plans', everyday: 'Everyday costs' };
  var CAT_STEP = { shows: 'picker', clubs: 'picker', mint: 'picker', beach: 'picker', boat: 'picker', jams: 'picker', owambe: 'picker', crossover: 'picker',
    transport: 'basics', food: 'basics', glam: 'everyday', family: 'basics', gift: 'basics', impromptu: 'everyday', latenight: 'everyday', januwary: 'everyday' };
  var CAT_TAB = { shows: 'shows', clubs: 'clubs', mint: 'clubs', beach: 'beach', boat: 'more', jams: 'more', owambe: 'more', crossover: 'more', stay: 'more' };
  function stepForCat(cat, a) { if (cat === 'stay') return !travelling(a) && planned(a, 'shortlet') ? 'picker' : 'basics'; return CAT_STEP[cat] || null; }
  function stepIndex(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }

  function stepVisible(s, a) { return !!s && (!s.when || s.when(a)); }
  function visibleSteps(a) { return STEPS.filter(function (s) { return stepVisible(s, a); }); }
  function firstStep() { for (var i = 0; i < STEPS.length; i++) if (stepVisible(STEPS[i], state.a)) return i; return 0; }
  function stepGroups(s, a) { return s.groups ? s.groups(a) : []; }
  function isComplete(s, a) {
    if (s.complete) return s.complete(a);
    if (s.custom) return true;
    return stepGroups(s, a).every(function (g) { return a[g.key] != null; });
  }

  // ---------- the live forecast ----------
  // Only what's been answered counts: anything still blank costs nothing yet.
  function partial(a) {
    return Object.assign({}, a, {
      crew: a.crew || 'solo', currency: a.currency || 'NGN', stay: a.stay || (travelling(a) ? 'family' : 'home'),
      transport: a.transport || 'none', food: a.food || 'none', fits: a.fits || 'repeat', glam: a.glam || 'none',
      family: a.family || 'none', crossover: a.crossover || 'sleep', friend: a.friend || 'leave',
      payday: a.payday || 'none', inflowWhen: a.inflowWhen || 'none', horizon: state.janSeen ? (a.horizon || 'december') : 'december',
      plans: a.plans || {}, impromptu: a.impromptu || 0, lateFood: a.lateFood || 'never', boredRuns: a.boredRuns || 0,
      owambes: a.owambes || 0, jams: a.jams || 0
    });
  }
  function liveResult(a) { return a.wallet == null ? null : M.forecast(partial(a), OPTS); }

  var deltaTimer;
  // What a change just did to the forecast: a reaction line that stays up for a few seconds, across a re-render too
  // The categories that count as plans you picked; everything else is everyday living
  var PLAN_CATS = ['shows', 'clubs', 'mint', 'beach', 'boat', 'jams', 'owambe', 'crossover'];
  function plansTotal(r, a) {
    var t = r.totals || {}, n = PLAN_CATS.reduce(function (s, k) { return s + (t[k] || 0); }, 0);
    if (!travelling(a) && planned(a, 'shortlet')) n += t.stay || 0;
    return n;
  }
  // "Food +₦210k": which parts of the forecast just moved, biggest first
  function whyMoved(prev, r) {
    if (!prev || !prev.totals || !r.totals) return '';
    var names = D.categories || {}, moved = [];
    Object.keys(r.totals).forEach(function (k) {
      if (k === 'vibes') return; // the small "unplanned stuff" slice follows everything else
      var d = (r.totals[k] || 0) - (prev.totals[k] || 0);
      if (Math.abs(d) >= 1000) moved.push({ k: k, d: d });
    });
    moved.sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); });
    return moved.slice(0, 2).map(function (m) { return (names[m.k] || m.k) + ' ' + (m.d > 0 ? '+' : '−') + money(Math.abs(m.d)); }).join(', ');
  }
  var VIBE_SETS = {
    calm: 'Calm: repeat fits, no last-minute nights',
    steady: 'Steady: big-night fits, a link-up weekly',
    detty: 'Detty: new fits, link-ups, late food runs',
    odogwu: 'Odogwu: new fit every outing, full glam' };
  function liveDelta(r) {
    var delta = '', prev = state.live, now = Date.now();
    var recent = state.liveMsg && now - state.liveMsg.at < 2600;
    if (r && prev && (prev.sapa !== r.sapaDate || prev.damage !== r.damage)) {
      // a vibe pick explains itself; any other change says which part of the forecast moved
      delta = recent && state.liveMsg.pin ? state.liveMsg.text : whyMoved(prev, r) || M.reaction(prev, { sapa: r.sapaDate, damage: r.damage });
      if (delta && !(recent && state.liveMsg.pin)) state.liveMsg = { text: delta, at: now };
    } else if (recent) delta = state.liveMsg.text;
    if (r) state.live = { sapa: r.sapaDate, damage: r.damage, totals: M.clone(r.totals || {}) };
    if (delta) { clearTimeout(deltaTimer); deltaTimer = setTimeout(calmDelta, 3200); }
    return delta;
  }
  function calmDelta() {
    Array.prototype.forEach.call(app.querySelectorAll('.is-delta[data-normal]'), function (el) { el.textContent = el.getAttribute('data-normal'); el.classList.remove('is-delta'); });
    Array.prototype.forEach.call(app.querySelectorAll('.pk-delta'), function (el) { el.hidden = true; });
  }
  function liveBar(a) {
    var r = liveResult(a);
    if (!r) return '<div class="live"><span class="live-icon">' + ART.iconSVG('flush', 'Flush') + '</span><div class="live-text"><b>Your forecast starts here</b><span>Type your wallet and watch the sky change with every choice.</span></div></div>';
    // every change gets a reaction in pidgin; it stays up across the next screen so a tap that moves on still shows it
    var delta = liveDelta(r);
    var head = r.sapaDate ? 'Sapa lands ' + M.fmtDate(r.sapaDate) : r.damage ? 'No landfall so far' : 'Clear skies so far';
    var sky = M.skyFor(r);
    var plans = plansTotal(r, a), everyday = Math.max(0, r.damage - plans);
    var normal = r.damage ? 'Everyday ' + money(everyday) + ' · Plans ' + money(plans) + ' · from ' + money(r.moneyIn) : 'Nothing counted yet · from ' + money(r.moneyIn);
    return '<div class="live"><span class="live-icon">' + ART.iconSVG(sky, M.WEATHER[sky].label) + '</span>' +
      '<div class="live-text"><b>' + esc(head) + '</b><span class="live-sub' + (delta ? ' is-delta' : '') + '" data-normal="' + esc(normal) + '" role="status">' + esc(delta || normal) + '</span></div></div>';
  }

  // ---------- rendering basics ----------
  function render(html, sky, wide) {
    if (sky) setSky(sky);
    app.classList.toggle('is-wide', !!wide);
    if (!wide) document.body.classList.remove('no-scroll');
    app.innerHTML = html;
    var focus = app.querySelector('[data-focus]');
    if (focus) focus.focus({ preventScroll: true });
  }
  function masthead(right, big) {
    return '<header class="mast' + (big ? ' mast-big' : '') + '"><a class="wordmark" href="./" data-action="home">' + (big ? ART.iconSVG('fair', '') : '') + 'Detty Forecast</a>' + (right || '') + '</header>';
  }
  function footer() {
    return '<footer class="foot">Built in Lagos by ' + esc(CFG.creator || '') +
      (CFG.handle ? '. Follow <a href="' + esc(CFG.creatorUrl || '#') + '" target="_blank" rel="noopener">' + esc(CFG.handle) + '</a> for the Lagos-wide results.' : '.') +
      (CFG.homeUrl ? '<br><a href="' + esc(CFG.homeUrl) + '">More naija mini apps</a>' : '') + '</footer>';
  }
  function optionButton(g, o, a) {
    var pressed = a[g.key] === o.v;
    return '<button type="button" class="opt" data-action="pick" data-key="' + g.key + '" data-v="' + esc(JSON.stringify(o.v)) + '" aria-pressed="' + pressed + '"' + (o.disabled ? ' disabled' : '') + '>' +
      '<span class="opt-label">' + esc(o.label) + '</span>' + (o.sub ? '<span class="opt-sub">' + esc(o.sub) + '</span>' : '') + '</button>';
  }
  // ---------- check-ins: the plan lives on this phone, so coming back takes one number ----------
  function rememberPlan() {
    var r = state.result; if (!r || r.retro) return;
    var left = {}; r.timeline.forEach(function (d) { left[d.date] = Math.round(d.left); });
    var a = M.pinDates(state.a, r), base = a.checkin && a.checkin.base ? a.checkin.base : Math.round(r.wallet); // pinned days tell a check-in what already happened
    delete a.checkin;
    store('sapa_plan', JSON.stringify({ v: 1, at: r.start, a: a, sapa: r.sapaDate, wallet: Math.round(r.wallet), base: base, left: left }));
  }
  function savedPlan() {
    try { var p = JSON.parse(recall('sapa_plan') || 'null'); return p && p.v === 1 && p.a && /^\d{4}-\d{2}-\d{2}$/.test(p.at) && p.left ? p : null; } catch (e) { return null; }
  }
  function plannedOn(p, day) { // what the plan said they'd have at the start of this day
    if (day <= p.at) return p.wallet;
    var keys = Object.keys(p.left).filter(function (k) { return k < day; }).sort();
    return keys.length ? p.left[keys[keys.length - 1]] : p.wallet;
  }
  function runCheckin() {
    var p = savedPlan(), amt = state.ciAmount;
    if (!p || amt == null) return;
    var a = M.clone(p.a);
    a.wallet = amt;
    if (p.at < NOW) a.checkin = { since: p.at, base: p.base || p.wallet };
    state.a = a; state.edit = null; state.original = null; state.plan = null; state.swapAvoid = []; state.live = null;
    state.checkin = { at: NOW, since: p.at, prevSapa: p.sapa, planned: plannedOn(p, NOW), actual: M.toNaira(amt, a.currency) };
    S.event('checkin');
    finish();
  }
  function showLastPlan() {
    var p = savedPlan(); if (!p) return;
    state.a = M.clone(p.a);
    state.checkin = null; state.edit = null; state.original = null; state.plan = null; state.swapAvoid = [];
    state.result = M.forecast(state.a, OPTS); state.tab = 'roadmap';
    history.pushState({ sapa: 'r' }, '');
    rebuildCard(); renderResults(); window.scrollTo(0, 0);
  }
  function checkinBox() {
    var p = savedPlan();
    if (!p || NOW !== TODAY) return ''; // only while the season is on
    var a = p.a, sym = D.currencySymbol[a.currency || 'NGN'] || '₦';
    return '<section class="checkin" aria-labelledby="ci-title"><p class="ci-kicker">Welcome back' + (a.name ? ', ' + esc(a.name) : '') + '</p>' +
      '<h2 class="ci-title" id="ci-title">How far now?</h2>' +
      '<p class="ci-sub">On ' + esc(M.fmtDate(p.at)) + ' your forecast said ' + (p.sapa ? 'sapa lands <b>' + esc(M.fmtDate(p.sapa)) + '</b>' : '<b>no sapa landfall</b>') +
        '. Tell us what’s left and we’ll re-run your December from today.</p>' +
      '<label class="q-legend" for="ci-amt">How much is in your account now?</label>' +
      '<div class="money"><span class="money-cur" aria-hidden="true">' + esc(sym) + '</span><input class="money-input" id="ci-amt" inputmode="numeric" autocomplete="off" data-field="checkin" placeholder="0" value="' + esc(fmtInt(state.ciAmount)) + '"></div>' +
      '<button class="btn btn-primary btn-block" data-action="checkin" type="button"' + (state.ciAmount == null ? ' disabled' : '') + '>Update my forecast</button>' +
      (p.at === NOW ? '<button class="btn btn-quiet btn-block" data-action="lastplan" type="button">See today’s forecast again</button>' : '') + '</section>';
  }
  function checkinHTML(r) {
    var c = state.checkin, t = M.checkinLine(c.planned, c.actual, r.damage / 1000), move = '';
    if (c.prevSapa && r.sapaDate && c.prevSapa !== r.sapaDate) move = 'Sapa don move from ' + M.fmtDate(c.prevSapa) + ' to ' + M.fmtDate(r.sapaDate) + (r.sapaDate < c.prevSapa ? ' 😭' : ' 🙏');
    else if (c.prevSapa && !r.sapaDate) move = 'Sapa was coming ' + M.fmtDate(c.prevSapa) + '. Now e no fit find you.';
    else if (!c.prevSapa && r.sapaDate) move = 'Last time, no sapa. Now e go land ' + M.fmtDate(r.sapaDate) + '.';
    else if (c.prevSapa) move = 'Sapa still lands ' + M.fmtDate(r.sapaDate) + ', same as your plan.';
    return '<section class="ci-result" role="status"><p class="r-label">Check-in, ' + esc(M.fmtDate(c.at)) + '</p>' +
      '<p class="ci-line"><span class="talk-tag' + (t.kind === 'shade' ? ' is-shade' : '') + '">' + (t.kind === 'shade' ? 'Shade' : 'Hail') + '<span class="visually-hidden">: </span></span>' + esc(t.line) + '</p>' +
      (move ? '<p class="ci-move">' + esc(move) + '</p>' : '') +
      '<p class="fine">You have ' + money(c.actual) + (c.planned == null || c.since >= c.at ? '.' : c.planned < 0 ? '. Your plan said you’d be ' + money(-c.planned) + ' short by now.' : '. Your plan said ' + money(c.planned) + ' by now.') + '</p></section>';
  }

  // ---------- home ----------
  function demoStrip() {
    var demo = [['2026-12-01', 'flush', '100%'], ['2026-12-11', 'flush', '88%'], ['2026-12-18', 'fair', '61%'],
      ['2026-12-20', 'cloudy', '34%'], ['2026-12-24', 'drizzle', '8%'], ['2026-12-26', 'storm', 'BROKE'], ['2027-01-03', 'storm', 'BROKE']];
    return '<div class="strip" aria-hidden="true">' + demo.map(function (d) {
      return '<div class="strip-day' + (d[2] === 'BROKE' ? ' is-broke' : '') + '"><span class="strip-date">' + M.fmtShort(d[0]) + '</span>' + ART.iconSVG(d[1]) + '<span class="strip-val">' + d[2] + '</span></div>';
    }).join('') + '</div>';
  }
  function tickerItems() {
    return D.events.filter(function (e) { return e.tags.indexOf('headliner') !== -1 || e.tags.indexOf('intl') !== -1; })
      .filter(function (e) { return e.dates[e.dates.length - 1] >= NOW; })
      .map(function (e) { return '<li><b>' + esc(e.short) + '</b>, ' + esc(M.fmtDayMonth(e.dates[0])) + ': ' + (e.tiers.length > 1 ? 'from ' : '') + money(e.tiers[0][1]) + '</li>'; }).join('');
  }
  function groupBox() {
    var g = M.rankGroup(state.group);
    if (!g.length) return '';
    return '<section class="groupbox" aria-label="Your group chat’s forecast"><p class="gb-title">Your group chat’s forecast so far</p><ol class="board">' +
      g.slice(0, 5).map(function (e) {
        var d = M.entryDate(e);
        return '<li><span class="board-name">' + esc(e[0]) + '</span><span class="board-when">' + (d ? 'broke ' + esc(M.fmtDate(d)) : 'survives') + '</span></li>';
      }).join('') + '</ol><p class="fine">Add yours and see where you land.</p></section>';
  }
  function renderHome() {
    var items = tickerItems(), back = savedPlan();
    state.checkin = null;
    render(masthead('', true) + checkinBox() +
      '<section class="hero">' +
        '<p class="hero-kicker">Your plans vs your account. We’ll tell you if sapa lands.</p>' +
        '<h1 class="display hero-title">When will December finish your money?</h1>' + groupBox() +
        '<p class="lede">Plan your Detty December with real Lagos prices: shows and party nights, club tables and mint, Tarkwa or Ilashe, boat cruises, street jams, shortlet nights, Chowdeck and black tax. Watch your sapa date move with every choice.</p>' +
        '<div class="hero-cta"><button class="btn ' + (back && NOW === TODAY ? 'btn-quiet' : 'btn-primary') + '" data-action="start" type="button">' + (state.group.length ? 'Add my forecast' : back ? 'Start a new forecast' : 'Plan my December') + '</button>' +
        '<p class="fine">About 30 seconds. A few quick questions, then tap what you’re going to. You get your sapa date, what you can safely spend each day, and a card for your status.</p></div>' +
        '<div class="demo">' + demoStrip() + '<p class="demo-caption">What “yes to everything” looks like on a ₦1m wallet.</p></div>' +
        '<figure class="sample"><img src="img/sample-card.jpg" width="1080" height="1920" loading="lazy" alt="A sample Detty Forecast card: Odogwu December, sapa lands Thu 17 Dec, to beat sapa cut ₦33k a day.">' +
          '<figcaption>At the end you get a card like this for your WhatsApp Status.</figcaption></figure>' +
      '</section>' + (S.enabled ? '<section class="feed feed-home" id="feed-home" hidden></section>' : '') +
      (items ? '<aside class="ticker" aria-label="Ticket prices this December"><div class="ticker-inner"><span class="ticker-label">Price watch</span>' +
        '<div class="ticker-track"><ul class="ticker-list">' + items + '</ul><ul class="ticker-list" aria-hidden="true">' + items + '</ul></div></div></aside>' : '') +
      footer(), 'flush');
    loadTicker('feed-home', 4);
  }

  // ---------- the picker: everything on in Lagos, tap what you're going to ----------
  var PTABS = [['shows', 'Concerts'], ['clubs', 'Clubs'], ['beach', 'Beach'], ['more', 'More']];
  var FILTERS = [['all', 'All'], ['party', 'Party nights'], ['headliner', 'Big headliners'], ['intl', 'International'], ['alte', 'Alté & live'], ['street', 'Street'], ['budget', 'Under ₦40k']];
  function matchesFilter(e, f) {
    if (f === 'all') return true;
    if (f === 'budget') return !e.soldOut && e.tiers[0][1] <= 40000;
    return e.tags.indexOf(f) !== -1;
  }
  var BEACH_ITEMS = ['tarkwa', 'ilashe', 'bclub'];
  var ITEM_NAMES = { 'beach:tarkwa': 'Tarkwa Bay', 'beach:ilashe': 'Ilashe beach house', 'beach:bclub': 'Beach club', boat: 'Boat cruise', jams: 'Street jams',
    owambe: 'Owambes and weddings', crossover: 'Crossover night', shortlet: 'Shortlet nights' };
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function plural(n, unit) { return n + ' ' + unit + (n === 1 ? '' : 's'); }
  function isWide() { return !!(window.matchMedia && window.matchMedia('(min-width: 960px)').matches); }
  function moreItems(a) { return ['boat', 'jams', 'owambe', 'crossover'].concat(travelling(a) ? [] : ['shortlet']); }
  function itemName(key) {
    var p = key.split(':');
    if (p[0] === 'show') return M.EVENTS[p[1]] ? M.EVENTS[p[1]].short : key;
    if (p[0] === 'club') return M.CLUBS[p[1]] ? M.CLUBS[p[1]].name : key;
    return ITEM_NAMES[key] || key;
  }
  function itemTab(key) { var p = key.split(':')[0]; return p === 'show' ? 'shows' : p === 'club' ? 'clubs' : p === 'beach' ? 'beach' : 'more'; }
  function itemId(key) { return 'pk-' + key.replace(/[^a-z0-9]+/gi, '-'); }
  function refItem(ref) {
    if (!ref) return null;
    if (ref.k === 'show') return 'show:' + ref.id;
    if (ref.k === 'club') return 'club:' + ref.id;
    if (ref.k === 'beach') return 'beach:' + ref.b;
    if (ref.k === 'jam') return 'jams';
    return ['boat', 'owambe', 'crossover', 'shortlet'].indexOf(ref.k) !== -1 ? ref.k : null;
  }

  // ----- going or not going -----
  function beachOn(bp, k) { bp = bp || {}; return bp[k + 'On'] != null ? !!bp[k + 'On'] : M.beachCount(bp, k) > 0; }
  function isGoing(a, key) {
    var p = key.split(':');
    if (p[0] === 'show') return !!(a.picks && a.picks[p[1]]);
    if (p[0] === 'club') return !!(a.clubs && a.clubs[p[1]]);
    if (p[0] === 'beach') return planned(a, 'beach') && beachOn(a.beachPlan, p[1]);
    if (key === 'crossover') return !!a.crossover && a.crossover !== 'sleep';
    if (key === 'boat') return planned(a, 'boat') && !!a.boatKind;
    return planned(a, key);
  }
  function goingKeys(a) {
    var out = [];
    Object.keys(a.picks || {}).forEach(function (id) { if (M.EVENTS[id]) out.push('show:' + id); });
    Object.keys(a.clubs || {}).forEach(function (id) { if (M.CLUBS[id]) out.push('club:' + id); });
    BEACH_ITEMS.forEach(function (k) { if (isGoing(a, 'beach:' + k)) out.push('beach:' + k); });
    moreItems(a).forEach(function (k) { if (isGoing(a, k)) out.push(k); });
    return out;
  }
  // The engine only counts a kind of plan that's switched on in a.plans, so every change keeps them in step
  function syncPlans(a) {
    a.plans = a.plans || {};
    a.plans.shows = Object.keys(a.picks || {}).length > 0; a.noShows = !a.plans.shows;
    a.plans.clubs = Object.keys(a.clubs || {}).length > 0;
    a.plans.beach = BEACH_ITEMS.some(function (k) { return beachOn(a.beachPlan, k); });
  }
  function clubDefaults(a) {
    var crew = D.crews[a.crew] || D.crews.solo;
    return { dates: null, n: 1, table: 0, pay: crew.invited ? 'settings' : 'split', split: crew.squad || 4, drinks: 0, parade: false, mint: 0, bundles: 1 };
  }
  // "I'm going" counts straight away: one of it, on the likeliest day, at the cheapest option, until they choose
  function goOn(a, key) {
    var p = key.split(':'), crew = D.crews[a.crew] || D.crews.solo, bp = a.beachPlan = a.beachPlan || {};
    a.plans = a.plans || {}; a.picks = a.picks || {}; a.clubs = a.clubs || {};
    if (p[0] === 'show') a.picks[p[1]] = { tier: 0, qty: crew.plusOne ? 2 : 1, free: !!crew.invited };
    else if (p[0] === 'club') a.clubs[p[1]] = clubDefaults(a);
    else if (p[0] === 'beach') { bp[p[1] + 'On'] = true; bp[p[1] + 'Dates'] = null; bp[p[1]] = 1; }
    else if (key === 'boat') { a.plans.boat = true; a.boatKind = a.boatKind || (crew.invited ? 'invited' : 'ticket'); a.boatDates = null; a.boatTrips = 1; a.boatSplit = a.boatSplit || 10; }
    else if (key === 'jams') { a.plans.jams = true; a.jamDrink = a.jamDrink || (crew.invited ? 'settings' : 'byob'); a.jamDates = null; a.jams = 1; }
    else if (key === 'owambe') { a.plans.owambe = true; a.owambeStyle = a.owambeStyle || 'mine'; a.owambeDates = null; a.owambes = 1; }
    else if (key === 'crossover') a.crossover = 'service';
    else if (key === 'shortlet') { a.plans.shortlet = true; a.slNights = null; a.slCount = 2; a.slBeds = a.slBeds || 1; a.slArea = a.slArea || 'lekki'; a.slShare = a.slShare > 1 ? a.slShare : (crew.squad || 1); }
    syncPlans(a);
  }
  function goOff(a, key) {
    var p = key.split(':'), bp = a.beachPlan = a.beachPlan || {};
    a.plans = a.plans || {};
    if (p[0] === 'show') delete a.picks[p[1]];
    else if (p[0] === 'club') delete a.clubs[p[1]];
    else if (p[0] === 'beach') { bp[p[1] + 'On'] = false; bp[p[1] + 'Dates'] = []; bp[p[1]] = 0; }
    else if (key === 'boat') { a.plans.boat = false; a.boatKind = null; a.boatTrips = null; a.boatDates = null; }
    else if (key === 'jams') { a.plans.jams = false; a.jams = 0; a.jamDates = null; }
    else if (key === 'owambe') { a.plans.owambe = false; a.owambes = 0; a.owambeDates = null; }
    else if (key === 'crossover') a.crossover = 'sleep';
    else if (key === 'shortlet') { a.plans.shortlet = false; a.slNights = []; a.slCount = 0; }
    syncPlans(a);
  }

  // ----- when: pick the dates, or "not sure of the dates yet" -----
  function whenSpec(key) {
    var p = key.split(':');
    if (p[0] === 'club') return { dates: 'clubs.' + p[1] + '.dates', count: 'clubs.' + p[1] + '.n', unit: 'night', sets: ['fri', 'sat', 'xmas', 'nye'], max: 12, likely: 'the biggest nights' };
    if (p[0] === 'beach') return { dates: 'beachPlan.' + p[1] + 'Dates', count: 'beachPlan.' + p[1], unit: 'day', sets: ['sun', 'boxing', 'newyear'], max: 8, likely: 'Sundays and holidays' };
    if (key === 'boat') return { dates: 'boatDates', count: 'boatTrips', unit: 'cruise', sets: ['sun', 'boxing', 'newyear'], max: 8, likely: 'Sundays and holidays' };
    if (key === 'jams') return { dates: 'jamDates', count: 'jams', unit: 'jam', sets: ['xmasweek', 'sat', 'nye'], max: 10, likely: 'Christmas week' };
    if (key === 'owambe') return { dates: 'owambeDates', count: 'owambes', unit: 'owambe', sets: ['sat'], max: 8, likely: 'Saturdays' };
    if (key === 'shortlet') return { dates: 'slNights', count: 'slCount', unit: 'night', sets: ['bigwknd', 'xmas', 'xover'], max: 20, likely: 'the big weekend, then Christmas', last: M.addDays(D.season.dettyEnd, -1) };
    return null;
  }
  function placedFor(r, key) { // the days the forecast gave a plan with no dates yet
    var pl = (r && r.placed) || {}, p = key.split(':'), from = firstPickable(state.a), list;
    if (p[0] === 'club') list = (pl.club || {})[p[1]] || [];
    else if (p[0] === 'beach') list = (pl.beach || {})[p[1]] || [];
    else if (key === 'jams') list = pl.jam || [];
    else list = pl[key] || [];
    return list.filter(function (d) { return d >= from; }).sort();
  }
  function daysText(list) {
    if (!list.length) return '';
    if (list.length === 1) return M.fmtDate(list[0]);
    if (list.length === 2) return M.fmtShort(list[0]) + ' and ' + M.fmtDate(list[1]);
    return M.fmtDate(list[0]) + ' and ' + (list.length - 1) + ' more';
  }
  function whenUI(key, a, r) {
    var w = whenSpec(key), list = getPath(a, w.dates), dated = Array.isArray(list), n = Math.max(1, Math.round(+getPath(a, w.count) || 1));
    var html = '<div class="pk-when"><p class="mini">When?</p><div class="chips" role="group" aria-label="When are you going?">' +
      '<button type="button" class="chip" data-action="pmode" data-k="' + esc(key) + '" data-m="dates" aria-pressed="' + dated + '">Pick the dates</button>' +
      '<button type="button" class="chip" data-action="pmode" data-k="' + esc(key) + '" data-m="unsure" aria-pressed="' + !dated + '">Not sure of the dates yet</button></div>';
    if (dated) return html + dayPicker(w.dates, list, w.sets, itemName(key) + ' dates', a, w.unit === 'night' ? 'night' : 'day', w.last) + '</div>';
    var placed = placedFor(r, key);
    return html + stepper(w.count, n, 1, w.max, 'How many?', n === 1 ? w.unit : w.unit + 's') +
      '<p class="q-note pk-placed">' + (placed.length ? 'For now ' + (placed.length === 1 ? 'it’s' : 'they’re') + ' on ' + esc(daysText(placed)) + '. Until you pick the dates, we use ' + esc(w.likely) + '.'
        : 'Until you pick the dates, we use ' + esc(w.likely) + '.') + '</p></div>';
  }

  // ----- what each plan costs, which days it's on, and what clashes, from the live forecast -----
  function planIndex(a, r) {
    var ix = { costs: {}, days: {}, byDay: {}, clash: {} };
    if (!r) return ix;
    r.timeline.forEach(function (d) { d.items.forEach(function (it) { var k = refItem(it.ref); if (k) ix.costs[k] = (ix.costs[k] || 0) + it.amount; }); });
    (r.agenda || []).forEach(function (e) {
      var k = refItem(e.ref); if (!k) return;
      var list = ix.days[k] = ix.days[k] || [];
      if (list.indexOf(e.date) === -1) list.push(e.date);
      if (k !== 'shortlet') { var on = ix.byDay[e.date] = ix.byDay[e.date] || []; if (on.indexOf(k) === -1) on.push(k); }
    });
    Object.keys(ix.days).forEach(function (k) {
      ix.days[k].sort();
      if (k === 'shortlet') return;
      for (var i = 0; i < ix.days[k].length; i++) {
        var d = ix.days[k][i], others = (ix.byDay[d] || []).filter(function (o) { return o !== k; });
        if (others.length) { ix.clash[k] = 'Also on ' + M.fmtDate(d) + ': ' + others.slice(0, 2).map(itemName).join(' and ') + (others.length > 2 ? ' and more' : '') + '.'; break; }
      }
    });
    return ix;
  }
  var TARKWA_SHORT = function (i) { return D.prices.beach.tarkwa[i][0].split(':')[0]; };
  function choiceText(key, a) {
    var p = key.split(':'), bp = a.beachPlan || {}, P = D.prices;
    if (p[0] === 'show') {
      var e = M.EVENTS[p[1]], pk = a.picks[p[1]] || {};
      return e.tiers[Math.min(pk.tier || 0, e.tiers.length - 1)][0] + (pk.qty === 2 ? ', for two' : '') + (pk.free ? ', someone else is paying' : '') + (pk.ride === 'friend' ? ', following a friend' : '');
    }
    if (p[0] === 'club') {
      var c = M.CLUBS[p[1]], x = a.clubs[p[1]] || {};
      return M.clubTable(c, x)[0] + (x.pay === 'settings' ? ', you’re invited' : x.pay === 'alone' ? ', all on you' : ', split ' + (x.split || 4) + ' ways');
    }
    if (key === 'beach:tarkwa') return TARKWA_SHORT(Math.min(bp.tarkwaLevel || 0, P.beach.tarkwa.length - 1));
    if (key === 'beach:ilashe') return bp.ilasheRole === 'baller' ? 'All on you' : bp.ilasheRole === 'settings' ? 'You’re the settings' : 'Split ' + (bp.ilasheGroup || 10) + ' ways';
    if (key === 'beach:bclub') return (M.BEACH_CLUBS[bp.bclubVenue || 'nautica'] || 'Nautica').split(',')[0] + (bp.bclubMode === 'daybed' ? ', day bed' : ', entry, food and drinks');
    if (key === 'boat') return { ticket: 'Boat party ticket', allin: 'All-inclusive cruise', private: 'Private boat, split ' + (a.boatSplit || 10) + ' ways', invited: 'You’re invited' }[a.boatKind] || 'Boat party ticket';
    if (key === 'jams') return { byob: 'Bringing your own bottle', buy: 'Buying a bottle there', settings: 'On someone’s settings' }[a.jamDrink] || 'Bringing your own bottle';
    if (key === 'owambe') return { mine: 'Something you own, plus a gift', asoebi: 'Buying the aso-ebi', glam: 'Aso-ebi and full glam' }[a.owambeStyle] || 'Something you own, plus a gift';
    if (key === 'crossover') return { service: 'Crossover service', beach: 'Beach countdown and fireworks', party: 'Party till 2027' }[a.crossover] || '';
    if (key === 'shortlet') return (a.slBeds || 1) + '-bed in ' + M.AREA_NAME[a.slArea || 'lekki'] + ((a.slShare || 1) > 1 ? ', split ' + a.slShare + ' ways' : '');
    return '';
  }
  function whenText(key, a, ix) {
    var days = ix.days[key] || [], w = whenSpec(key);
    if (!w) return days.length ? daysText(days) : '';
    if (!Array.isArray(getPath(a, w.dates))) return days.length ? 'Date not set, for now ' + daysText(days) : 'Date not set';
    return days.length ? daysText(days) : 'Pick the dates';
  }
  function pickedMeta(key, a, ix) {
    var cost = ix.costs[key] || 0;
    return [whenText(key, a, ix), choiceText(key, a), cost ? money(cost) : (ix.days[key] || []).length ? 'Free for you' : ''].filter(Boolean).join('. ') + '.';
  }
  function costLine(key, a, ix) {
    var p = key.split(':'), cost = ix.costs[key] || 0, n = (ix.days[key] || []).length, w = whenSpec(key);
    if (p[0] === 'show') {
      var e = M.EVENTS[p[1]], pk = a.picks[p[1]] || {};
      return pk.free ? 'Someone else is paying, so it costs you ₦0.' : esc(choiceText(key, a).replace(', following a friend', '')) + ', with booking fees: <b>' + money(cost) + '</b>.';
    }
    if (p[0] === 'club') return clubCostLine(a, M.CLUBS[p[1]], a.clubs[p[1]]);
    if (key === 'crossover') return esc(choiceText(key, a)) + ': <b>' + money(cost) + '</b>.';
    if (!n) return 'Pick the dates, or choose “Not sure of the dates yet”.';
    var unit = w ? w.unit : 'day';
    if (key === 'shortlet') return plural(n, 'night') + ': about <b>' + money(cost) + '</b> for your share, plus a caution fee you get back.';
    return plural(n, unit) + ': ' + (cost ? 'about <b>' + money(cost) + '</b> for you.' : 'free for you.');
  }

  // ----- one row in the list: name, what it costs, "I'm going", and the choices once you're going -----
  function itemHTML(key, a, r, ix, o) {
    var on = isGoing(a, key), open = on && state.popen === key;
    var html = '<div class="pk-item' + (on ? ' is-on' : '') + '" id="' + itemId(key) + '">' +
      '<div class="pk-head"><div class="pk-text"><p class="pk-name">' + (o.pre ? '<span class="pk-rank">' + esc(o.pre) + '</span>' : '') + esc(o.name) + '</p>' +
      '<p class="pk-meta">' + esc(on ? pickedMeta(key, a, ix) : o.meta) + '</p></div>' +
      (o.soldOut && !on ? '<span class="pk-go pk-sold">Sold out</span></div>' : '') + (o.soldOut && !on ? '' :
      '<button type="button" class="pk-go" data-action="pgo" data-k="' + esc(key) + '" aria-expanded="' + open + '" aria-label="' +
        esc(on ? (open ? 'Close the choices for ' : 'Change your choices for ') + o.name : 'I’m going to ' + o.name) + '">' + (on ? CHECK + 'Going' : 'I’m going') + '</button></div>');
    if (open) {
      var club = key.indexOf('club:') === 0;
      html += '<div class="pk-body">' + o.body() + (ix.clash[key] ? '<p class="pk-clash">' + esc(ix.clash[key]) + '</p>' : '') +
        '<p class="pk-cost' + (club ? ' club-cost" data-cost="' + esc(key.slice(5)) : '') + '">' + costLine(key, a, ix) + '</p>' +
        '<div class="pk-acts"><button type="button" class="btn btn-quiet pk-done" data-action="pdone">Done</button>' +
        '<button type="button" class="pk-not" data-action="pnot" data-k="' + esc(key) + '">Not going</button></div></div>';
    }
    return html + '</div>';
  }
  function showMeta(e, day, ix) {
    if (e.soldOut) return e.venue + '. Sold out, so we can’t plan it.';
    var lo = e.tiers[0][1], s = e.venue + '. ' + (lo === 0 ? 'Free if you register.' : (e.tiers.length > 1 ? 'From ' : '') + money(lo) + '.');
    if (e.est) s += ' Price not out yet: our estimate.';
    if (e.note) s += ' ' + e.note;
    if (e.dates.length > 1) s += ' Runs ' + M.fmtShort(e.dates[0]) + ' to ' + M.fmtDate(e.dates[e.dates.length - 1]) + '.';
    var crowd = SQ && SQ.available() ? SQ.countText(e.id, 'meta') : '';
    if (crowd) s += ' ' + crowd;
    var there = (ix.byDay[day] || []).map(itemName);
    return there.length ? s + ' You have ' + there.slice(0, 2).join(' and ') + ' that day.' : s;
  }
  function showBody(e, a) {
    var p = a.picks[e.id];
    return '<p class="mini">Your ticket</p><div class="chips" role="group" aria-label="Ticket for ' + esc(e.short) + '">' + e.tiers.map(function (t, i) {
        return '<button type="button" class="chip" data-action="tier" data-id="' + e.id + '" data-tier="' + i + '" aria-pressed="' + ((p.tier || 0) === i) + '">' + esc(t[0]) + (t[1] ? ' <b>' + money(t[1]) + '</b>' : '') + '</button>';
      }).join('') + '</div><div class="chips">' +
      '<button type="button" class="chip" data-action="qty" data-id="' + e.id + '" aria-pressed="' + (p.qty === 2) + '">+1, paying for two</button>' +
      '<button type="button" class="chip" data-action="free" data-id="' + e.id + '" aria-pressed="' + !!p.free + '">' + (a.crew === 'settings' ? 'I’m invited' : 'Someone else is paying') + '</button></div>' +
      (e.dates.length > 1 ? '<p class="q-note">It runs on ' + e.dates.length + ' dates. We put you on the first one you’re free.</p>' : '') +
      (e.est ? '<p class="q-note">The organiser hasn’t published prices yet, so this is our estimate.</p>' : '') +
      (e.note ? '<p class="q-note">' + esc(e.note) + '</p>' : '') +
      (e.nye ? '<p class="q-note">This is your crossover night, so “Crossover night” under More isn’t counted on top.</p>' : '') +
      rideUI(e, a) + (SQ ? SQ.buttons(e) : '');
  }
  // Carpool here means following a friend who's driving there anyway: that night's ride costs you nothing
  var RIDE_NAME = { bolt: 'Bolt', car: 'my car', danfo: 'danfo and keke', driver: 'my driver' };
  function rideUI(e, a) {
    var p = a.picks[e.id] || {}, friend = p.ride === 'friend', fare = D.prices.transportPerOuting[a.transport] || 0;
    return '<p class="mini">Getting there</p><div class="chips" role="group" aria-label="Getting to ' + esc(e.short) + '">' +
      '<button type="button" class="chip" data-action="ride" data-id="' + e.id + '" data-v="own" aria-pressed="' + !friend + '">' + (RIDE_NAME[a.transport] ? 'My usual way: ' + RIDE_NAME[a.transport] : 'My usual way') + '</button>' +
      '<button type="button" class="chip" data-action="ride" data-id="' + e.id + '" data-v="friend" aria-pressed="' + friend + '">Following a friend (carpool)</button></div>' +
      (friend ? '<p class="q-note">Your friend is driving, so getting there costs you ₦0.</p>'
        : fare ? '<p class="q-note">Getting there and back: about ' + money(fare) + ' that night.</p>' : '');
  }
  function allCarpool(a) {
    var ids = Object.keys(a.picks || {}).filter(function (id) { return M.EVENTS[id] && !M.EVENTS[id].soldOut; });
    return { n: ids.length, all: ids.length > 0 && ids.every(function (id) { return a.picks[id].ride === 'friend'; }) };
  }
  function clubCostLine(a, c, x) {
    var nt = M.clubNight(a, c, x), n = M.clubNightsCount(x);
    var name = M.CLUB_TITLES[nt.title], title = nt.title === 'settings' ? 'on <b>Settings</b>' : (/^[AEIOU]/.test(name) ? 'an' : 'a') + ' <b>' + name + '</b>';
    var how = nt.pay === 'split' ? ': a ' + money(nt.tableTotal) + ' table split ' + nt.people + ' ways' : nt.pay === 'settings' ? (nt.mint ? ', all of it mint' : ': you’re on someone’s table') : '';
    if (!n) return 'About <b>' + money(nt.you) + '</b> a night for you' + how + '. Pick the nights you’re going.';
    return plural(n, 'night') + ', about <b>' + money(nt.you * n) + '</b> for you' + (n > 1 ? ' (' + money(nt.you) + ' a night' + how + ')' : how) + '. You’re ' + title + (n > 1 ? ' every night.' : ' that night.');
  }
  function clubBody(c, a, r) {
    var P = D.prices, x = a.clubs[c.id], base = 'clubs.' + c.id;
    var ti = Math.min(c.tables.length - 1, x.table || 0), floor = c.tables[ti][1], paying = x.pay !== 'settings';
    var drinks = M.clubDrinks(c, x), presets = [floor].concat(P.drinksPresets.filter(function (v) { return v > floor; }));
    var html = '<p class="pk-perk">' + esc(c.area + '. ' + c.perk + (c.est ? ' Prices are our estimate.' : '')) + '</p>' + whenUI('club:' + c.id, a, r) +
      '<p class="mini">Your table</p><div class="chips" role="group" aria-label="Table at ' + esc(c.name) + '">' + c.tables.map(function (t, i) {
        return '<button type="button" class="chip" data-action="ctable" data-id="' + c.id + '" data-i="' + i + '" aria-pressed="' + (ti === i) + '">' + esc(t[0]) + ' <b>' + money(t[1]) + ' min</b>' + (t[2] ? ' <i>est.</i>' : '') + '</button>';
      }).join('') + '</div>' +
      '<p class="mini">Who’s paying for the table?</p>' +
      chipSet(base + '.pay', paying ? x.pay : 'settings', [['split', 'We’re splitting it'], ['alone', 'Main baller, it’s on me'], ['settings', 'I’m invited']], 'Who pays') +
      (x.pay === 'split' ? stepper(base + '.split', x.split || 4, 2, 20, 'Splitting with', 'people') : '');
    if (paying) {
      html += '<p class="mini">How much will the table spend on drinks?</p><div class="chips" role="group" aria-label="Drinks at ' + esc(c.name) + '">' + presets.map(function (v, i) {
          return '<button type="button" class="chip" data-action="set" data-path="' + base + '.drinks" data-drinks="' + v + '" data-v="' + v + '" aria-pressed="' + (drinks === v) + '">' + money(v) + (i === 0 ? ' <i>minimum</i>' : '') + '</button>';
        }).join('') + '</div>' +
        '<label class="drinks-other"><span>Or type it</span><input class="money-input drinks-input" inputmode="numeric" autocomplete="off" data-field="drinks" data-id="' + c.id + '" placeholder="' + esc(fmtInt(floor)) + '" value="' + esc(presets.indexOf(drinks) === -1 ? fmtInt(drinks) : '') + '" aria-label="Drinks budget at ' + esc(c.name) + ' in naira"></label>' +
        '<p class="q-note" data-note="' + c.id + '"' + ((+x.drinks || 0) > 0 && x.drinks < floor ? '' : ' hidden') + '>The minimum spend here is ' + money(floor) + ', so we count ' + money(floor) + '.</p>' +
        '<button type="button" class="opt parade-opt" data-action="set" data-path="' + base + '.parade" data-v="' + (!x.parade) + '" aria-pressed="' + !!x.parade + '"><span class="opt-label">Do the parade <b>+' + money(M.paradeCost(c)) + '</b></span>' +
          '<span class="opt-sub">Sparklers, your name on the LED board, bottle girls in costume, the DJ stops the song. Estimate.</span></button>';
    }
    return html + '<p class="mini">Odogwu corner: collecting mint?</p>' +
      chipSet(base + '.mint', x.mint || 0, [[0, 'No mint'], [200, '₦200 bundles'], [500, '₦500 bundles']], 'Mint') +
      (x.mint ? stepper(base + '.bundles', x.bundles || 1, 1, 20, 'Bundles a night', '') + '<p class="q-note">A ₦' + (x.mint === 200 ? '200' : '500') + ' bundle is ₦' + (x.mint === 200 ? '200k' : '500k') + ' of notes. Vendors charge about ' + Math.round(P.mintPremium * 100) + '% on top. Any mint makes you Odogwu.</p>' : '');
  }
  function tarkwaBody(a, r) {
    var bp = a.beachPlan, B = D.prices.beach;
    return '<p class="pk-perk">Boat from the jetty, huts on the sand, as much settings as you want.</p>' + whenUI('beach:tarkwa', a, r) +
      '<p class="mini">Your settings</p>' + chipSet('beachPlan.tarkwaLevel', bp.tarkwaLevel || 0, B.tarkwa.map(function (t, i) { return [i, esc(t[0].split(':')[0]) + ' <b>' + money(t[1]) + '</b>']; }), 'Tarkwa settings') +
      '<p class="q-note">Includes ' + esc(B.tarkwa[Math.min(bp.tarkwaLevel || 0, B.tarkwa.length - 1)][0].split(': ')[1] || 'the boat') + '.</p>';
  }
  function ilasheTotal(group) {
    var B = D.prices.beach, houseDay = 0;
    for (var i = 0; i < B.ilasheHouse.length; i++) if (group <= B.ilasheHouse[i][0]) { houseDay = B.ilasheHouse[i][1]; break; }
    return houseDay + (group <= 10 ? B.ilasheBoat[0][1] : B.ilasheBoat[1][1]) + B.ilashePerHead * group;
  }
  function ilasheBody(a, r) {
    var bp = a.beachPlan, group = bp.ilasheGroup || 10, total = ilasheTotal(group);
    return '<p class="pk-perk">Boat only. A house for the day, a chef and the whole crew.</p>' + whenUI('beach:ilashe', a, r) +
      '<p class="mini">Your role</p>' + chipSet('beachPlan.ilasheRole', bp.ilasheRole || 'split', [['split', 'We’re contributing'], ['baller', 'Main baller, it’s on me'], ['settings', 'I’m the settings']], 'Ilashe role') +
      '<p class="mini">How many people?</p>' + chipSet('beachPlan.ilasheGroup', group, [[6, '6'], [10, '10'], [15, '15'], [20, '20']], 'Group size') +
      '<p class="q-note">House, boat and drinks for ' + group + ': about ' + money(total) + ' a day' + (bp.ilasheRole === 'baller' ? ', plus a ' + money(D.prices.beach.ilasheCaution) + ' caution fee you get back the next day.' : bp.ilasheRole === 'settings' ? '. You pay nothing.' : ', ' + money(total / group) + ' each.') + '</p>';
  }
  function bclubBody(a, r) {
    var bp = a.beachPlan, B = D.prices.beach;
    return '<p class="pk-perk">Day beds, DJs and a minimum spend. Prices are our estimate.</p>' + whenUI('beach:bclub', a, r) +
      '<p class="mini">Where?</p>' + chipSet('beachPlan.bclubVenue', bp.bclubVenue || 'nautica', D.prices.beachClubs.map(function (b) { return [b[0], esc(b[1].split(',')[0])]; }), 'Beach club') +
      '<p class="mini">How you’re doing it</p>' + chipSet('beachPlan.bclubMode', bp.bclubMode || 'entry', [['entry', 'Entry, food and drinks <b>' + money(B.clubEntry) + '</b>'], ['daybed', 'Day bed or cabana <b>' + money(B.clubDaybed) + ' min</b>']], 'How you’re doing it') +
      (bp.bclubMode === 'daybed' ? stepper('beachPlan.bclubSplit', bp.bclubSplit || 4, 1, 12, 'Splitting with', 'people') : '');
  }
  function boatBody(a, r) {
    var B = D.prices.boat;
    return '<p class="pk-perk">Lagos traffic could never. Boat parties run on Sundays and holidays.</p>' + whenUI('boat', a, r) +
      '<p class="mini">What kind?</p>' + chipSet('boatKind', a.boatKind || 'ticket', [['ticket', 'Boat party ticket <b>' + money(B.ticket) + '</b>'], ['allin', 'All-inclusive sunset cruise <b>' + money(B.allin) + '</b>'],
        ['private', 'Private boat with my people'], ['invited', 'I’m invited']], 'Boat cruise') +
      (a.boatKind === 'private' ? '<p class="mini">Splitting with how many people, you included?</p>' + chipSet('boatSplit', a.boatSplit || 10, [[1, 'Just me'], [4, '4'], [6, '6'], [10, '10'], [15, '15']], 'Splitting the boat') +
        '<p class="q-note">About ' + money(B.privateHire + B.privateDrinks) + ' for three hours with drinks, split between you.</p>' : '');
  }
  function jamsBody(a, r) {
    var J = D.prices.jams;
    return '<p class="pk-perk">The streets are the club. The bottle is the ticket.</p>' + whenUI('jams', a, r) +
      '<p class="mini">How are you drinking?</p>' + chipSet('jamDrink', a.jamDrink || 'byob', [['byob', 'Bring my own bottle <b>' + money(J.entry + J.bottle + J.mixers) + '</b>'],
        ['buy', 'Buy a bottle there <b>' + money(J.entry + J.bottle * (1 + J.markup)) + '</b>'], ['settings', 'On someone’s settings <b>' + money(J.settings) + '</b>']], 'Drinks at street jams');
  }
  function owambeBody(a, r) {
    var O = D.prices.owambe;
    return '<p class="pk-perk">The aso-ebi WhatsApp groups are already active.</p>' + whenUI('owambe', a, r) +
      '<p class="mini">What are you wearing?</p>' + chipSet('owambeStyle', a.owambeStyle || 'mine', [['mine', 'Something I own, plus a gift <b>' + money(O.mine) + '</b>'],
        ['asoebi', 'Buying the aso-ebi <b>' + money(O.asoebi) + '</b>'], ['glam', 'Aso-ebi, gele, makeup, the works <b>' + money(O.glam) + '</b>']], 'What you’re wearing');
  }
  function crossoverBody(a) {
    var X = D.prices.crossover;
    return '<p class="pk-perk">Thursday 31 December. 2027 is watching.</p><p class="mini">Your plan</p>' + chipSet('crossover', a.crossover, [['service', 'Crossover service <b>' + money(X.service) + '</b>'],
      ['beach', 'Beach countdown and fireworks <b>' + money(X.beach) + '</b>'], ['party', 'Party till 2027 <b>' + money(X.party) + '</b>']], 'Crossover night');
  }
  function shortletBody(a, r) {
    return '<p class="pk-perk">18 December to 2 January is peak, about 45% more a night. The caution fee comes back two days after you check out.</p>' + whenUI('shortlet', a, r) +
      '<p class="mini">Bedrooms</p>' + chipSet('slBeds', a.slBeds || 1, [[1, '1 bed'], [2, '2 beds'], [3, '3 beds'], [4, '4 beds']], 'Bedrooms') +
      '<p class="mini">Area</p>' + chipSet('slArea', a.slArea || 'lekki', [['lekki', 'Lekki Phase 1'], ['vi', 'VI or Ikoyi'], ['ajah', 'Ajah side'], ['mainland', 'Mainland']], 'Area') +
      '<p class="mini">Splitting with how many people, you included?</p>' + chipSet('slShare', a.slShare || 1, [[1, 'Just me'], [2, '2'], [3, '3'], [4, '4'], [6, '6']], 'Sharing');
  }

  // ----- the lists, one tab at a time -----
  function tabsHTML(a) {
    var counts = { shows: 0, clubs: 0, beach: 0, more: 0 }, tab = state.ptab || 'shows';
    goingKeys(a).forEach(function (k) { counts[itemTab(k)]++; });
    return '<div class="pk-tabs" role="group" aria-label="What to show">' + PTABS.map(function (t) {
      return '<button type="button" class="pk-tab" data-action="ptab" data-t="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] +
        (counts[t[0]] ? '<span class="pk-badge">' + counts[t[0]] + '<span class="visually-hidden"> picked</span></span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function showTools() {
    return '<label class="pk-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>' +
      '<span class="visually-hidden">Search concerts</span><input type="search" data-field="search" value="' + esc(state.q || '') + '" placeholder="Search artists or venues" autocomplete="off" enterkeyhint="search"></label>' +
      '<div class="filters pk-filters" role="group" aria-label="Filter shows">' + FILTERS.map(function (f) {
        return '<button type="button" class="chip" data-action="filter" data-f="' + f[0] + '" aria-pressed="' + ((state.filter || 'all') === f[0]) + '">' + esc(f[1]) + '</button>';
      }).join('') + '</div>';
  }
  function listHTML(a, r, ix) {
    var tab = state.ptab || 'shows', html = '', P = D.prices;
    if (tab === 'shows') {
      var qq = (state.q || '').trim().toLowerCase(), from = startDate(a), groups = {}, shown = 0, total = 0;
      D.events.forEach(function (e) {
        var open = e.dates.filter(function (d) { return d >= from && d <= D.season.dettyEnd; });
        if (!open.length) return;
        total++;
        if (!a.picks[e.id] && (!matchesFilter(e, state.filter || 'all') || (qq && (e.name + ' ' + e.short + ' ' + e.venue).toLowerCase().indexOf(qq) === -1))) return;
        shown++;
        (groups[open[0]] = groups[open[0]] || []).push(e);
      });
      html += '<p class="pk-count">' + (shown === total ? 'All ' + total + ' concerts and party nights still to come, by date' : shown + ' of ' + total + ' concerts and party nights') + '</p>';
      var cp = allCarpool(a);
      if (cp.n > 1) html += '<div class="chips pk-carpool"><button type="button" class="chip" data-action="ride-all" aria-pressed="' + cp.all + '">' + (cp.all ? CHECK : '') + 'Following friends to all my shows (carpool)</button></div>';
      if (!shown) html += '<p class="pk-none">Nothing matches that. Try another filter or clear the search.</p>';
      Object.keys(groups).sort().forEach(function (day) {
        html += '<h3 class="pk-day">' + esc(M.fmtDate(day)) + '</h3><div class="pk-list">' + groups[day].map(function (e) {
          return itemHTML('show:' + e.id, a, r, ix, { name: e.short, meta: showMeta(e, day, ix), soldOut: !!e.soldOut, body: function () { return showBody(e, a); } });
        }).join('') + '</div>';
      });
    } else if (tab === 'clubs') {
      var tier = 0;
      html += '<p class="pk-count">All ' + D.clubs.length + ' clubs, ranked by what their tables cost</p>';
      D.clubs.forEach(function (c) {
        if (c.tier !== tier) { if (tier) html += '</div>'; tier = c.tier; html += '<h3 class="pk-day">' + esc(P.clubTiers[tier]) + '</h3><div class="pk-list">'; }
        html += itemHTML('club:' + c.id, a, r, ix, { pre: '#' + M.CLUB_RANK[c.id], name: c.name, meta: c.area + '. Tables from ' + money(c.tables[0][1]) + '.' + (c.est ? ' Our estimate.' : ''),
          body: function () { return clubBody(c, a, r); } });
      });
      if (tier) html += '</div>';
    } else if (tab === 'beach') {
      var B = P.beach;
      html += '<p class="pk-count">Three ways to do the beach</p><div class="pk-list">' +
        itemHTML('beach:tarkwa', a, r, ix, { name: 'Tarkwa Bay', meta: 'Boat from the jetty, huts on the sand. From ' + money(B.tarkwa[0][1]) + ' a trip.', body: function () { return tarkwaBody(a, r); } }) +
        itemHTML('beach:ilashe', a, r, ix, { name: 'Ilashe beach house', meta: 'Boat only, a house for the day. About ' + money(ilasheTotal(10) / 10) + ' each, split 10 ways.', body: function () { return ilasheBody(a, r); } }) +
        itemHTML('beach:bclub', a, r, ix, { name: 'Beach club', meta: 'Nautica, KYMA, Landmark and more. From ' + money(B.clubEntry) + '.', body: function () { return bclubBody(a, r); } }) + '</div>';
    } else {
      var defs = {
        boat: { name: 'Boat cruise', meta: 'Sundays and holidays. From ' + money(P.boat.ticket) + ' a ticket.', body: function () { return boatBody(a, r); } },
        jams: { name: 'Street jams', meta: 'Bring your own bottle, or buy one there.', body: function () { return jamsBody(a, r); } },
        owambe: { name: 'Owambes and weddings', meta: 'Aso-ebi, gele, the works. From ' + money(P.owambe.mine) + ' with a gift.', body: function () { return owambeBody(a, r); } },
        crossover: { name: 'Crossover night', meta: 'Thursday 31 December. Service, beach or party.', body: function () { return crossoverBody(a); } },
        shortlet: { name: 'Shortlet nights', meta: 'Lekki, VI, Ajah or the mainland. From ' + money(M.shortletRate(1, 'lekki', '2026-12-10')) + ' a night.', body: function () { return shortletBody(a, r); } }
      };
      html += '<p class="pk-count">Boat cruises, street jams, owambes and crossover night' + (travelling(a) ? '' : ', plus shortlets') + '</p><div class="pk-list">' +
        moreItems(a).map(function (k) { return itemHTML(k, a, r, ix, defs[k]); }).join('') + '</div>';
    }
    return html;
  }

  // ----- your December: the forecast, a calendar and every plan, beside the list (laptop) or in a sheet (phone) -----
  function nextLabel(editing) { return editing ? 'Update my forecast' : 'Next: everyday costs'; }
  function forecastBlock(a, r, n, plansCost, delta) {
    if (!r) return '';
    var span = Math.max(1, M.daysBetween(r.start, r.end)), at = r.sapaDate ? Math.max(3, Math.round(M.daysBetween(r.start, r.sapaDate) / span * 100)) : 100;
    var did = M.plansVibe(r), said = a.vibe;
    var saidLine = said ? 'You said ' + M.VIBE_NAMES[said] + '. ' + (did === said ? 'Your plans agree.' : 'Your plans say ' + M.VIBE_NAMES[did] + '.') : '';
    return '<div class="pk-fc"><p class="pk-fc-kicker">' + (r.sapaDate ? 'Sapa lands' : 'No sapa landfall') + '</p>' +
      '<p class="display pk-fc-big">' + esc(r.sapaDate ? M.fmtDate(r.sapaDate) : money(r.left) + ' left') + '</p>' +
      '<p class="pk-fc-sub">' + esc((n ? plural(n, 'plan') + ': ' + money(plansCost) + '. ' : 'No plans yet. ') + 'Everything else till ' + M.fmtDayMonth(r.end) + ': ' + money(Math.max(0, r.damage - plansCost)) + '.') + '</p>' +
      '<div class="pk-track" aria-hidden="true"><i style="width:' + at + '%"></i></div>' +
      '<div class="pk-ends" aria-hidden="true"><span>' + esc(M.fmtDayMonth(r.start)) + '</span><span>' + esc(M.fmtDayMonth(r.end)) + '</span></div>' +
      (saidLine ? '<p class="pk-said">' + esc(saidLine) + '</p>' : '') +
      '<p class="pk-delta" role="status"' + (delta ? '' : ' hidden') + '>' + esc(delta) + '</p></div>';
  }
  function calHTML(r, ix) {
    if (!r) return '';
    var planDays = {}, count = 0;
    Object.keys(ix.days).forEach(function (k) { ix.days[k].forEach(function (d) { planDays[d] = true; }); });
    var cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(function (l) { return '<span class="dow">' + l + '</span>'; }).join('');
    for (var i = 0; i < dow(D.season.start); i++) cells += '<span class="blank"></span>';
    M.dateRange(D.season.start, D.season.dettyEnd).forEach(function (d) {
      var plan = !!planDays[d], zone = !!r.sapaDate && d >= r.sapaDate, past = d < r.start;
      if (plan) count++;
      cells += '<span class="' + [plan ? 'is-plan' : '', zone ? 'is-zone' : '', past ? 'is-past' : ''].join(' ').trim() + '">' + (+d.slice(8)) + (d.slice(5, 7) === '01' ? '<small>Jan</small>' : '') + '</span>';
    });
    return '<section class="pk-sec"><h3 class="pk-sec-h">Your calendar</h3><div class="pk-cal" role="img" aria-label="' +
      esc('Your December calendar: plans on ' + plural(count, 'day') + (r.sapaDate ? ', sapa zone from ' + M.fmtDate(r.sapaDate) : '') + '.') + '">' + cells + '</div>' +
      '<p class="pk-legend"><span><i class="k-plan"></i>A plan</span><span><i class="k-zone"></i>Sapa zone</span><span><i class="k-both"></i>A plan you can’t afford</span></p></section>';
  }
  function panelHTML(a, r, ix, delta, editing) {
    var keys = goingKeys(a), plansCost = 0;
    keys.forEach(function (k) { plansCost += ix.costs[k] || 0; });
    var cards = keys.map(function (k) { return { k: k, first: (ix.days[k] || [])[0] || '9999' }; })
      .sort(function (x, y) { return x.first < y.first ? -1 : x.first > y.first ? 1 : itemName(x.k) < itemName(y.k) ? -1 : 1; })
      .map(function (it) {
        var k = it.k, cost = ix.costs[k] || 0, days = ix.days[k] || [];
        return '<li class="pk-card"><div class="pk-card-top"><span class="pk-card-name">' + esc(itemName(k)) + '</span><span class="pk-card-cost">' + (cost ? money(cost) : days.length ? 'Free' : '–') + '</span></div>' +
          '<p class="pk-card-line">' + esc(whenText(k, a, ix) + '. ' + choiceText(k, a) + '.') + '</p>' +
          (ix.clash[k] ? '<p class="pk-card-warn">' + esc(ix.clash[k]) + '</p>' : '') +
          '<div class="pk-card-acts"><button type="button" class="pk-card-btn" data-action="pchange" data-k="' + esc(k) + '">Change</button>' +
          '<button type="button" class="pk-card-btn is-quiet" data-action="pnot" data-k="' + esc(k) + '" aria-label="Not going to ' + esc(itemName(k)) + '">Not going</button></div></li>';
      }).join('');
    return '<aside class="pk-side' + (state.sheet ? ' is-open' : '') + '" id="pk-side" aria-label="Your December">' +
      '<div class="pk-side-head"><h2 class="pk-side-title">Your December</h2><button type="button" class="pk-close" data-action="psheet" data-v="0">Back to the list</button></div>' +
      forecastBlock(a, r, keys.length, plansCost, delta) + calHTML(r, ix) +
      '<section class="pk-sec"><h3 class="pk-sec-h">' + (keys.length ? 'Your plans (' + keys.length + ')' : 'Your plans') + '</h3>' +
      (keys.length ? '<ul class="pk-cards">' + cards + '</ul>' : '<p class="pk-empty">Nothing yet. Tap “I’m going” on a concert, club or beach day and it shows up here.</p>') + '</section>' +
      '<button class="btn btn-primary btn-block pk-next" data-action="' + (editing ? 'edit-done' : 'next') + '" type="button">' + nextLabel(editing) + '</button></aside>';
  }
  function barHTML(a, r, delta) {
    var n = goingKeys(a).length, did = r ? M.plansVibe(r) : 'calm';
    var kick = !r ? 'Your forecast' : r.sapaDate ? 'Sapa lands' : 'No sapa landfall', big = !r ? 'Type your wallet' : r.sapaDate ? M.fmtDate(r.sapaDate) : money(r.left) + ' left';
    var normal = (n ? plural(n, 'plan') : 'No plans yet') + (a.vibe ? '. You said ' + M.VIBE_NAMES[a.vibe] + ', your plans say ' + M.VIBE_NAMES[did] + '.' : '.');
    return '<div class="pk-bar"><div class="pk-bar-text"><span class="pk-bar-kick">' + esc(kick) + '</span><b class="pk-bar-big">' + esc(big) + '</b>' +
      '<span class="pk-bar-sub' + (delta ? ' is-delta' : '') + '" data-normal="' + esc(normal) + '" role="status">' + esc(delta || normal) + '</span></div>' +
      '<button type="button" class="btn btn-primary pk-bar-btn" data-action="psheet" data-v="1" aria-controls="pk-side" aria-expanded="' + !!state.sheet + '">See my December</button></div>';
  }
  // Only the parts that change: the list for a search, the panel and bar for a typed drinks budget
  function refreshPanel() {
    var a = state.a, r = liveResult(a), ix = planIndex(a, r), delta = liveDelta(r);
    var side = app.querySelector('.pk-side'), y = side ? side.scrollTop : 0;
    if (side) side.outerHTML = panelHTML(a, r, ix, delta, !!state.edit);
    var bar = app.querySelector('.pk-bar'); if (bar) bar.outerHTML = barHTML(a, r, delta);
    side = app.querySelector('.pk-side'); if (side) side.scrollTop = y;
    if (r) setSky(M.skyFor(r));
  }
  function refreshList() {
    var a = state.a, r = liveResult(a), box = document.getElementById('pk-results');
    if (box) box.innerHTML = listHTML(a, r, planIndex(a, r));
  }

  // ---------- picking days on a calendar ----------
  function dow(d) { return new Date(d + 'T12:00:00Z').getUTCDay(); }
  var DAY_SETS = {
    fri: ['Fridays', function (d) { return dow(d) === 5; }],
    sat: ['Saturdays', function (d) { return dow(d) === 6; }],
    sun: ['Sundays', function (d) { return dow(d) === 0; }],
    xmas: ['Christmas, 24–26 Dec', function (d) { return d >= '2026-12-24' && d <= '2026-12-26'; }],
    nye: ['New Year’s Eve', function (d) { return d === '2026-12-31'; }],
    boxing: ['Boxing Day', function (d) { return d === '2026-12-26'; }],
    newyear: ['New Year’s Day', function (d) { return d === '2027-01-01'; }],
    xmasweek: ['Christmas week, 21–27 Dec', function (d) { return d >= '2026-12-21' && d <= '2026-12-27'; }],
    bigwknd: ['The big weekend, 18–20 Dec', function (d) { return d >= '2026-12-18' && d <= '2026-12-20'; }],
    xover: ['Crossover, 30 Dec–1 Jan', function (d) { return d >= '2026-12-30' && d <= '2027-01-01'; }]
  };
  function firstPickable(a) {
    var from = NOW > D.season.start ? NOW : D.season.start;
    if ((a.traveller === 'ijgb' || a.traveller === 'visitor') && a.arrival && a.arrival > from) from = a.arrival;
    return from;
  }
  function showDays(a) { // single-date shows you picked, so the calendar can flag a double booking
    var out = {};
    if (planned(a, 'shows')) Object.keys(a.picks).forEach(function (id) {
      var e = M.EVENTS[id]; if (e && e.dates.length === 1) (out[e.dates[0]] = out[e.dates[0]] || []).push(e.short);
    });
    return out;
  }
  function daySummary(sel, unit) {
    if (!sel.length) return 'Pick the ' + unit + 's';
    var shown = sel.slice(0, 2).map(function (d) { return M.fmtDate(d); }).join(', ');
    return shown + (sel.length > 2 ? ' and ' + (sel.length - 2) + ' more' : '');
  }
  function dayPicker(path, list, sets, label, a, unit, last) {
    unit = unit || 'day';
    var from = firstPickable(a), shows = showDays(a), sel = list || [], open = state.openDays === path;
    var id = 'cal-' + path.replace(/[^a-z0-9]+/gi, '-');
    var toggle = '<button type="button" class="day-toggle" data-action="daytoggle" data-path="' + path + '" aria-expanded="' + open + '" aria-controls="' + id + '">' +
      '<span class="day-sum">' + esc(daySummary(sel, unit)) + '</span>' +
      (sel.length ? '<span class="day-count">' + sel.length + ' ' + unit + (sel.length === 1 ? '' : 's') + '</span>' : '') + '<span class="chev" aria-hidden="true"></span></button>';
    if (!open) return toggle;
    var head = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(function (d) { return '<span class="cal-dow" aria-hidden="true">' + d + '</span>'; }).join('');
    var cells = '', lead = dow(D.season.start), anyShow = false;
    for (var i = 0; i < lead; i++) cells += '<span></span>';
    M.dateRange(D.season.start, last || D.season.dettyEnd).forEach(function (d) {
      var on = sel.indexOf(d) !== -1, past = d < from, show = shows[d];
      if (show && !past) anyShow = true;
      cells += '<button type="button" class="cal-day' + (show ? ' is-busy' : '') + '" data-action="pickday" data-path="' + path + '" data-d="' + d + '" aria-pressed="' + on + '"' + (past ? ' disabled' : '') +
        ' aria-label="' + esc(M.fmtDate(d)) + (show ? ', you have ' + esc(show.join(' and ')) : '') + '">' + (+d.slice(8)) + (d.slice(5, 7) === '01' ? '<small>Jan</small>' : '') + '</button>';
    });
    return toggle + '<div class="day-panel" id="' + id + '">' +
      '<div class="chips" role="group" aria-label="Quick picks">' + sets.map(function (k) {
        return '<button type="button" class="chip" data-action="pickset" data-path="' + path + '" data-set="' + k + '">' + esc(DAY_SETS[k][0]) + '</button>';
      }).join('') + (sel.length ? '<button type="button" class="chip chip-quiet" data-action="pickclear" data-path="' + path + '">Clear</button>' : '') + '</div>' +
      '<div class="cal" role="group" aria-label="' + esc(label) + '">' + head + cells + '</div>' +
      (anyShow ? '<p class="q-note"><span class="busy-dot"></span>A show you picked is on that day.</p>' : '') +
      '<button type="button" class="btn btn-quiet day-done" data-action="daytoggle" data-path="' + path + '">' + (sel.length ? 'Done' : 'Close') + '</button></div>';
  }
  // A day list lives next to its count: clubs.x.dates with clubs.x.n, beachPlan.tarkwaDates with beachPlan.tarkwa, owambeDates with owambes
  function setDays(a, path, days) {
    days = days.filter(function (d, i) { return days.indexOf(d) === i; }).sort();
    if (path === 'slNights') days = days.filter(function (d) { return d < D.season.dettyEnd; });
    setPath(a, path, days);
    var m = /^clubs\.([a-z0-9_]+)\.dates$/.exec(path);
    if (m && a.clubs[m[1]]) a.clubs[m[1]].n = days.length;
    var b = /^beachPlan\.([a-z]+)Dates$/.exec(path);
    if (b) a.beachPlan[b[1]] = days.length;
    if (path === 'boatDates') a.boatTrips = days.length;
    if (path === 'jamDates') a.jams = days.length;
    if (path === 'owambeDates') a.owambes = days.length;
  }

  // ---------- money: the wallet, and where you're spending it ----------
  function travelUI(a) {
    var t = a.traveller || 'local';
    var html = '<fieldset class="q-group"><legend class="q-legend">Where are you spending December?</legend><div class="chips" role="group" aria-label="Where are you spending December?">' +
      [['local', 'I’m in Lagos'], ['ijgb', 'Flying in from abroad'], ['visitor', 'Coming from another state']].map(function (o) {
        return '<button type="button" class="chip" data-action="traveller" data-v="' + o[0] + '" aria-pressed="' + (t === o[0]) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div>';
    if (t === 'ijgb') html += '<p class="mini">Your money is in</p>' + chipSet('currency', a.currency, [['GBP', '£ Pounds'], ['USD', '$ Dollars'], ['EUR', '€ Euros'], ['CAD', 'C$ Canadian'], ['NGN', '₦ Naira']], 'Currency') +
      '<p class="q-note">We convert at street rates, not the official one.</p>';
    if (t !== 'local') html += '<p class="mini">When do you land in Lagos?</p>' + chipSet('arrival', a.arrival, landingOptions().map(function (o) { return [o.v, esc(o.label)]; }), 'Landing');
    return html + '</fieldset>';
  }

  // ---------- everything else, already filled in ----------
  var FOOD_OPTIONS = {
    family: [{ v: 'pot', label: 'Mama’s pot. It’s festive season.', sub: 'Free. Jollof is guaranteed.' },
      { v: 'pot_out', label: 'Mama’s pot, plus suya and shawarma outside', sub: 'About ₦5k a day.' },
      { v: 'chowdeck', label: 'Chowdeck warrior, even at home', sub: 'About ₦15k a day.' }],
    home: [{ v: 'pot', label: 'I eat at home. Foodstuff is already bought', sub: 'Nothing extra to spend on food.' },
      { v: 'stock', label: 'I’ll buy foodstuff and cook', sub: 'One big shop of about ₦150k, a top-up mid-month.' },
      { v: 'cook_order', label: 'I cook, Chowdeck now and then', sub: 'Foodstuff plus about three orders a week.' },
      { v: 'chowdeck', label: 'Full Chowdeck warrior', sub: 'About ₦20k a day.' }],
    away: [{ v: 'cook_order', label: 'Prince Ebeano run, then I cook', sub: 'A smaller shop plus a few orders a week.' },
      { v: 'chowdeck', label: 'Chowdeck to the door', sub: 'About ₦20k a day.' },
      { v: 'restaurants', label: 'Brunches and restaurants', sub: 'About ₦15k a day.' },
      { v: 'gram', label: 'A new spot every day for the gram', sub: 'About ₦35k a day.' }]
  };
  function everydayRows(a) {
    var t = travelling(a), rows = [];
    if (a.traveller !== 'ijgb') {
      rows.push({ sec: 'Money', key: 'inflowWhen', label: 'Money still coming in December', options: inflowOptions(), money: 'inflowAmount' });
      rows.push({ sec: 'Money', key: 'qhorizon', label: 'Must the money carry you into January?', options: [
        { v: 'salary', label: 'Yes, till my January salary', sub: 'Around 25 January. We count January food and transport too.' },
        { v: 'january', label: 'Yes, till the end of January', sub: 'No salary coming. January is long.' },
        { v: 'december', label: 'No, December only', sub: 'January can meet me there.' }] });
    }
    rows.push({ sec: 'Where you sleep', key: 'stay', label: 'Where you’re sleeping', options: t ? [
      { v: 'family', label: 'Family house', sub: 'Free. Mummy will still find work for you.' }, { v: 'home', label: 'My own place in Lagos' },
      { v: 'shortlet', label: 'Shortlet for the whole trip', sub: 'Pick the bedrooms, the area and who you’re splitting with.' }, { v: 'hotel', label: 'Hotel', sub: 'About ₦230k a night.' }] : [
      { v: 'family', label: 'With my parents', sub: 'The festive pot is on. So are the errands.' }, { v: 'home', label: 'My own place', sub: 'I feed myself.' }],
      extra: t && a.stay === 'shortlet' ? function () {
        return '<p class="mini">Bedrooms</p>' + chipSet('slBeds', a.slBeds || 1, [[1, '1 bed'], [2, '2 beds'], [3, '3 beds'], [4, '4 beds']], 'Bedrooms') +
          '<p class="mini">Area</p>' + chipSet('slArea', a.slArea || 'lekki', [['lekki', 'Lekki Phase 1'], ['vi', 'VI or Ikoyi'], ['ajah', 'Ajah side'], ['mainland', 'Mainland']], 'Area') +
          '<p class="mini">Splitting with how many people, you included?</p>' + chipSet('slShare', a.slShare || 1, [[1, 'Just me'], [2, '2'], [3, '3'], [4, '4'], [6, '6']], 'Sharing');
      } : null });
    rows.push({ sec: 'Getting around', key: 'transport', label: 'Getting around', options: [
      { v: 'bolt', label: 'Bolt everywhere', sub: 'About ₦18k a night out with December surge.' }, { v: 'car', label: 'My own car', sub: 'Petrol is about ₦1,400 a litre.' },
      { v: 'danfo', label: 'Danfo, BRT and keke', sub: 'Built different.' }, { v: 'driver', label: 'I have a driver', sub: 'Okay, Chairman.' }] });
    rows.push({ sec: 'Food', key: 'food', label: 'Food', options: FOOD_OPTIONS[homeKind(a)] });
    rows.push({ sec: 'How you live', key: 'fits', label: 'Outfits', options: [
      { v: 'repeat', label: 'Repeating outfits', sub: 'Nobody is counting.' }, { v: 'big', label: 'New fits for the big nights', sub: 'About four outfits, around ₦45k each.' },
      { v: 'every', label: 'A new fit every single outing', sub: 'Up to twelve outfits.' }] });
    rows.push({ sec: 'How you live', key: 'glam', label: 'Grooming', options: [
      { v: 'none', label: 'Wash and go' }, { v: 'fresh', label: 'Barber or a light beat', sub: 'About ₦8k each outing.' },
      { v: 'full', label: 'Hair, nails, lashes, full beat', sub: 'About ₦20k per outing, plus hair and nails for the season.' }] });
    rows.push({ sec: 'Family & gifts (optional)', key: 'family', label: 'Who will ask, “what did you bring for me?”', options: [
      { v: 'none', label: 'None. Family money isn’t in my budget', sub: 'Optional. Skip it if it’s not you.' }, { v: 'parents', label: 'Just my parents' },
      { v: 'siblings', label: 'Parents, siblings and that one aunty' }, { v: 'village', label: 'The whole extended family WhatsApp group' }] });
    if (a.crew === 'couple' || a.crew === 'sponsored') rows.push({ sec: 'Family & gifts (optional)', key: 'partnerGift', label: 'Christmas gift for your babe', options: [
      { v: 'nogift', label: 'No gift this year' }, { v: 'vibes', label: 'A card and good vibes', sub: 'About ₦10k.' }, { v: 'perfume', label: 'Perfume and flowers', sub: 'About ₦120k.' },
      { v: 'staycation', label: 'A staycation for two', sub: 'About ₦400k.' }, { v: 'iphone', label: 'The iPhone 17 Pro Max they keep hinting at', sub: 'From ₦2.6m in Nigeria.' }] });
    rows.push({ sec: 'The nights nobody plans', key: 'impromptu', label: 'Your guys drag you out last minute', options: [
      { v: 0, label: 'Never. I’m disciplined.' }, { v: 1, label: 'About once a week' }, { v: 2.5, label: 'Two or three times a week' }, { v: 5, label: 'Most nights. I can’t say no.' }] });
    rows.push({ sec: 'The nights nobody plans', key: 'lateFood', label: 'After a night out, Jay’s Diner or Norma?', options: [
      { v: 'always', label: 'Every single time', sub: 'About ₦18k a run.' }, { v: 'sometimes', label: 'Sometimes' }, { v: 'never', label: 'Never. Straight home.' }] });
    rows.push({ sec: 'The nights nobody plans', key: 'boredRuns', label: 'Bored at home at 2am, you go out for food', options: [
      { v: 0, label: 'Never' }, { v: 1, label: 'Once a week' }, { v: 2, label: 'Twice a week' }, { v: 4, label: 'Most nights' }] });
    rows.push({ sec: 'The nights nobody plans', key: 'friend', label: 'Your guy “forgot” his wallet at the club. You:', options: [
      { v: 'pay', label: 'Pay. He’s my guy.' }, { v: 'split', label: 'Split it with the others' }, { v: 'forgot', label: 'I also “forgot” mine' }, { v: 'leave', label: 'Leave him for the bouncer' }] });
    return rows;
  }
  function basicsRows(a) { return everydayRows(a, true).filter(function (r) { return LIFE_KEYS.indexOf(r.key) !== -1; }); }
  function otherRows(a) { return everydayRows(a, true).filter(function (r) { return LIFE_KEYS.indexOf(r.key) === -1; }); }
  function rowDone(row, a) { return a[row.key] != null && row.options.some(function (o) { return o.v === a[row.key]; }) && (row.key !== 'inflowWhen' || a.inflowWhen === 'none' || a.inflowAmount > 0); }
  function rowValue(row, a) {
    var o = row.options.filter(function (x) { return x.v === a[row.key]; })[0];
    if (!o) return 'Not set yet';
    if (row.key === 'inflowWhen' && a.inflowWhen !== 'none') return o.label + (a.inflowAmount > 0 ? ': ' + short(a.inflowAmount, a) : ': add the amount');
    return o.label;
  }
  function fillEveryday(a) { // anything still blank takes the steady defaults
    var s = M.vibeStyle(a, a.vibe || 'steady');
    ['stay', 'food', 'transport', 'fits', 'glam', 'family', 'friend', 'impromptu', 'lateFood', 'boredRuns'].forEach(function (k) { if (a[k] == null) a[k] = s[k]; });
    if ((a.crew === 'couple' || a.crew === 'sponsored') && a.partnerGift == null) a.partnerGift = s.partnerGift || 'vibes';
    if (a.inflowWhen == null) a.inflowWhen = 'none';
    if (a.traveller !== 'ijgb' && a.qhorizon == null) { a.qhorizon = a.horizon === 'december' ? 'december' : a.payday && a.payday !== 'none' ? 'salary' : 'january'; }
    if (a.food && FOOD_OK[homeKind(a)].indexOf(a.food) === -1) a.food = FOOD_OK[homeKind(a)][1];
  }
  function everydayUI(a, rows) {
    var html = '', sec = '';
    (rows || otherRows(a)).forEach(function (row) {
      if (row.sec !== sec) { if (sec) html += '</div></section>'; sec = row.sec; html += '<section class="ev-sec"><h3 class="ev-sec-h">' + esc(sec) + '</h3><div class="ev-list">'; }
      var open = state.evOpen === row.key || !rowDone(row, a);
      html += '<div class="ev-row' + (open ? ' is-open' : '') + '"><button type="button" class="ev-head" data-action="evopen" data-k="' + row.key + '" aria-expanded="' + open + '">' +
        '<span class="ev-label">' + esc(row.label) + '</span><span class="ev-val">' + esc(rowValue(row, a)) + '</span><span class="ev-change" aria-hidden="true">' + (open ? 'Close' : 'Change') + '</span></button>';
      if (open) html += '<div class="ev-body"><div class="opts">' + row.options.map(function (o) { return optionButton(row, o, a); }).join('') + '</div>' +
        (row.money && a.inflowWhen && a.inflowWhen !== 'none' ? moneyBox(row.money, a) : '') + (row.extra ? row.extra() : '') + '</div>';
      html += '</div>';
    });
    return html + (sec ? '</div></section>' : '');
  }

  // ---------- a planner step ----------
  function renderStep(index) {
    var a = state.a;
    var steps = visibleSteps(a);
    var s = STEPS[index];
    if (!s || !stepVisible(s, a)) { if (state.edit) editDone(); else renderHome(); return; }
    state.index = index;
    var pos = steps.indexOf(s), body = '', editing = !!state.edit;
    var count = editing ? 'Changing your plan' : 'Step ' + (pos + 1) + ' of ' + steps.length;
    var bar = steps.map(function (x, i) { return '<span class="' + (i < pos ? 'done' : i === pos ? 'now' : '') + '"></span>'; }).join('');
    var top = masthead(editing ? '<button class="mast-link" data-action="edit-cancel" type="button">Cancel</button>' :
      '<span class="mast-links">' + (pos > 0 ? '<button class="mast-link mast-restart" data-action="restart" type="button">Start over</button>' : '') +
      '<button class="mast-link" data-action="back" type="button">Back</button></span>') +
      (editing ? '' : '<div class="q-progress" aria-hidden="true">' + bar + '</div>');
    if (s.custom === 'picker') { renderPicker(s, top, count, editing); return; }
    state.sheet = false;
    if (s.custom === 'everyday') { fillEveryday(a); state.janSeen = true; }

    stepGroups(s, a).forEach(function (g, gi) {
      var legend = g.legend ? '<legend class="q-legend">' + esc(g.legend) + '</legend>' : (gi === 0 ? '<legend class="visually-hidden">' + esc(val(s.title, a)) + '</legend>' : '');
      body += '<fieldset class="q-group">' + legend + '<div class="opts' + (g.compact ? ' compact' : '') + '">' +
        g.options.map(function (o) { return optionButton(g, o, a); }).join('') + '</div></fieldset>';
    });
    if (s.custom === 'money') body += moneyBox('wallet', a) +
      '<button type="button" class="opt none-opt" data-action="wallet-zero" aria-pressed="' + (a.wallet === 0) + '"><span class="opt-label">Nothing. I’m running on vibes.</span><span class="opt-sub">Start from ₦0 and let money still coming carry you.</span></button>' +
      travelUI(a);
    if (s.custom === 'basics') body += everydayUI(a, basicsRows(a));
    if (s.custom === 'everyday') body += everydayUI(a) + '<div class="q-group">' + statsChoice(a) + '</div>';

    var complete = isComplete(s, a), foot = '';
    if (editing) foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="edit-done" type="button"' + (complete ? '' : ' disabled') + '>Update my forecast</button></div>';
    else if (s.last) foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="finish" type="button"' + (complete ? '' : ' disabled') + '>Show my forecast</button></div>';
    else if (!s.auto) foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="next" type="button"' + (complete ? '' : ' disabled') + '>Next</button></div>';

    render(
      '<div class="top">' + top + liveBar(a) + '</div>' +
      '<section class="q" data-step="' + s.id + '">' +
        '<p class="q-count">' + count + '</p>' +
        '<h2 class="q-title" tabindex="-1" data-focus>' + esc(val(s.title, a)) + '</h2>' +
        (s.quip ? '<p class="q-quip">' + esc(val(s.quip, a)) + '</p>' : '') + body + foot +
      '</section>',
      a.wallet == null ? 'flush' : M.skyFor(liveResult(a))
    );
  }
  // The picker: the list on the left, your December on the right on a laptop; on a phone it sits in a bar at the bottom
  // that opens into a sheet.
  function renderPicker(s, top, count, editing) {
    var a = state.a, r = liveResult(a), ix = planIndex(a, r), delta = liveDelta(r), tab = state.ptab || 'shows';
    render(
      '<div class="top pk-top">' + top + '</div>' +
      '<section class="q pk" data-step="picker">' +
        '<p class="q-count">' + count + '</p>' +
        '<h2 class="q-title" tabindex="-1" data-focus>' + esc(val(s.title, a)) + '</h2>' +
        '<p class="q-quip">' + esc(val(s.quip, a)) + '</p>' +
        '<div class="pk-grid"><div class="pk-main">' + tabsHTML(a) + (tab === 'shows' ? showTools() : '') +
          '<div id="pk-results">' + listHTML(a, r, ix) + '</div>' +
          '<div class="pk-foot"><button class="btn btn-primary btn-block" data-action="' + (editing ? 'edit-done' : 'next') + '" type="button">' + nextLabel(editing) + '</button></div></div>' +
          panelHTML(a, r, ix, delta, editing) + '</div>' +
        barHTML(a, r, delta) +
      '</section>',
      r ? M.skyFor(r) : 'flush', true
    );
    document.body.classList.toggle('no-scroll', !!state.sheet && !isWide());
  }

  var FOCUS_KEYS = ['data-action', 'data-path', 'data-d', 'data-id', 'data-i', 'data-v', 'data-key', 'data-set', 'data-field', 'data-k', 'data-m', 'data-t', 'data-f', 'data-tier'];
  function refreshStep() {
    var y = window.scrollY, f = document.activeElement, sel = '', side = app.querySelector('.pk-side'), sideY = side ? side.scrollTop : 0;
    if (f && f !== document.body && app.contains(f) && window.CSS && CSS.escape) {
      sel = FOCUS_KEYS.map(function (k) { var v = f.getAttribute(k); return v == null ? '' : '[' + k + '="' + CSS.escape(v) + '"]'; }).join('');
    }
    renderStep(state.index); window.scrollTo(0, y);
    side = app.querySelector('.pk-side'); if (side) side.scrollTop = sideY;
    if (sel) { var g = app.querySelector(sel); if (g) { try { g.focus({ preventScroll: true }); } catch (e) { /* old browser */ } } }
  }

  // ---------- navigation (the phone's back button works too) ----------
  function go(index) { state.sheet = false; history.pushState({ sapa: 'q', i: index }, ''); renderStep(index); window.scrollTo(0, 0); }
  function nextIndex(from) {
    for (var i = from + 1; i < STEPS.length; i++) if (stepVisible(STEPS[i], state.a)) return i;
    return -1;
  }
  function advance() { var n = nextIndex(state.index); if (n === -1) finish(); else go(n); }
  window.addEventListener('popstate', function (e) {
    if (SQ && SQ.handlePop()) return;
    var st = e.state;
    if (state.edit && !(st && st.sapa === 'e')) { cancelEdit(true); return; }
    if (st && (st.sapa === 'q' || (st.sapa === 'e' && state.edit))) {
      var same = st.i === state.index && !!app.querySelector('section.q'), wasSheet = !!state.sheet;
      state.sheet = !!st.sheet;
      if (same) refreshStep(); else { renderStep(st.i); window.scrollTo(0, 0); }
      if (wasSheet && !state.sheet) { var bb = app.querySelector('.pk-bar-btn'); if (bb) { try { bb.focus({ preventScroll: true }); } catch (err) { /* old browser */ } } }
      return;
    }
    state.sheet = false; document.body.classList.remove('no-scroll');
    if (st && st.sapa === 'r' && state.result) renderResults();
    else renderHome();
  });

  // ---------- events ----------
  var autoTimer;
  app.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-action'), a = state.a, id = el.getAttribute('data-id'), key = el.getAttribute('data-k');

    switch (act) {
      case 'home': ev.preventDefault(); history.pushState(null, '', location.pathname + location.search + location.hash); renderHome(); return;
      case 'start': case 'retake': startPlanner(); return;
      case 'back': history.back(); return;
      case 'restart':
        if (el.getAttribute('data-sure') !== '1') {
          el.setAttribute('data-sure', '1'); el.textContent = 'Tap again to clear';
          setTimeout(function () { if (el.isConnected) { el.removeAttribute('data-sure'); el.textContent = 'Start over'; } }, 3000);
          return;
        }
        startPlanner(true); toast('Cleared. Starting fresh.'); return;
      case 'next': advance(); return;
      case 'finish': readNameStep(); finish(); return;
      case 'rm-drop': roadmapChange('drop', el); return;
      case 'rm-swap': roadmapChange('swap', el); return;
      case 'rm-share': S.event('share'); shareRoadmap(); return;
      case 'rm-save': S.event('share'); saveRoadmap(); return;
      case 'snap': S.event('share'); openLink('https://www.snapchat.com/share?link=' + encodeURIComponent(groupLink('snap'))); return;
      case 'checkin': runCheckin(); return;
      case 'lastplan': showLastPlan(); return;
      case 'card-name':
        var cn = document.getElementById('cardname');
        if (cn && cn.value.trim()) { a.name = cn.value.replace(/\s+/g, ' ').trim().slice(0, 20); rebuildCard(); renderResults(); rememberPlan(); toast('Your name is on the card.'); }
        return;
      case 'share': S.event('share'); shareImage(); return;
      case 'save': S.event('share'); saveImage(); return;
      case 'whatsapp': S.event('share'); openLink('https://wa.me/?text=' + encodeURIComponent(shareText(false) + ' ' + groupLink('wa'))); return;
      case 'x': S.event('share'); openLink('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText(true)) + '&url=' + encodeURIComponent(groupLink('x'))); return;
      case 'copy': S.event('share'); copyLink(groupLink('link')); return;
      case 'group-wa': S.event('share'); openLink('https://wa.me/?text=' + encodeURIComponent(groupText() + ' ' + groupLink('group'))); return;
      case 'tab': state.tab = el.getAttribute('data-tab'); renderTab(); return;
      case 'target': state.planTarget = el.getAttribute('data-t'); buildPlan(); renderTab(); return;
      case 'step': var i = +el.getAttribute('data-i'); state.planOn[i] = !state.planOn[i]; renderTab(); return;
      case 'apply-plan': applyPlan(); return;
      case 'undo-plan': undoPlan(); return;
      case 'alerts-all': state.alertsAll = true; renderTab(); return;
      case 'alerts-big': state.alertsAll = false; renderTab(); return;
      case 'group-name': var inp = document.getElementById('gname'); if (inp && inp.value.trim()) { a.name = inp.value.replace(/\s+/g, ' ').trim().slice(0, 20); rebuildCard(); renderResults(); } return;
      case 'addamt': if (el.getAttribute('data-field') === 'wallet') a.wallet = (a.wallet || 0) + +el.getAttribute('data-v'); else a.inflowAmount = (a.inflowAmount || 0) + +el.getAttribute('data-v'); refreshStep(); return;
      case 'clearamt': if (el.getAttribute('data-field') === 'wallet') a.wallet = null; else a.inflowAmount = null; refreshStep(); return;
      case 'wallet-zero': a.wallet = 0; refreshStep(); return;
      case 'traveller':
        var tv = el.getAttribute('data-v');
        if (a.traveller !== tv) {
          a.traveller = tv;
          if (tv === 'ijgb') { a.currency = 'GBP'; a.wallet = null; a.inflowAmount = null; a.inflowWhen = 'none'; }
          else if (a.currency !== 'NGN') { a.currency = 'NGN'; a.wallet = null; a.inflowAmount = null; }
          a.arrival = tv === 'local' ? null : (a.arrival || NOW);
          if (tv === 'local' && (a.stay === 'shortlet' || a.stay === 'hotel')) a.stay = null;
        }
        refreshStep(); return;
      // the picker
      case 'ptab':
        state.ptab = el.getAttribute('data-t'); state.popen = null; refreshStep();
        var tabsEl = app.querySelector('.pk-tabs'); if (tabsEl && tabsEl.getBoundingClientRect().top < 0) tabsEl.scrollIntoView({ block: 'start' });
        return;
      case 'pgo':
        if (isGoing(a, key)) state.popen = state.popen === key ? null : key;
        else { goOn(a, key); state.popen = key; }
        refreshStep(); return;
      case 'pdone': state.popen = null; refreshStep(); return;
      case 'pnot': goOff(a, key); if (state.popen === key) state.popen = null; refreshStep(); return;
      case 'pmode':
        var spec = whenSpec(key); if (!spec) return;
        if (el.getAttribute('data-m') === 'unsure') {
          var had = M.pickedDays(getPath(a, spec.dates)) || [];
          setPath(a, spec.dates, null); setPath(a, spec.count, Math.max(1, had.length || Math.round(+getPath(a, spec.count) || 0) || 1));
          if (state.openDays === spec.dates) state.openDays = null;
        } else if (!Array.isArray(getPath(a, spec.dates))) {
          setDays(a, spec.dates, placedFor(liveResult(a), key)); state.openDays = spec.dates;
        }
        refreshStep(); return;
      case 'psheet':
        if (el.getAttribute('data-v') === '1') {
          state.sheet = true; history.pushState({ sapa: state.edit ? 'e' : 'q', i: state.index, sheet: true }, '');
          refreshStep();
          var sd = app.querySelector('.pk-side'); if (sd) { sd.scrollTop = 0; var cl = sd.querySelector('.pk-close'); if (cl) { try { cl.focus({ preventScroll: true }); } catch (err) { /* old browser */ } } }
          return;
        }
        if (history.state && history.state.sheet) { history.back(); return; }
        state.sheet = false; refreshStep(); return;
      case 'pchange':
        state.ptab = itemTab(key); state.popen = key; state.q = '';
        if (key.indexOf('show:') === 0) state.filter = 'all';
        if (state.sheet) { state.sheet = false; if (history.state && history.state.sheet) history.replaceState({ sapa: state.edit ? 'e' : 'q', i: state.index }, ''); }
        renderStep(state.index);
        var item = document.getElementById(itemId(key));
        if (item) { item.scrollIntoView({ block: 'start' }); var gb = item.querySelector('.pk-go'); if (gb) { try { gb.focus({ preventScroll: true }); } catch (err) { /* old browser */ } } }
        return;
      case 'evopen': state.evOpen = state.evOpen === key ? null : key; refreshStep(); return;
      case 'daytoggle': var dtp = el.getAttribute('data-path'); state.openDays = state.openDays === dtp ? null : dtp; refreshStep(); return;
      case 'ctable': if (a.clubs[id]) a.clubs[id].table = +el.getAttribute('data-i'); refreshStep(); return;
      case 'pickday':
        var pp = el.getAttribute('data-path'), pd = el.getAttribute('data-d'), pl = (getPath(a, pp) || []).slice(), pix = pl.indexOf(pd);
        if (pix === -1) pl.push(pd); else pl.splice(pix, 1);
        setDays(a, pp, pl); refreshStep(); return;
      case 'pickset':
        var sp2 = el.getAttribute('data-path'), dset = DAY_SETS[el.getAttribute('data-set')], from2 = firstPickable(a), cur2 = (getPath(a, sp2) || []).slice();
        if (dset) M.dateRange(D.season.start, D.season.dettyEnd).forEach(function (d) { if (d >= from2 && dset[1](d) && cur2.indexOf(d) === -1) cur2.push(d); });
        setDays(a, sp2, cur2); refreshStep(); return;
      case 'pickclear': setDays(a, el.getAttribute('data-path'), []); refreshStep(); return;
      case 'num':
        var np = el.getAttribute('data-path'), nv = (+getPath(a, np) || 0) + +el.getAttribute('data-d');
        setPath(a, np, Math.min(+el.getAttribute('data-max'), Math.max(+el.getAttribute('data-min'), nv))); refreshStep(); return;
      case 'set':
        var spath = el.getAttribute('data-path'), sv = JSON.parse(el.getAttribute('data-v'));
        setPath(a, spath, sv);
        if (spath === 'boatKind' && sv === 'private' && !(a.boatSplit > 0)) a.boatSplit = 10;
        if (spath === 'currency') { a.wallet = null; a.inflowAmount = null; }
        refreshStep(); return;
      case 'horizon': a.horizon = el.getAttribute('data-h'); state.result = M.forecast(a, OPTS); state.plan = null; refreshResults(a.horizon === 'december' ? 'Now counting December only.' : 'Now counting till payday.'); return;
      case 'edit': startEdit(el.getAttribute('data-step'), el.getAttribute('data-tab')); return;
      case 'edit-done': editDone(); return;
      case 'edit-cancel': cancelEdit(); return;
      case 'split-wa': sendSplit(+el.getAttribute('data-i')); return;
      case 'filter': state.filter = el.getAttribute('data-f'); refreshStep(); return;
      case 'tier': if (a.picks[id]) a.picks[id].tier = +el.getAttribute('data-tier'); refreshStep(); return;
      case 'qty': if (a.picks[id]) a.picks[id].qty = a.picks[id].qty === 2 ? 1 : 2; refreshStep(); return;
      case 'free': if (a.picks[id]) a.picks[id].free = !a.picks[id].free; refreshStep(); return;
      case 'ride':
        if (a.picks[id]) { if (el.getAttribute('data-v') === 'friend') a.picks[id].ride = 'friend'; else delete a.picks[id].ride; }
        refreshStep(); return;
      case 'ride-all':
        var everyone = allCarpool(a).all;
        Object.keys(a.picks || {}).forEach(function (pid) { if (everyone) delete a.picks[pid].ride; else a.picks[pid].ride = 'friend'; });
        refreshStep(); toast(everyone ? 'Back to your usual way to every show.' : 'Following friends to every show: no ride costs on those nights.'); return;
      case 'gw': if (SQ) SQ.open(id, el.getAttribute('data-t'), el); return;
      case 'gw-removeall':
        if (SQ) SQ.removeAll(el).then(function (done) { if (done && state.result && app.querySelector('.gw-shows')) renderResults(); });
        return;
      case 'pick': pick(el); return;
    }
  });

  var FOOD_OK = { family: ['pot', 'pot_out', 'chowdeck'], home: ['stock', 'cook_order', 'chowdeck', 'pot'], away: ['cook_order', 'chowdeck', 'restaurants', 'gram'] };
  function pick(el) {
    var a = state.a, key = el.getAttribute('data-key'), v = JSON.parse(el.getAttribute('data-v')), s = STEPS[state.index];
    a[key] = v;
    if (key !== 'vibe' && state.liveMsg && state.liveMsg.pin) state.liveMsg = null; // the next change explains itself
    if (key === 'inflowWhen' && v === 'none') a.inflowAmount = null;
    if (key === 'stay') {
      if (a.food && FOOD_OK[homeKind(a)].indexOf(a.food) === -1) a.food = null; // the food choices changed: ask again, don't guess
      if (v === 'shortlet') { a.slBeds = a.slBeds || 1; a.slArea = a.slArea || 'lekki'; a.slShare = a.slShare || 1; }
    }
    if (key === 'crew') { // re-apply the crew's defaults to shows and clubs already picked
      var c = D.crews[v] || D.crews.solo;
      Object.keys(a.picks).forEach(function (pid) { a.picks[pid].qty = c.plusOne ? 2 : 1; a.picks[pid].free = !!c.invited; });
      Object.keys(a.clubs).forEach(function (cid) {
        var x = a.clubs[cid];
        if (c.invited) x.pay = 'settings'; else if (x.pay === 'settings') x.pay = 'split';
      });
      if (v !== 'couple' && v !== 'sponsored') a.partnerGift = null;
      if (a.vibe && !state.everydayTouched) state.a = applyVibe(a, a.vibe);
    }
    if (key === 'qhorizon') { a.payday = v === 'salary' ? '2027-01-25' : 'none'; a.horizon = v === 'december' ? 'december' : 'payday'; }
    if (key === 'vibe') { state.a = applyVibe(a, v); state.everydayTouched = false; state.liveMsg = { text: VIBE_SETS[v] || '', at: Date.now(), pin: true }; }
    if (s && (s.id === 'everyday' || s.id === 'basics')) {
      state.everydayTouched = true;
      if (!(key === 'inflowWhen' && v !== 'none') && !(key === 'stay' && v === 'shortlet' && travelling(a))) state.evOpen = null;
    }
    refreshStep();
    if (s && s.auto && !state.edit && isComplete(s, state.a)) { clearTimeout(autoTimer); autoTimer = setTimeout(advance, 320); }
  }

  var liveTimer, searchTimer;
  app.addEventListener('input', function (ev) {
    var el = ev.target, field = el.getAttribute && el.getAttribute('data-field');
    if (!field) return;
    if (field === 'drinks') { typedDrinks(el); return; }
    if (field === 'search') { state.q = el.value.slice(0, 40); clearTimeout(searchTimer); searchTimer = setTimeout(refreshList, 120); return; }
    var raw = el.value, caret = el.selectionStart == null ? raw.length : el.selectionStart;
    var digitsBefore = raw.slice(0, caret).replace(/[^\d]/g, '').length;
    var digits = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
    var n = digits ? Math.min(1e11, parseInt(digits, 10)) : null;
    var a = state.a;
    if (field === 'checkin') state.ciAmount = n; else if (field === 'wallet') a.wallet = n; else a.inflowAmount = n;
    var formatted = fmtInt(n);
    if (el.value !== formatted) {
      el.value = formatted;
      var pos = 0, seen = 0;
      while (pos < formatted.length && seen < digitsBefore) { if (/\d/.test(formatted[pos])) seen++; pos++; }
      try { el.setSelectionRange(pos, pos); } catch (e) { /* some inputs don't allow it */ }
    }
    if (field === 'checkin') { var cb = app.querySelector('[data-action="checkin"]'); if (cb) cb.disabled = n == null; return; }
    var btn = app.querySelector('[data-action="next"], [data-action="edit-done"], [data-action="finish"]');
    if (btn) btn.disabled = !isComplete(STEPS[state.index], a);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () { // wait until they stop typing before recalculating
      if (field === 'wallet' && state.a.vibe && !state.everydayTouched) state.a = applyVibe(state.a, state.a.vibe);
      var live = app.querySelector('.live'); if (live) live.outerHTML = liveBar(state.a);
      if (state.a.wallet != null) setSky(M.skyFor(liveResult(state.a)));
      var hint = app.querySelector('.money-hint[data-for="' + field + '"]'), amt = field === 'wallet' ? state.a.wallet : state.a.inflowAmount;
      if (hint) hint.textContent = amt != null ? 'About ' + money(M.toNaira(amt, state.a.currency)) + ' at street rate.' : 'We convert at street rate.';
    }, 450);
  });
  // Typing a drinks budget: keep the box as typed, update the cost line, redraw the chips once they leave the box.
  function typedDrinks(el) {
    var id = el.getAttribute('data-id'), x = state.a.clubs[id], c = M.CLUBS[id];
    if (!x || !c) return;
    var digits = el.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
    x.drinks = digits ? Math.min(1e10, parseInt(digits, 10)) : 0;
    var f = fmtInt(x.drinks || null); if (el.value !== f) el.value = f;
    var cost = app.querySelector('.club-cost[data-cost="' + id + '"]'); if (cost) cost.innerHTML = clubCostLine(state.a, c, x);
    var floor = M.clubTable(c, x)[1], counted = M.clubDrinks(c, x);
    Array.prototype.forEach.call(app.querySelectorAll('.chip[data-path="clubs.' + id + '.drinks"]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-drinks') === counted)); });
    var note = app.querySelector('.q-note[data-note="' + id + '"]'); if (note) note.hidden = !(x.drinks > 0 && x.drinks < floor);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(refreshPanel, 450);
  }
  app.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return;
    var field = ev.target.getAttribute && ev.target.getAttribute('data-field');
    if (field === 'wallet' && state.a.wallet != null && isComplete(STEPS[state.index], state.a)) { if (state.edit) editDone(); else advance(); }
    if (field === 'search') { ev.preventDefault(); ev.target.blur(); }
    if (field === 'checkin' && state.ciAmount != null) runCheckin();
    if (ev.target.id === 'name') { readNameStep(); finish(); }
    if (ev.target.id === 'gname') { var b = app.querySelector('[data-action="group-name"]'); if (b) b.click(); }
    if (ev.target.id === 'cardname') { var cbtn = app.querySelector('[data-action="card-name"]'); if (cbtn) cbtn.click(); }
  });
  // "count my plan", and the X handle box only for people who came from X: everyone else never needs it
  function statsChoice(a) {
    if (!S.enabled) return '';
    return '<label class="check"><input type="checkbox" id="share" ' + (a.share ? 'checked' : '') + '><span>Count my plan in the Lagos-wide stats. It’s anonymous: no name, number or location, just a random ID for this phone.</span></label>' +
      (S.via === 'x' || a.handle ? '<label class="handle-field" for="handle"><span class="mini">Want the live ticker to hail you (or shade you)? Add your X handle. Optional.</span>' +
        '<span class="handle-box"><span aria-hidden="true">@</span><input class="textfield" id="handle" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="yourhandle" value="' + esc(a.handle || '') + '"></span></label>' : '');
  }
  function readNameStep() {
    var n = document.getElementById('name'); if (n) state.a.name = n.value.replace(/\s+/g, ' ').trim().slice(0, 20);
    var sh = document.getElementById('share'); if (sh) state.a.share = sh.checked;
    var hd = document.getElementById('handle'); if (hd) state.a.handle = cleanHandle(hd.value);
  }
  function cleanHandle(v) { var h = String(v || '').trim().replace(/^@+/, ''); return /^[A-Za-z0-9_]{1,15}$/.test(h) ? h : ''; }
  function openLink(url) {
    var w = window.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (e) { /* cross-origin already */ } } else location.href = url;
  }

  // ---------- starting a forecast ----------
  function startPlanner(again) {
    if (!again) S.event('start');
    state.a = fresh(); state.openDays = null; state.ptab = 'shows'; state.popen = null; state.q = ''; state.filter = 'all';
    state.sheet = false; state.evOpen = null; state.everydayTouched = false; state.janSeen = false;
    state.live = null; state.liveMsg = null; state.result = null; state.original = null; state.plan = null; state.checkin = null; state.edit = null; state.swapAvoid = [];
    go(firstStep());
  }

  // ---------- changing one part of the plan from the results ----------
  function startEdit(stepId, tab) {
    var i = stepIndex(stepId);
    if (i === -1 || !stepVisible(STEPS[i], state.a)) return;
    if (tab) state.ptab = tab;
    state.popen = null; state.sheet = false; state.q = ''; state.evOpen = null; state.openDays = null; state.everydayTouched = true;
    state.edit = { snapshot: M.clone(state.a) }; state.janSeen = true;
    state.live = state.result ? { sapa: state.result.sapaDate, damage: state.result.damage, totals: M.clone(state.result.totals || {}) } : null; state.liveMsg = null;
    history.pushState({ sapa: 'e', i: i }, '');
    renderStep(i); window.scrollTo(0, 0);
  }
  function editDone() {
    var a = state.a, cur = STEPS[state.index];
    if (!state.edit || (cur && !isComplete(cur, a))) return;
    syncPlans(a);
    state.edit = null; state.sheet = false;
    state.result = M.forecast(a, OPTS); state.plan = null; state.original = null;
    history.replaceState({ sapa: 'r' }, '');
    refreshResults('Forecast updated.');
  }
  function cancelEdit(fromPop) {
    var e = state.edit; if (!e) return;
    state.a = e.snapshot; state.edit = null; state.sheet = false;
    if (!fromPop) history.replaceState({ sapa: 'r' }, '');
    renderResults(); window.scrollTo(0, 0);
  }

  // ---------- results ----------
  function finish() {
    var a = state.a;
    syncPlans(a); state.sheet = false;
    state.result = M.forecast(a, OPTS);
    state.tab = 'roadmap'; state.plan = null; state.alertsAll = false; state.swapAvoid = [];
    history.pushState({ sapa: 'r' }, '');
    var lines = state.checkin ? ['Counting what you have left', 'Re-running your December from today', 'Asking January for comment']
      : ['Checking Bolt surge on Ozumba Mbadiwe', 'Counting your aso-ebi', a.traveller === 'ijgb' ? 'Converting your money at street rate' : 'Reading your bank app from here', 'Asking January for comment'];
    render('<section class="scan" role="status"><div class="radar" aria-hidden="true"></div><p class="scan-line">' + lines[0] + '</p></section>', M.skyFor(state.result));
    window.scrollTo(0, 0);
    var li = 0, lineEl = app.querySelector('.scan-line');
    var iv = setInterval(function () { li++; if (lineEl && lines[li]) lineEl.textContent = lines[li]; }, 650);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var wait = new Promise(function (r) { setTimeout(r, reduce ? 300 : 1500); });
    Promise.all([wait, rebuildCard()]).then(function () {
      clearInterval(iv);
      if (history.state && history.state.sapa === 'r') { renderResults(); S.event('finish'); submitStats(); rememberPlan(); }
    });
  }

  // The card redraws in the background; the page never waits for it.
  function rebuildCard() {
    if (state.cardUrl && state.cardUrl.indexOf('blob:') === 0) URL.revokeObjectURL(state.cardUrl);
    if (state.rmUrl && state.rmUrl.indexOf('blob:') === 0) URL.revokeObjectURL(state.rmUrl);
    state.cardBlob = null; state.cardUrl = null; state.rmCard = null; state.rmBlob = null; state.rmUrl = null;
    var token = state.cardToken = (state.cardToken || 0) + 1;
    withTalk(state.result);
    state.cardReady = ART.fontsReady().then(function () {
      var url = SITE === CFG.siteUrl && CFG.displayUrl ? CFG.displayUrl : DISPLAY;
      var card = ART.renderCard(state.result, { name: state.a.name, crew: state.a.crew, vibe: state.a.vibe, url: url, handle: CFG.handle });
      var rmCard = null;
      try { rmCard = ART.renderRoadmap(state.result, M.roadmap(state.result), { name: state.a.name, url: url, handle: CFG.handle }); } catch (e) { rmCard = null; }
      return new Promise(function (resolve) {
        card.toBlob(function (b) {
          if (token !== state.cardToken) { resolve(); return; } // a newer card is already on its way
          state.card = card; state.cardBlob = b; state.cardUrl = b ? URL.createObjectURL(b) : card.toDataURL('image/png');
          var img = app.querySelector('.share-card'); if (img) img.src = state.cardUrl;
          if (!rmCard) { resolve(); return; }
          rmCard.toBlob(function (b2) {
            if (token !== state.cardToken) { resolve(); return; }
            state.rmCard = rmCard; state.rmBlob = b2; state.rmUrl = b2 ? URL.createObjectURL(b2) : rmCard.toDataURL('image/png');
            resolve();
          }, 'image/png');
        }, 'image/png');
      });
    }).catch(function () {});
    return state.cardReady;
  }
  function refreshResults(msg) {
    rebuildCard();
    renderResults(); window.scrollTo(0, 0);
    if (msg) toast(msg);
    submitStats(); rememberPlan();
  }

  // "Safe to spend today": the money left at the end of the plan, spread over the days still to go.
  // When sapa lands, the same maths says how much to cut each day instead.
  function safeSpend(r) {
    var days = Math.max(1, r.timeline.length), left = r.left;
    if (left >= 0) return { ok: true, perDay: Math.floor(left / days / 500) * 500, days: days };
    return { ok: false, perDay: Math.ceil(-left / days / 500) * 500, days: days };
  }
  function safeHTML(r) {
    if (r.retro) return '';
    var s = safeSpend(r), till = r.horizon === 'flight' ? 'your flight' : M.fmtDate(r.end);
    if (s.ok) return '<section class="safe"><p class="r-label">Safe to spend today</p>' +
      '<p class="display safe-num">' + money(s.perDay) + '<span> a day</span></p>' +
      '<p class="r-sub">On top of everything you planned, and you still reach ' + esc(till) + '.</p></section>';
    return '<section class="safe is-short"><p class="r-label">To beat sapa, cut</p>' +
      '<p class="display safe-num">' + money(s.perDay) + '<span> a day</span></p>' +
      '<p class="r-sub">Spend that much less each day than you planned and you make it to ' + esc(till) + '.</p></section>';
  }

  function landfallSub(r) {
    if (!r.sapaDate) return r.horizon === 'flight' ? 'You fly out with ' + money(r.left) + ' left.' : 'Still standing on ' + M.fmtDate(r.end) + ' with ' + money(r.left) + ' left.';
    var before = M.daysBetween(r.sapaDate, '2026-12-25');
    return Math.round(r.prob * 100) + '% chance. ' + (before > 1 ? before + ' days before Christmas.' : before === 1 ? 'Christmas Eve. Ouch.' : before === 0 ? 'On Christmas Day itself.' : 'After Christmas, at least.');
  }

  function renderResults() {
    var a = state.a, r = state.result;
    if (!r) { renderHome(); return; }
    var sky = M.skyFor(r), crew = D.crews[a.crew] || D.crews.solo;
    var who = (a.name ? esc(a.name) + '’s' : 'Your') + ' wallet forecast' + (crew.tag ? ', ' + esc(crew.tag) : '');
    var third = r.daysBroke > 0 ? ['Days broke', String(r.daysBroke)] : ['Left at the end', money(r.left)];
    var applied = state.original ? '<p class="applied" role="status">Save-me plan applied. <button type="button" class="linkish" data-action="undo-plan">Undo</button></p>' : '';
    render(
      masthead('<button class="mast-link" data-action="retake" type="button">Retake</button>') +
      '<article class="r">' + applied + (state.checkin ? checkinHTML(r) : '') +
        '<section class="reveal">' +
          '<div class="r-top"><div><p class="r-who">' + who + '</p><p class="r-sub tight">' + esc(r.severity) + '</p></div><div class="r-icon">' + ART.iconSVG(sky, M.WEATHER[sky].label) + '</div></div>' +
          '<h1 class="display r-persona" tabindex="-1" data-focus>' + esc(r.persona.name) + '</h1>' +
          talkHTML(withTalk(r).talk, r) +
        '</section>' +
        '<section class="reveal"><p class="r-label">' + (r.sapaDate ? 'Sapa makes landfall' : 'No sapa landfall') + '</p>' +
          '<p class="display r-date">' + esc(r.sapaDate ? M.fmtDate(r.sapaDate) : money(r.left) + ' left') + '</p>' +
          '<p class="r-sub">' + esc(landfallSub(r)) + '</p>' +
          (r.retro ? '<p class="r-sub">Detty December 2026 is over, so this is a look back at how the season would have gone.</p>' : '') +
          (a.traveller !== 'ijgb' ? '<div class="chips horizon" role="group" aria-label="What to count">' +
            '<button type="button" class="chip" data-action="horizon" data-h="payday" aria-pressed="' + (a.horizon !== 'december') + '">' + (a.payday && a.payday !== 'none' ? 'Till payday' : 'Till end of January') + '</button>' +
            '<button type="button" class="chip" data-action="horizon" data-h="december" aria-pressed="' + (a.horizon === 'december') + '">December only</button></div>' : '') + '</section>' +
        '<dl class="r-numbers">' +
          '<div class="r-num"><dt>Damage</dt><dd>' + money(r.damage) + '</dd></div>' +
          '<div class="r-num"><dt>Money in</dt><dd>' + money(r.moneyIn) + '</dd></div>' +
          '<div class="r-num"><dt>' + third[0] + '</dt><dd>' + esc(third[1]) + '</dd></div>' +
        '</dl>' +
        safeHTML(r) + verdictHTML(r.verdict) +
        '<button class="btn btn-primary btn-block" data-action="share" type="button">Share my forecast</button>' +
        '<section class="edit-row"><p class="r-label">Change your plans</p>' +
          '<button class="btn btn-quiet btn-block" data-action="edit" data-step="picker" type="button">Edit my December</button>' +
          '<div class="chips"><button type="button" class="chip" data-action="edit" data-step="wallet">Money</button>' +
          '<button type="button" class="chip" data-action="edit" data-step="basics">Food, rides & family</button>' +
          '<button type="button" class="chip" data-action="edit" data-step="everyday">Everything else</button></div></section>' +
        (SQ && planned(a, 'shows') && !r.retro ? SQ.section(Object.keys(a.picks || {})) : '') +
        '<nav class="tabs" role="tablist" aria-label="Forecast details">' + [['roadmap', 'Road map'], ['forecast', 'Chart'], ['save', 'Save me'], ['alerts', 'Alerts'], ['group', 'Group']].map(function (t) {
          return '<button type="button" role="tab" class="tab" data-action="tab" data-tab="' + t[0] + '" aria-selected="' + (state.tab === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</nav>' +
        '<section class="panel" id="panel" role="tabpanel"></section>' +
        '<section><h2 class="r-h">Your card</h2>' +
          (a.name ? '' : '<div class="amount card-name"><label class="visually-hidden" for="cardname">Your name for the card</label><input class="textfield" id="cardname" maxlength="20" autocomplete="given-name" placeholder="Put your name on the card">' +
            '<button class="btn btn-quiet" data-action="card-name" type="button">Add</button></div>') +
          '<img class="share-card" ' + (state.cardUrl ? 'src="' + state.cardUrl + '" ' : '') + 'alt="Your Detty Forecast card: ' + esc(r.persona.name) + ', ' + esc(r.sapaDate ? 'sapa lands ' + M.fmtDate(r.sapaDate) : 'no sapa landfall') + '">' +
          '<div class="share-actions"><button class="btn btn-primary btn-block" data-action="share" type="button">Share to your status</button>' +
          '<div class="share-row four"><button class="btn btn-quiet" data-action="snap" type="button">Snapchat</button>' +
          '<button class="btn btn-quiet" data-action="whatsapp" type="button">WhatsApp</button>' +
          '<button class="btn btn-quiet" data-action="x" type="button">Post on X</button>' +
          '<button class="btn btn-quiet" data-action="copy" type="button">Copy link</button></div>' +
          '<button class="btn btn-quiet btn-block" data-action="save" type="button">Save image</button></div>' +
          '<p class="fine">Your link puts you on a group chat leaderboard. Whoever opens it can add their forecast.</p></section>' +
        (S.enabled ? '<section class="stats" id="stats" aria-live="polite"><h2 class="r-h">You vs Lagos</h2><p class="fine">Reading the Lagos-wide skies…</p></section>' +
          '<section class="feed" id="feed-results" hidden></section>' : '') +
        methodHTML() +
        '<div class="r-again"><button class="btn btn-quiet btn-block" data-action="retake" type="button">Start a new forecast</button></div>' +
      '</article>' + footer(),
      sky
    );
    renderTab();
    if (S.enabled) { loadStats(); loadTicker('feed-results', 5); }
    if (SQ) SQ.loadCounts();
  }

  // Hail or shade for this plan, and the one fix that moves landfall the most
  function withTalk(r) {
    if (r && r.talk === undefined) { try { r.talk = M.talk(state.a, r, M.bestFix(state.a, OPTS, r)); } catch (e) { r.talk = null; } }
    return r;
  }
  function talkHTML(t, r) {
    if (!t) return '<p class="r-roast">' + esc(r.persona.roast) + '</p>';
    return '<p class="r-roast r-talk is-' + t.kind + '"><span class="talk-tag">' + (t.kind === 'shade' ? 'Shade' : 'Hail') + '<span class="visually-hidden">: </span></span>' + esc(t.line) + '</p>' +
      (t.fix ? '<p class="r-fix">' + esc(t.fix) + '</p>' : '') +
      (t.other ? '<p class="r-talk2"><span class="talk-tag' + (t.otherKind === 'shade' ? ' is-shade">Shade' : '">Hail') + '<span class="visually-hidden">: </span></span>' + esc(t.other) + '</p>' : '') +
      (t.tip ? '<p class="r-talk2"><span class="talk-tag is-tip">Advice<span class="visually-hidden">: </span></span>' + esc(t.tip) + '</p>' : '');
  }

  function verdictHTML(v) {
    return '<section class="verdict" aria-label="Detty or Dirty?"><div class="dd-top"><p class="r-label">Detty or Dirty?</p><p class="dd-score">' + v.score + '% Detty</p></div>' +
      '<div class="dd-bar" aria-hidden="true"><i style="width:' + v.score + '%"></i></div><div class="dd-ends" aria-hidden="true"><span>Dirty</span><span>Detty</span></div>' +
      '<p class="dd-name">' + esc(v.name) + '</p><p class="r-sub tight">' + esc(v.line) + '</p></section>';
  }

  function renderTab() {
    var panel = document.getElementById('panel');
    if (!panel) return;
    app.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-tab') === state.tab)); });
    if (state.tab === 'roadmap') panel.innerHTML = roadmapHTML();
    else if (state.tab === 'save') { if (!state.plan) buildPlan(); panel.innerHTML = saveHTML(); }
    else if (state.tab === 'alerts') panel.innerHTML = alertsHTML();
    else if (state.tab === 'group') panel.innerHTML = groupHTML();
    else { panel.innerHTML = forecastHTML(); drawChart(); }
  }

  // --- forecast tab ---
  function forecastHTML() {
    var r = state.result;
    var threats = r.ranked.filter(function (x) { return x.cat !== 'vibes' && x.cat !== 'januwary'; }).slice(0, 4);
    var maxAmt = threats.length ? threats[0].amount : 1;
    var clashes = r.clashes.map(function (c) {
      return '<p class="r-clash"><b>' + esc(M.fmtDate(c.date)) + ':</b> ' + esc(c.names.join(' and ')) + ' on the same day. You have one body. We still counted all of it.</p>';
    }).join('');
    var mins = r.minWageMonths >= 2 ? '<p class="r-sub">Your December costs ' + Math.round(r.minWageMonths) + ' months of the ₦70,000 minimum wage.</p>' : '';
    return '<p class="r-narrative">' + esc(r.narrative) + '</p>' + mins + clashes +
      '<div class="fig-wrap"><h3 class="r-h3">Your balance, day by day</h3><div class="fig" role="img" aria-label="Balance chart from ' + esc(M.fmtDate(r.start)) + ' to ' + esc(M.fmtDate(r.end)) + '"></div>' +
      '<p class="fig-key"><span class="k k-show"></span>Show <span class="k k-in"></span>Money in <span class="k k-sapa"></span>Landfall</p></div>' +
      '<h3 class="r-h3">Biggest threats</h3><ul class="threats">' + threats.map(function (t) {
        var st = stepForCat(t.cat, state.a), tb = st === 'picker' ? CAT_TAB[t.cat] : null;
        return '<li><div class="threat-row"><span class="threat-name">' + esc(t.label) + '</span><span class="threat-amt">' + money(t.amount) + '</span></div><div class="bar"><i style="width:' + Math.max(4, Math.round(t.amount / maxAmt * 100)) + '%"></i></div>' +
          (st && stepIndex(st) !== -1 && (!STEPS[stepIndex(st)].when || STEPS[stepIndex(st)].when(state.a)) ? '<button type="button" class="linkish threat-edit" data-action="edit" data-step="' + st + '"' + (tb ? ' data-tab="' + tb + '"' : '') + '>Change this</button>' : '') + '</li>';
      }).join('') + '</ul>' + splitsHTML(r) +
      '<details class="more"><summary>Full breakdown</summary><ul class="items">' + breakdownHTML(r) + '</ul></details>';
  }
  // money other people owe you: one line per thing you're splitting, nights of the same table merged
  function splitList(r) {
    var out = [], byKey = {};
    r.splits.forEach(function (sp) {
      var k = sp.kind + '|' + sp.label + '|' + Math.round(sp.each) + '|' + sp.people;
      if (byKey[k] && sp.kind !== 'shortlet') { byKey[k].dates = byKey[k].dates.concat(sp.dates); byKey[k].times++; return; }
      byKey[k] = { kind: sp.kind, label: sp.label, each: sp.each, people: sp.people, total: sp.total, dates: sp.dates.slice(), times: 1 };
      out.push(byKey[k]);
    });
    return out;
  }
  function splitWhen(sp) {
    if (sp.kind === 'shortlet') return M.fmtDayMonth(sp.dates[0]) + ' to ' + M.fmtDayMonth(sp.dates[1]);
    return sp.dates.map(function (d) { return M.fmtDate(d); }).join(', ');
  }
  function splitsHTML(r) {
    var list = splitList(r);
    if (!list.length) return '';
    return '<h3 class="r-h3">Money to collect</h3><p class="plan-intro">You’re splitting these. Send each group their share before the day, not after.</p><ul class="splits">' + list.map(function (sp, i) {
      return '<li class="split"><div class="split-top"><span class="split-name">' + esc(sp.label) + '</span><span class="split-amt">' + money(sp.each) + ' each' + (sp.times > 1 ? ' a night' : '') + '</span></div>' +
        '<p class="split-meta">' + esc(splitWhen(sp)) + '. ' + sp.people + ' people, ' + money(sp.total) + ' in total' + (sp.times > 1 ? ' each night' : '') + '.</p>' +
        '<button type="button" class="btn btn-quiet btn-small" data-action="split-wa" data-i="' + i + '">Send to the group</button></li>';
    }).join('') + '</ul>';
  }
  function sendSplit(i) {
    var sp = splitList(state.result)[i]; if (!sp) return;
    var text = sp.label + ', ' + splitWhen(sp) + ': ' + M.fmtNairaFull(Math.ceil(sp.each / 100) * 100) + ' each' + (sp.times > 1 ? ' per night' : '') + ', ' + sp.people + ' of us. Abeg send your share before the day 🙏' +
      ' Planned with Detty Forecast: ' + SITE;
    openLink('https://wa.me/?text=' + encodeURIComponent(text));
  }
  function breakdownHTML(r) {
    var byCat = {};
    r.timeline.forEach(function (d) {
      d.items.forEach(function (it) {
        var c = byCat[it.cat] = byCat[it.cat] || {};
        var x = c[it.label] = c[it.label] || { n: 0, amt: 0 };
        x.n++; x.amt += it.amount;
      });
    });
    return r.ranked.map(function (row) {
      var lines = Object.keys(byCat[row.cat] || {}).map(function (label) {
        var x = byCat[row.cat][label];
        return '<li>' + esc(label) + (x.n > 1 ? ' × ' + x.n : '') + ': ' + M.fmtNairaFull(x.amt) + '</li>';
      }).join('');
      return '<li><b>' + esc(row.label) + '</b>: ' + M.fmtNairaFull(row.amount) + '<ul class="items">' + lines + '</ul></li>';
    }).join('');
  }

  var chartObserver;
  function drawChart() {
    var fig = app.querySelector('.fig');
    if (!fig) return;
    var draw = function () {
      var r = state.result, W = fig.clientWidth, H = fig.clientHeight;
      if (!W || !H) return;
      var tl = r.timeline, n = tl.length;
      var vals = [r.wallet].concat(tl.map(function (d) { return d.left; }));
      var maxV = Math.max.apply(null, vals.concat([r.wallet + r.inflow, 1]));
      var minV = Math.min(0, Math.min.apply(null, vals));
      var pl = 6, pr = 6, pt = 26, pb = 28;
      var x = function (i) { return pl + i * (W - pl - pr) / Math.max(1, n); };
      var y = function (v) { return pt + (maxV - v) * (H - pt - pb) / ((maxV - minV) || 1); };
      var line = vals.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      var area = line + ' L' + x(n).toFixed(1) + ' ' + y(0).toFixed(1) + ' L' + x(0).toFixed(1) + ' ' + y(0).toFixed(1) + ' Z';
      var z = y(0);
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
        '<defs><clipPath id="up"><rect x="0" y="0" width="' + W + '" height="' + z + '"/></clipPath><clipPath id="down"><rect x="0" y="' + z + '" width="' + W + '" height="' + (H - z) + '"/></clipPath></defs>' +
        '<path d="' + area + '" clip-path="url(#up)" class="c-up"/><path d="' + area + '" clip-path="url(#down)" class="c-down"/>' +
        '<line x1="0" x2="' + W + '" y1="' + z + '" y2="' + z + '" class="c-zero"/>' +
        '<path d="' + line + '" class="c-line"/>';
      tl.forEach(function (d, i) {
        var cx = x(i + 1), cy = y(d.left);
        if (d.items.some(function (it) { return it.cat === 'shows'; })) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="4" class="c-show"/>';
        if (d.credit) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="5" class="c-in"/>';
      });
      if (r.sapaDate) {
        var si = tl.findIndex(function (d) { return d.date === r.sapaDate; }) + 1, sx = x(si);
        svg += '<line x1="' + sx + '" x2="' + sx + '" y1="' + (pt - 8) + '" y2="' + (H - pb) + '" class="c-sapa"/>' +
          '<text x="' + Math.min(Math.max(sx, 40), W - 40) + '" y="' + (pt - 12) + '" text-anchor="middle" class="c-label">Sapa lands</text>';
      }
      var ticks = [[0, M.fmtDayMonth(r.start), 'start']];
      ['2026-12-25', '2027-01-01'].forEach(function (d) { var i = tl.findIndex(function (t) { return t.date === d; }); if (i > 2 && i < n - 3) ticks.push([i + 1, d === '2026-12-25' ? 'Xmas' : '1 Jan', 'middle']); });
      ticks.push([n, M.fmtDayMonth(r.end), 'end']);
      ticks.forEach(function (t) { svg += '<text x="' + x(t[0]) + '" y="' + (H - 8) + '" text-anchor="' + t[2] + '" class="c-tick">' + esc(t[1]) + '</text>'; });
      svg += '<text x="' + (W - pr) + '" y="' + (z - 5) + '" text-anchor="end" class="c-tick">₦0</text>';
      svg += '<line class="c-cursor" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '" visibility="hidden"/></svg><div class="tip" hidden></div>';
      fig.innerHTML = svg;
      var tip = fig.querySelector('.tip'), cursor = fig.querySelector('.c-cursor');
      var show = function (clientX) {
        var rect = fig.getBoundingClientRect();
        var i = Math.round((clientX - rect.left - pl) / ((W - pl - pr) / n));
        i = Math.max(1, Math.min(n, i));
        var d = tl[i - 1], cx = x(i);
        cursor.setAttribute('x1', cx); cursor.setAttribute('x2', cx); cursor.setAttribute('visibility', 'visible');
        var top = d.items.slice().sort(function (p, q) { return q.amount - p.amount; }).slice(0, 2).map(function (it) { return esc(it.label) + ' ' + money(it.amount); }).join('<br>');
        tip.innerHTML = '<b>' + esc(M.fmtDate(d.date)) + '</b><br>Balance ' + esc(money(d.left)) + (d.credit ? '<br>Money in ' + money(d.credit) : '') + (top ? '<br>' + top : '');
        tip.hidden = false;
        tip.style.left = Math.min(Math.max(cx - 80, 0), W - 160) + 'px';
      };
      fig.onpointermove = function (e) { show(e.clientX); };
      fig.onpointerdown = function (e) { show(e.clientX); };
      fig.onpointerleave = function () { tip.hidden = true; cursor.setAttribute('visibility', 'hidden'); };
    };
    draw();
    if (chartObserver) chartObserver.disconnect();
    if (window.ResizeObserver) { chartObserver = new ResizeObserver(function () { draw(); }); chartObserver.observe(fig); }
  }

  // --- save me tab ---
  function targetsFor(r) {
    var t = [['christmas', 'Christmas']];
    if (r.horizon === 'december') { t.push(['nye', 'New Year’s Eve']); return t; }
    t.push(['jan3', state.a.traveller === 'ijgb' ? 'My flight out' : '3 January']);
    if (r.hasJanuary) t.push(['payday', r.payday ? 'Payday, ' + M.fmtDayMonth(r.payday) : '31 January']);
    return t;
  }
  function defaultTarget(r) {
    if (r.horizon === 'december') return r.sapaDate && r.sapaDate <= '2026-12-25' ? 'christmas' : 'nye';
    if (!r.sapaDate) return r.hasJanuary ? 'payday' : 'jan3';
    if (r.sapaDate <= '2026-12-25') return 'christmas';
    if (r.sapaDate <= D.season.dettyEnd) return 'jan3';
    return 'payday';
  }
  function buildPlan() {
    var r = state.result;
    var targets = targetsFor(r).map(function (t) { return t[0]; });
    if (!state.planTarget || targets.indexOf(state.planTarget) === -1) state.planTarget = defaultTarget(r);
    state.plan = M.saveMe(state.a, state.planTarget, OPTS);
    state.planOn = state.plan.steps.map(function () { return true; });
  }
  function targetLabel(t) { var x = targetsFor(state.result).filter(function (y) { return y[0] === t; })[0]; return x ? x[1] : t; }
  function saveHTML() {
    var r = state.result, plan = state.plan;
    var chips = '<div class="chips" role="group" aria-label="Survive until">' + targetsFor(r).map(function (t) {
      return '<button type="button" class="chip" data-action="target" data-t="' + t[0] + '" aria-pressed="' + (state.planTarget === t[0]) + '">Make it to ' + esc(t[1]) + '</button>';
    }).join('') + '</div>';
    if (plan.already) {
      var minLeft = Math.min.apply(null, plan.base.timeline.map(function (d) { return d.left; }));
      return '<h3 class="r-h3">Save me</h3>' + chips + '<p class="plan-out">You already make it to ' + esc(targetLabel(state.planTarget)) + '. Your tightest day still has ' + money(minLeft) + ' in the account.</p>' +
        '<p class="fine">Pick a later date to see what it would take to go further.</p>';
    }
    var picked = M.applyPlan(state.a, plan.steps, state.planOn, OPTS).result;
    var on = state.planOn.filter(Boolean).length;
    var outcome = !picked.sapaDate ? 'No landfall at all. You survive to ' + M.fmtDate(picked.end) + ' with ' + money(picked.left) + ' left.'
      : M.reached(picked, state.planTarget) ? 'You make it to ' + targetLabel(state.planTarget) + '. Sapa now lands ' + M.fmtDate(picked.sapaDate) + '.'
        : 'Sapa now lands ' + M.fmtDate(picked.sapaDate) + ' instead of ' + M.fmtDate(r.sapaDate) + '.';
    var intro = plan.reached
      ? '<p class="plan-intro">' + plan.steps.length + (plan.steps.length === 1 ? ' change gets' : ' changes get') + ' you to ' + esc(targetLabel(state.planTarget)) + '. We picked the ones that save the most for the least fun lost. Tap to switch any off.</p>'
      : '<p class="plan-intro">Small cuts can’t fully save this one. Even with all of these, you’d still need ' + money(plan.after.shortfall || Math.max(0, -Math.min.apply(null, plan.after.timeline.map(function (d) { return d.left; })))) + ' more. Tap to switch any off.</p>';
    return '<h3 class="r-h3">Save me</h3>' + chips + intro +
      '<ul class="plan">' + plan.steps.map(function (st, i) {
        return '<li><button type="button" class="plan-step" data-action="step" data-i="' + i + '" aria-pressed="' + state.planOn[i] + '"><span class="plan-tick" aria-hidden="true"></span><span class="plan-label">' + esc(st.label) + '</span><span class="plan-save">saves ' + money(st.saving) + '</span></button></li>';
      }).join('') + '</ul>' +
      '<p class="plan-out" role="status">' + esc(on ? outcome : 'Switch on at least one change.') + '</p>' +
      '<button class="btn btn-primary btn-block" data-action="apply-plan" type="button"' + (on ? '' : ' disabled') + '>Apply to my forecast</button>';
  }
  function applyPlan() {
    var plan = state.plan; if (!plan) return;
    var res = M.applyPlan(state.a, plan.steps, state.planOn, OPTS);
    if (!state.original) state.original = M.clone(state.a);
    state.a = res.answers; state.result = res.result; state.plan = null; state.tab = 'forecast';
    refreshResults('Plan applied. New forecast is in.');
  }
  function undoPlan() {
    if (!state.original) return;
    state.a = state.original; state.original = null; state.result = M.forecast(state.a, OPTS); state.plan = null;
    refreshResults('Back to your original plan.');
  }

  // --- debit alerts tab ---
  // minutes after midnight, so a day's alerts come out in the order they'd hit your phone
  var ALERT_MIN = { glam: 620, family: 765, beach: 785, gift: 810, daily: 855, boat: 900, owambe: 940, stay: 960, deposit: 965, transport: 1090,
    shows: 1185, jams: 1260, impromptu: 1320, clubs: 1430, mint: 1434, crossover: 1438, latenight: 170 };
  function alertOrder(cat) { return cat === 'latenight' ? 1500 : (ALERT_MIN[cat] || 720); } // 3am runs belong at the end of the night
  function clock(m) { var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + ':' + (mm < 10 ? '0' : '') + mm + ap; }
  var DAILY = { food: 1, vibes: 1 };
  function buildAlerts(r) {
    var list = [], bal = r.wallet, jan = 0, janDays = 0, landed = false;
    r.timeline.forEach(function (d) {
      (d.credits || []).forEach(function (c) { bal += c.amount; list.push({ d: d.date, t: clock(c.refund ? 600 : 540), type: 'Credit', amt: c.amount, label: c.label, bal: bal }); });
      var merged = {};
      d.items.forEach(function (it) {
        if (it.cat === 'januwary') { jan += it.amount; janDays++; return; }
        var daily = DAILY[it.cat] || it.label === 'Ride to eat';
        var key = daily ? 'daily' : it.cat + ':' + it.label;
        var m = merged[key] = merged[key] || { cat: daily ? 'daily' : it.cat, label: daily ? 'Daily living: food, rides and random' : it.label, amt: 0 };
        m.amt += it.amount;
      });
      Object.keys(merged).map(function (k) { return merged[k]; })
        .sort(function (p, q) { return alertOrder(p.cat) - alertOrder(q.cat); })
        .forEach(function (m) {
          bal -= m.amt;
          list.push({ d: d.date, t: clock(ALERT_MIN[m.cat] || 720), type: 'Debit', amt: m.amt, label: m.label, bal: bal, daily: m.cat === 'daily' });
          if (bal < 0 && !landed) { landed = true; list.push({ d: d.date, landfall: true, label: m.label }); }
        });
    });
    if (jan) { bal -= jan; list.push({ d: r.end, t: clock(480), type: 'Debit', amt: jan, label: 'January food and transport (' + janDays + ' days)', bal: bal }); }
    return list;
  }
  function alertsHTML() {
    var r = state.result, list = buildAlerts(r);
    var debits = list.filter(function (x) { return x.type === 'Debit'; });
    var biggest = debits.slice().sort(function (p, q) { return q.amt - p.amt; })[0];
    var shown = state.alertsAll ? list : list.filter(function (x) { return x.landfall || x.type === 'Credit' || (!x.daily && x.amt >= 40000); });
    return '<h3 class="r-h3">Your December in debit alerts</h3>' +
      (biggest ? '<p class="plan-intro">Biggest single alert: ' + money(biggest.amt) + ' for ' + esc(biggest.label) + ', ' + esc(M.fmtDate(biggest.d)) + '. ' + debits.length + ' debit alerts in total.</p>' : '') +
      '<div class="chips alerts-filter" role="group" aria-label="Which alerts"><button type="button" class="chip" data-action="alerts-big" aria-pressed="' + !state.alertsAll + '">The big ones</button>' +
      '<button type="button" class="chip" data-action="alerts-all" aria-pressed="' + state.alertsAll + '">Everything</button></div>' +
      '<ol class="alerts">' + shown.map(function (x) {
        if (x.landfall) return '<li class="alert is-landfall">' + esc(M.fmtDate(x.d)) + ': that ' + esc(x.label.toLowerCase()) + ' just took you below zero. Sapa has landed.</li>';
        return '<li class="alert' + (x.type === 'Credit' ? ' is-credit' : '') + (x.bal < 0 ? ' is-neg' : '') + '"><p class="alert-top"><span>SAPA MFB</span><time>' + esc(M.fmtDayMonth(x.d) + ', ' + x.t) + '</time></p>' +
          '<p><b>' + x.type + ': ' + M.fmtNairaFull(x.amt) + '</b></p><p>Desc: ' + esc(x.label.toUpperCase()) + '</p><p>Avail bal: ' + M.fmtNairaFull(x.bal) + '</p></li>';
      }).join('') + '</ol>' +
      '<p class="fine">SAPA MFB is not a real bank. The overdraft, sadly, is real maths.</p>';
  }

  // --- road map tab: the December you planned, week by week, with what's left after each day ---
  function rangeLabel(from, to) {
    if (from === to) return M.fmtDate(from);
    return from.slice(5, 7) === to.slice(5, 7) ? (+from.slice(8)) + '–' + M.fmtDayMonth(to) : M.fmtDayMonth(from) + '–' + M.fmtDayMonth(to);
  }
  function refAttr(ref) { return esc(JSON.stringify(ref)); }
  function roadmapHTML() {
    var r = state.result, rm = M.roadmap(r), zoneOpen = false;
    var html = '<h3 class="r-h3">Your Detty December road map</h3>' +
      '<p class="plan-intro">' + (rm.plans ? rm.plans + (rm.plans === 1 ? ' plan' : ' plans') + ' on real dates. Tap <b>Swap</b> for something similar or <b>✕</b> to drop it, and watch your sapa date move.'
        : 'Nothing planned yet. An indoor December still costs money: food, rides and family.') + '</p>';
    rm.weeks.forEach(function (w, wi) {
      html += '<section class="rm-week"><h4 class="rm-week-h">' + (wi === 0 ? 'This week, ' : '') + esc(rangeLabel(w.from, w.to)) + '</h4><ol class="rm-days">';
      w.days.forEach(function (d) {
        if (d.zone && !zoneOpen) { zoneOpen = true; html += '<li class="rm-zone-start">Sapa zone from ' + esc(M.fmtDate(r.sapaDate)) + '. From here na indomie.</li>'; }
        html += '<li class="rm-day' + (d.zone ? ' is-zone' : '') + '"><div class="rm-dhead"><span class="rm-date">' + esc(M.fmtDate(d.date)) + '</span>' +
          '<span class="rm-left' + (d.left < 0 ? ' is-neg' : '') + '">' + esc(d.left < 0 ? money(-d.left) + ' short' : money(d.left) + ' left') + '</span></div><ul class="rm-items">' +
          d.credits.map(function (c) { return '<li class="rm-item is-credit"><span class="rm-what">' + esc(c.label) + '</span><span class="rm-cost">+' + esc(money(c.amount)) + '</span></li>'; }).join('') +
          d.entries.map(function (e) {
            return '<li class="rm-item"><span class="rm-what">' + esc(e.label) + '</span><span class="rm-cost">' + (e.amount ? esc(money(e.amount)) : 'Free') + '</span>' +
              '<span class="rm-acts">' + (e.swap ? '<button type="button" class="rm-btn" data-action="rm-swap" data-ref="' + refAttr(e.ref) + '">Swap</button>' : '') +
              '<button type="button" class="rm-btn rm-x" data-action="rm-drop" data-ref="' + refAttr(e.ref) + '" aria-label="Drop ' + esc(e.label) + '">✕</button></span></li>';
          }).join('') + '</ul>' +
          (d.landfall ? '<p class="rm-land">Sapa lands here.</p>' : '') +
          (d.other >= 1000 ? '<p class="rm-other">+ ' + esc(money(d.other)) + ' on rides, food and the rest</p>' : '') + '</li>';
      });
      if (!w.days.length) html += '<li class="rm-quiet">A quiet week. Food, rides and the rest still count.</li>';
      html += '</ol><p class="rm-check' + (w.left < 0 ? ' is-neg' : '') + '">' + (w.left >= 0 ? 'Checkpoint: by ' + esc(M.fmtDate(w.to)) + ' you should still have <b>' + esc(money(w.left)) + '</b>.'
        : 'By ' + esc(M.fmtDate(w.to)) + ' you’re <b>' + esc(money(-w.left)) + '</b> short.') + '</p></section>';
    });
    if (rm.january) html += '<section class="rm-week"><h4 class="rm-week-h">January, till ' + (r.payday ? 'payday' : 'the end of the month') + '</h4>' +
      '<p class="rm-jan">' + rm.january.days + ' days of food and transport: <b>' + esc(money(rm.january.amount)) + '</b>.' + (rm.january.landfall ? ' Sapa lands ' + esc(M.fmtDate(r.sapaDate)) + '.' : '') + '</p>' +
      '<p class="rm-check' + (rm.january.left < 0 ? ' is-neg' : '') + '">' + (rm.january.left >= 0 ? 'You end on <b>' + esc(money(rm.january.left)) + '</b>.' : 'You end <b>' + esc(money(-rm.january.left)) + '</b> short.') + '</p></section>';
    html += '<div class="share-row two rm-share"><button class="btn btn-primary" data-action="rm-share" type="button">Share my road map</button>' +
      '<button class="btn btn-quiet" data-action="rm-save" type="button">Save image</button></div>';
    return html;
  }
  // Drop or swap one plan, re-run the forecast, say what it did
  function roadmapChange(kind, el) {
    var ref, sw = null, next;
    try { ref = JSON.parse(el.getAttribute('data-ref')); } catch (e) { return; }
    var prev = state.result;
    if (kind === 'drop') next = M.roadmapRemove(state.a, ref, prev);
    else {
      sw = M.roadmapSwap(state.a, ref, OPTS, state.swapAvoid, prev);
      if (!sw) { toast('Nothing close enough to swap in. Drop it instead?'); return; }
      state.swapAvoid.push(sw.from); next = sw.answers;
    }
    state.a = next; state.result = M.forecast(next, OPTS); state.plan = null; state.tab = 'roadmap';
    var line = M.reaction({ sapa: prev.sapaDate, damage: prev.damage }, { sapa: state.result.sapaDate, damage: state.result.damage });
    var y = window.scrollY;
    rebuildCard(); renderResults(); window.scrollTo(0, y);
    toast((sw ? 'Swapped for ' + sw.name + '. ' : 'Dropped. ') + line);
    submitStats(); rememberPlan();
  }
  function roadmapText() {
    var r = state.result, n = M.roadmap(r).plans;
    return 'my detty december road map: ' + n + (n === 1 ? ' plan' : ' plans') + (r.sapaDate ? ', and sapa lands ' + M.fmtDate(r.sapaDate).toLowerCase() + ' 😭' : ', and sapa no fit find me') + '. plan yours:';
  }
  function shareRoadmap(waited) {
    if (!state.rmBlob && state.cardReady && waited !== true) { state.cardReady.then(function () { shareRoadmap(true); }); return; }
    if (!state.rmCard) { toast('The road map is still drawing. Try again in a second.'); return; }
    var file = null;
    try { file = state.rmBlob ? new File([state.rmBlob], 'sapa-road-map.png', { type: 'image/png' }) : null; } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], text: roadmapText() + ' ' + groupLink() }).catch(function (e) { if (e && e.name !== 'AbortError') saveRoadmap(true); });
      return;
    }
    saveRoadmap(true);
  }
  function saveRoadmap(waited) {
    if (!state.rmCard && state.cardReady && waited !== true) { state.cardReady.then(function () { saveRoadmap(true); }); return; }
    if (!state.rmCard) { toast('The road map is still drawing. Try again in a second.'); return; }
    keepImage(state.rmCard, state.rmUrl, 'sapa-road-map.png', 'Your Detty December road map');
  }

  // --- group chat tab ---
  function myEntry() { return state.a.name ? M.groupEntry(state.a.name, state.result) : null; }
  function groupEntries() {
    var me = myEntry();
    var others = state.group.filter(function (e) { return !me || e[0].toLowerCase() !== me[0].toLowerCase(); });
    return me ? others.concat([me]) : others;
  }
  function groupHTML() {
    var me = myEntry(), ranked = M.rankGroup(groupEntries());
    var nameAsk = me ? '' : '<div class="amount"><label class="visually-hidden" for="gname">Your name for the leaderboard</label><input class="textfield" id="gname" maxlength="20" placeholder="Your name for the leaderboard"><button class="btn btn-primary" data-action="group-name" type="button">Add me</button></div>';
    var first = ranked.filter(function (e) { return e[1] >= 0; })[0];
    var board = ranked.length ? '<ol class="board big">' + ranked.map(function (e) {
      var d = M.entryDate(e), mine = me && e[0] === me[0];
      return '<li class="' + (mine ? 'is-me' : '') + '"><span class="board-name">' + esc(e[0]) + (mine ? ' (you)' : '') + '</span>' +
        '<span class="board-when">' + (d ? 'broke ' + esc(M.fmtDate(d)) : 'survives') + '</span>' +
        '<span class="board-sub">' + esc(M.PERSONAS[M.PERSONA_IDS[e[2]]].name) + ', ' + money(e[3] * 1000) + ' damage' + (e[4] ? ', ' + e[4] + ' days broke' : '') + '</span></li>';
    }).join('') + '</ol>' : '';
    return '<h3 class="r-h3">Who in the group chat goes broke first?</h3>' +
      '<p class="plan-intro">' + (ranked.length > 1 && first ? esc(first[0]) + ' goes first, on ' + esc(M.fmtDate(M.entryDate(first))) + '.' : 'Send your link to the group chat. Everyone who opens it adds their forecast, and the list ranks who goes broke first. No sign-up, it all lives in the link.') + '</p>' +
      nameAsk + board +
      (me ? '<div class="share-row two"><button class="btn btn-primary" data-action="group-wa" type="button">Send to the group chat</button><button class="btn btn-quiet" data-action="copy" type="button">Copy link</button></div>' : '');
  }
  function encodeGroup(entries) {
    var json = JSON.stringify(entries.slice(-30));
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function readGroup() {
    var m = /[#&]g=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return [];
    try {
      var arr = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
      return Array.isArray(arr) ? arr.slice(0, 30).map(M.cleanEntry).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function groupLink(via) {
    var entries = state.result ? groupEntries() : state.group;
    var base = SITE.split('#')[0];
    if (via) base += (base.indexOf('?') === -1 ? '?' : '&') + 'via=' + via;
    return entries.length ? base + '#g=' + encodeGroup(entries) : base;
  }
  function groupText() {
    var r = state.result;
    return 'who in this chat goes broke first this detty december? ' + (r.sapaDate ? 'i last till ' + M.fmtDate(r.sapaDate).toLowerCase() : 'i apparently survive') + '. add yours:';
  }

  // ---------- sharing ----------
  function shareText(forX) {
    var r = state.result;
    var t = r.sapaDate
      ? 'my detty december forecast says sapa lands ' + M.fmtDate(r.sapaDate).toLowerCase() + (r.daysBroke > 1 ? ' and i’m broke for ' + r.daysBroke + ' days' : '') + '. apparently i’m a “' + r.persona.name + '” and my december is ' + r.verdict.score + '% detty 😭 check yours:'
      : 'my detty december forecast: no sapa landfall, ' + money(r.left) + ' left at the end, ' + r.verdict.score + '% detty. “' + r.persona.name + '” behaviour. check yours:';
    if (forX && CFG.handle) t = t.replace('check yours:', 'check yours (via ' + CFG.handle + '):');
    var c = state.checkin;
    if (c && c.prevSapa && r.sapaDate && c.prevSapa !== r.sapaDate) t = 'sapa don move from ' + M.fmtDayMonth(c.prevSapa).toLowerCase() + ' to ' + M.fmtDayMonth(r.sapaDate).toLowerCase() + (r.sapaDate < c.prevSapa ? ' 😭 ' : ' 🙏 ') + t;
    return t;
  }
  function cardFile() { if (!state.cardBlob) return null; try { return new File([state.cardBlob], 'detty-forecast.png', { type: 'image/png' }); } catch (e) { return null; } }
  function shareImage(waited) {
    if (!state.cardBlob && state.cardReady && waited !== true) { state.cardReady.then(function () { shareImage(true); }); return; }
    var file = cardFile();
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], text: shareText(false) + ' ' + groupLink() }).catch(function (e) { if (e && e.name !== 'AbortError') saveImage(true); });
      return;
    }
    saveImage(true);
  }
  function saveImage(waited) {
    if (!state.cardUrl && state.cardReady && waited !== true) { state.cardReady.then(function () { saveImage(true); }); return; }
    if (!state.cardUrl) { toast('The card is still drawing. Try again in a second.'); return; }
    return keepImage(state.card, state.cardUrl, 'detty-forecast.png', 'Your Detty Forecast card');
  }
  // In Snapchat, Instagram and TikTok's own browsers a download goes nowhere, so the card opens full screen to press and hold.
  function keepImage(canvas, url, filename, title) {
    if (IN_APP && canvas) { showImage(canvas, title); return 'shown'; }
    var el = document.createElement('a');
    el.href = url; el.download = filename;
    document.body.appendChild(el); el.click(); el.remove();
    toast('Image saved. Post it on your status.');
    return true;
  }
  function showImage(canvas, title) {
    var old = document.querySelector('.overlay'); if (old) old.remove();
    var src; try { src = canvas.toDataURL('image/jpeg', 0.9); } catch (e) { src = state.cardUrl; }
    var o = document.createElement('div');
    o.className = 'overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', title);
    o.innerHTML = '<div class="ov-inner"><p class="ov-title">Press and hold the picture, then save it</p>' +
      '<p class="ov-sub">Then post it on your Snapchat story or WhatsApp status.</p><img class="ov-img" src="' + src + '" alt="' + esc(title) + '">' +
      '<button class="btn btn-primary btn-block" data-close type="button">Done</button></div>';
    var close = function () { o.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    o.addEventListener('click', function (e) { if (e.target === o || (e.target.hasAttribute && e.target.hasAttribute('data-close'))) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(o);
    o.querySelector('[data-close]').focus();
  }
  function copyLink(link) {
    var done = function () { toast('Link copied. Send it to the group chat.'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(link).then(done, fallback); else fallback();
    function fallback() {
      var t = document.createElement('textarea'); t.value = link; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast(link); }
      t.remove();
    }
  }

  // ---------- method ----------
  function methodHTML() {
    var P = D.prices, topics = {};
    D.sources.forEach(function (s) { (topics[s.topic] = topics[s.topic] || []).push(s); });
    return '<details class="method"><summary>How we worked this out</summary>' +
      '<p>We lay your plans on the real December calendar: shows and party nights on their actual dates, clubs and beach days on the dates you pick, owambes on Saturdays, boat cruises on Sundays and holidays, street jams around Christmas, black tax on Christmas Eve. Each day’s spending comes off your wallet, money coming in goes on, and the first day the balance goes below zero is your landfall. If the money has to last till payday, January switches to plain survival: food and transport until salary lands.</p>' +
      '<ul>' +
        '<li>Tickets use the published tier prices plus ' + Math.round(P.ticketFees * 100) + '% booking fees. Club tables start at the table’s minimum spend, or your drinks budget if it’s higher, plus about ' + Math.round(P.tableExtras * 100) + '% service and tax, split by however many of you there are. Clubs are ranked by what their tables cost. The parade is a promoter’s estimate of a full night of sparklers, LED boards and bottle girls. Where a club or a party doesn’t publish prices, we say so and use our estimate.</li>' +
        '<li>Mint: a ₦200 bundle is ₦200k of notes and a ₦500 bundle ₦500k, with about ' + Math.round(P.mintPremium * 100) + '% on top to the vendor.</li>' +
        '<li>Shortlets use a normal Lekki Phase 1 night by bedrooms, about ' + Math.round((P.shortlet.december - 1) * 100) + '% more in December and ' + Math.round((P.shortlet.peak - 1) * 100) + '% more from 18 December to 2 January. VI and Ikoyi cost more, Ajah and the mainland less. Caution fees leave your account at check-in and come back ' + P.shortlet.refundAfter + ' days after you check out.</li>' +
        '<li>Food follows where you sleep: at your parents’ the festive pot is free, living alone means a foodstuff shop or Chowdeck at about ₦' + P.food.chowdeckOrder.toLocaleString('en-US') + ' an order with fees.</li>' +
        '<li>Unplanned link-ups and 3am food runs land on quiet days and after nights out. A run to Jay’s Diner or Norma is about ₦' + P.lateRun.toLocaleString('en-US') + '.</li>' +
        '<li>Who you’re rolling with changes the maths: paying for two doubles most things and counts as two shares in any split, a sponsor or a settings invitation covers most outings, and a squad splits the rest.</li>' +
        '<li>Detty or Dirty weighs how much you went out against how long you’re broke.</li>' +
        '<li>Foreign money uses late-November street rates: $1 = ₦' + D.fx.USD.toLocaleString('en-US') + ', £1 = ₦' + D.fx.GBP.toLocaleString('en-US') + ', €1 = ₦' + D.fx.EUR.toLocaleString('en-US') + ', C$1 = ₦' + D.fx.CAD.toLocaleString('en-US') + '. IJGBs pay a ' + Math.round(P.ijgbTax * 100) + '% “vendor heard your accent” premium.</li>' +
        '<li>Save me tries every cut you could make, re-runs the whole forecast for each, and keeps the one that saves the most per unit of fun lost, until you reach your date.</li>' +
        '<li>Everything here is an estimate for fun. Real prices change daily, especially in December.</li>' +
      '</ul><p>Sources, checked 1 December 2026:</p><ul>' +
      Object.keys(topics).map(function (t) {
        return '<li>' + esc(t) + ': ' + topics[t].map(function (s) { return s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' : esc(s.title); }).join('; ') + '</li>';
      }).join('') + '</ul></details>';
  }

  // ---------- stats, the backend and the live ticker ----------
  // Sends the finished plan once per version of it (edits send the new version), at most 10 a visit.
  function submitStats() {
    var a = state.a, r = state.result;
    if (!S.enabled || !a.share || !r || r.retro) return;
    withTalk(r);
    var sig = [Math.round(r.damage), r.sapaDate, r.verdict.id, r.clubTitle, a.handle].join('|');
    if (state.sentSig === sig || (state.sent || 0) >= 10) return;
    state.sentSig = sig; state.sent = (state.sent || 0) + 1;
    var bp = planned(a, 'beach') ? a.beachPlan : {};
    var plan = M.clone(a); delete plan.name; delete plan.handle;
    S.submit({
      traveller: a.traveller, crew: a.crew, currency: a.currency, wallet_ngn: Math.round(r.wallet), money_in_ngn: Math.round(r.moneyIn), damage_ngn: Math.round(r.damage),
      sapa_date: r.sapaDate, days_broke: r.daysBroke, persona: r.personaId, top_threat: r.top,
      horizon: r.horizon === 'flight' ? null : r.horizon, verdict: r.verdict.id, detty_score: r.verdict.score,
      shows: r.counts.shows, events: planned(a, 'shows') ? Object.keys(a.picks).slice(0, 40) : [],
      club_nights: r.counts.clubs, mint_bundles: r.counts.mintBundles, parades: r.counts.parades,
      club_title: r.clubTitle, club_spend_ngn: Math.round(r.clubSpend || 0),
      clubs: planned(a, 'clubs') ? Object.keys(a.clubs).filter(function (id) { return a.clubs[id] && a.clubs[id].n > 0; }).slice(0, 20) : [],
      owambes: r.counts.owambe, owambe_style: r.counts.owambe > 0 ? a.owambeStyle : null,
      beach_days: r.counts.beach, ilashe_trips: bp.ilashe || 0, boat_trips: r.counts.boat, jams: r.counts.jams, shortlet_nights: r.counts.shortletNights,
      impromptu: a.impromptu, late_food: a.lateFood, bored_runs: a.boredRuns,
      partner_gift: (a.crew === 'couple' || a.crew === 'sponsored') && a.partnerGift !== 'nogift' ? a.partnerGift : null,
      stay: a.stay, transport: a.transport, food: a.food, fits: a.fits, glam: a.glam, family: a.family, crossover: a.crossover, friend: a.friend,
      handle: a.handle || null, talk: r.talk && r.talk.line ? r.talk.line.slice(0, 200) : null, plan: plan
    });
  }
  function ago(iso) {
    var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
  }
  function tickerHTML(t, n) {
    if (!t || !t.recent || !t.recent.length) return '';
    var rows = t.recent.slice(0, n).map(function (row) {
      return '<li><p>' + esc(M.tickerLine(row)) + '</p><span class="feed-ago">' + esc(ago(row.at)) + '</span></li>';
    });
    var top = t.top_today && t.top_today.damage_ngn > 0 ? '<p class="feed-top"><span class="talk-tag">Biggest plan today<span class="visually-hidden">: </span></span>' + esc(M.tickerLine(t.top_today)) + '</p>' : '';
    return '<h2 class="feed-h">Live from Lagos</h2>' + top + '<ul class="feed-list">' + rows.join('') + '</ul>' +
      '<p class="fine">' + Number(t.total || 0).toLocaleString('en-US') + ' plans so far. Handles show only when people add them.</p>';
  }
  function loadTicker(boxId, n) {
    if (!S.enabled) return;
    S.fetchTicker().then(function (t) {
      var box = document.getElementById(boxId), html = tickerHTML(t, n);
      if (!box || !html) return;
      box.innerHTML = html; box.hidden = false;
    });
  }
  function loadStats() {
    var box = document.getElementById('stats');
    setTimeout(function () {
      var crew = D.crews[state.a.crew] || D.crews.solo;
      S.fetchStats(state.result.damage, state.a.crew).then(function (s) {
        if (!box) return;
        if (!s || !s.total) { box.remove(); return; }
        var persona = hasPersona(s.top_persona) ? M.PERSONAS[s.top_persona].name : '-';
        var show = s.top_show && Object.prototype.hasOwnProperty.call(M.EVENTS, s.top_show) ? M.EVENTS[s.top_show].short : '-';
        var crewLine = Number(s.crew_total) >= 5 ? '<p class="stats-crew">Among ' + Number(s.crew_total).toLocaleString('en-US') + ' ' + esc(crew.plural) +
          ', the typical damage is <b>' + money(s.crew_median_damage || 0) + '</b> and ' + Math.round(s.crew_percentile || 0) + '% spend less than you.</p>' : '';
        box.innerHTML = '<h2 class="r-h">You vs Lagos</h2>' +
          '<p class="stats-lead"><b>' + Math.round(s.percentile || 0) + '%</b>of ' + Number(s.total).toLocaleString('en-US') + ' forecasts are spending less than you.</p>' + crewLine +
          '<dl class="stats-grid">' +
            '<div><dt>Typical damage</dt><dd>' + money(s.median_damage || 0) + '</dd></div>' +
            '<div><dt>Broke before Christmas</dt><dd>' + Math.round(s.pct_before_xmas || 0) + '%</dd></div>' +
            '<div><dt>Most common type</dt><dd>' + esc(persona) + '</dd></div>' +
            '<div><dt>Most popular show</dt><dd>' + esc(show) + '</dd></div>' +
          '</dl>';
      });
    }, 1200);
  }

  // ---------- boot ----------
  history.replaceState(null, '');
  S.event('open'); S.startPings();
  if (SQ) {
    SQ.init({ toast: toast, openLink: openLink, today: TODAY, site: SITE, handle: function () { return state.a.handle || ''; },
      myShows: function () { return planned(state.a, 'shows') ? Object.keys(state.a.picks || {}) : []; },
      onClose: function () { // the "You're in" tags on the results page catch up
        var sec = app.querySelector('.gw-shows');
        if (sec && state.result) sec.outerHTML = SQ.section(Object.keys(state.a.picks || {}));
      } });
    SQ.loadCounts();
  }
  renderHome();
})();
