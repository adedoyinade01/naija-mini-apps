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
  // Share links always use the short link (sapa.detty.workers.dev), wherever the app was opened.
  var SITE = CFG.siteUrl || (location.origin + location.pathname.replace(/index\.html$/, ''));
  var DISPLAY = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');
  var OPTS = { today: NOW };

  var state = {
    a: fresh(), index: 0, result: null, card: null, cardBlob: null, cardUrl: null,
    live: null, group: readGroup(), tab: 'forecast', filter: 'all',
    plan: null, planTarget: null, planOn: [], original: null, alertsAll: false, edit: null,
    mode: null, checkin: null, ciAmount: null, swapAvoid: [], liveMsg: null
  };
  // in-app browsers (Snapchat, Instagram, TikTok, Facebook) can't download files, so cards open full screen to save
  var IN_APP = /Snapchat|Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok/i.test(navigator.userAgent || '');

  function fresh() {
    return { traveller: null, currency: 'NGN', arrival: null, crew: null, wallet: null,
      inflowWhen: null, inflowAmount: null, payday: null, horizon: null, plans: null,
      picks: {}, noShows: false, clubs: {},
      beachPlan: { tarkwa: 0, tarkwaDates: [], tarkwaLevel: 1, ilashe: 0, ilasheDates: [], ilasheRole: 'split', ilasheGroup: 10, bclub: 0, bclubDates: [], bclubVenue: 'nautica', bclubMode: 'entry', bclubSplit: 4 },
      boatKind: null, boatTrips: null, boatSplit: null, jams: null, jamDrink: null, owambes: null, owambeStyle: null,
      slNights: [], slBeds: 1, slArea: 'lekki', slShare: 1,
      impromptu: null, lateFood: null, boredRuns: null,
      stay: null, transport: null, food: null, fits: null, glam: null, family: null, partnerGift: null, crossover: null, friend: null,
      name: '', handle: '', share: true, vibe: null, qhorizon: null, exact: false };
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
  var MENU = [
    ['shows', 'Concerts and party nights', 'Asake, Wizkid, FOLA, Obi’s House, South Social, Roadblock and more.'],
    ['clubs', 'Clubbing', 'Vaniti, Quilox, Proxy, Vein and the rest, ranked. Tables, drinks, the parade and mint.'],
    ['beach', 'Beach days', 'Tarkwa Bay, an Ilashe beach house, or a beach club like Nautica.'],
    ['boat', 'Boat cruise', 'A boat party ticket, or a private boat with your people.'],
    ['jams', 'Street jams', 'Bring your own bottle, or buy one there.'],
    ['owambe', 'Owambes and weddings', 'Aso-ebi, gele, the works.'],
    ['shortlet', 'A shortlet for some nights', 'Pick the exact nights, the bedrooms and who you’re splitting with.']
  ];
  // Two ways through: the 30-second forecast (crew, money, vibe, how long) and the exact planner, which starts
  // with every answer already filled in from the vibe. Steps marked Q or E only show in that mode.
  var Q = ['quick'], E = ['exact'];
  function inflowOptions() {
    return [{ v: 'none', label: 'Nothing else is coming' }].concat(
      [['2026-12-18', 'Before the big weekend'], ['2026-12-24', 'Christmas Eve'], ['2026-12-31', 'End of the month']]
        .filter(function (x) { return x[0] >= NOW; }).map(function (x) { return { v: x[0], label: x[1], sub: M.fmtDate(x[0]) }; }));
  }
  var STEPS = [
    { id: 'who', modes: E, auto: true, title: 'Who you be this December?', quip: 'Be honest. The forecast can tell.',
      groups: function () { return [{ key: 'traveller', options: [
        { v: 'local', label: 'Lagos resident', sub: 'I live here. Third Mainland Bridge knows my name.' },
        { v: 'ijgb', label: 'IJGB, just landing', sub: 'I Just Got Back, with foreign currency.' },
        { v: 'visitor', label: 'Coming in from another state', sub: 'Abuja, PH, Ibadan. Lagos is calling.' },
        { v: 'fake', label: 'Local, but spending like an IJGB', sub: 'No passport, all the audacity.' }] }]; } },

    { id: 'landing', modes: E, when: travelling,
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
        { v: 'squad', label: 'The squad', sub: 'We split tables, shortlets and Bolt between us.' }] }]; } },

    { id: 'wallet', custom: 'money', title: 'How much is in the December wallet right now?',
      quip: function (a) { return a.traveller === 'ijgb' ? 'Everything you’re bringing to spend, after your flight. Type it exactly.' : 'Money you have now, after rent and bills. Type it exactly. Salary still coming comes up in a second.'; },
      complete: function (a) { return a.wallet != null && a.wallet >= 0; } },

    { id: 'vibe', modes: Q, auto: true, title: 'How hard you dey go this December?',
      quip: 'Pick one. We plan the rest on real Lagos dates and prices, and you can change any of it after.',
      groups: function () { return [{ key: 'vibe', options: [
        { v: 'calm', label: 'Calm', sub: 'One show, one beach day, family time. Mostly at home.' },
        { v: 'steady', label: 'Steady', sub: 'A couple of shows, a beach day, maybe one club night.' },
        { v: 'detty', label: 'Detty', sub: 'Every weekend booked: shows, club nights, beach and a boat cruise.' },
        { v: 'odogwu', label: 'Odogwu', sub: 'Tables, VIP tickets, Ilashe and mint. Money no be problem (we go see).' }] }]; } },

    { id: 'qtill', modes: Q, custom: 'qtill', last: true, title: 'Last one. Any money still coming, and how long must it last?',
      quip: 'December salary, a bonus, “help” from abroad. Then the big question: January.',
      groups: function (a) {
        return [{ key: 'inflowWhen', legend: 'Money still coming in December', options: inflowOptions(), money: a.inflowWhen && a.inflowWhen !== 'none' ? 'inflowAmount' : null },
          { key: 'qhorizon', legend: 'Must it carry you into January?', options: [
            { v: 'salary', label: 'Yes, till my January salary', sub: 'Around 25 January. We count January food and transport too.' },
            { v: 'january', label: 'Yes, till the end of January', sub: 'No salary coming. January is long.' },
            { v: 'december', label: 'No, December only', sub: 'January can meet me there.' }] }];
      },
      complete: function (a) { return !!a.inflowWhen && (a.inflowWhen === 'none' || a.inflowAmount > 0) && !!a.qhorizon; } },

    { id: 'incoming', when: function (a) { return a.traveller !== 'ijgb'; }, title: 'Any money still coming, and does it have to last?',
      quip: 'December salary, a bonus, “help” from abroad. Then the big question about January.',
      groups: function (a) {
        var g = [{ key: 'inflowWhen', legend: 'Money still coming in December', options: inflowOptions(), money: a.inflowWhen && a.inflowWhen !== 'none' ? 'inflowAmount' : null }];
        g.push({ key: 'payday', legend: 'January salary', compact: true, options: [
          { v: '2027-01-22', label: 'Fri 22 Jan' }, { v: '2027-01-25', label: 'Mon 25 Jan' },
          { v: '2027-01-29', label: 'Fri 29 Jan' }, { v: 'none', label: 'No salary' }] });
        g.push({ key: 'horizon', legend: 'Does this money need to last till ' + (a.payday && a.payday !== 'none' ? 'January salary?' : 'the end of January?'), options: [
          { v: 'payday', label: 'Yes, it has to carry me to ' + (a.payday && a.payday !== 'none' ? 'payday' : 'the end of January'), sub: 'We count January food and transport too.' },
          { v: 'december', label: 'No. December only, January can meet me there', sub: 'Spend it all in December. We stop counting on 31 December.' }] });
        return g;
      },
      complete: function (a) { return !!a.inflowWhen && !!a.payday && !!a.horizon && (a.inflowWhen === 'none' || a.inflowAmount > 0); } },

    { id: 'menu', custom: 'menu', title: 'What’s on your December?', quip: 'Tick everything you’re doing. We only ask about what you tick.', complete: function () { return true; } },

    { id: 'shows', custom: 'shows', when: function (a) { return planned(a, 'shows'); }, title: 'Build your show list',
      quip: 'Real December 2026 shows and party nights, real ticket tiers. Pick a show, then pick your ticket.',
      complete: function (a) { return a.noShows || Object.keys(a.picks).length > 0; } },

    { id: 'clubs', custom: 'clubs', when: function (a) { return planned(a, 'clubs'); }, title: 'Which clubs, and how are you rolling?',
      quip: function (a) { return a.crew === 'settings' ? 'You don’t pay for tables. You get invited to them. Pick the clubs anyway.' : 'Ranked from most to least expensive. Pick a club, then tap the nights you’re going. Tables start from ₦500k, and our estimates are marked.'; },
      complete: function (a) { return Object.keys(a.clubs).every(function (id) { return (a.clubs[id].dates || []).length > 0; }); } },

    { id: 'beach', custom: 'beach', when: function (a) { return planned(a, 'beach'); }, title: 'Beach days',
      quip: 'Tarkwa is cheap and loud. Ilashe is a whole production. Beach clubs sit in between. Tap the days you’re going.', complete: function () { return true; } },

    { id: 'boat', when: function (a) { return planned(a, 'boat'); }, title: 'Boat cruise',
      quip: 'Lagos traffic could never. Boat parties run on December weekends.',
      groups: function (a) {
        var g = [{ key: 'boatKind', options: [
          { v: 'ticket', label: 'Boat party ticket', sub: 'About ₦60k a person.' },
          { v: 'allin', label: 'All-inclusive sunset cruise', sub: 'Drinks and food on board. About ₦100k a person.' },
          { v: 'private', label: 'Private boat with my people', sub: 'About ₦1m for three hours with drinks, split between you.' },
          { v: 'invited', label: 'I’m invited', sub: 'Someone else is chartering. You bring the vibes.' }] }];
        g.push({ key: 'boatTrips', legend: 'How many cruises?', compact: true, options: [{ v: 1, label: 'One' }, { v: 2, label: 'Two' }, { v: 3, label: 'Three' }] });
        if (a.boatKind === 'private') g.push({ key: 'boatSplit', legend: 'Splitting with how many people, you included?', compact: true, options: [{ v: 1, label: 'Just me' }, { v: 4, label: '4' }, { v: 6, label: '6' }, { v: 10, label: '10' }, { v: 15, label: '15' }] });
        return g;
      } },

    { id: 'jams', when: function (a) { return planned(a, 'jams'); }, title: 'Street jams', quip: 'The streets are the club. The bottle is the ticket.',
      groups: function () { return [
        { key: 'jams', legend: 'How many street jams?', compact: true, options: [{ v: 1, label: 'One' }, { v: 2, label: 'Two' }, { v: 4, label: 'Four' }, { v: 6, label: 'Every one I hear about' }] },
        { key: 'jamDrink', legend: 'How are you drinking?', options: [
          { v: 'byob', label: 'Bring my own bottle', sub: 'About ₦40k a bottle from the shop, plus ice and mixers.' },
          { v: 'buy', label: 'Buy a bottle when I get there', sub: 'Same bottle, about 75% more.' },
          { v: 'settings', label: 'On someone’s settings', sub: 'You bring small chops money and good energy.' }] }]; } },

    { id: 'owambe', when: function (a) { return planned(a, 'owambe'); }, auto: true, title: 'Owambes and weddings?', quip: 'The aso-ebi WhatsApp groups are already active.',
      groups: function (a) {
        var g = [{ key: 'owambes', options: [{ v: 1, label: 'Just one' }, { v: 2, label: 'One or two' }, { v: 4, label: 'Three to five' }, { v: 7, label: 'Every Saturday is booked' }] }];
        if (a.owambes > 0) g.push({ key: 'owambeStyle', legend: 'What are you wearing?', options: [
          { v: 'mine', label: 'Something I already own', sub: 'Plus a gift. About ₦20k each.' },
          { v: 'asoebi', label: 'Buying the aso-ebi', sub: 'Fabric, tailor, gift. About ₦170k each.' },
          { v: 'glam', label: 'Aso-ebi, gele, makeup, the works', sub: 'About ₦350k each.' }] });
        return g;
      } },

    { id: 'shortlet', custom: 'shortlet', when: function (a) { return planned(a, 'shortlet') && !travelling(a); }, title: 'Your shortlet nights',
      quip: 'Tap the exact nights. 18 December to 2 January is peak, and prices know it.',
      complete: function (a) { return a.slNights.length > 0; } },

    { id: 'unplanned', title: 'The nights nobody plans', quip: 'Nobody budgets for these. Everybody pays for them.',
      groups: function () { return [
        { key: 'impromptu', legend: 'How often do your guys drag you out last minute?', options: [
          { v: 0, label: 'Never. I’m disciplined.' }, { v: 1, label: 'About once a week' },
          { v: 2.5, label: 'Two or three times a week' }, { v: 5, label: 'Most nights. I can’t say no.' }] },
        { key: 'lateFood', legend: 'After a night out, do you end up at Jay’s Diner or Norma?', options: [
          { v: 'always', label: 'Every single time', sub: 'About ₦18k a run.' }, { v: 'sometimes', label: 'Sometimes' }, { v: 'never', label: 'Never. Straight home.' }] },
        { key: 'boredRuns', legend: 'Bored at home at 2am, how often do you go out for food?', compact: true, options: [
          { v: 0, label: 'Never' }, { v: 1, label: 'Once a week' }, { v: 2, label: 'Twice a week' }, { v: 4, label: 'Most nights' }] }]; } },

    { id: 'base', title: 'Where are you sleeping, and how are you moving?', quip: 'December prices on everything. Pick your poison.',
      groups: function (a) {
        var t = travelling(a);
        var g = [{ key: 'stay', legend: 'Sleeping', options: t ? [
          { v: 'family', label: 'Family house', sub: 'Free. Mummy will still find work for you.' },
          { v: 'home', label: 'My own place in Lagos' },
          { v: 'shortlet', label: 'Shortlet for the whole trip', sub: 'Pick the bedrooms, the area and who you’re splitting with.' },
          { v: 'hotel', label: 'Hotel', sub: 'About ₦230k a night.' }] : [
          { v: 'family', label: 'With my parents', sub: 'The festive pot is on. So are the errands.' },
          { v: 'home', label: 'My own place', sub: 'I feed myself.' }] }];
        if (t && a.stay === 'shortlet') {
          g.push({ key: 'slBeds', legend: 'Bedrooms', compact: true, options: [{ v: 1, label: '1 bed' }, { v: 2, label: '2 beds' }, { v: 3, label: '3 beds' }, { v: 4, label: '4 beds' }] });
          g.push({ key: 'slArea', legend: 'Area', compact: true, options: [{ v: 'lekki', label: 'Lekki Phase 1' }, { v: 'vi', label: 'VI or Ikoyi' }, { v: 'ajah', label: 'Ajah side' }, { v: 'mainland', label: 'Mainland' }] });
          g.push({ key: 'slShare', legend: 'Splitting with how many people, you included?', compact: true, options: [{ v: 1, label: 'Just me' }, { v: 2, label: '2' }, { v: 3, label: '3' }, { v: 4, label: '4' }, { v: 6, label: '6' }] });
        }
        g.push({ key: 'transport', legend: 'Getting around', options: [
          { v: 'bolt', label: 'Bolt everywhere', sub: 'About ₦18k a night out with December surge. Uber left in September.' },
          { v: 'car', label: 'My own car', sub: 'Petrol is about ₦1,400 a litre.' },
          { v: 'danfo', label: 'Danfo, BRT and keke', sub: 'Built different.' },
          { v: 'driver', label: 'I have a driver', sub: 'Okay, Chairman.' }] });
        return g;
      } },

    { id: 'food', title: 'Food', quip: function (a) { var h = homeKind(a); return h === 'family' ? 'Festive season at home means the pot is always on. Unless you’re a Chowdeck warrior.' : h === 'home' ? 'Living alone in December: foodstuff in the kitchen, or Chowdeck on speed dial?' : 'Shortlet and hotel life. Somebody has to feed you.'; },
      groups: function (a) {
        var h = homeKind(a);
        var opts = h === 'family' ? [
          { v: 'pot', label: 'Mama’s pot. It’s festive season.', sub: 'Free. Jollof is guaranteed.' },
          { v: 'pot_out', label: 'Mama’s pot, plus suya and shawarma outside', sub: 'About ₦5k a day.' },
          { v: 'chowdeck', label: 'Chowdeck warrior, even at home', sub: 'About ₦15k a day.' }]
          : h === 'home' ? [
          { v: 'stock', label: 'I’ve stocked foodstuff', sub: 'One big shop of about ₦150k, a top-up mid-month.' },
          { v: 'cook_order', label: 'I cook, Chowdeck now and then', sub: 'Foodstuff plus about three orders a week.' },
          { v: 'chowdeck', label: 'Full Chowdeck warrior', sub: 'About ₦20k a day.' }]
          : [
          { v: 'cook_order', label: 'Prince Ebeano run, then I cook', sub: 'A smaller shop plus a few orders a week.' },
          { v: 'chowdeck', label: 'Chowdeck to the door', sub: 'About ₦20k a day.' },
          { v: 'restaurants', label: 'Brunches and restaurants', sub: 'About ₦15k a day.' },
          { v: 'gram', label: 'A new spot every day for the gram', sub: 'About ₦35k a day.' }];
        return [{ key: 'food', options: opts }];
      } },

    { id: 'extras', title: 'Extras: fits, glam, family and crossover night',
      quip: function (a) { return a.traveller === 'ijgb' ? 'The outfit is half the outing. And family know you came from abroad.' : 'The outfit is half the outing. Black tax is the real headliner of December.'; },
      groups: function (a) {
        var g = [
          { key: 'fits', legend: 'Fits', options: [
            { v: 'repeat', label: 'Repeating outfits', sub: 'Nobody is counting.' },
            { v: 'big', label: 'New fits for the big nights', sub: 'About four outfits, around ₦45k each.' },
            { v: 'every', label: 'A new fit every single outing', sub: 'Up to twelve outfits.' }] },
          { key: 'glam', legend: 'Grooming', options: [
            { v: 'none', label: 'Wash and go' },
            { v: 'fresh', label: 'Barber or a light beat', sub: 'About ₦8k each outing.' },
            { v: 'full', label: 'Hair, nails, lashes, full beat', sub: 'About ₦20k per outing, plus hair and nails for the season.' }] },
          { key: 'family', legend: 'How many people will ask, “what did you bring for me?”', options: [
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

    { id: 'name', custom: 'name', last: true, title: 'Last one. What name goes on your forecast?',
      quip: function () { return state.group.length ? 'It goes on your card and on your group chat’s leaderboard.' : 'Optional. It goes on your card and nowhere else.'; } }
  ];
  STEPS.forEach(function (st) { if (!st.modes && st.id !== 'crew' && st.id !== 'wallet') st.modes = E; }); // crew and money are asked both ways
  var STEP_NAMES = { wallet: 'Money', incoming: 'Money coming & January', menu: 'Your December', shows: 'Shows', clubs: 'Clubs', beach: 'Beach', boat: 'Boat cruise',
    jams: 'Street jams', owambe: 'Owambes', shortlet: 'Shortlet', unplanned: 'Unplanned nights', base: 'Sleep & rides', food: 'Food', extras: 'Fits, family & crossover' };
  var CAT_STEP = { shows: 'shows', clubs: 'clubs', mint: 'clubs', beach: 'beach', boat: 'boat', jams: 'jams', owambe: 'owambe', transport: 'base',
    food: 'food', glam: 'extras', family: 'extras', gift: 'extras', crossover: 'extras', impromptu: 'unplanned', latenight: 'unplanned', januwary: 'incoming' };
  function stepForCat(cat, a) { if (cat === 'stay') return travelling(a) ? 'base' : planned(a, 'shortlet') ? 'shortlet' : 'base'; return CAT_STEP[cat] || null; }
  function stepIndex(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }

  function stepVisible(s, a, mode) { return !!s && (!s.modes || s.modes.indexOf(mode || state.mode || 'exact') !== -1) && (!s.when || s.when(a)); }
  function visibleSteps(a, mode) { return STEPS.filter(function (s) { return stepVisible(s, a, mode); }); }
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
      payday: a.payday || 'none', inflowWhen: a.inflowWhen || 'none', horizon: a.horizon || 'december',
      plans: a.plans || {}, impromptu: a.impromptu || 0, lateFood: a.lateFood || 'never', boredRuns: a.boredRuns || 0,
      owambes: a.owambes || 0, jams: a.jams || 0
    });
  }
  function liveResult(a) { return a.wallet == null ? null : M.forecast(partial(a), OPTS); }

  var deltaTimer;
  function liveBar(a) {
    var r = liveResult(a);
    if (!r) return '<div class="live"><span class="live-icon">' + ART.iconSVG('flush', 'Flush') + '</span><div class="live-text"><b>Your forecast starts here</b><span>Type your wallet and watch the sky change with every choice.</span></div></div>';
    // every change gets a reaction in pidgin; it stays up across the next screen so a tap that moves on still shows it
    var delta = '', prev = state.live, now = Date.now();
    if (prev && (prev.sapa !== r.sapaDate || prev.damage !== r.damage)) {
      delta = M.reaction(prev, { sapa: r.sapaDate, damage: r.damage });
      if (delta) state.liveMsg = { text: delta, at: now };
    } else if (state.liveMsg && now - state.liveMsg.at < 2600) delta = state.liveMsg.text;
    state.live = { sapa: r.sapaDate, damage: r.damage };
    var head = r.sapaDate ? 'Sapa lands ' + M.fmtDate(r.sapaDate) : r.damage ? 'No landfall so far' : 'Clear skies so far';
    var sky = M.skyFor(r);
    var normal = 'So far: ' + money(r.damage) + ' planned, from ' + money(r.moneyIn);
    if (delta) { clearTimeout(deltaTimer); deltaTimer = setTimeout(function () { var el = app.querySelector('.live-sub.is-delta'); if (el) { el.textContent = el.getAttribute('data-normal'); el.classList.remove('is-delta'); } }, 3200); }
    return '<div class="live"><span class="live-icon">' + ART.iconSVG(sky, M.WEATHER[sky].label) + '</span>' +
      '<div class="live-text"><b>' + esc(head) + '</b><span class="live-sub' + (delta ? ' is-delta' : '') + '" data-normal="' + esc(normal) + '" role="status">' + esc(delta || normal) + '</span></div></div>';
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
    state.mode = a.vibe && !a.exact ? 'quick' : 'exact';
    state.a = a; state.edit = null; state.original = null; state.plan = null; state.swapAvoid = []; state.live = null;
    state.checkin = { at: NOW, since: p.at, prevSapa: p.sapa, planned: plannedOn(p, NOW), actual: M.toNaira(amt, a.currency) };
    S.event('checkin');
    finish();
  }
  function showLastPlan() {
    var p = savedPlan(); if (!p) return;
    state.a = M.clone(p.a); state.mode = p.a.vibe && !p.a.exact ? 'quick' : 'exact';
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
    render(masthead('') + checkinBox() +
      '<section class="hero">' +
        '<h1 class="display hero-title">When will December finish your money?</h1>' + groupBox() +
        '<p class="lede">Plan your Detty December with real Lagos prices: shows and party nights, club tables and mint, Tarkwa or Ilashe, boat cruises, street jams, shortlet nights, Chowdeck and black tax. Watch your sapa date move with every choice.</p>' +
        '<div class="hero-cta"><button class="btn ' + (back && NOW === TODAY ? 'btn-quiet' : 'btn-primary') + '" data-action="start" type="button">' + (state.group.length ? 'Add my forecast' : back ? 'Start a new forecast' : 'Plan my December') + '</button>' +
        '<p class="fine">Four quick questions, about 30 seconds. You get your sapa date, a road map of your December and a card for your status.</p></div>' +
        '<div class="demo">' + demoStrip() + '<p class="demo-caption">What “yes to everything” looks like on a ₦1m wallet.</p></div>' +
      '</section>' + (S.enabled ? '<section class="feed feed-home" id="feed-home" hidden></section>' : '') +
      (items ? '<aside class="ticker" aria-label="Ticket prices this December"><div class="ticker-inner"><span class="ticker-label">Price watch</span>' +
        '<div class="ticker-track"><ul class="ticker-list">' + items + '</ul><ul class="ticker-list" aria-hidden="true">' + items + '</ul></div></div></aside>' : '') +
      footer(), 'flush');
    loadTicker('feed-home', 4);
  }

  // ---------- the show list ----------
  var FILTERS = [['all', 'All'], ['party', 'Party nights'], ['headliner', 'Big headliners'], ['intl', 'International'], ['alte', 'Alté & live'], ['street', 'Street'], ['budget', 'Under ₦40k']];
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

  // ---------- what's on your December ----------
  function menuUI(a) {
    var items = MENU.filter(function (m) { return !(m[0] === 'shortlet' && travelling(a)); });
    var n = items.filter(function (m) { return planned(a, m[0]); }).length;
    return '<div class="opts menu" role="group" aria-label="Your December">' + items.map(function (m) {
      return '<button type="button" class="opt" data-action="plan" data-k="' + m[0] + '" aria-pressed="' + planned(a, m[0]) + '"><span class="opt-label">' + esc(m[1]) + '</span><span class="opt-sub">' + esc(m[2]) + '</span></button>';
    }).join('') + '</div><p class="q-note">' + (n ? n + ' picked. The unplanned nights, food, rides and family come after.' : 'Nothing ticked is fine too: an indoor December still costs money.') + '</p>';
  }

  // ---------- clubs ----------
  function clubDefaults(a, c) {
    var crew = D.crews[a.crew] || D.crews.solo;
    return { dates: [], n: 0, table: 0, pay: crew.invited ? 'settings' : 'split', split: crew.squad || 4, drinks: 0, parade: false, mint: 0, bundles: 1 };
  }
  function clubNightCost(a, c, x) { return M.clubNight(a, c, x).you; }
  function clubCostLine(a, c, x) {
    var nt = M.clubNight(a, c, x), n = (x.dates || []).length;
    var name = M.CLUB_TITLES[nt.title], title = nt.title === 'settings' ? 'on <b>Settings</b>' : (/^[AEIOU]/.test(name) ? 'an' : 'a') + ' <b>' + name + '</b>';
    var how = nt.pay === 'split' ? ': a ' + money(nt.tableTotal) + ' table split ' + nt.people + ' ways' : nt.pay === 'settings' ? (nt.mint ? ', all of it mint' : ': you’re on someone’s table') : '';
    var nights = n === 1 ? '1 night' : n + ' nights';
    if (!n) return 'About <b>' + money(nt.you) + '</b> a night for you' + how + '. Tap the nights you’re going.';
    return nights + ', about <b>' + money(nt.you * n) + '</b> for you' + (n > 1 ? ' (' + money(nt.you) + ' a night' + how + ')' : how) + '. You’re ' + title + (n > 1 ? ' every night.' : ' that night.');
  }
  function clubsUI(a) {
    var P = D.prices, html = '<div class="shows clubs">', tier = 0;
    D.clubs.forEach(function (c) {
      if (c.tier !== tier) {
        tier = c.tier;
        html += '<h3 class="tier-h">Tier ' + tier + ': ' + esc(P.clubTiers[tier].toLowerCase()) + '</h3>';
      }
      var x = a.clubs[c.id], on = !!x;
      var meta = c.area + '. ' + c.perk + (c.est ? ' Prices are our estimate.' : '');
      html += '<div class="show club' + (on ? ' is-on' : '') + '"><button type="button" class="show-head" data-action="club" data-id="' + c.id + '" aria-pressed="' + on + '">' +
        '<span class="show-row"><span class="club-rank">#' + M.CLUB_RANK[c.id] + '</span><span class="show-name">' + esc(c.name) + '</span><span class="show-price">tables from ' + money(c.tables[0][1]) + '</span></span>' +
        '<span class="show-meta">' + esc(meta) + '</span></button>';
      if (on) {
        var base = 'clubs.' + c.id, ti = Math.min(c.tables.length - 1, x.table || 0), floor = c.tables[ti][1], paying = x.pay !== 'settings';
        var drinks = M.clubDrinks(c, x), presets = [floor].concat(P.drinksPresets.filter(function (v) { return v > floor; }));
        html += '<div class="show-opts"><p class="mini" id="nights-' + c.id + '">Which nights?</p>' + dayPicker(base + '.dates', x.dates || [], ['fri', 'sat', 'xmas', 'nye'], 'Nights at ' + c.name, a, 'night') +
          '<p class="mini">Your table</p><div class="chips" role="group" aria-label="Table at ' + esc(c.name) + '">' + c.tables.map(function (t, i) {
            return '<button type="button" class="chip" data-action="ctable" data-id="' + c.id + '" data-i="' + i + '" aria-pressed="' + (ti === i) + '">' + esc(t[0]) + ' <b>' + money(t[1]) + ' min</b>' + (t[2] ? ' <i>est.</i>' : '') + '</button>';
          }).join('') + '</div>' +
          '<p class="mini">Who’s paying for the table?</p>' +
          chipSet(base + '.pay', paying ? x.pay : 'settings', [['split', 'We’re splitting it'], ['alone', 'Main baller, it’s on me'], ['settings', 'I’m invited (settings)']], 'Who pays') +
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
        html += '<p class="mini">Odogwu corner: collecting mint?</p>' +
          chipSet(base + '.mint', x.mint || 0, [[0, 'No mint'], [200, '₦200 bundles'], [500, '₦500 bundles']], 'Mint') +
          (x.mint ? stepper(base + '.bundles', x.bundles || 1, 1, 20, 'Bundles a night', '') + '<p class="q-note">A ₦' + (x.mint === 200 ? '200' : '500') + ' bundle is ₦' + (x.mint === 200 ? '200k' : '500k') + ' of notes. Vendors charge about ' + Math.round(P.mintPremium * 100) + '% on top. Any mint makes you Odogwu.</p>' : '') +
          '<p class="club-cost" data-cost="' + c.id + '">' + clubCostLine(a, c, x) + '</p></div>';
      }
      html += '</div>';
    });
    return html + '</div>';
  }
  function clubsTally(a) {
    var n = 0, sum = 0, best = null;
    var missing = Object.keys(a.clubs).filter(function (id) { return M.CLUBS[id] && !(a.clubs[id].dates || []).length; });
    if (missing.length) return 'Tap the nights for ' + M.CLUBS[missing[0]].name + (missing.length > 1 ? ' and ' + (missing.length - 1) + ' more' : '') + '.';
    Object.keys(a.clubs).forEach(function (id) {
      var c = M.CLUBS[id], x = a.clubs[id]; if (!c) return;
      var k = (x.dates || []).length, nt = M.clubNight(a, c, x); n += k; sum += nt.you * k;
      if (!best || M.TITLE_ORDER.indexOf(nt.title) > M.TITLE_ORDER.indexOf(best)) best = nt.title;
    });
    return n ? n + (n === 1 ? ' club night, about ' : ' club nights, about ') + money(sum) + '. Title: ' + M.CLUB_TITLES[best] + '.' : 'No clubs picked. Saving money, or saving face?';
  }

  // ---------- beach ----------
  // ---------- picking days on a calendar (clubs and beach) ----------
  function dow(d) { return new Date(d + 'T12:00:00Z').getUTCDay(); }
  var DAY_SETS = {
    fri: ['Fridays', function (d) { return dow(d) === 5; }],
    sat: ['Saturdays', function (d) { return dow(d) === 6; }],
    sun: ['Sundays', function (d) { return dow(d) === 0; }],
    xmas: ['Christmas, 24–26 Dec', function (d) { return d >= '2026-12-24' && d <= '2026-12-26'; }],
    nye: ['New Year’s Eve', function (d) { return d === '2026-12-31'; }],
    boxing: ['Boxing Day', function (d) { return d === '2026-12-26'; }],
    newyear: ['New Year’s Day', function (d) { return d === '2027-01-01'; }]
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
  function dayPicker(path, list, sets, label, a, unit) {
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
    M.dateRange(D.season.start, D.season.dettyEnd).forEach(function (d) {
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
  // A day list lives next to its count: clubs.x.dates with clubs.x.n, beachPlan.tarkwaDates with beachPlan.tarkwa.
  function setDays(a, path, days) {
    days = days.filter(function (d, i) { return days.indexOf(d) === i; }).sort();
    setPath(a, path, days);
    var m = /^clubs\.([a-z0-9_]+)\.dates$/.exec(path);
    if (m && a.clubs[m[1]]) a.clubs[m[1]].n = days.length;
    var b = /^beachPlan\.([a-z]+)Dates$/.exec(path);
    if (b) a.beachPlan[b[1]] = days.length;
  }
  function daysLine(n, unit) { return n + ' ' + unit + (n === 1 ? '' : 's'); }

  function beachUI(a) {
    var bp = a.beachPlan, B = D.prices.beach;
    var tk = bp.tarkwaDates || [], il = bp.ilasheDates || [], bc = bp.bclubDates || [];
    var group = bp.ilasheGroup || 10;
    var houseDay = (function () { for (var i = 0; i < B.ilasheHouse.length; i++) if (group <= B.ilasheHouse[i][0]) return B.ilasheHouse[i][1]; return 0; })();
    var boat = group <= 10 ? B.ilasheBoat[0][1] : B.ilasheBoat[1][1];
    var ilTotal = houseDay + boat + B.ilashePerHead * group;
    var lvl = B.tarkwa[Math.min(B.tarkwa.length - 1, bp.tarkwaLevel || 0)];
    var html = '<div class="shows">';
    html += '<div class="show' + (tk.length ? ' is-on' : '') + '"><div class="show-opts"><p class="show-name">Tarkwa Bay</p><p class="show-meta">Boat from the jetty, huts on the sand, as much settings as you want.</p>' +
      '<p class="mini">Which days?</p>' + dayPicker('beachPlan.tarkwaDates', tk, ['sun', 'boxing', 'newyear'], 'Tarkwa Bay days', a) +
      (tk.length ? chipSet('beachPlan.tarkwaLevel', bp.tarkwaLevel || 0, B.tarkwa.map(function (t, i) { return [i, esc(t[0].split(':')[0]) + ' <b>' + money(t[1]) + '</b>']; }), 'Tarkwa settings') +
        '<p class="club-cost">' + daysLine(tk.length, 'trip') + ', about <b>' + money(lvl[1] * tk.length) + '</b> at ' + money(lvl[1]) + ' a trip.</p>' : '') + '</div></div>';
    html += '<div class="show' + (il.length ? ' is-on' : '') + '"><div class="show-opts"><p class="show-name">Ilashe beach house</p><p class="show-meta">Boat only. A house for the day, a chef and the whole crew.</p>' +
      '<p class="mini">Which days?</p>' + dayPicker('beachPlan.ilasheDates', il, ['sun', 'boxing', 'newyear'], 'Ilashe days', a) +
      (il.length ? '<p class="mini">Your role</p>' + chipSet('beachPlan.ilasheRole', bp.ilasheRole || 'split', [['baller', 'Main baller, it’s on me'], ['split', 'We’re contributing'], ['settings', 'I’m the settings']], 'Ilashe role') +
        '<p class="mini">How many people?</p>' + chipSet('beachPlan.ilasheGroup', group, [[6, '6'], [10, '10'], [15, '15'], [20, '20']], 'Group size') +
        '<p class="club-cost">House, boat and drinks for ' + group + ': about <b>' + money(ilTotal) + '</b> a day. ' +
        (bp.ilasheRole === 'baller' ? 'All on you for ' + daysLine(il.length, 'day') + ', plus a ' + money(B.ilasheCaution) + ' caution fee you get back the next day.'
          : bp.ilasheRole === 'settings' ? 'You pay nothing. Bring the energy.' : 'Your share: ' + money(ilTotal / group) + ' a day, ' + money(ilTotal / group * il.length) + ' for ' + daysLine(il.length, 'day') + '.') + '</p>' : '') + '</div></div>';
    html += '<div class="show' + (bc.length ? ' is-on' : '') + '"><div class="show-opts"><p class="show-name">Beach club</p><p class="show-meta">Day beds, DJs and a minimum spend. Prices are our estimate.</p>' +
      '<p class="mini">Which days?</p>' + dayPicker('beachPlan.bclubDates', bc, ['sun', 'boxing', 'newyear'], 'Beach club days', a) +
      (bc.length ? chipSet('beachPlan.bclubVenue', bp.bclubVenue || 'nautica', D.prices.beachClubs.map(function (b) { return [b[0], esc(b[1].split(',')[0])]; }), 'Beach club') +
        chipSet('beachPlan.bclubMode', bp.bclubMode || 'entry', [['entry', 'Entry, food and drinks <b>' + money(B.clubEntry) + '</b>'], ['daybed', 'Day bed or cabana <b>' + money(B.clubDaybed) + ' min</b>']], 'How you’re doing it') +
        (bp.bclubMode === 'daybed' ? stepper('beachPlan.bclubSplit', bp.bclubSplit || 4, 1, 12, 'Splitting with', 'people') : '') : '') + '</div></div>';
    return html + '</div>';
  }
  function beachTally(a) {
    var bp = a.beachPlan, n = (bp.tarkwaDates || []).length + (bp.ilasheDates || []).length + (bp.bclubDates || []).length;
    return n ? daysLine(n, 'beach day') + ' planned.' : 'No beach days yet. Tap the days you’re going.';
  }

  // ---------- shortlet nights ----------
  var SL_PRESETS = [['weekend', 'The big weekend, 18–20 Dec', ['2026-12-18', '2026-12-19', '2026-12-20']],
    ['xmas', 'Christmas, 24–26 Dec', ['2026-12-24', '2026-12-25', '2026-12-26']],
    ['xover', 'Crossover, 30 Dec–1 Jan', ['2026-12-30', '2026-12-31', '2027-01-01']]];
  function shortletUI(a) {
    var from = NOW > D.season.start ? NOW : D.season.start;
    var nights = M.dateRange(D.season.start, M.addDays(D.season.dettyEnd, -1));
    var lead = new Date(Date.UTC(2026, 11, 1)).getUTCDay(); // Tue
    var head = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(function (d) { return '<span class="cal-dow" aria-hidden="true">' + d + '</span>'; }).join('');
    var cells = '';
    for (var i = 0; i < lead; i++) cells += '<span></span>';
    nights.forEach(function (d) {
      var on = a.slNights.indexOf(d) !== -1, past = d < from;
      var peak = d >= D.prices.shortlet.peakFrom && d <= D.prices.shortlet.peakTo;
      cells += '<button type="button" class="cal-day' + (peak ? ' is-peak' : '') + '" data-action="slnight" data-d="' + d + '" aria-pressed="' + on + '"' + (past ? ' disabled' : '') + ' aria-label="Night of ' + esc(M.fmtDate(d)) + (peak ? ', peak' : '') + '">' + (+d.slice(8)) + (d.slice(5, 7) === '01' ? '<small>Jan</small>' : '') + '</button>';
    });
    var total = 0, caution = (D.prices.shortlet.caution[a.slBeds] || 0);
    a.slNights.forEach(function (d) { total += M.shortletRate(a.slBeds, a.slArea, d); });
    var mine = Math.min(((D.crews[a.crew] || {}).shares || 1), a.slShare) / a.slShare;
    return '<div class="chips" role="group" aria-label="Quick picks">' + SL_PRESETS.map(function (p) {
        return '<button type="button" class="chip" data-action="slpreset" data-p="' + p[0] + '">' + esc(p[1]) + '</button>';
      }).join('') + (a.slNights.length ? '<button type="button" class="chip chip-quiet" data-action="slclear">Clear</button>' : '') + '</div>' +
      '<div class="cal" role="group" aria-label="Shortlet nights">' + head + cells + '</div><p class="q-note"><span class="peak-dot"></span>Peak nights cost about 45% more than a normal night.</p>' +
      '<fieldset class="q-group"><legend class="q-legend">Bedrooms</legend>' + chipSet('slBeds', a.slBeds, [[1, '1 bed'], [2, '2 beds'], [3, '3 beds'], [4, '4 beds']], 'Bedrooms') + '</fieldset>' +
      '<fieldset class="q-group"><legend class="q-legend">Area</legend>' + chipSet('slArea', a.slArea, [['lekki', 'Lekki Phase 1'], ['vi', 'VI or Ikoyi'], ['ajah', 'Ajah side'], ['mainland', 'Mainland']], 'Area') + '</fieldset>' +
      '<fieldset class="q-group"><legend class="q-legend">Splitting with how many people, you included?</legend>' + chipSet('slShare', a.slShare, [[1, 'Just me'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], 'Sharing') + '</fieldset>' +
      (a.slNights.length ? '<p class="club-cost">' + a.slNights.length + (a.slNights.length === 1 ? ' night' : ' nights') + ', about <b>' + money(total) + '</b> for the apartment. Your share: ' + money(total * mine) +
        ', plus ' + money(caution * mine) + ' caution you get back two days after you check out, and a Prince Ebeano run for essentials.</p>' : '');
  }

  // ---------- a planner step ----------
  function renderStep(index) {
    var a = state.a;
    var steps = visibleSteps(a);
    var s = STEPS[index];
    if (!s || !stepVisible(s, a)) { if (state.edit) editDone(); else renderHome(); return; }
    state.index = index;
    var pos = steps.indexOf(s), body = '', editing = !!state.edit, quick = state.mode === 'quick', prefilled = !quick && !!a.vibe;

    stepGroups(s, a).forEach(function (g, gi) {
      var legend = g.legend ? '<legend class="q-legend">' + esc(g.legend) + '</legend>' : (gi === 0 ? '<legend class="visually-hidden">' + esc(val(s.title, a)) + '</legend>' : '');
      body += '<fieldset class="q-group">' + legend + '<div class="opts' + (g.compact ? ' compact' : '') + '">' +
        g.options.map(function (o) { return optionButton(g, o, a); }).join('') + '</div>' + (g.money ? moneyBox(g.money, a) : '') + '</fieldset>';
    });
    if (s.custom === 'money') body += moneyBox('wallet', a) +
      '<button type="button" class="opt none-opt" data-action="wallet-zero" aria-pressed="' + (a.wallet === 0) + '"><span class="opt-label">Nothing. I’m running on vibes.</span><span class="opt-sub">Start from ₦0 and let money still coming carry you.</span></button>';
    if (s.custom === 'menu') body += menuUI(a);
    if (s.custom === 'shows') body += showsUI(a);
    if (s.custom === 'clubs') body += clubsUI(a);
    if (s.custom === 'beach') body += beachUI(a);
    if (s.custom === 'shortlet') body += shortletUI(a);
    if (s.custom === 'name') {
      body += '<div class="q-group"><label class="visually-hidden" for="name">Your name</label>' +
        '<input class="textfield" id="name" maxlength="20" autocomplete="given-name" placeholder="e.g. Tolu" value="' + esc(a.name) + '">' + statsChoice(a) + '</div>';
    }
    if (s.custom === 'qtill') body += '<div class="q-group">' + statsChoice(a) + '</div>';

    var complete = isComplete(s, a), foot = '', tally = '';
    if (s.custom === 'shows') {
      var t = ticketsTotal(a);
      tally = t.n ? t.n + (t.n === 1 ? ' show, ' : ' shows, ') + money(t.sum) + ' in tickets' : a.noShows ? 'No shows. Saving money, respect.' : 'Pick at least one show, or none.';
    } else if (s.custom === 'clubs') tally = clubsTally(a);
    else if (s.custom === 'beach') tally = beachTally(a);
    var btn = '<button class="btn btn-primary btn-block" data-action="' + (editing ? 'edit-done' : 'next') + '" type="button"' + (complete ? '' : ' disabled') + '>' + (editing ? 'Update my forecast' : 'Next') + '</button>';
    // planning from a vibe, every answer is already filled in: Next keeps it, and the rest can be skipped
    var skip = prefilled && !editing && !s.last ? '<button type="button" class="linkish q-skip" data-action="finish-now">Skip the rest, show my result</button>' : '';
    if (s.last && !editing) foot = '<div class="q-foot"><button class="btn btn-primary btn-block" data-action="finish" type="button"' + (complete ? '' : ' disabled') + '>Show my forecast</button></div>';
    else if (!s.auto || editing || (prefilled && complete)) foot = '<div class="q-foot">' + (tally ? '<p class="q-tally">' + esc(tally) + '</p>' : '') + btn + skip + '</div>';
    else if (skip) foot = '<div class="q-foot">' + skip + '</div>';
    var remaining = steps.length - pos - 1;
    var count = editing ? 'Changing your plan' : quick ? 'Question ' + (pos + 1) + ' of ' + steps.length
      : remaining === 0 ? 'Last one' : remaining <= 3 ? 'Almost there: ' + remaining + ' more' : (pos + 1) + ' of ' + steps.length;

    var bar = steps.map(function (x, i) { return '<span class="' + (i < pos ? 'done' : i === pos ? 'now' : '') + '"></span>'; }).join('');
    render(
      '<div class="top">' + masthead(editing ? '<button class="mast-link" data-action="edit-cancel" type="button">Cancel</button>' : '<button class="mast-link" data-action="back" type="button">Back</button>') +
      (editing ? '' : '<div class="q-progress" aria-hidden="true">' + bar + '</div>') + liveBar(a) + '</div>' +
      '<section class="q" data-step="' + s.id + '">' +
        '<p class="q-count">' + count + '</p>' +
        '<h2 class="q-title" tabindex="-1" data-focus>' + esc(val(s.title, a)) + '</h2>' +
        (s.quip ? '<p class="q-quip">' + esc(val(s.quip, a)) + '</p>' : '') + body + foot +
      '</section>',
      a.wallet == null ? 'flush' : M.skyFor(liveResult(a))
    );
  }

  var FOCUS_KEYS = ['data-action', 'data-path', 'data-d', 'data-id', 'data-i', 'data-v', 'data-key', 'data-set', 'data-field', 'data-k'];
  function refreshStep() {
    var y = window.scrollY, f = document.activeElement, sel = '';
    if (f && f !== document.body && app.contains(f) && window.CSS && CSS.escape) {
      sel = FOCUS_KEYS.map(function (k) { var v = f.getAttribute(k); return v == null ? '' : '[' + k + '="' + CSS.escape(v) + '"]'; }).join('');
    }
    renderStep(state.index); window.scrollTo(0, y);
    if (sel) { var g = app.querySelector(sel); if (g) { try { g.focus({ preventScroll: true }); } catch (e) { /* old browser */ } } }
  }

  // ---------- navigation (the phone's back button works too) ----------
  function go(index) { history.pushState({ sapa: 'q', i: index, m: state.mode }, ''); renderStep(index); window.scrollTo(0, 0); }
  function nextIndex(from) {
    for (var i = from + 1; i < STEPS.length; i++) if (stepVisible(STEPS[i], state.a)) return i;
    return -1;
  }
  function advance() {
    if (STEPS[state.index] && STEPS[state.index].id === 'menu') state.a.plans = state.a.plans || {};
    var n = nextIndex(state.index); if (n === -1) finish(); else go(n);
  }
  window.addEventListener('popstate', function (e) {
    var st = e.state;
    if (state.edit && !(st && st.sapa === 'e')) { cancelEdit(true); return; }
    if (st && st.sapa === 'e' && state.edit) { renderStep(st.i); window.scrollTo(0, 0); return; }
    if (st && st.sapa === 'q') { if (st.m) state.mode = st.m; renderStep(st.i); window.scrollTo(0, 0); }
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
      case 'start': startQuick(); return;
      case 'back': history.back(); return;
      case 'next': advance(); return;
      case 'finish': case 'finish-now': readNameStep(); finish(); return;
      case 'retake': startQuick(); return;
      case 'exact': startExact(); return;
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
      case 'plan': var pk = el.getAttribute('data-k'); a.plans = a.plans || {}; a.plans[pk] = !a.plans[pk]; refreshStep(); return;
      case 'club':
        if (a.clubs[id]) { delete a.clubs[id]; if (state.openDays === 'clubs.' + id + '.dates') state.openDays = null; }
        else { a.clubs[id] = clubDefaults(a, M.CLUBS[id]); state.openDays = 'clubs.' + id + '.dates'; }
        refreshStep(); return;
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
      case 'set': setPath(a, el.getAttribute('data-path'), JSON.parse(el.getAttribute('data-v'))); refreshStep(); return;
      case 'slnight': var sd = el.getAttribute('data-d'), si = a.slNights.indexOf(sd); if (si === -1) a.slNights.push(sd); else a.slNights.splice(si, 1); a.slNights.sort(); refreshStep(); return;
      case 'slpreset':
        SL_PRESETS.filter(function (x) { return x[0] === el.getAttribute('data-p'); }).forEach(function (x) { x[2].forEach(function (d) { if (d >= NOW && a.slNights.indexOf(d) === -1) a.slNights.push(d); }); });
        a.slNights.sort(); refreshStep(); return;
      case 'slclear': a.slNights = []; refreshStep(); return;
      case 'horizon': a.horizon = el.getAttribute('data-h'); state.result = M.forecast(a, OPTS); state.plan = null; refreshResults(a.horizon === 'december' ? 'Now counting December only.' : 'Now counting till payday.'); return;
      case 'edit': startEdit(el.getAttribute('data-step')); return;
      case 'edit-done': editDone(); return;
      case 'edit-cancel': cancelEdit(); return;
      case 'split-wa': sendSplit(+el.getAttribute('data-i')); return;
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

  var FOOD_OK = { family: ['pot', 'pot_out', 'chowdeck'], home: ['stock', 'cook_order', 'chowdeck'], away: ['cook_order', 'chowdeck', 'restaurants', 'gram'] };
  function pick(el) {
    var a = state.a, key = el.getAttribute('data-key'), v = JSON.parse(el.getAttribute('data-v'));
    a[key] = v;
    if (key === 'currency') { a.wallet = null; a.inflowAmount = null; }
    if (key === 'traveller') {
      a.currency = v === 'ijgb' ? null : 'NGN'; a.wallet = null; a.inflowAmount = null;
      if (!travelling(a)) { a.arrival = null; if (a.stay === 'shortlet' || a.stay === 'hotel') a.stay = null; }
      if (v === 'ijgb') { a.payday = null; a.inflowWhen = null; a.horizon = null; }
    }
    if (key === 'inflowWhen' && v === 'none') a.inflowAmount = null;
    if (key === 'stay' && a.food && FOOD_OK[homeKind(a)].indexOf(a.food) === -1) a.food = null;
    if (key === 'boatKind') { if (a.boatTrips == null) a.boatTrips = 1; if (v === 'private' && a.boatSplit == null) a.boatSplit = 10; }
    if (key === 'crew') { // re-apply the crew's defaults to shows and clubs already picked
      var c = D.crews[v] || D.crews.solo;
      Object.keys(a.picks).forEach(function (id) { a.picks[id].qty = c.plusOne ? 2 : 1; a.picks[id].free = !!c.invited; });
      Object.keys(a.clubs).forEach(function (id) {
        var x = a.clubs[id];
        if (c.invited) x.pay = 'settings'; else if (x.pay === 'settings') x.pay = 'split';
      });
      if (v !== 'couple' && v !== 'sponsored') a.partnerGift = null;
    }
    if (key === 'qhorizon') { a.payday = v === 'salary' ? '2027-01-25' : 'none'; a.horizon = v === 'december' ? 'december' : 'payday'; }
    if (key === 'vibe' || (key === 'crew' && state.mode === 'quick' && a.vibe)) state.a = M.vibePlan(a, a.vibe, OPTS);
    var s = STEPS[state.index];
    refreshStep();
    if (s.auto && !state.edit && isComplete(s, state.a)) { clearTimeout(autoTimer); autoTimer = setTimeout(advance, 320); }
  }

  var liveTimer;
  app.addEventListener('input', function (ev) {
    var el = ev.target, field = el.getAttribute && el.getAttribute('data-field');
    if (!field) return;
    if (field === 'drinks') { typedDrinks(el); return; }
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
      if (field === 'wallet' && state.mode === 'quick' && state.a.vibe) state.a = M.vibePlan(state.a, state.a.vibe, OPTS);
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
    liveTimer = setTimeout(function () { var live = app.querySelector('.live'); if (live) live.outerHTML = liveBar(state.a); }, 450);
  }
  app.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return;
    var field = ev.target.getAttribute && ev.target.getAttribute('data-field');
    if (field === 'wallet' && state.a.wallet != null) { if (state.edit) editDone(); else advance(); }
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

  // ---------- two ways in: 30 seconds, then exact if they want ----------
  function startQuick() {
    S.event('start');
    state.mode = 'quick'; state.openDays = null; state.a = fresh(); state.a.traveller = 'local'; state.a.currency = 'NGN';
    state.live = null; state.liveMsg = null; state.result = null; state.original = null; state.plan = null; state.checkin = null; state.edit = null; state.swapAvoid = [];
    go(firstStep());
  }
  function startExact() {
    state.mode = 'exact'; state.openDays = null; state.edit = null; state.live = null; state.liveMsg = null;
    go(firstStep());
  }

  // ---------- changing one part of the plan from the results ----------
  function startEdit(stepId) {
    var i = stepIndex(stepId);
    state.mode = 'exact'; // changes always use the full screens
    if (i === -1 || !stepVisible(STEPS[i], state.a)) return;
    state.edit = { snapshot: M.clone(state.a), queue: [], wasPlans: M.clone(state.a.plans || {}) };
    history.pushState({ sapa: 'e', i: i }, '');
    renderStep(i); window.scrollTo(0, 0);
  }
  function editDone() {
    var e = state.edit, a = state.a;
    if (!e) return;
    var cur = STEPS[state.index] || {};
    if (cur.id === 'menu') {
      a.plans = a.plans || {};
      MENU.forEach(function (m) { if (a.plans[m[0]] && !e.wasPlans[m[0]] && e.queue.indexOf(m[0]) === -1) e.queue.push(m[0]); });
      e.wasPlans = M.clone(a.plans);
    }
    // anything the change made incomplete gets asked before the forecast updates
    visibleSteps(a).forEach(function (x) { if (x.id !== 'name' && x.id !== cur.id && !isComplete(x, a) && e.queue.indexOf(x.id) === -1) e.queue.push(x.id); });
    while (e.queue.length) {
      var ni = stepIndex(e.queue.shift());
      if (ni !== -1 && ni !== state.index && (!STEPS[ni].when || STEPS[ni].when(a))) { history.replaceState({ sapa: 'e', i: ni }, ''); renderStep(ni); window.scrollTo(0, 0); return; }
    }
    state.edit = null;
    state.result = M.forecast(a, OPTS); state.plan = null; state.original = null;
    history.replaceState({ sapa: 'r' }, '');
    refreshResults('Forecast updated.');
  }
  function cancelEdit(fromPop) {
    var e = state.edit; if (!e) return;
    state.a = e.snapshot; state.edit = null;
    if (!fromPop) history.replaceState({ sapa: 'r' }, '');
    renderResults(); window.scrollTo(0, 0);
  }

  // ---------- results ----------
  function finish() {
    var a = state.a, fast = state.mode === 'quick' || !!state.checkin;
    if (state.mode === 'exact' && a.vibe) a.exact = true;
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
    var wait = new Promise(function (r) { setTimeout(r, reduce ? 300 : fast ? 1400 : 2600); });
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
      var card = ART.renderCard(state.result, { name: state.a.name, crew: state.a.crew, url: url, handle: CFG.handle });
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
    var quickPlan = !!a.vibe && !a.exact;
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
        verdictHTML(r.verdict) +
        '<button class="btn btn-primary btn-block" data-action="share" type="button">Share my forecast</button>' +
        (quickPlan ? '<section class="exact-cta"><p class="r-label">This was the 30-second version</p>' +
          '<p class="exact-text">We planned your December from your vibe. Make it exact: your own shows, club nights and beach days, with every answer already filled in. Change what’s wrong, skip the rest.</p>' +
          '<button class="btn btn-quiet btn-block" data-action="exact" type="button">Make it exact</button></section>'
          : '<div class="edit-row"><p class="r-label">Change your plans</p><div class="chips">' + visibleSteps(a, 'exact').filter(function (st) { return STEP_NAMES[st.id]; }).map(function (st) {
            return '<button type="button" class="chip" data-action="edit" data-step="' + st.id + '">' + esc(STEP_NAMES[st.id]) + '</button>';
          }).join('') + '</div></div>') +
        '<nav class="tabs" role="tablist" aria-label="Forecast details">' + [['roadmap', 'Road map'], ['forecast', 'Chart'], ['save', 'Save me'], ['alerts', 'Alerts'], ['group', 'Group']].map(function (t) {
          return '<button type="button" role="tab" class="tab" data-action="tab" data-tab="' + t[0] + '" aria-selected="' + (state.tab === t[0]) + '">' + t[1] + '</button>';
        }).join('') + '</nav>' +
        '<section class="panel" id="panel" role="tabpanel"></section>' +
        '<section><h2 class="r-h">Your card</h2>' +
          (a.name ? '' : '<div class="amount card-name"><label class="visually-hidden" for="cardname">Your name for the card</label><input class="textfield" id="cardname" maxlength="20" autocomplete="given-name" placeholder="Put your name on the card">' +
            '<button class="btn btn-quiet" data-action="card-name" type="button">Add</button></div>') +
          '<img class="share-card" ' + (state.cardUrl ? 'src="' + state.cardUrl + '" ' : '') + 'alt="Your Sapa Forecast card: ' + esc(r.persona.name) + ', ' + esc(r.sapaDate ? 'sapa lands ' + M.fmtDate(r.sapaDate) : 'no sapa landfall') + '">' +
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
        var st = stepForCat(t.cat, state.a);
        return '<li><div class="threat-row"><span class="threat-name">' + esc(t.label) + '</span><span class="threat-amt">' + money(t.amount) + '</span></div><div class="bar"><i style="width:' + Math.max(4, Math.round(t.amount / maxAmt * 100)) + '%"></i></div>' +
          (st && stepIndex(st) !== -1 && (!STEPS[stepIndex(st)].when || STEPS[stepIndex(st)].when(state.a)) ? '<button type="button" class="linkish threat-edit" data-action="edit" data-step="' + st + '">Change this</button>' : '') + '</li>';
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
      ' Planned with Sapa Forecast: ' + SITE;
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
  function cardFile() { if (!state.cardBlob) return null; try { return new File([state.cardBlob], 'sapa-forecast.png', { type: 'image/png' }); } catch (e) { return null; } }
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
    return keepImage(state.card, state.cardUrl, 'sapa-forecast.png', 'Your Sapa Forecast card');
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
      partner_gift: a.crew === 'couple' || a.crew === 'sponsored' ? a.partnerGift : null,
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
  renderHome();
})();
