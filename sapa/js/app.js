/*
 * Sapa Forecast: the planner, the live forecast bar, the results dashboard and sharing.
 */
(function () {
  'use strict';
  var D = window.SAPA_DATA, M = window.SapaModel, ART = window.SapaArt, S = window.SapaStats;
  var CFG = window.SAPA_CONFIG || {};
  var app = document.getElementById('main');

  var params = new URLSearchParams(location.search);
  var TODAY = /^\d{4}-\d{2}-\d{2}$/.test(params.get('today') || '') ? params.get('today') : M.todayLagos();
  var NOW = TODAY > D.season.dettyEnd ? D.season.start : TODAY; // after the season it becomes a look back
  var SITE = CFG.siteUrl || (location.origin + location.pathname);
  var OPTS = { today: NOW };

  var state = {
    a: fresh(), index: 0, result: null, card: null, cardBlob: null, cardUrl: null,
    live: null, group: readGroup(), tab: 'forecast', filter: 'all',
    plan: null, planTarget: null, planOn: [], original: null, alertsAll: false
  };

  function fresh() {
    return { traveller: null, currency: 'NGN', arrival: null, crew: null, wallet: null, walletPick: null,
      inflowWhen: null, inflowAmount: null, inflowPick: null, payday: null, picks: {}, noShows: false,
      clubNights: null, clubStyle: null, owambes: null, owambeStyle: null, fits: null, glam: null,
      stay: null, transport: null, food: null, beach: null, family: null, partnerGift: null, crossover: null, friend: null,
      name: '', share: true };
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
  function moneyOptions(cur, kind) {
    if (cur === 'NGN') {
      if (kind === 'in') return [100000, 250000, 500000, 1000000, 2000000].map(function (v) { return { v: v, label: money(v) }; });
      return [
        { v: 100000, label: 'Under ₦150k' }, { v: 275000, label: '₦150k to ₦400k' }, { v: 700000, label: '₦400k to ₦1m' },
        { v: 1700000, label: '₦1m to ₦2.5m' }, { v: 4000000, label: '₦2.5m to ₦6m' }, { v: 8000000, label: '₦6m and above', sub: 'Oga, well done.' }];
    }
    var s = D.currencySymbol[cur];
    if (kind === 'in') return [200, 500, 1000, 2000].map(function (v) { return { v: v, label: s + v.toLocaleString('en-US') }; });
    return [[200, 'Under ' + s + '300'], [550, s + '300 to ' + s + '800'], [1400, s + '800 to ' + s + '2,000'], [3500, s + '2,000 to ' + s + '5,000'], [7000, s + '5,000 and above']]
      .map(function (b) { return { v: b[0], label: b[1], sub: 'Around ' + money(M.toNaira(b[0], cur)) + ' at street rate' }; });
  }

  // ---------- the planner ----------
  var STEPS = [
    { id: 'who', auto: true, title: 'Who you be this December?', quip: 'Be honest. The forecast can tell.',
      groups: function () { return [{ key: 'traveller', options: [
        { v: 'local', label: 'Lagos resident', sub: 'I live here. Third Mainland Bridge knows my name.' },
        { v: 'ijgb', label: 'IJGB, just landing', sub: 'I Just Got Back, with foreign currency.' },
        { v: 'visitor', label: 'Coming in from another state', sub: 'Abuja, PH, Ibadan. Lagos is calling.' },
        { v: 'fake', label: 'Local, but spending like an IJGB', sub: 'No passport, all the audacity.' }] }]; } },

    { id: 'landing', when: travelling,
      title: function (a) { return a.traveller === 'ijgb' ? 'Which money is carrying you, and when do you land?' : 'When do you land in Lagos?'; },
      quip: function (a) { return a.traveller === 'ijgb' ? 'We convert at street rates, not the official one.' : 'Your forecast starts the day you arrive.'; },
      groups: function (a) {
        var g = [];
        if (a.traveller === 'ijgb') g.push({ key: 'currency', legend: 'Currency', compact: true, options: [
          { v: 'GBP', label: '£ Pounds' }, { v: 'USD', label: '$ Dollars' }, { v: 'EUR', label: '€ Euros' }, { v: 'CAD', label: 'C$ Canadian' }, { v: 'NGN', label: '₦ Naira' }] });
        g.push({ key: 'arrival', legend: 'Landing', compact: true, options: landingOptions() });
        return g;
      } },

    { id: 'crew', auto: true, title: 'Who’s rolling with you this December?', quip: 'This changes the maths. Literally.',
      groups: function () { return [{ key: 'crew', options: [
        { v: 'solo', label: 'Just me', sub: 'Single and outside. I pay for myself.' },
        { v: 'couple', label: 'Me and my babe', sub: 'I’m paying for two. Tickets, food, everything.' },
        { v: 'sponsored', label: 'My partner is sponsoring', sub: 'They cover the outings. I handle the glam.' },
        { v: 'independent', label: 'Independent babe', sub: 'My money, my plans. A FOLA concert is the whole agenda.' },
        { v: 'settings', label: 'Settings babe', sub: 'I honour every invitation. Free food, free drinks, a setting for the gram.' },
        { v: 'squad', label: 'The squad', sub: 'We split tables, shortlets and Bolt four ways.' }] }]; } },

    { id: 'wallet', auto: true, amount: 'wallet', title: 'How much is in the December wallet right now?',
      quip: function (a) { return a.traveller === 'ijgb' ? 'Everything you’re bringing to spend, after your flight.' : 'Money you have now, after rent and bills. Salary still coming goes on the next screen.'; },
      groups: function (a) { return [{ key: 'walletPick', options: moneyOptions(a.currency, 'wallet') }]; } },

    { id: 'incoming', when: function (a) { return a.traveller !== 'ijgb'; }, title: 'Any money still coming?',
      quip: 'December salary, a bonus, “help” from abroad. And when does January salary land?',
      groups: function (a) {
        var whenOpts = [{ v: 'none', label: 'Nothing else is coming' }].concat(
          [['2026-12-18', 'Before the big weekend'], ['2026-12-24', 'Christmas Eve'], ['2026-12-31', 'End of the month']]
            .filter(function (x) { return x[0] >= NOW; }).map(function (x) { return { v: x[0], label: x[1], sub: M.fmtDate(x[0]) }; }));
        var g = [{ key: 'inflowWhen', legend: 'Money still coming in December', options: whenOpts }];
        if (a.inflowWhen && a.inflowWhen !== 'none') g.push({ key: 'inflowPick', legend: 'How much?', compact: true, options: moneyOptions(a.currency, 'in'), amount: 'inflowAmount' });
        g.push({ key: 'payday', legend: 'January salary', options: [
          { v: '2027-01-22', label: 'Fri 22 Jan' }, { v: '2027-01-25', label: 'Mon 25 Jan' },
          { v: '2027-01-29', label: 'Fri 29 Jan', sub: 'Last working day.' },
          { v: 'none', label: 'No salary', sub: 'Student, hustler or between jobs.' }] });
        return g;
      },
      complete: function (a) { return !!a.inflowWhen && !!a.payday && (a.inflowWhen === 'none' || a.inflowAmount > 0); } },

    { id: 'shows', custom: 'shows', title: 'Build your show list',
      quip: 'Real December 2026 shows, real ticket tiers. Pick a show, then pick your ticket.',
      complete: function (a) { return a.noShows || Object.keys(a.picks).length > 0; } },

    { id: 'nights', auto: true, title: 'Club situation?',
      quip: function (a) { return a.crew === 'settings' ? 'You don’t pay for tables. You get invited to them.' : a.crew === 'sponsored' ? 'Your partner handles the tables. We just need to know how often.' : 'Tables at the big clubs start around ₦150k. Bottles go up to about ₦1m.'; },
      groups: function (a) {
        var g = [{ key: 'clubNights', options: [
          { v: 0, label: 'I don’t club' }, { v: 4, label: 'Only the big nights', sub: 'About four.' },
          { v: 8, label: 'Every weekend', sub: 'About eight nights.' }, { v: 15, label: 'Every night. I’m a vampire.', sub: 'Fifteen nights, minimum.' }] }];
        if (a.clubNights > 0 && a.crew !== 'settings' && a.crew !== 'sponsored') g.push({ key: 'clubStyle', legend: 'And when you get there?', options: [
          { v: 'dance', label: 'I dance and buy my own drinks', sub: 'About ₦50k a night.' },
          { v: 'split', label: 'We split a table', sub: a.crew === 'squad' ? 'Split four ways.' : 'About ₦150k a night, your share.' },
          { v: 'bottle', label: 'Bottle, sparklers, my name on the screen', sub: a.crew === 'squad' ? 'Split four ways. Still loud.' : 'About ₦600k a night.' }] });
        return g;
      } },

    { id: 'owambe', auto: true, title: 'Owambes and weddings?', quip: 'The aso-ebi WhatsApp groups are already active.',
      groups: function (a) {
        var g = [{ key: 'owambes', options: [{ v: 0, label: 'None this December' }, { v: 2, label: 'One or two' }, { v: 4, label: 'Three to five' }, { v: 7, label: 'Every Saturday is booked' }] }];
        if (a.owambes > 0) g.push({ key: 'owambeStyle', legend: 'What are you wearing?', options: [
          { v: 'mine', label: 'Something I already own', sub: 'Plus a gift. About ₦20k each.' },
          { v: 'asoebi', label: 'Buying the aso-ebi', sub: 'Fabric, tailor, gift. About ₦170k each.' },
          { v: 'glam', label: 'Aso-ebi, gele, makeup, the works', sub: 'About ₦350k each.' }] });
        return g;
      } },

    { id: 'drip', title: 'Drip and glam', quip: 'The outfit is half the outing.',
      groups: function () { return [
        { key: 'fits', legend: 'Fits', options: [
          { v: 'repeat', label: 'Repeating outfits', sub: 'Nobody is counting.' },
          { v: 'big', label: 'New fits for the big nights', sub: 'About four outfits, around ₦45k each.' },
          { v: 'every', label: 'A new fit every single outing', sub: 'Up to twelve outfits.' }] },
        { key: 'glam', legend: 'Grooming', options: [
          { v: 'none', label: 'Wash and go' },
          { v: 'fresh', label: 'Barber or a light beat', sub: 'About ₦8k each outing.' },
          { v: 'full', label: 'Hair, nails, lashes, full beat', sub: 'About ₦20k per outing, plus hair and nails for the season.' }] }]; } },

    { id: 'base', title: 'Where are you sleeping, and how are you moving?', quip: 'December shortlet prices and December Bolt prices. Pick your poison.',
      groups: function (a) {
        var t = travelling(a);
        return [
          { key: 'stay', legend: 'Sleeping', options: t ? [
            { v: 'family', label: 'Family house', sub: 'Free. Mummy will still find work for you.' },
            { v: 'home', label: 'My own place in Lagos' },
            { v: 'shortlet_split', label: 'Shortlet, splitting with the guys', sub: 'About ₦60k a night each.' },
            { v: 'shortlet', label: 'Lekki or VI shortlet, solo', sub: 'About ₦170k a night in December.' },
            { v: 'hotel', label: 'Hotel', sub: 'About ₦230k a night.' }] : [
            { v: 'home', label: 'My own place' }, { v: 'family', label: 'Family house', sub: 'Free, plus unlimited errands.' },
            { v: 'shortlet', label: 'Shortlet for the big weekends', sub: 'Five nights at about ₦170k each.' },
            { v: 'hotel', label: 'Hotel for the big weekends', sub: 'Five nights at about ₦230k each.' }] },
          { key: 'transport', legend: 'Getting around', options: [
            { v: 'bolt', label: 'Bolt everywhere', sub: 'About ₦18k a night out with December surge. Uber left in September.' },
            { v: 'car', label: 'My own car', sub: 'Petrol is about ₦1,400 a litre.' },
            { v: 'danfo', label: 'Danfo, BRT and keke', sub: 'Built different.' },
            { v: 'driver', label: 'I have a driver', sub: 'Okay, Chairman.' }] }];
      } },

    { id: 'food', title: 'Food and beach days', quip: 'Some restaurants add 17.5% in tax and service charge. Boxing Day at the beach is basically law.',
      groups: function () { return [
        { key: 'food', legend: 'Food', options: [
          { v: 'home', label: 'Mama’s pot', sub: 'Home food, all day.' },
          { v: 'mix', label: 'Home food, plus suya and small chops' },
          { v: 'restaurants', label: 'Brunches and restaurants', sub: 'Every other day, at least.' },
          { v: 'gram', label: 'A new spot every day for the gram' }] },
        { key: 'beach', legend: 'Beach and day parties', compact: true, options: [
          { v: 0, label: 'No beach' }, { v: 2, label: 'Once or twice' }, { v: 4, label: 'Three or four' }, { v: 7, label: 'Every Sunday and holiday' }] }]; } },

    { id: 'family', title: 'Family, gifts and crossover night',
      quip: function (a) { return a.traveller === 'ijgb' ? 'They know you came from abroad. Prices adjust.' : 'Black tax is the real headliner of December.'; },
      groups: function (a) {
        var g = [{ key: 'family', legend: 'How many people will ask, “what did you bring for me?”', options: [
          { v: 'none', label: 'Nobody knows I’m in town' }, { v: 'parents', label: 'Just my parents' },
          { v: 'siblings', label: 'Parents, siblings and that one aunty' }, { v: 'village', label: 'The whole extended family WhatsApp group' }] }];
        if (a.crew === 'couple' || a.crew === 'sponsored') g.push({ key: 'partnerGift', legend: 'Christmas gift for your babe', options: [
          { v: 'vibes', label: 'A card and good vibes' }, { v: 'perfume', label: 'Perfume and flowers', sub: 'About ₦120k.' },
          { v: 'staycation', label: 'A staycation for two', sub: 'About ₦400k.' },
          { v: 'iphone', label: 'The iPhone 17 Pro Max they keep hinting at', sub: 'From ₦2.6m in Nigeria.' }] });
        g.push({ key: 'crossover', legend: 'Crossover night, Thursday 31 December', options: [
          { v: 'service', label: 'Crossover service' }, { v: 'party', label: 'Party till 2027', sub: 'About ₦150k, tickets and drinks.' },
          { v: 'beach', label: 'Beach countdown and fireworks' }, { v: 'sleep', label: 'Sleeping. 2027 can meet me in bed.' }] });
        return g;
      } },

    { id: 'friend', auto: true, title: 'Your guy “forgot” his wallet at the club. You:', quip: 'This one question says a lot about your December.',
      groups: function () { return [{ key: 'friend', options: [
        { v: 'pay', label: 'Pay. Na my guy.' }, { v: 'split', label: 'Split it with the others' },
        { v: 'forgot', label: 'I also “forgot” mine' }, { v: 'leave', label: 'Leave him for the bouncer' }] }]; } },

    { id: 'name', custom: 'name', title: 'Last one. What name goes on your forecast?',
      quip: function () { return state.group.length ? 'It goes on your card and on your group chat’s leaderboard.' : 'Optional. It goes on your card and nowhere else.'; } }
  ];

  function visibleSteps(a) { return STEPS.filter(function (s) { return !s.when || s.when(a); }); }
  function stepGroups(s, a) { return s.groups ? s.groups(a) : []; }
  function isComplete(s, a) {
    if (s.complete) return s.complete(a);
    if (s.custom) return true;
    if (s.amount === 'wallet') return a.wallet != null && a.wallet >= 0;
    return stepGroups(s, a).every(function (g) { return a[g.key] != null; });
  }

  // ---------- the live forecast ----------
  function partial(a) {
    return Object.assign({}, a, {
      crew: a.crew || 'solo', currency: a.currency || 'NGN', stay: a.stay || 'home', clubNights: a.clubNights || 0, clubStyle: a.clubStyle || 'dance',
      owambes: a.owambes || 0, owambeStyle: a.owambeStyle || 'mine', fits: a.fits || 'repeat', glam: a.glam || 'none', transport: a.transport || 'danfo',
      food: a.food || 'home', beach: a.beach || 0, family: a.family || 'none', crossover: a.crossover || 'sleep', friend: a.friend || 'leave',
      payday: a.payday || 'none', inflowWhen: a.inflowWhen || 'none'
    });
  }
  function liveResult(a) { return a.wallet == null ? null : M.forecast(partial(a), OPTS); }

  function liveBar(a) {
    var r = liveResult(a);
    if (!r) return '<div class="live"><span class="live-icon">' + ART.iconSVG('flush', 'Flush') + '</span><div class="live-text"><b>Your forecast starts here</b><span>Add your wallet and watch the sky change with every choice.</span></div></div>';
    var delta = '';
    var prev = state.live;
    if (prev && (prev.sapa !== r.sapaDate || prev.damage !== r.damage)) {
      var d = r.damage - prev.damage, bits = [];
      if (Math.abs(d) >= 1000) bits.push((d > 0 ? '+' : '−') + money(Math.abs(d)).replace('−', ''));
      if (prev.sapa && r.sapaDate && prev.sapa !== r.sapaDate) {
        var n = M.daysBetween(prev.sapa, r.sapaDate);
        bits.push('sapa moved ' + Math.abs(n) + (Math.abs(n) === 1 ? ' day ' : ' days ') + (n < 0 ? 'earlier' : 'later'));
      } else if (!prev.sapa && r.sapaDate) bits.push('sapa just made landfall');
      else if (prev.sapa && !r.sapaDate) bits.push('sapa cleared');
      delta = bits.join(', ');
    }
    state.live = { sapa: r.sapaDate, damage: r.damage };
    var head = r.sapaDate ? 'Sapa lands ' + M.fmtDate(r.sapaDate) : 'No landfall till ' + M.fmtDate(r.end);
    var sky = M.skyFor(r);
    return '<div class="live"><span class="live-icon">' + ART.iconSVG(sky, M.WEATHER[sky].label) + '</span>' +
      '<div class="live-text"><b>' + esc(head) + '</b><span>' + money(r.damage) + ' planned from ' + money(r.moneyIn) + '</span></div>' +
      (delta ? '<span class="live-delta" role="status">' + esc(delta) + '</span>' : '') + '</div>';
  }

  // ---------- rendering basics ----------
  function render(html, sky) {
    if (sky) setSky(sky);
    app.innerHTML = html;
    var focus = app.querySelector('[data-focus]');
    if (focus) focus.focus({ preventScroll: true });
  }
  function masthead(right) { return '<header class="mast"><a class="wordmark" href="./" data-action="home">Sapa Forecast</a>' + (right || '') + '</header>'; }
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
  function amountField(field, a) {
    var typed = field === 'wallet' ? (a.walletPick == null && a.wallet != null ? a.wallet : '') : (a.inflowPick == null && a.inflowAmount ? a.inflowAmount : '');
    return '<div class="amount"><input inputmode="numeric" autocomplete="off" data-field="' + field + '" placeholder="Or type the exact amount in ' + esc(D.currencySymbol[a.currency || 'NGN']) + '" value="' + esc(typed) + '" aria-label="Exact amount in ' + esc(a.currency || 'NGN') + '"></div>';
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
    var items = tickerItems();
    render(masthead('') +
      '<section class="hero">' +
        '<h1 class="display hero-title">When will December finish your money?</h1>' + groupBox() +
        '<p class="lede">Plan your Detty December with real Lagos prices: every show and its ticket tiers, clubs, owambes, shortlets, Bolt and black tax. Watch your sapa date move with every choice.</p>' +
        '<div class="hero-cta"><button class="btn btn-primary" data-action="start" type="button">' + (state.group.length ? 'Add my forecast' : 'Plan my December') + '</button>' +
        '<p class="fine">About two minutes. You get a forecast, a save-me plan and a card for your status.</p></div>' +
        '<div class="demo">' + demoStrip() + '<p class="demo-caption">What “yes to everything” looks like on a ₦1m wallet.</p></div>' +
      '</section>' +
      (items ? '<aside class="ticker" aria-label="Ticket prices this December"><div class="ticker-inner"><span class="ticker-label">Price watch</span>' +
        '<div class="ticker-track"><ul class="ticker-list">' + items + '</ul><ul class="ticker-list" aria-hidden="true">' + items + '</ul></div></div></aside>' : '') +
      footer(), 'flush');
  }

  // ---------- the show list ----------
  var FILTERS = [['all', 'All'], ['headliner', 'Big headliners'], ['intl', 'International'], ['alte', 'Alté & live'], ['street', 'Street'], ['budget', 'Under ₦40k']];
  function matchesFilter(e, f) {
    if (f === 'all') return true;
    if (f === 'budget') return e.tiers[0][1] <= 40000;
    return e.tags.indexOf(f) !== -1;
  }
  function showsUI(a) {
    var from = startDate(a);
    var crew = D.crews[a.crew] || D.crews.solo;
    var html = '<div class="filters" role="group" aria-label="Filter shows">' + FILTERS.map(function (f) {
      return '<button type="button" class="chip" data-action="filter" data-f="' + f[0] + '" aria-pressed="' + (state.filter === f[0]) + '">' + esc(f[1]) + '</button>';
    }).join('') + '</div>';
    html += '<button type="button" class="opt none-opt" data-action="noshows" aria-pressed="' + a.noShows + '"><span class="opt-label">No shows for me</span><span class="opt-sub">I’ll watch everything on Instagram Live.</span></button>';
    var groups = {};
    D.events.forEach(function (e) {
      var open = e.dates.filter(function (d) { return d >= from && d <= D.season.dettyEnd; });
      var on = !!a.picks[e.id];
      if (!on && !matchesFilter(e, state.filter)) return;
      var key = open.length ? open[0] : 'past';
      (groups[key] = groups[key] || []).push({ e: e, open: open.length > 0, on: on });
    });
    var keys = Object.keys(groups).sort();
    if (!keys.length) html += '<p class="fine">Nothing in this filter. Try another.</p>';
    keys.forEach(function (day) {
      html += '<h3 class="events-day">' + esc(day === 'past' ? (travelling(a) ? 'Before you land' : 'Already happened') : M.fmtDate(day)) + '</h3><div class="shows">';
      groups[day].forEach(function (x) { html += showCard(x.e, x.open, a, crew); });
      html += '</div>';
    });
    return html;
  }
  function showCard(e, open, a, crew) {
    var p = a.picks[e.id];
    var meta = e.venue + (e.dates.length > 1 ? '. Runs ' + M.fmtShort(e.dates[0]) + ' to ' + M.fmtDate(e.dates[e.dates.length - 1]) + '.' : '');
    var html = '<div class="show' + (p ? ' is-on' : '') + '">' +
      '<button type="button" class="show-head" data-action="show" data-id="' + e.id + '" aria-pressed="' + !!p + '"' + (open ? '' : ' disabled') + '>' +
        '<span class="show-row"><span class="show-name">' + esc(e.name) + '</span><span class="show-price">' + (e.tiers.length > 1 ? 'from ' : '') + money(e.tiers[0][1]) + '</span></span>' +
        '<span class="show-meta">' + esc(meta) + '</span></button>';
    if (p) {
      html += '<div class="show-opts"><div class="chips" role="group" aria-label="Ticket for ' + esc(e.short) + '">' + e.tiers.map(function (t, i) {
        return '<button type="button" class="chip" data-action="tier" data-id="' + e.id + '" data-tier="' + i + '" aria-pressed="' + ((p.tier || 0) === i) + '">' + esc(t[0]) + ' <b>' + money(t[1]) + '</b></button>';
      }).join('') + '</div><div class="chips">' +
        '<button type="button" class="chip" data-action="qty" data-id="' + e.id + '" aria-pressed="' + (p.qty === 2) + '">+1, paying for two</button>' +
        '<button type="button" class="chip" data-action="free" data-id="' + e.id + '" aria-pressed="' + !!p.free + '">' + (a.crew === 'settings' ? 'I’m invited' : 'Someone else is paying') + '</button>' +
        '</div></div>';
    }
    return html + '</div>';
  }
  function ticketsTotal(a) {
    var n = 0, sum = 0;
    Object.keys(a.picks).forEach(function (id) {
      var e = M.EVENTS[id], p = a.picks[id]; if (!e) return;
      n++; if (!p.free) sum += e.tiers[p.tier || 0][1] * (p.qty === 2 ? 2 : 1);
    });
    return { n: n, sum: sum };
  }

  // ---------- a planner step ----------
  function renderStep(index) {
    var a = state.a;
    var steps = visibleSteps(a);
    var s = STEPS[index];
    if (!s || (s.when && !s.when(a))) { renderHome(); return; }
    state.index = index;
    var pos = steps.indexOf(s), body = '';

    stepGroups(s, a).forEach(function (g, gi) {
      var legend = g.legend ? '<legend class="q-legend">' + esc(g.legend) + '</legend>' : (gi === 0 ? '<legend class="visually-hidden">' + esc(val(s.title, a)) + '</legend>' : '');
      body += '<fieldset class="q-group">' + legend + '<div class="opts' + (g.compact ? ' compact' : '') + '">' +
        g.options.map(function (o) { return optionButton(g, o, a); }).join('') + '</div>' + (g.amount ? amountField(g.amount, a) : '') + '</fieldset>';
    });
    if (s.amount === 'wallet') body += amountField('wallet', a);
    if (s.custom === 'shows') body += showsUI(a);
    if (s.custom === 'name') {
      body += '<div class="q-group"><label class="visually-hidden" for="name">Your name</label>' +
        '<input class="textfield" id="name" maxlength="20" autocomplete="given-name" placeholder="e.g. Tolu" value="' + esc(a.name) + '">' +
        (S.enabled ? '<label class="check"><input type="checkbox" id="share" ' + (a.share ? 'checked' : '') + '><span>Add my answers to the anonymous Lagos-wide stats. Your name is never sent.</span></label>' : '') + '</div>';
    }

    var complete = isComplete(s, a), foot = '';
    if (s.custom === 'name') foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="finish" type="button">Show my forecast</button></div>';
    else if (s.custom === 'shows') {
      var t = ticketsTotal(a);
      foot = '<div class="q-foot"><p class="q-tally">' + (t.n ? t.n + (t.n === 1 ? ' show, ' : ' shows, ') + money(t.sum) + ' in tickets' : a.noShows ? 'No shows. Saving money, respect.' : 'Pick at least one show, or none.') + '</p>' +
        '<button class="btn btn-primary btn-block" data-action="next" type="button"' + (complete ? '' : ' disabled') + '>Next</button></div>';
    } else if (s.amount === 'wallet') foot = '<div class="q-foot"' + (a.walletPick == null && a.wallet != null ? '' : ' hidden') + '><button class="btn btn-primary btn-block" data-action="next" type="button">Next</button></div>';
    else if (!s.auto) foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="next" type="button"' + (complete ? '' : ' disabled') + '>Next</button></div>';

    var bar = steps.map(function (x, i) { return '<span class="' + (i < pos ? 'done' : i === pos ? 'now' : '') + '"></span>'; }).join('');
    render(
      '<div class="top">' + masthead('<button class="mast-link" data-action="back" type="button">Back</button>') +
      '<div class="q-progress" aria-hidden="true">' + bar + '</div>' + liveBar(a) + '</div>' +
      '<section class="q" data-step="' + s.id + '">' +
        '<p class="q-count">' + (pos + 1) + ' of ' + steps.length + '</p>' +
        '<h2 class="q-title" tabindex="-1" data-focus>' + esc(val(s.title, a)) + '</h2>' +
        (s.quip ? '<p class="q-quip">' + esc(val(s.quip, a)) + '</p>' : '') + body + foot +
      '</section>',
      a.wallet == null ? 'flush' : M.skyFor(liveResult(a))
    );
  }

  function refreshStep() { var y = window.scrollY; renderStep(state.index); window.scrollTo(0, y); }

  // ---------- navigation (the phone's back button works too) ----------
  function go(index) { history.pushState({ sapa: 'q', i: index }, ''); renderStep(index); window.scrollTo(0, 0); }
  function nextIndex(from) {
    for (var i = from + 1; i < STEPS.length; i++) if (!STEPS[i].when || STEPS[i].when(state.a)) return i;
    return -1;
  }
  function advance() { var n = nextIndex(state.index); if (n === -1) finish(); else go(n); }
  window.addEventListener('popstate', function (e) {
    var st = e.state;
    if (st && st.sapa === 'q') { renderStep(st.i); window.scrollTo(0, 0); }
    else if (st && st.sapa === 'r' && state.result) renderResults();
    else renderHome();
  });

  // ---------- events ----------
  var autoTimer;
  app.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-action'), a = state.a, id = el.getAttribute('data-id');

    switch (act) {
      case 'home': ev.preventDefault(); history.pushState(null, '', location.pathname + location.search + location.hash); renderHome(); return;
      case 'start': state.a = fresh(); state.live = null; state.original = null; state.plan = null; go(0); return;
      case 'back': history.back(); return;
      case 'next': advance(); return;
      case 'finish': readNameStep(); finish(); return;
      case 'retake': state.a = fresh(); state.live = null; state.result = null; state.original = null; state.plan = null; go(0); return;
      case 'share': shareImage(); return;
      case 'save': saveImage(); return;
      case 'whatsapp': openLink('https://wa.me/?text=' + encodeURIComponent(shareText(false) + ' ' + groupLink())); return;
      case 'x': openLink('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText(true)) + '&url=' + encodeURIComponent(groupLink())); return;
      case 'copy': copyLink(groupLink()); return;
      case 'group-wa': openLink('https://wa.me/?text=' + encodeURIComponent(groupText() + ' ' + groupLink())); return;
      case 'tab': state.tab = el.getAttribute('data-tab'); renderTab(); return;
      case 'target': state.planTarget = el.getAttribute('data-t'); buildPlan(); renderTab(); return;
      case 'step': var i = +el.getAttribute('data-i'); state.planOn[i] = !state.planOn[i]; renderTab(); return;
      case 'apply-plan': applyPlan(); return;
      case 'undo-plan': undoPlan(); return;
      case 'alerts-all': state.alertsAll = true; renderTab(); return;
      case 'alerts-big': state.alertsAll = false; renderTab(); return;
      case 'group-name': var inp = document.getElementById('gname'); if (inp && inp.value.trim()) { a.name = inp.value.replace(/\s+/g, ' ').trim().slice(0, 20); rebuildCard(); renderResults(); } return;
      case 'filter': state.filter = el.getAttribute('data-f'); refreshStep(); return;
      case 'noshows': a.noShows = !a.noShows; if (a.noShows) a.picks = {}; refreshStep(); return;
      case 'show':
        if (a.picks[id]) delete a.picks[id];
        else { var crew = D.crews[a.crew] || D.crews.solo; a.picks[id] = { tier: 0, qty: crew.plusOne ? 2 : 1, free: !!crew.invited }; a.noShows = false; }
        refreshStep(); return;
      case 'tier': if (a.picks[id]) a.picks[id].tier = +el.getAttribute('data-tier'); refreshStep(); return;
      case 'qty': if (a.picks[id]) a.picks[id].qty = a.picks[id].qty === 2 ? 1 : 2; refreshStep(); return;
      case 'free': if (a.picks[id]) a.picks[id].free = !a.picks[id].free; refreshStep(); return;
      case 'pick': pick(el); return;
    }
  });

  function pick(el) {
    var a = state.a, key = el.getAttribute('data-key'), v = JSON.parse(el.getAttribute('data-v'));
    a[key] = v;
    if (key === 'walletPick') a.wallet = v;
    if (key === 'inflowPick') a.inflowAmount = v;
    if (key === 'currency') { a.walletPick = null; a.wallet = null; }
    if (key === 'traveller') { a.currency = v === 'ijgb' ? null : 'NGN'; a.wallet = null; a.walletPick = null; if (!travelling(a)) a.arrival = null; if (v === 'ijgb') { a.payday = null; a.inflowWhen = null; } }
    if (key === 'inflowWhen' && v === 'none') { a.inflowAmount = null; a.inflowPick = null; }
    if (key === 'clubNights' && v === 0) a.clubStyle = null;
    if (key === 'owambes' && v === 0) a.owambeStyle = null;
    if (key === 'crew') { // re-apply the crew's ticket defaults to any shows already picked
      var c = D.crews[v] || D.crews.solo;
      Object.keys(a.picks).forEach(function (id) { a.picks[id].qty = c.plusOne ? 2 : 1; a.picks[id].free = !!c.invited; });
      if (v !== 'couple' && v !== 'sponsored') a.partnerGift = null;
      if (v === 'settings' || v === 'sponsored') a.clubStyle = null; // their table is on someone else
    }
    var s = STEPS[state.index];
    refreshStep();
    if (s.auto && isComplete(s, state.a)) { clearTimeout(autoTimer); autoTimer = setTimeout(advance, 320); }
  }

  app.addEventListener('input', function (ev) {
    var field = ev.target.getAttribute && ev.target.getAttribute('data-field');
    if (!field) return;
    var digits = ev.target.value.replace(/[^\d]/g, '');
    var n = digits ? Math.min(1e11, parseInt(digits, 10)) : null;
    var a = state.a;
    if (field === 'wallet') {
      a.walletPick = null; a.wallet = n;
      app.querySelectorAll('[data-key="walletPick"]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      var foot = app.querySelector('.q-foot'); if (foot) foot.hidden = n == null;
    } else {
      a.inflowPick = null; a.inflowAmount = n;
      app.querySelectorAll('[data-key="inflowPick"]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      var btn = app.querySelector('[data-action="next"]'); if (btn) btn.disabled = !isComplete(STEPS[state.index], a);
    }
    var live = app.querySelector('.live'); if (live) { live.outerHTML = liveBar(a); }
    if (a.wallet != null) setSky(M.skyFor(liveResult(a)));
  });
  app.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return;
    var field = ev.target.getAttribute && ev.target.getAttribute('data-field');
    if (field === 'wallet' && state.a.wallet != null) advance();
    if (ev.target.id === 'name') { readNameStep(); finish(); }
    if (ev.target.id === 'gname') { var b = app.querySelector('[data-action="group-name"]'); if (b) b.click(); }
  });
  function readNameStep() {
    var n = document.getElementById('name'); if (n) state.a.name = n.value.replace(/\s+/g, ' ').trim().slice(0, 20);
    var sh = document.getElementById('share'); if (sh) state.a.share = sh.checked;
  }
  function openLink(url) { var w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; }

  // ---------- results ----------
  function finish() {
    var a = state.a;
    state.result = M.forecast(a, OPTS);
    state.tab = 'forecast'; state.plan = null; state.alertsAll = false;
    history.pushState({ sapa: 'r' }, '');
    var lines = ['Checking Bolt surge on Ozumba Mbadiwe', 'Counting your aso-ebi', a.traveller === 'ijgb' ? 'Converting your money at street rate' : 'Reading your bank app from here', 'Asking January for comment'];
    render('<section class="scan" role="status"><div class="radar" aria-hidden="true"></div><p class="scan-line">' + lines[0] + '</p></section>', M.skyFor(state.result));
    window.scrollTo(0, 0);
    var li = 0, lineEl = app.querySelector('.scan-line');
    var iv = setInterval(function () { li++; if (lineEl && lines[li]) lineEl.textContent = lines[li]; }, 650);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var wait = new Promise(function (r) { setTimeout(r, reduce ? 300 : 2600); });
    Promise.all([wait, rebuildCard()]).then(function () {
      clearInterval(iv);
      if (history.state && history.state.sapa === 'r') { renderResults(); submitStats(); }
    });
  }

  // The card redraws in the background; the page never waits for it.
  function rebuildCard() {
    if (state.cardUrl && state.cardUrl.indexOf('blob:') === 0) URL.revokeObjectURL(state.cardUrl);
    state.cardBlob = null; state.cardUrl = null;
    var token = state.cardToken = (state.cardToken || 0) + 1;
    state.cardReady = ART.fontsReady().then(function () {
      var card = ART.renderCard(state.result, { name: state.a.name, crew: state.a.crew, url: CFG.displayUrl || SITE.replace(/^https?:\/\//, ''), handle: CFG.handle });
      return new Promise(function (resolve) {
        card.toBlob(function (b) {
          if (token !== state.cardToken) { resolve(); return; } // a newer card is already on its way
          state.card = card; state.cardBlob = b; state.cardUrl = b ? URL.createObjectURL(b) : card.toDataURL('image/png');
          var img = app.querySelector('.share-card'); if (img) img.src = state.cardUrl;
          resolve();
        }, 'image/png');
      });
    }).catch(function () {});
    return state.cardReady;
  }
  function refreshResults(msg) {
    rebuildCard();
    renderResults(); window.scrollTo(0, 0);
    if (msg) toast(msg);
  }

  function landfallSub(r) {
    if (!r.sapaDate) return r.hasJanuary ? 'Still standing on ' + M.fmtDate(r.end) + ' with ' + money(r.left) + ' left.' : 'You fly out with ' + money(r.left) + ' left.';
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
      '<article class="r">' + applied +
        '<section class="reveal">' +
          '<div class="r-top"><div><p class="r-who">' + who + '</p><p class="r-sub tight">' + esc(r.severity) + '</p></div><div class="r-icon">' + ART.iconSVG(sky, M.WEATHER[sky].label) + '</div></div>' +
          '<h1 class="display r-persona" tabindex="-1" data-focus>' + esc(r.persona.name) + '</h1>' +
          '<p class="r-roast">' + esc(r.persona.roast) + '</p>' +
        '</section>' +
        '<section class="reveal"><p class="r-label">' + (r.sapaDate ? 'Sapa makes landfall' : 'No sapa landfall') + '</p>' +
          '<p class="display r-date">' + esc(r.sapaDate ? M.fmtDate(r.sapaDate) : money(r.left) + ' left') + '</p>' +
          '<p class="r-sub">' + esc(landfallSub(r)) + '</p>' +
          (r.retro ? '<p class="r-sub">Detty December 2026 is over, so this is a look back at how the season would have gone.</p>' : '') + '</section>' +
        '<dl class="r-numbers">' +
          '<div class="r-num"><dt>Damage</dt><dd>' + money(r.damage) + '</dd></div>' +
          '<div class="r-num"><dt>Money in</dt><dd>' + money(r.moneyIn) + '</dd></div>' +
          '<div class="r-num"><dt>' + third[0] + '</dt><dd>' + esc(third[1]) + '</dd></div>' +
        '</dl>' +
        '<button class="btn btn-primary btn-block" data-action="share" type="button">Share my forecast</button>' +
        '<nav class="tabs" role="tablist" aria-label="Forecast details">' + [['forecast', 'Forecast'], ['save', 'Save me'], ['alerts', 'Alerts'], ['group', 'Group chat']].map(function (t) {
          return '<button type="button" role="tab" class="tab" data-action="tab" data-tab="' + t[0] + '" aria-selected="' + (state.tab === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</nav>' +
        '<section class="panel" id="panel" role="tabpanel"></section>' +
        '<section><h2 class="r-h">Your card</h2>' +
          '<img class="share-card" ' + (state.cardUrl ? 'src="' + state.cardUrl + '" ' : '') + 'alt="Your Sapa Forecast card: ' + esc(r.persona.name) + ', ' + esc(r.sapaDate ? 'sapa lands ' + M.fmtDate(r.sapaDate) : 'no sapa landfall') + '">' +
          '<div class="share-actions"><button class="btn btn-primary btn-block" data-action="share" type="button">Share to your status</button>' +
          '<div class="share-row"><button class="btn btn-quiet" data-action="whatsapp" type="button">WhatsApp</button>' +
          '<button class="btn btn-quiet" data-action="x" type="button">Post on X</button>' +
          '<button class="btn btn-quiet" data-action="copy" type="button">Copy link</button></div>' +
          '<button class="btn btn-quiet btn-block" data-action="save" type="button">Save image</button></div>' +
          '<p class="fine">Your link puts you on a group chat leaderboard. Whoever opens it can add their forecast.</p></section>' +
        (S.enabled ? '<section class="stats" id="stats" aria-live="polite"><h2 class="r-h">You vs Lagos</h2><p class="fine">Reading the Lagos-wide skies…</p></section>' : '') +
        methodHTML() +
        '<div class="r-again"><button class="btn btn-quiet btn-block" data-action="retake" type="button">Start a new forecast</button></div>' +
      '</article>' + footer(),
      sky
    );
    renderTab();
    if (S.enabled) loadStats();
  }

  function renderTab() {
    var panel = document.getElementById('panel');
    if (!panel) return;
    app.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-tab') === state.tab)); });
    if (state.tab === 'save') { if (!state.plan) buildPlan(); panel.innerHTML = saveHTML(); }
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
      return '<p class="r-clash"><b>' + esc(M.fmtDate(c.date)) + ':</b> ' + esc(c.names.join(' and ')) + ' on the same night. You have one body. We still counted every ticket.</p>';
    }).join('');
    var mins = r.minWageMonths >= 2 ? '<p class="r-sub">Your December costs ' + Math.round(r.minWageMonths) + ' months of the ₦70,000 minimum wage.</p>' : '';
    return '<p class="r-narrative">' + esc(r.narrative) + '</p>' + mins + clashes +
      '<div class="fig-wrap"><h3 class="r-h3">Your balance, day by day</h3><div class="fig" role="img" aria-label="Balance chart from ' + esc(M.fmtDate(r.start)) + ' to ' + esc(M.fmtDate(r.end)) + '"></div>' +
      '<p class="fig-key"><span class="k k-show"></span>Show <span class="k k-in"></span>Money in <span class="k k-sapa"></span>Landfall</p></div>' +
      '<h3 class="r-h3">Biggest threats</h3><ul class="threats">' + threats.map(function (t) {
        return '<li><div class="threat-row"><span class="threat-name">' + esc(t.label) + '</span><span class="threat-amt">' + money(t.amount) + '</span></div><div class="bar"><i style="width:' + Math.max(4, Math.round(t.amount / maxAmt * 100)) + '%"></i></div></li>';
      }).join('') + '</ul>' +
      '<details class="more"><summary>Full breakdown</summary><ul class="items">' + breakdownHTML(r) + '</ul></details>';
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
    t.push(['jan3', state.a.traveller === 'ijgb' ? 'My flight out' : '3 January']);
    if (r.hasJanuary) t.push(['payday', r.payday ? 'Payday, ' + M.fmtDayMonth(r.payday) : '31 January']);
    return t;
  }
  function defaultTarget(r) {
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
  var ALERT_MIN = { glam: 620, family: 765, beach: 785, gift: 810, daily: 855, owambe: 940, stay: 960, transport: 1090, shows: 1185, clubs: 1430, crossover: 1438 };
  function clock(m) { var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + ':' + (mm < 10 ? '0' : '') + mm + ap; }
  var DAILY = { food: 1, vibes: 1 };
  function buildAlerts(r) {
    var list = [], bal = r.wallet, jan = 0, janDays = 0, landed = false;
    r.timeline.forEach(function (d) {
      if (d.credit) { bal += d.credit; list.push({ d: d.date, t: clock(540), type: 'Credit', amt: d.credit, label: 'Money in', bal: bal }); }
      var merged = {};
      d.items.forEach(function (it) {
        if (it.cat === 'januwary') { jan += it.amount; janDays++; return; }
        var daily = DAILY[it.cat] || it.label === 'Ride to eat';
        var key = daily ? 'daily' : it.cat + ':' + it.label;
        var m = merged[key] = merged[key] || { cat: daily ? 'daily' : it.cat, label: daily ? 'Daily living: food, rides and random' : it.label, amt: 0 };
        m.amt += it.amount;
      });
      Object.keys(merged).map(function (k) { return merged[k]; })
        .sort(function (p, q) { return (ALERT_MIN[p.cat] || 720) - (ALERT_MIN[q.cat] || 720); })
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
  function groupLink() {
    var entries = state.result ? groupEntries() : state.group;
    var base = SITE.split('#')[0];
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
      ? 'my detty december forecast says sapa lands ' + M.fmtDate(r.sapaDate).toLowerCase() + (r.daysBroke > 1 ? ' and i’m broke for ' + r.daysBroke + ' days' : '') + '. apparently i’m a “' + r.persona.name + '” 😭 check yours:'
      : 'my detty december forecast: no sapa landfall, ' + money(r.left) + ' left at the end. “' + r.persona.name + '” behaviour. check yours:';
    if (forX && CFG.handle) t = t.replace('check yours:', 'check yours (via ' + CFG.handle + '):');
    return t;
  }
  function cardFile() { if (!state.cardBlob) return null; try { return new File([state.cardBlob], 'sapa-forecast.png', { type: 'image/png' }); } catch (e) { return null; } }
  function shareImage(waited) {
    if (!state.cardBlob && state.cardReady && waited !== true) { state.cardReady.then(function () { shareImage(true); }); return; }
    var file = cardFile();
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], text: shareText(false) + ' ' + groupLink() }).catch(function (e) { if (e && e.name !== 'AbortError') saveImage(); });
      return;
    }
    if (saveImage()) toast('Image saved. Post it on your status.');
  }
  function saveImage(waited) {
    if (!state.cardUrl && state.cardReady && waited !== true) { state.cardReady.then(function () { saveImage(true); }); return; }
    if (!state.cardUrl) { toast('The card is still drawing. Try again in a second.'); return; }
    var el = document.createElement('a');
    el.href = state.cardUrl; el.download = 'sapa-forecast.png';
    document.body.appendChild(el); el.click(); el.remove();
    return true;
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
      '<p>We lay your plans on the real December calendar: shows on their actual dates, clubs on the big Fridays and Saturdays, owambes on Saturdays, beach on Sundays and holidays, black tax on Christmas Eve. Each day’s spending comes off your wallet, money coming in goes on, and the first day the balance goes below zero is your landfall. After 3 January the forecast switches to plain January survival until payday.</p>' +
      '<ul>' +
        '<li>Tickets use the published tier prices plus ' + Math.round(P.ticketFees * 100) + '% booking fees. A table tier is your share: where the table size isn’t published, we assume eight people.</li>' +
        '<li>Who you’re rolling with changes the maths: paying for two doubles tickets and most outings, a sponsor or a settings invitation covers most of them, and a squad splits tables, shortlets and rides four ways.</li>' +
        '<li>January survival is ₦' + P.januarySurvival.toLocaleString('en-US') + ' a day: the national median spend on food and transport.</li>' +
        '<li>Foreign money uses late-November street rates: $1 = ₦' + D.fx.USD.toLocaleString('en-US') + ', £1 = ₦' + D.fx.GBP.toLocaleString('en-US') + ', €1 = ₦' + D.fx.EUR.toLocaleString('en-US') + ', C$1 = ₦' + D.fx.CAD.toLocaleString('en-US') + '.</li>' +
        '<li>IJGBs pay a ' + Math.round(P.ijgbTax * 100) + '% “vendor heard your accent” premium on food, rides and nights out. Locals spending like IJGBs pay the same as an audacity tax.</li>' +
        '<li>Every season day gets ' + Math.round(P.vibesTax * 100) + '% extra for things nobody plans. New outfits are our estimate of about ₦' + P.fitPrice.toLocaleString('en-US') + ' each.</li>' +
        '<li>Save me tries every cut you could make, re-runs the whole forecast for each, and keeps the one that saves the most per unit of fun lost, until you reach your date.</li>' +
        '<li>Everything here is an estimate for fun. Real prices change daily, especially in December.</li>' +
      '</ul><p>Sources, checked 1 December 2026:</p><ul>' +
      Object.keys(topics).map(function (t) {
        return '<li>' + esc(t) + ': ' + topics[t].map(function (s) { return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>'; }).join('; ') + '</li>';
      }).join('') + '</ul></details>';
  }

  // ---------- anonymous stats ----------
  function submitStats() {
    var a = state.a, r = state.result;
    if (!S.enabled || !a.share || r.retro) return;
    if (recall('sapa_submitted') === TODAY) return; // one forecast per phone per day keeps the numbers honest
    S.submit({
      traveller: a.traveller, crew: a.crew, currency: a.currency, wallet_ngn: Math.round(r.wallet), money_in_ngn: Math.round(r.moneyIn), damage_ngn: Math.round(r.damage),
      sapa_date: r.sapaDate, days_broke: r.daysBroke, persona: r.personaId, top_threat: r.top,
      shows: r.counts.shows, events: Object.keys(a.picks).slice(0, 40), club_nights: r.counts.clubs, owambes: r.counts.owambe, beach_days: r.counts.beach,
      club_style: r.counts.clubs > 0 && a.crew !== 'settings' && a.crew !== 'sponsored' ? a.clubStyle : null,
      owambe_style: r.counts.owambe > 0 ? a.owambeStyle : null,
      partner_gift: a.crew === 'couple' || a.crew === 'sponsored' ? a.partnerGift : null,
      stay: a.stay, transport: a.transport, food: a.food, fits: a.fits, glam: a.glam, family: a.family, crossover: a.crossover, friend: a.friend
    }).then(function (ok) { if (ok) store('sapa_submitted', TODAY); });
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
  renderHome();
})();
