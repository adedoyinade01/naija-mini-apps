/*
 * Sapa Forecast engine. Pure functions: answers in, day-by-day forecast out.
 * Works in the browser (window.SapaModel) and in Node (require) for tests.
 */
(function (root) {
  'use strict';

  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.SAPA_DATA;

  // ---------- dates: ISO 'YYYY-MM-DD' strings, UTC maths so time zones never bite ----------
  var DAY = 86400000;
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function toUTC(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function fromUTC(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return fromUTC(toUTC(s) + n * DAY); }
  function daysBetween(a, b) { return Math.round((toUTC(b) - toUTC(a)) / DAY); }
  function dateRange(a, b) { var out = []; for (var s = a; s <= b; s = addDays(s, 1)) out.push(s); return out; }
  function fmtDate(s) { var d = new Date(toUTC(s)); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
  function fmtShort(s) { var d = new Date(toUTC(s)); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate(); }
  function fmtDayMonth(s) { var d = new Date(toUTC(s)); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
  function todayLagos() { return new Date(Date.now() + 3600000).toISOString().slice(0, 10); }

  // ---------- money ----------
  function trimNum(x, dp) { return String(+x.toFixed(dp)); }
  function fmtNaira(n) {
    var neg = n < 0, a = Math.abs(n), s;
    if (a >= 1e9) s = trimNum(a / 1e9, a >= 1e10 ? 1 : 2) + 'bn';
    else if (a >= 1e6) s = trimNum(a / 1e6, a >= 1e7 ? 1 : 2) + 'm';
    else if (a >= 1e3) s = Math.round(a / 1e3) + 'k';
    else s = String(Math.round(a));
    return (neg ? '−' : '') + '₦' + s;
  }
  function fmtNairaFull(n) { return (n < 0 ? '−' : '') + '₦' + Math.round(Math.abs(n)).toLocaleString('en-US'); }
  function fmtMoney(amount, currency) {
    if (currency === 'NGN' || !currency) return fmtNaira(amount);
    return (D.currencySymbol[currency] || '') + Math.round(amount).toLocaleString('en-US');
  }
  function toNaira(amount, currency) { return (amount || 0) * (D.fx[currency || 'NGN'] || 1); }

  var EVENTS = {}; D.events.forEach(function (e) { EVENTS[e.id] = e; });
  function clone(a) { return JSON.parse(JSON.stringify(a)); }

  // ---------- weather ----------
  var WEATHER = {
    flush: { label: 'Flush' }, fair: { label: 'Mostly flush' }, cloudy: { label: 'Cloudy' },
    drizzle: { label: 'Sapa drizzle' }, storm: { label: 'Sapa storm' }
  };
  function weatherFor(frac) {
    if (frac >= 0.75) return 'flush';
    if (frac >= 0.5) return 'fair';
    if (frac >= 0.25) return 'cloudy';
    if (frac >= 0) return 'drizzle';
    return 'storm';
  }

  var THREAT_PHRASE = {
    shows: 'a heavy concert front', clubs: 'bottle-service thunderstorms', mint: 'a mint-note blizzard', owambe: 'a band of aso-ebi showers',
    stay: 'shortlet humidity', transport: 'Bolt surge winds', food: 'a small chops heatwave', glam: 'a drip-and-glam heatwave',
    beach: 'beach-house sunburn', boat: 'choppy boat-cruise waters', jams: 'street-jam thunder', impromptu: '“just one drink” squalls',
    latenight: '3am shawarma fog', family: 'a black tax hailstorm', gift: 'a gift-shaped hailstone', crossover: 'crossover gusts',
    vibes: 'scattered “abeg send 5k” showers', januwary: 'a long Januwary drought'
  };

  // Order matters: group-chat links store the index. Only ever append.
  var PERSONA_IDS = ['januwary_landlord', 'indoor_champion', 'champagne_plans', 'budget_baller', 'ijgb_menace', 'soft_life',
    'festival_rat', 'golden_circle', 'table_ambassador', 'club_commissioner', 'owambe_commissioner', 'lekki_landlord',
    'bolt_vip', 'traffic_resident', 'small_chops_minister', 'family_atm', 'cabana_correspondent', 'sponsor_season',
    'settings_babe', 'independent_era', 'sponsored_content', 'squad_treasurer', 'drip_minister',
    'odogwu', 'ilashe_landlord', 'chowdeck_warrior', 'street_jam_general', 'boat_captain', 'late_night_diner', 'just_one_drink'];

  var PERSONAS = {
    januwary_landlord: { name: 'Januwary Landlord', roast: 'When everybody dey cry for January, na you go dey approve loan requests.' },
    indoor_champion: { name: 'Indoor Champion', roast: 'AC on 16, jollof for fire, Netflix on repeat. Your account dey thank you.' },
    champagne_plans: { name: 'Champagne Plans, Zobo Budget', roast: 'Your plans na champagne, your account na zobo. Una never meet.' },
    budget_baller: { name: 'Budget Baller', roast: 'Detty December with danfo budget. We respect the hustle, but maths no dey lie.' },
    ijgb_menace: { name: 'IJGB Menace', roast: 'You land with accent, you go return with overdraft.' },
    soft_life: { name: 'Soft Life Strategist', roast: 'You go enjoy December and still pay rent for January? Abeg run class.' },
    festival_rat: { name: 'Festival Rat', roast: 'Your ticket app sabi you pass your mama.' },
    golden_circle: { name: 'Golden Circle Gang', roast: 'You no dey watch concert. Na concert dey watch you.' },
    table_ambassador: { name: 'Table Ambassador', roast: 'Sparklers, your name for LED screen, zero thought about January.' },
    club_commissioner: { name: 'Club Commissioner', roast: 'Bouncers know your name. Your bank sef know am, but for different reason.' },
    owambe_commissioner: { name: 'Owambe Commissioner', roast: 'You go attend more wedding this month pass the couple papa and mama.' },
    lekki_landlord: { name: 'Lekki Landlord (Temporary)', roast: 'You dey pay hotel money to sleep four hours. Landlord, temporary.' },
    bolt_vip: { name: 'Bolt’s Favourite Customer', roast: 'Surge pricing don hang your picture for their office wall.' },
    traffic_resident: { name: 'Third Mainland Resident', roast: 'You go spend more of December for traffic pass inside the party.' },
    small_chops_minister: { name: 'Small Chops Minister', roast: 'Every brunch spot for Island don cram your order.' },
    family_atm: { name: 'Family ATM', roast: 'Your “wetin you bring for me” list long pass your playlist.' },
    cabana_correspondent: { name: 'Cabana Correspondent', roast: 'Your December na 80% sand, 20% suya.' },
    sponsor_season: { name: 'Sponsor of the Season', roast: 'Two tickets, two plates, one salary. Love sweet, but love no dey pay rent.' },
    settings_babe: { name: 'Certified Settings Babe', roast: 'You no dey buy ticket, na invitation you dey receive. Your only expense na to look like say you belong.' },
    independent_era: { name: 'Independent Babe Era', roast: 'Your money, your plans, your Bolt. Nobody fit talk.' },
    sponsored_content: { name: 'Sponsored Content', roast: 'Your partner dey cover the outing. You dey cover looking like you deserve am.' },
    squad_treasurer: { name: 'Squad Treasurer', roast: 'Una split everything four ways, yet na you still pay pass.' },
    drip_minister: { name: 'Drip Minister', roast: 'You go spend more for outfit pass the event itself. Honestly, e worth am.' },
    odogwu: { name: 'Certified Odogwu', roast: 'You no dey spend money for club, you dey rain am. Mint vendor don save your number.' },
    ilashe_landlord: { name: 'Ilashe Landlord', roast: 'Beach house, boat, chef. You dey host half of Lagos and na you dey pay.' },
    chowdeck_warrior: { name: 'Chowdeck Warrior', roast: 'Riders know your gate code. Your kitchen na just decoration.' },
    street_jam_general: { name: 'Street Jam General', roast: 'Bring your own bottle, comot with three new friends. Street na your club.' },
    boat_captain: { name: 'Boat Cruise Captain', roast: 'Third Mainland traffic no fit you. You dey do December on top water.' },
    late_night_diner: { name: 'Jay’s Diner Board Member', roast: 'Every night end for 3am with shawarma. Your belle dey work night shift.' },
    just_one_drink: { name: '“Just One Drink” Ambassador', roast: 'You no dey plan to go out. You just dey end up outside.' }
  };

  var VERDICTS = {
    detty: { name: 'Certified Detty', line: 'Plenty enjoyment and the account still dey breathe. Who be your accountant?' },
    detty_dirty: { name: 'Detty now, Dirty later', line: 'December go detty. January go dirty well well.' },
    dry: { name: 'Dry December', line: 'Money survive, but vibes die. Na so you wan take do December?' },
    dirty: { name: 'Dirty December', line: 'You don broke and you no even enjoy am. Abeg rethink.' }
  };

  var CLUBS = {}; D.clubs.forEach(function (c) { CLUBS[c.id] = c; });
  var CLUB_RANK = {}; D.clubs.forEach(function (c, i) { CLUB_RANK[c.id] = i + 1; });
  var CLUB_TITLES = { settings: 'Settings', baller: 'Baller', big_baller: 'Big Baller', odogwu: 'Odogwu' };
  var TITLE_ORDER = ['settings', 'baller', 'big_baller', 'odogwu'];
  var BEACH_CLUBS = {}; D.prices.beachClubs.forEach(function (b) { BEACH_CLUBS[b[0]] = b[1]; });
  var AREA_NAME = { lekki: 'Lekki Phase 1', vi: 'VI or Ikoyi', ajah: 'Ajah side', mainland: 'the mainland' };

  function crewOf(a) { return D.crews[a.crew] || D.crews.solo; }
  function mult(a, cat) { var m = crewOf(a).mult || {}; return m[cat] != null ? m[cat] : 1; }
  function shares(a) { return crewOf(a).shares || 1; }          // a couple pays two shares of anything split
  function travelling(a) { return a.traveller === 'ijgb' || a.traveller === 'visitor'; }
  function plansOn(a, k) { return !a.plans || !!a.plans[k]; }     // no menu at all (old answers, tests) means everything counts

  // ---------- days people picked on a calendar ----------
  var ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
  function pickedDays(list) { // the days someone tapped, cleaned: real dates in the season, sorted, no repeats
    if (!Array.isArray(list)) return null;
    var seen = {};
    return list.filter(function (d) {
      if (typeof d !== 'string' || !ISO_DAY.test(d) || d < D.season.start || d > D.season.dettyEnd || seen[d]) return false;
      seen[d] = true; return true;
    }).sort();
  }
  function clubNightsCount(x) { var p = pickedDays(x.dates); return p ? p.length : clampInt(x.n, 0, 20, 0); }
  function beachCount(bp, k) { var p = pickedDays(bp[k + 'Dates']); return p ? p.length : clampInt(bp[k], 0, 8, 0); }
  // Planner cuts on picked days drop the earliest one: that's the money that leaves first.
  function dropFirstClubNight(x) { var p = pickedDays(x.dates); if (p) { x.dates = p.slice(1); x.n = x.dates.length; } else x.n -= 1; }
  function dropFirstBeachDay(bp, k) { var p = pickedDays(bp[k + 'Dates']); if (p) { bp[k + 'Dates'] = p.slice(1); bp[k] = p.length - 1; return p[0]; } bp[k] -= 1; return null; }

  // ---------- one night at a club ----------
  function clubTable(c, x) { return c.tables[clampInt(x.table, 0, c.tables.length - 1, 0)]; }
  function clubPay(x) { return x.pay === 'settings' ? 'settings' : x.pay === 'alone' ? 'alone' : 'split'; }
  function clubDrinks(c, x) { return Math.max(clubTable(c, x)[1], Math.round(+x.drinks || 0)); } // what the table spends; never below the minimum
  function paradeCost(c) { return D.prices.parade[c.tier] || D.prices.parade[2]; }
  function mintCost(x) {
    var b = clampInt(x.bundles, 0, 50, 0);
    return (x.mint === 200 || x.mint === 500) && b > 0 ? b * D.prices.mint[x.mint] * (1 + D.prices.mintPremium) : 0;
  }
  function titleFor(you, pay, mint) {
    var T = D.prices.titles;
    if (mint > 0 || you >= T.odogwu) return 'odogwu';
    if (pay === 'settings') return 'settings';
    return you >= T.bigBaller ? 'big_baller' : 'baller';
  }
  // The whole table for the night, this person's share, and the title it earns them.
  function lowerName(t) { return /^[A-Z]{2,}\b/.test(t) ? t : t.toLowerCase(); } // 'VIP table' stays VIP, 'Table' becomes 'table'
  function clubNight(a, c, x) {
    var pay = clubPay(x), people = pay === 'split' ? clampInt(x.split, 2, 20, 4) : 1;
    var drinks = clubDrinks(c, x);
    var tableTotal = drinks * (1 + D.prices.tableExtras) + (x.parade ? paradeCost(c) : 0);
    var mine = pay === 'settings' ? 0 : pay === 'alone' ? tableTotal : tableTotal / people * Math.min(shares(a), people);
    var mint = mintCost(x), you = mine + mint;
    return { table: clubTable(c, x), pay: pay, people: people, drinks: drinks, tableTotal: tableTotal, each: tableTotal / people,
      mine: mine, mint: mint, you: you, title: titleFor(you, pay, mint) };
  }
  function lastDay(a) {
    if (a.traveller === 'ijgb') return D.season.dettyEnd;          // flying back after the season
    if (a.horizon === 'december') return '2026-12-31';
    if (a.payday && a.payday !== 'none') return addDays(a.payday, -1);
    return D.season.end;
  }
  function bySize(table, n) { for (var i = 0; i < table.length; i++) if (n <= table[i][0]) return table[i][1]; return table[table.length - 1][1]; }
  function clampInt(x, lo, hi, dflt) { x = Math.round(+x); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt; }

  function shortletRate(beds, area, date) {
    var S = D.prices.shortlet;
    var f = date >= S.peakFrom && date <= S.peakTo ? S.peak : S.december;
    return (S.base[beds] || S.base[1]) * (S.area[area] || 1) * f;
  }
  // a stable shuffle of the season, so unplanned nights land on the same days every time
  var QUIET = (function () {
    var days = dateRange(D.season.start, D.season.dettyEnd), seed = 20261201;
    for (var i = days.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      var j = seed % (i + 1), t = days[i]; days[i] = days[j]; days[j] = t;
    }
    return days;
  })();

  // ---------- the forecast ----------
  function forecast(a, opts) {
    opts = opts || {};
    var P = D.prices, CAL = D.calendar, SEASON = D.season;
    var today = opts.today || todayLagos();
    var retro = false;
    var end = lastDay(a);

    var start = SEASON.start;
    if (today > start) start = today;
    if (travelling(a) && a.arrival && a.arrival > start) start = a.arrival;
    if (start > end) { start = SEASON.start; retro = true; }

    var dettyEnd = SEASON.dettyEnd;
    var days = dateRange(start, end);
    var items = {}, credits = {};
    days.forEach(function (d) { items[d] = []; });
    var inRange = function (d) { return d >= start && d <= end; };
    var inDetty = function (d) { return inRange(d) && d <= dettyEnd; };
    // ref ties a cost to the plan it came from (a show, a club night, a beach day), so the road map can total it, drop it or swap it
    var add = function (date, cat, label, amount, ref) {
      if (!items[date] || !(amount > 0)) return;
      var it = { cat: cat, label: label, amount: Math.round(amount) };
      if (ref) it.ref = ref;
      items[date].push(it);
    };
    // The road map's list of plans, free ones included (a settings table costs nothing but it's still a night out)
    var agenda = [], placed = { owambe: [], jam: [], boat: [] }; // placed: every day the pools chose, even outside the window
    var note = function (date, ref, label) { if (items[date]) agenda.push({ date: date, ref: ref, label: label }); };
    // A check-in re-runs the plan from today with the balance someone has now: one-off costs from before today are already paid
    var since = a.checkin && ISO_DAY.test(a.checkin.since || '') && a.checkin.since < start && !retro ? a.checkin.since : null;
    var credit = function (date, label, amount, refund) {
      if (!inRange(date) || !(amount > 0)) return;
      (credits[date] = credits[date] || []).push({ label: label, amount: Math.round(amount), refund: !!refund });
    };

    var isIJGB = a.traveller === 'ijgb';
    var svc = isIJGB ? P.ijgbTax : (a.traveller === 'fake' ? P.audacityTax : 0);
    var friend = P.friend[a.friend] || 0;
    var counts = { shows: 0, clubs: 0, owambe: 0, beach: 0, boat: 0, jams: 0, impromptu: 0, late: 0, shortletNights: 0, mintBundles: 0, parades: 0 };
    var outing = {}, big = {}, eventNight = {}, busy = {}, splits = [];
    var mark = function (d, isBig, isNight) { outing[d] = true; busy[d] = true; if (isBig) big[d] = true; if (isNight) eventNight[d] = true; };
    // The next free day from a priority list, falling back to any season day. Plans are laid on the whole season
    // whatever the forecast window, so choosing "December only" never pulls a January plan into December.
    var inSeason = function (d) { return d >= start && d <= dettyEnd; };
    var taker = function (list) {
      var pool = list.filter(inSeason);
      if (start <= dettyEnd) dateRange(start, dettyEnd).forEach(function (d) { if (pool.indexOf(d) === -1) pool.push(d); });
      var used = {};
      return function () {
        var d = pool.filter(function (x) { return !used[x] && !busy[x]; })[0] || pool.filter(function (x) { return !used[x]; })[0] || pool[0];
        if (d) used[d] = true;
        return d;
      };
    };

    // Shows and party nights: each pick has its own tier, ticket count and "someone else is paying".
    var picks = plansOn(a, 'shows') ? (a.picks || {}) : {};
    var chosen = Object.keys(picks).filter(function (id) { return EVENTS[id]; }).map(function (id) { return EVENTS[id]; });
    chosen.sort(function (x, y) { return x.dates.length - y.dates.length || (x.dates[0] < y.dates[0] ? -1 : 1); });
    var taken = {};
    chosen.forEach(function (e) {
      var options = e.dates.filter(inDetty);
      if (!options.length) return;
      var d = options.filter(function (x) { return !taken[x]; })[0] || options[0];
      (taken[d] = taken[d] || []).push(e.short);
      var p = picks[e.id] || {};
      var tier = e.tiers[Math.min(Math.max(p.tier || 0, 0), e.tiers.length - 1)];
      var qty = p.qty === 2 ? 2 : 1;
      var label = e.short + ': ' + tier[0] + (qty > 1 ? ' ×2' : '');
      var sref = { k: 'show', id: e.id };
      if (!p.free) add(d, 'shows', label, tier[1] * qty * (1 + P.ticketFees), sref);
      note(d, sref, e.short + ', ' + tier[0] + (qty > 1 ? ' ×2' : '') + (p.free ? ' (someone else is paying)' : ''));
      counts.shows++; mark(d, true, true);
    });
    // Clubs: which club, which table, who pays, the drinks, the parade and the mint
    var skipNye = a.crossover === 'party';
    var clubPool = taker(CAL.club.filter(function (d) { return !(skipNye && d === CAL.nye); }));
    var clubPlan = plansOn(a, 'clubs') ? (a.clubs || {}) : {};
    var clubTitle = null, drinksTotal = 0;
    Object.keys(clubPlan).forEach(function (id) {
      var c = CLUBS[id], x = clubPlan[id];
      if (!c || !x) return;
      var picked = pickedDays(x.dates), clubNights = picked ? picked.length : clampInt(x.n, 0, 20, 0);
      var night = clubNight(a, c, x), tname = night.table[0], parade = x.parade && night.pay !== 'settings' ? ' and the parade' : '';
      var bundles = clampInt(x.bundles, 0, 50, 0);
      for (var k = 0; k < clubNights; k++) {
        var d = picked ? picked[k] : clubPool();
        if (!d) break;
        if (!items[d]) continue; // a picked night outside the forecast: before you land, or January on "December only"
        if (picked) (taken[d] = taken[d] || []).push(c.name);
        var cref = { k: 'club', id: id, d: d };
        if (night.pay === 'settings') add(d, 'clubs', c.name + ': you’re on someone’s table', 0);
        else if (night.pay === 'alone') add(d, 'clubs', c.name + ': ' + tname + parade + ', on you', night.mine * (1 + svc) * (1 + friend), cref);
        else {
          add(d, 'clubs', c.name + ': ' + tname + parade + ', your share', night.mine * (1 + svc) * (1 + friend), cref);
          splits.push({ kind: 'club', label: c.name + ', ' + lowerName(tname) + parade, dates: [d], each: night.each, people: night.people, total: night.tableTotal });
        }
        note(d, cref, c.name + (night.pay === 'settings' ? ', on someone’s table' : night.pay === 'alone' ? ', ' + lowerName(tname) + parade + ' on you'
          : ', ' + lowerName(tname) + parade + ' split ' + night.people + ' ways') + (night.mint > 0 ? ', with mint' : ''));
        if (night.mint > 0) {
          add(d, 'mint', 'Mint: ' + bundles + ' × ₦' + (D.prices.mint[x.mint] / 1000) + 'k bundle' + (bundles > 1 ? 's' : ''), night.mint, cref);
          counts.mintBundles += bundles;
        }
        if (night.pay !== 'settings') { drinksTotal += night.mine; if (x.parade) counts.parades++; }
        if (!clubTitle || TITLE_ORDER.indexOf(night.title) > TITLE_ORDER.indexOf(clubTitle)) clubTitle = night.title;
        counts.clubs++; mark(d, true, true);
      }
    });

    // Owambes
    if (plansOn(a, 'owambe') && (a.owambes || 0) > 0) {
      var owStyle = a.owambeStyle || 'asoebi', owPool = taker(CAL.owambe), owPins = pickedDays(a.owambeDates) || [];
      owPins.slice(0, a.owambes).forEach(function (d) { if (items[d]) mark(d, true, false); }); // pinned days are taken before the pool looks
      for (var o = 0; o < a.owambes; o++) {
        var od = o < owPins.length ? owPins[o] : owPool(); if (!od) break; placed.owambe.push(od); if (!items[od]) continue;
        var oref = { k: 'owambe', n: o, d: od };
        add(od, 'owambe', owStyle === 'mine' ? 'Owambe gift' : owStyle === 'glam' ? 'Owambe, full glam' : 'Aso-ebi + gift', P.owambe[owStyle] * mult(a, 'owambe'), oref);
        note(od, oref, owStyle === 'mine' ? 'Owambe, in something you own' : owStyle === 'glam' ? 'Owambe, aso-ebi and full glam' : 'Owambe, in the aso-ebi');
        counts.owambe++; mark(od, true, false);
      }
    }

    // Beach: Ilashe beach houses, beach clubs and Tarkwa Bay, on Sundays and holidays
    var bp = plansOn(a, 'beach') ? (a.beachPlan || {}) : {};
    var beachPool = taker(CAL.beach);
    var BP = P.beach;
    // Picked days are used as they are; older plans without dates still get Sundays and holidays.
    var beachDay = function (k, i, name) {
      var p = pickedDays(bp[k + 'Dates']);
      if (!p) return beachPool();
      if (p[i] && items[p[i]]) (taken[p[i]] = taken[p[i]] || []).push(name);
      return p[i];
    };
    for (var il = 0; il < beachCount(bp, 'ilashe'); il++) {
      var idt = beachDay('ilashe', il, 'Ilashe'); if (!idt) break; if (!items[idt]) continue;
      var group = clampInt(bp.ilasheGroup, 2, 30, 10);
      var ilTotal = bySize(BP.ilasheHouse, group) + bySize(BP.ilasheBoat, group) + BP.ilashePerHead * group;
      var role = bp.ilasheRole || 'split', iref = { k: 'beach', b: 'ilashe', d: idt };
      if (role === 'baller') {
        add(idt, 'beach', 'Ilashe: house, boat and drinks for ' + group, ilTotal * (1 + svc), iref);
        add(idt, 'deposit', 'Ilashe caution fee', BP.ilasheCaution);
        credit(addDays(idt, 1), 'Ilashe caution fee back', BP.ilasheCaution, true);
      } else if (role === 'split') {
        add(idt, 'beach', 'Ilashe beach house, your share', ilTotal / group * Math.min(shares(a), group) * (1 + svc), iref);
        splits.push({ kind: 'ilashe', label: 'Ilashe beach house, boat and drinks', dates: [idt], each: ilTotal / group, people: group, total: ilTotal });
      }
      note(idt, iref, 'Ilashe beach house' + (role === 'baller' ? ', all on you' : role === 'settings' ? ', on someone’s settings' : ', split ' + group + ' ways'));
      counts.beach++; mark(idt, true, false);
    }
    for (var bc = 0; bc < beachCount(bp, 'bclub'); bc++) {
      var venue = BEACH_CLUBS[bp.bclubVenue] || BEACH_CLUBS.nautica;
      var bdt = beachDay('bclub', bc, venue.split(',')[0]); if (!bdt) break; if (!items[bdt]) continue;
      var bref = { k: 'beach', b: 'bclub', d: bdt };
      if (bp.bclubMode === 'daybed') {
        var bTotal = BP.clubDaybed * (1 + P.tableExtras), bPeople = clampInt(bp.bclubSplit, 1, 12, 4);
        add(bdt, 'beach', venue.split(',')[0] + ': day bed' + (bPeople > 1 ? ', your share' : ''), bTotal / bPeople * Math.min(shares(a), bPeople) * (1 + svc), bref);
        if (bPeople > 1) splits.push({ kind: 'beachclub', label: venue.split(',')[0] + ' day bed', dates: [bdt], each: bTotal / bPeople, people: bPeople, total: bTotal });
        note(bdt, bref, venue.split(',')[0] + ', day bed' + (bPeople > 1 ? ' split ' + bPeople + ' ways' : ''));
      } else {
        add(bdt, 'beach', venue.split(',')[0] + ': entry, food and drinks', BP.clubEntry * mult(a, 'beach') * (1 + svc), bref);
        note(bdt, bref, venue.split(',')[0] + ', entry, food and drinks');
      }
      counts.beach++; mark(bdt, true, false);
    }
    for (var tk = 0; tk < beachCount(bp, 'tarkwa'); tk++) {
      var tdt = beachDay('tarkwa', tk, 'Tarkwa Bay'); if (!tdt) break; if (!items[tdt]) continue;
      var lvl = BP.tarkwa[clampInt(bp.tarkwaLevel, 0, BP.tarkwa.length - 1, 0)], tref = { k: 'beach', b: 'tarkwa', d: tdt };
      add(tdt, 'beach', 'Tarkwa Bay: ' + lvl[0].split(':')[0].toLowerCase(), lvl[1] * mult(a, 'beach') * (1 + svc), tref);
      note(tdt, tref, 'Tarkwa Bay, ' + lvl[0].split(':')[0].toLowerCase());
      counts.beach++; mark(tdt, true, false);
    }

    // Boat cruise
    var boatTrips = plansOn(a, 'boat') && a.boatKind ? clampInt(a.boatTrips, 0, 4, 1) : 0;
    var boatPool = taker(CAL.boat), boatPins = pickedDays(a.boatDates) || [];
    boatPins.slice(0, boatTrips).forEach(function (d) { if (items[d]) mark(d, true, false); });
    for (var bt = 0; bt < boatTrips; bt++) {
      var bd = bt < boatPins.length ? boatPins[bt] : boatPool(); if (!bd) break; placed.boat.push(bd); if (!items[bd]) continue;
      var btref = { k: 'boat', n: bt, d: bd };
      if (a.boatKind === 'private') {
        var pTotal = P.boat.privateHire + P.boat.privateDrinks, pPeople = clampInt(a.boatSplit, 1, 20, 10);
        add(bd, 'boat', 'Private boat cruise' + (pPeople > 1 ? ', your share' : ''), pTotal / pPeople * Math.min(shares(a), pPeople) * (1 + svc), btref);
        if (pPeople > 1) splits.push({ kind: 'boat', label: 'Private boat cruise', dates: [bd], each: pTotal / pPeople, people: pPeople, total: pTotal });
      } else if (a.boatKind === 'ticket' || a.boatKind === 'allin') {
        add(bd, 'boat', a.boatKind === 'allin' ? 'Boat cruise, all-inclusive' : 'Boat party ticket', P.boat[a.boatKind] * mult(a, 'boat') * (1 + svc), btref);
      }
      note(bd, btref, a.boatKind === 'private' ? 'Private boat cruise' + (pPeople > 1 ? ', split ' + pPeople + ' ways' : '') : a.boatKind === 'allin' ? 'All-inclusive boat cruise'
        : a.boatKind === 'invited' ? 'Boat cruise, you’re invited' : 'Boat party');
      counts.boat++; mark(bd, true, false);
    }

    // Street jams
    if (plansOn(a, 'jams') && (a.jams || 0) > 0) {
      var J = P.jams, drink = a.jamDrink || 'byob', jamPool = taker(CAL.jams), jamPins = pickedDays(a.jamDates) || [];
      jamPins.slice(0, Math.min(a.jams, 10)).forEach(function (d) { if (items[d]) mark(d, false, true); });
      var jamCost = drink === 'buy' ? J.entry + J.bottle * (1 + J.markup) : drink === 'settings' ? J.settings : J.entry + J.bottle + J.mixers;
      var jamLabel = drink === 'buy' ? 'Street jam, bought a bottle there' : drink === 'settings' ? 'Street jam, on someone’s settings' : 'Street jam, brought my own bottle';
      for (var jm = 0; jm < Math.min(a.jams, 10); jm++) {
        var jd = jm < jamPins.length ? jamPins[jm] : jamPool(); if (!jd) break; placed.jam.push(jd); if (!items[jd]) continue;
        add(jd, 'jams', jamLabel, jamCost * mult(a, 'jams') * (1 + svc), { k: 'jam', n: jm, d: jd });
        note(jd, { k: 'jam', n: jm, d: jd }, jamLabel);
        counts.jams++; mark(jd, false, true);
      }
    }

    // Crossover night
    if (a.crossover && inDetty(CAL.nye)) {
      var xo = (P.crossover[a.crossover] || 0) * mult(a, 'crossover');
      if (a.crossover === 'party' || a.crossover === 'beach') xo *= (1 + svc);
      var xlabel = { service: 'Crossover service', party: 'Crossover party', beach: 'Beach countdown' }[a.crossover] || '';
      add(CAL.nye, 'crossover', xlabel, xo, { k: 'crossover' });
      if (a.crossover !== 'sleep') { mark(CAL.nye, true, a.crossover === 'party'); note(CAL.nye, { k: 'crossover' }, xlabel + (a.crossover === 'party' ? ' till 2027' : a.crossover === 'beach' ? ' and fireworks' : '')); }
    }

    // Where you sleep. Travellers sleep somewhere every night; locals can add shortlet nights.
    var SL = P.shortlet, slNight = {};
    var beds = clampInt(a.slBeds, 1, 4, 1), area = SL.area[a.slArea] ? a.slArea : 'lekki', slPeople = clampInt(a.slShare, 1, 10, 1);
    var slShareMine = Math.min(shares(a), slPeople) / slPeople;
    var nights = [];
    if (travelling(a) && a.stay === 'shortlet') nights = days.filter(function (d) { return d < dettyEnd; });
    else if (!travelling(a) && plansOn(a, 'shortlet') && Array.isArray(a.slNights)) {
      nights = a.slNights.filter(function (d) { return typeof d === 'string' && inRange(d) && d < dettyEnd; }).sort()
        .filter(function (d, i, arr) { return arr.indexOf(d) === i; });
    }
    if (travelling(a) && a.stay === 'hotel') {
      days.filter(function (d) { return d < dettyEnd; }).forEach(function (d) { add(d, 'stay', 'Hotel night', P.hotelPerNight * mult(a, 'stay')); });
    }
    if (nights.length) {
      var blocks = [];
      nights.forEach(function (d) { var b = blocks[blocks.length - 1]; if (b && addDays(b[b.length - 1], 1) === d) b.push(d); else blocks.push([d]); });
      blocks.forEach(function (b) {
        var blockTotal = 0;
        b.forEach(function (d) {
          var rate = shortletRate(beds, area, d), slref = travelling(a) ? null : { k: 'shortlet', d: d };
          blockTotal += rate;
          add(d, 'stay', 'Shortlet night, ' + beds + '-bed' + (slPeople > 1 ? ', your share' : ''), rate * slShareMine * mult(a, 'stay'), slref);
          if (slref) note(d, slref, 'Shortlet night, ' + beds + '-bed in ' + AREA_NAME[area] + (slPeople > 1 ? ', split ' + slPeople + ' ways' : ''));
          slNight[d] = true; counts.shortletNights++;
        });
        var caution = (SL.caution[beds] || SL.caution[1]) * slShareMine;
        add(b[0], 'deposit', 'Shortlet caution fee', caution);
        credit(addDays(b[b.length - 1], 1 + SL.refundAfter), 'Shortlet caution fee back', caution, true);
        add(b[0], 'food', 'Prince Ebeano run for the shortlet', SL.ebeano * slShareMine * (1 + svc));
        if (slPeople > 1) splits.push({ kind: 'shortlet', label: 'Shortlet, ' + AREA_NAME[area] + ', ' + beds + '-bed, ' + b.length + (b.length === 1 ? ' night' : ' nights'),
          dates: [b[0], addDays(b[b.length - 1], 1)], each: (blockTotal + SL.ebeano) / slPeople, people: slPeople, total: blockTotal + SL.ebeano });
      });
    }

    // Drip & glam: outfits and grooming for nights out
    var outDays = Object.keys(outing).sort();
    // New fits for the big nights out (shows, clubs, the crossover party), or for every outing: the first ones by date,
    // so dropping a plan never moves an outfit earlier in the month
    var fitDays = a.fits === 'every' ? Object.keys(big).sort().slice(0, P.maxFits) : a.fits === 'big' ? Object.keys(eventNight).sort().slice(0, P.bigNightFits) : [];
    fitDays.forEach(function (d) { add(d, 'glam', 'New fit', P.fitPrice); });
    var glam = P.glam[a.glam || 'none'] || P.glam.none;
    if (glam.perOuting) outDays.forEach(function (d) { add(d, 'glam', a.glam === 'full' ? 'Full glam' : 'Barber / light beat', glam.perOuting); });
    if (glam.season && outDays.length && !since) add(outDays[0], 'glam', 'Hair and nails for the season', glam.season);

    // Getting around: every outing, half a fare to eat out, airport pickup
    var fare = (P.transportPerOuting[a.transport] || 0) * (1 + svc) * mult(a, 'transport');
    var eatsOut = a.food === 'restaurants' || a.food === 'gram';
    var rideLabel = a.transport === 'car' ? 'Fuel & parking' : a.transport === 'driver' ? 'Driver & fuel' : a.transport === 'danfo' ? 'Danfo & keke' : 'Bolt rides';
    days.forEach(function (d) {
      if (d > dettyEnd) return;
      if (outing[d]) add(d, 'transport', rideLabel, fare);
      else if (eatsOut) add(d, 'transport', 'Ride to eat', fare * P.eatingOutTransport);
    });
    if (travelling(a) && !(since && (!a.arrival || a.arrival < start))) add(start, 'transport', 'Airport pickup', P.airportPickup);

    // Food depends on where you sleep. Shortlet nights eat like a shortlet. January is plain survival.
    var F = P.food;
    var home = a.stay === 'family' ? 'family' : (!travelling(a) || a.stay === 'home') ? 'home' : 'away';
    var foodMult = mult(a, 'food') * (1 + svc) * (1 + friend);
    var perDay = 0;
    if (a.food === 'pot_out') perDay = F.pot_out;
    else if (a.food === 'chowdeck') perDay = F.chowdeckOrder * (F.chowdeckPerDay[home] || 1);
    else if (a.food === 'cook_order') perDay = F.chowdeckOrder * F.cookOrderPerWeek / 7;
    else if (a.food === 'restaurants') perDay = F.restaurants;
    else if (a.food === 'gram') perDay = F.gram;
    var lastFoodDay = end < dettyEnd ? end : dettyEnd;
    if (a.food === 'stock' || a.food === 'cook_order') {
      var shopScale = home === 'away' ? 0.6 : 1;
      if (!since) add(start, 'food', 'Foodstuff shopping', F.stockShop * shopScale * (1 + svc)); // on a check-in the big shop is already done
      var topUp = addDays(since || start, 14);
      if (topUp >= start && topUp <= lastFoodDay) add(topUp, 'food', 'Foodstuff top-up', F.stockTopUp * shopScale * (1 + svc));
    }
    var janRate = P.januarySurvival[home === 'family' ? 'family' : 'home'];
    days.forEach(function (d) {
      if (d > dettyEnd) { add(d, 'januwary', 'Food & transport', janRate); return; }
      if (slNight[d] && !travelling(a)) add(d, 'food', 'Food at the shortlet', SL.foodPerDay * foodMult);
      else if (perDay) add(d, 'food', a.food === 'chowdeck' ? 'Chowdeck' : a.food === 'cook_order' ? 'Chowdeck now and then' : a.food === 'pot_out' ? 'Suya, shawarma and small chops' : 'Eating out', perDay * foodMult);
    });

    // Unplanned nights: impromptu link-ups, and the 3am food runs
    var seasonDays = dateRange(start, lastFoodDay).length;
    var weeks = seasonDays / 7;
    var used = {};
    // Link-ups take quiet days from the front of a fixed shuffle and 2am runs from the back, so the two never push each other around
    var quiet = QUIET.filter(function (d) { return inDetty(d) && !outing[d]; });
    var quietPick = function (fromBack) {
      var list = fromBack ? quiet.slice().reverse() : quiet, all = fromBack ? QUIET.slice().reverse() : QUIET;
      var d = list.filter(function (x) { return !used[x]; })[0] || all.filter(function (x) { return inDetty(x) && !used[x]; })[0];
      if (d) used[d] = true;
      return d;
    };
    var nImp = Math.round((+a.impromptu || 0) * weeks);
    for (var im = 0; im < nImp; im++) {
      var imd = quietPick(); if (!imd) break;
      // what kind of night it is follows the date, so dropping a plan elsewhere never reshuffles these
      var it = P.impromptu[(daysBetween(SEASON.start, imd) * 5 + 3) % P.impromptu.length];
      add(imd, 'impromptu', it[0], it[1] * mult(a, 'impromptu') * (1 + svc));
      counts.impromptu++; outing[imd] = true;
    }
    var lateCost = P.lateRun * mult(a, 'latenight') * (1 + svc);
    if (a.lateFood === 'always' || a.lateFood === 'sometimes') {
      Object.keys(eventNight).sort().forEach(function (d, i) {
        if (a.lateFood === 'sometimes' && !(+d.slice(8) % 2)) return;
        add(d, 'latenight', P.lateRunLabels[i % P.lateRunLabels.length], lateCost);
        counts.late++;
      });
    }
    var nBored = Math.round((+a.boredRuns || 0) * weeks);
    for (var br = 0; br < nBored; br++) {
      var brd = quietPick(true); if (!brd) break;
      add(brd, 'latenight', 'Bored at 2am: ' + P.lateRunLabels[(br + 1) % P.lateRunLabels.length].replace(' after the night out', ''), lateCost + fare * 0.5);
      counts.late++;
    }

    // Family, black tax and a gift for your babe
    var giftDay = inDetty(CAL.family) ? CAL.family : start;
    var famRule = P.family[a.family || 'none'] || P.family.none;
    var walletNgn = Math.max(0, toNaira(a.wallet, a.currency));
    // black tax follows what you had when you planned, not what's left at a check-in
    var famBase = since && a.checkin.base > walletNgn ? +a.checkin.base : walletNgn;
    var fam = Math.min(famRule.max, Math.max(famRule.min, famBase * famRule.pct)) * (isIJGB ? P.familyIjgbMultiplier : 1);
    add(giftDay, 'family', 'Family & gifts', fam, { k: 'family' });
    if (fam > 0) note(giftDay, { k: 'family' }, 'Family and gifts: ' + (FAM_LABEL[a.family || 'none'] || 'family'));
    if ((a.crew === 'couple' || a.crew === 'sponsored') && a.partnerGift) {
      add(giftDay, 'gift', 'Christmas gift for your babe', P.partnerGift[a.partnerGift] || 0, { k: 'gift' });
      if (P.partnerGift[a.partnerGift] > 0) note(giftDay, { k: 'gift' }, 'Christmas gift for your babe: ' + (GIFT_LABEL[a.partnerGift] || 'a gift'));
    }

    // Stuff you didn't plan: a slice of every season day's spending
    days.forEach(function (d) {
      if (d > dettyEnd) return;
      var sub = items[d].reduce(function (s, x) { return x.cat === 'deposit' ? s : s + x.amount; }, 0);
      add(d, 'vibes', 'Unplanned stuff', sub * P.vibesTax);
    });

    // Money still coming in
    var inflow = 0;
    if (a.inflowWhen && a.inflowWhen !== 'none' && inRange(a.inflowWhen) && a.inflowAmount > 0) {
      inflow = toNaira(a.inflowAmount, a.currency);
      credit(a.inflowWhen, 'Money in', inflow, false);
    }

    // ----- roll up -----
    var totals = {}; Object.keys(D.categories).forEach(function (k) { totals[k] = 0; });
    var balance = walletNgn, cap = walletNgn, cum = 0, sapaDate = null, peak = null, lastFlush = null, daysBroke = 0, held = 0;
    var spells = [], spell = null;
    var timeline = days.map(function (d) {
      var cr = credits[d] || [];
      var creditSum = cr.reduce(function (s, c) { return s + c.amount; }, 0);
      balance += creditSum;
      cap += cr.reduce(function (s, c) { return c.refund ? s : s + c.amount; }, 0);
      var spend = 0, real = 0;
      items[d].forEach(function (x) { spend += x.amount; if (x.cat !== 'deposit') { real += x.amount; totals[x.cat] = (totals[x.cat] || 0) + x.amount; } else held += x.amount; });
      cum += real; balance -= spend;
      var frac = cap > 0 ? balance / cap : (cum > 0 ? -1 : 0);
      var w = weatherFor(frac);
      if (balance < 0) {
        daysBroke++;
        if (!sapaDate) sapaDate = d;
        if (!spell) { spell = { from: d, to: d }; spells.push(spell); } else spell.to = d;
      } else spell = null;
      if (w === 'flush') lastFlush = d;
      if (d <= dettyEnd && (!peak || real > peak.spend)) peak = { date: d, spend: real };
      return { date: d, spend: spend, credit: creditSum, credits: cr, left: balance, frac: frac, weather: w, items: items[d] };
    });

    var moneyIn = walletNgn + inflow;
    var damage = cum;
    var ratio = moneyIn > 0 ? damage / moneyIn : (damage > 0 ? 99 : 0);
    var prob = Math.min(0.99, Math.max(0.01, 1 / (1 + Math.exp(-5 * (ratio - 1)))));
    var ranked = Object.keys(totals).filter(function (k) { return totals[k] > 0 && D.categories[k]; })
      .sort(function (x, y) { return totals[y] - totals[x]; })
      .map(function (k) { return { cat: k, label: D.categories[k], amount: totals[k] }; });
    var top = ranked.filter(function (r) { return r.cat !== 'vibes' && r.cat !== 'januwary'; })[0] || { cat: 'food', amount: 0 };

    var clashes = Object.keys(taken).filter(function (d) { return taken[d].length > 1; }).sort()
      .map(function (d) { return { date: d, names: taken[d] }; });

    var res = {
      start: start, end: end, retro: retro, payday: (!isIJGB && a.horizon !== 'december' && a.payday && a.payday !== 'none') ? a.payday : null,
      horizon: isIJGB ? 'flight' : a.horizon === 'december' ? 'december' : 'payday',
      hasJanuary: end > dettyEnd,
      wallet: walletNgn, inflow: inflow, moneyIn: moneyIn, damage: damage, left: balance, ratio: ratio, prob: prob,
      sapaDate: sapaDate, daysBroke: daysBroke, spells: spells, shortfall: Math.max(0, -balance),
      endWeather: timeline.length ? timeline[timeline.length - 1].weather : 'flush',
      timeline: timeline, totals: totals, ranked: ranked, top: top.cat,
      counts: counts, outings: outDays.length, clashes: clashes, peak: peak, lastFlush: lastFlush,
      minWageMonths: damage / D.minimumWage, splits: splits, depositsHeld: held,
      clubTitle: clubTitle, clubSpend: drinksTotal,
      agenda: agenda.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; }), placed: placed, since: since
    };
    res.personaId = pickPersona(a, res);
    res.persona = personaFor(res.personaId, a);
    res.severity = severity(ratio);
    res.verdict = verdict(a, res);
    res.narrative = narrative(res);
    return res;
  }

  function personaFor(id, a) {
    var p = PERSONAS[id] || PERSONAS.soft_life;
    var out = { id: id, name: p.name, roast: p.roast };
    var picks = plansOn(a, 'shows') ? a.picks : null;
    if (id === 'independent_era' && picks && (picks.fola || picks.bnxn)) {
      out.roast = (picks.fola ? 'FOLA on the 20th' : 'BNXN on the 19th') + ', your own money, zero “abeg send fare”. This is the era.';
    }
    return out;
  }

  function pickPersona(a, r) {
    var t = r.totals, topCat = r.top;
    var core = r.damage - t.vibes - t.januwary;
    var topShare = core > 0 ? t[topCat] / core : 0;
    var c = r.counts;
    var outings = c.shows + c.clubs + c.owambe + c.beach + c.boat + c.jams;

    if ((t.mint > 0 && core > 0 && t.mint / core >= 0.2) || r.clubTitle === 'odogwu') return 'odogwu';
    if (a.crew === 'settings') return 'settings_babe';
    if (a.crew === 'couple') return 'sponsor_season';
    if (a.crew === 'sponsored') return 'sponsored_content';
    if (a.crew === 'independent') return 'independent_era';
    if (a.crew === 'squad') return 'squad_treasurer';
    if (r.ratio > 3) return 'champagne_plans';

    if (outings <= 2 && c.impromptu < 4 && topCat !== 'family' && (!r.clubTitle || r.clubTitle === 'settings')) return 'indoor_champion';
    if (r.moneyIn < 250000 && r.ratio > 1) return 'budget_baller';
    if (r.ratio < 0.6) return 'januwary_landlord';
    if (a.traveller === 'ijgb' && r.ratio > 1 && ['shows', 'clubs', 'stay'].indexOf(topCat) !== -1) return 'ijgb_menace';
    if (r.ratio <= 1 && topShare < 0.3) return 'soft_life';
    switch (topCat) {
      case 'shows': {
        var pricey = Object.keys(a.picks || {}).some(function (id) { return (a.picks[id].tier || 0) > 0; });
        return pricey ? 'golden_circle' : 'festival_rat';
      }
      case 'clubs': {
        var tables = Object.keys(a.clubs || {}).some(function (id) { var x = a.clubs[id]; return CLUBS[id] && x && clubNightsCount(x) > 0 && x.pay !== 'settings'; });
        return tables ? 'table_ambassador' : 'club_commissioner';
      }
      case 'mint': return 'odogwu';
      case 'owambe': return 'owambe_commissioner';
      case 'stay': return 'lekki_landlord';
      case 'transport': return a.transport === 'car' ? 'traffic_resident' : 'bolt_vip';
      case 'food': return a.food === 'chowdeck' ? 'chowdeck_warrior' : 'small_chops_minister';
      case 'glam': return 'drip_minister';
      case 'family': case 'gift': return 'family_atm';
      case 'beach': return (a.beachPlan && a.beachPlan.ilashe > 0 && a.beachPlan.ilasheRole === 'baller') ? 'ilashe_landlord' : 'cabana_correspondent';
      case 'boat': return 'boat_captain';
      case 'jams': return 'street_jam_general';
      case 'impromptu': return 'just_one_drink';
      case 'latenight': return 'late_night_diner';
      default: return r.ratio <= 1 ? 'soft_life' : 'club_commissioner';
    }
  }

  function severity(ratio) {
    if (ratio < 0.75) return 'Clear skies';
    if (ratio < 1) return 'Survivable clouds';
    if (ratio < 1.5) return 'Sapa storm warning';
    return 'Category 5 sapa';
  }

  // Detty or Dirty: how much fun you had, against how broke it left you.
  function verdict(a, r) {
    var c = r.counts;
    var fun = c.shows * 1.4 + c.clubs * 1.2 + c.beach * 1.2 + c.boat * 1.4 + c.jams + c.owambe * 0.8 + c.impromptu * 0.5 +
      c.late * 0.15 + c.shortletNights * 0.3 + (a.crossover === 'party' ? 1.5 : a.crossover === 'beach' ? 1 : 0);
    var funN = 1 - Math.exp(-fun / 6);                 // three good nights out already counts; the tenth adds less
    var pain = r.sapaDate ? Math.min(1, r.daysBroke / Math.max(10, r.timeline.length * 0.6)) : 0;
    var id = funN >= 0.45 ? (pain >= 0.25 ? 'detty_dirty' : 'detty') : (pain >= 0.25 ? 'dirty' : 'dry');
    var score = Math.max(3, Math.min(99, Math.round(100 * funN * (1 - 0.5 * pain))));
    return { id: id, score: score, name: VERDICTS[id].name, line: VERDICTS[id].line, fun: funN, pain: pain };
  }

  function narrative(r) {
    var parts = [];
    if (r.lastFlush === r.end) parts.push('Flush from start to finish.');
    else if (r.lastFlush && r.lastFlush !== r.start) parts.push('Flush conditions until ' + fmtDate(r.lastFlush) + '.');
    else if (r.lastFlush) parts.push('Flush for exactly one day. Enjoy ' + fmtDate(r.lastFlush) + '.');
    else parts.push('No sunshine in this forecast. You start under cloud.');
    if (r.peak && r.peak.spend > 0) parts.push('Main weather system: ' + THREAT_PHRASE[r.top] + '. Heaviest day: ' + fmtDate(r.peak.date) + ', when ' + fmtNaira(r.peak.spend) + ' leaves your account.');
    var by = r.horizon === 'flight' ? ' before you fly out.' : r.horizon === 'december' ? ' before the year ends.' : r.payday ? ' before January salary.' : ' by the end of January.';
    if (r.sapaDate) {
      var before = daysBetween(r.sapaDate, '2026-12-25');
      var when = before > 0 ? ', ' + before + (before === 1 ? ' day' : ' days') + ' before Christmas' : before === 0 ? ', on Christmas Day itself' : '';
      parts.push('Sapa makes landfall ' + fmtDate(r.sapaDate) + when + '.');
      if (r.spells.length > 1) parts.push('Money coming in pulls you out on ' + fmtDate(addDays(r.spells[0].to, 1)) + ', but sapa returns ' + fmtDate(r.spells[1].from) + '.');
      else if (r.spells.length === 1 && r.spells[0].to < r.end) parts.push('Money coming in rescues you on ' + fmtDate(addDays(r.spells[0].to, 1)) + '.');
      parts.push('That’s ' + r.daysBroke + (r.daysBroke === 1 ? ' day' : ' days') + ' broke' + by);
    } else {
      parts.push(r.horizon === 'flight' ? 'No landfall expected. You fly out with ' + fmtNaira(r.left) + ' still standing.'
        : 'No landfall expected. You reach ' + (r.horizon === 'december' ? '31 December' : r.payday ? 'payday on ' + fmtDate(r.payday) : 'the end of January') + ' with ' + fmtNaira(r.left) + ' still standing.');
    }
    return parts.join(' ');
  }

  // Which sky the whole result is painted in.
  function skyFor(r) {
    if (r.sapaDate) return r.ratio >= 1.5 ? 'storm' : 'drizzle';
    if (r.endWeather === 'flush') return 'flush';
    if (r.endWeather === 'fair') return 'fair';
    return 'cloudy';
  }

  // Seven days worth showing on the card: start, the big nights, landfall, the end.
  function stripDays(r, n) {
    n = n || 7;
    var tl = r.timeline, byDate = {};
    tl.forEach(function (d) { byDate[d.date] = d; });
    var want = [r.start, '2026-12-18', '2026-12-25', '2026-12-31', r.end];
    if (r.sapaDate) want.push(r.sapaDate);
    if (r.spells.length > 1) want.push(r.spells[1].from);
    var picked = want.filter(function (d, i) { return byDate[d] && want.indexOf(d) === i; }).sort();
    while (picked.length > n) {
      var idx = picked.findIndex(function (d, i) { return i > 0 && [r.start, r.end, r.sapaDate].indexOf(d) === -1; });
      picked.splice(idx, 1);
    }
    if (picked.length < n) {
      var pool = tl.map(function (d) { return d.date; }).filter(function (d) { return picked.indexOf(d) === -1; });
      var need = Math.min(n - picked.length, pool.length);
      for (var k = 0; k < need; k++) picked.push(pool[Math.floor((k + 0.5) * pool.length / need)]);
      picked.sort();
    }
    return picked.map(function (d) { return byDate[d]; });
  }

  // ---------- save me: the smallest set of changes that gets you to a target date ----------
  function reached(r, target) {
    var limit = targetLimit(target);
    return !r.timeline.some(function (d) { return d.left < 0 && d.date <= limit; });
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  var FOOD_LABEL = { gram: 'a new spot every day', restaurants: 'brunches and restaurants', chowdeck: 'Chowdeck every day', cook_order: 'cooking, with Chowdeck now and then',
    stock: 'cooking from your foodstuff', pot_out: 'Mama’s pot plus suya', pot: 'Mama’s pot only' };
  var OW_LABEL = { glam: 'the full glam package', asoebi: 'buying the aso-ebi', mine: 'wearing what you already have' };
  var FAM_LABEL = { village: 'the whole family group chat', siblings: 'parents, siblings and that aunty', parents: 'just your parents', none: 'sending love instead of money (brave)' };
  var GIFT_LABEL = { iphone: 'the iPhone', staycation: 'a staycation', perfume: 'perfume and flowers', vibes: 'a card and good vibes' };
  var RIDE_LABEL = { driver: 'a driver', bolt: 'Bolt everywhere', danfo: 'BRT and danfo on the smaller nights', car: 'your car' };
  var BOAT_LABEL = { private: 'a private boat', allin: 'an all-inclusive cruise', ticket: 'a boat party ticket' };
  var IMP_LABEL = { 5: 'most nights', 2.5: 'two or three times a week', 1: 'once a week', 0: 'never' };
  var LATE_LABEL = { always: 'after every night out', sometimes: 'after some nights out', never: 'never' };
  var AREA_DOWN = { vi: 'lekki', lekki: 'ajah' };

  // Every move describes the change against the ORIGINAL plan, so repeated moves merge into one step.
  function moves(a, o) {
    o = o || a;
    var out = [];
    var add = function (key, label, cost, apply) { out.push({ key: key, label: label, cost: cost, apply: apply }); };
    if (plansOn(a, 'shows')) Object.keys(a.picks || {}).forEach(function (id) {
      var e = EVENTS[id], p = a.picks[id];
      if (!e || p.free) return;
      var origTier = o.picks && o.picks[id] ? o.picks[id].tier || 0 : p.tier || 0;
      if ((p.tier || 0) > 0) add('tier:' + id, e.short + ': ' + e.tiers[0][0] + ' instead of ' + e.tiers[origTier][0], 1, function (x) { x.picks[id].tier = 0; return x; });
      add('drop:' + id, 'Skip ' + e.short, e.tags.indexOf('headliner') !== -1 ? 3 : 2.2, function (x) { delete x.picks[id]; return x; });
    });

    if (plansOn(a, 'clubs')) Object.keys(a.clubs || {}).forEach(function (id) {
      var c = CLUBS[id], x = a.clubs[id], ox = (o.clubs && o.clubs[id]) || x;
      if (!c || !x || !(clubNightsCount(x) > 0)) return;
      var paying = x.pay !== 'settings', ti = clampInt(x.table, 0, c.tables.length - 1, 0), oti = clampInt(ox.table, 0, c.tables.length - 1, 0);
      if (paying && x.parade) add('cparade:' + id, 'No parade at ' + c.name + '. Your name can rest from the LED board.', 0.7, function (y) { y.clubs[id].parade = false; return y; });
      if (paying && ti > 0) add('ctable:' + id, c.name + ': ' + c.tables[ti - 1][0] + ' instead of ' + c.tables[oti][0], 1.2,
        function (y) { var z = y.clubs[id]; z.table = clampInt(z.table, 0, c.tables.length - 1, 0) - 1; return y; });
      var floor = clubTable(c, x)[1], dr = clubDrinks(c, x);
      if (paying && dr > floor) {
        var lower = D.prices.drinksPresets.filter(function (v) { return v >= floor && v < dr; }).pop() || floor;
        add('cdrinks:' + id, c.name + ': ' + fmtNaira(lower) + ' on drinks instead of ' + fmtNaira(clubDrinks(c, ox)), 1,
          function (y) { var z = y.clubs[id], f = clubTable(c, z)[1], cur = clubDrinks(c, z);
            z.drinks = D.prices.drinksPresets.filter(function (v) { return v >= f && v < cur; }).pop() || f; return y; });
      }
      if (x.pay === 'alone') add('cpay:' + id, c.name + ': split the table four ways instead of paying alone', 1.4, function (y) { y.clubs[id].pay = 'split'; y.clubs[id].split = 4; return y; });
      if (x.pay === 'split' && (x.split || 4) < 10) add('cshare:' + id, c.name + ': split the table ' + ((x.split || 4) + 1) + ' ways instead of ' + (ox.split || 4), 0.9, function (y) { y.clubs[id].split = (y.clubs[id].split || 4) + 1; return y; });
      var cn = clubNightsCount(x);
      if (cn > 1) add('cnights:' + id, c.name + ': ' + plural(cn - 1, 'night') + ' instead of ' + clubNightsCount(ox), 1.6, function (y) { dropFirstClubNight(y.clubs[id]); return y; });
      else if (paying) add('cdrop:' + id, 'Skip ' + c.name, 2, function (y) { delete y.clubs[id]; return y; });
      if (x.mint === 500 && x.bundles > 0) add('mintnote:' + id, 'Mint at ' + c.name + ': ₦200k bundles instead of ₦500k', 0.6, function (y) { y.clubs[id].mint = 200; return y; });
      else if (x.mint && x.bundles > 1) add('mintqty:' + id, 'Mint at ' + c.name + ': ' + plural(x.bundles - 1, 'bundle') + ' a night instead of ' + ox.bundles, 0.7, function (y) { y.clubs[id].bundles -= 1; return y; });
      else if (x.mint && x.bundles === 1) add('mintoff:' + id, 'No mint at ' + c.name + '. The DJ will survive.', 0.9, function (y) { y.clubs[id].mint = 0; y.clubs[id].bundles = 0; return y; });
    });

    var owDown = { glam: 'asoebi', asoebi: 'mine' };
    if (plansOn(a, 'owambe') && (a.owambes || 0) > 0 && owDown[a.owambeStyle]) add('ow:style', 'Owambes: ' + OW_LABEL[owDown[a.owambeStyle]] + ' instead of ' + OW_LABEL[o.owambeStyle], 1.2, function (x) { x.owambeStyle = owDown[x.owambeStyle]; return x; });
    if (plansOn(a, 'owambe') && (a.owambes || 0) > 1) add('ow:half', plural(Math.floor(a.owambes / 2), 'owambe') + ' instead of ' + o.owambes, 2, function (x) { x.owambes = Math.floor(x.owambes / 2); return x; });

    var bp = a.beachPlan || {}, obp = o.beachPlan || {};
    if (plansOn(a, 'beach')) {
      var nIl = beachCount(bp, 'ilashe'), nBc = beachCount(bp, 'bclub'), nTk = beachCount(bp, 'tarkwa');
      if (nIl > 0 && bp.ilasheRole === 'baller') add('ilrole', 'Ilashe: split it ' + (bp.ilasheGroup || 10) + ' ways instead of paying for everyone', 1.5, function (x) { x.beachPlan.ilasheRole = 'split'; return x; });
      if (nIl > 0) add('il2tk', 'Tarkwa Bay with full settings instead of an Ilashe beach house', 1.6, function (x) {
        var y = x.beachPlan, day = dropFirstBeachDay(y, 'ilashe');
        if (day && pickedDays(y.tarkwaDates)) { y.tarkwaDates = pickedDays(y.tarkwaDates.concat([day])); y.tarkwa = y.tarkwaDates.length; }
        else if (day) { y.tarkwaDates = [day]; y.tarkwa = 1; }
        else y.tarkwa = (y.tarkwa || 0) + 1;
        y.tarkwaLevel = Math.max(y.tarkwaLevel || 0, 2); return x; });
      if (nBc > 0 && bp.bclubMode === 'daybed') add('bcmode', 'Beach club: entry and drinks instead of a day bed', 1.2, function (x) { x.beachPlan.bclubMode = 'entry'; return x; });
      if (nBc > 1) add('bcnum', 'Beach club ' + plural(nBc - 1, 'time') + ' instead of ' + beachCount(obp, 'bclub'), 1.4, function (x) { dropFirstBeachDay(x.beachPlan, 'bclub'); return x; });
      if (nTk > 0 && (bp.tarkwaLevel || 0) > 0) add('tklvl', 'Tarkwa Bay: ' + D.prices.beach.tarkwa[bp.tarkwaLevel - 1][0].split(':')[0].toLowerCase() + ' instead of ' + D.prices.beach.tarkwa[obp.tarkwaLevel || 0][0].split(':')[0].toLowerCase(), 1, function (x) { x.beachPlan.tarkwaLevel -= 1; return x; });
      if (nTk > 1) add('tknum', plural(nTk - 1, 'Tarkwa trip') + ' instead of ' + beachCount(obp, 'tarkwa'), 1.3, function (x) { dropFirstBeachDay(x.beachPlan, 'tarkwa'); return x; });
    }

    var boatDown = { private: 'allin', allin: 'ticket' };
    if (plansOn(a, 'boat') && boatDown[a.boatKind]) add('boatkind', 'Boat cruise: ' + BOAT_LABEL[boatDown[a.boatKind]] + ' instead of ' + BOAT_LABEL[o.boatKind], 1.2, function (x) { x.boatKind = boatDown[x.boatKind]; return x; });
    if (plansOn(a, 'boat') && a.boatKind === 'private' && (a.boatSplit || 10) < 15) add('boatsplit', 'Private boat: split ' + ((a.boatSplit || 10) + 2) + ' ways instead of ' + (o.boatSplit || 10), 0.9, function (x) { x.boatSplit = (x.boatSplit || 10) + 2; return x; });
    if (plansOn(a, 'boat') && (a.boatTrips || 1) > 1) add('boattrips', plural(a.boatTrips - 1, 'boat cruise') + ' instead of ' + o.boatTrips, 1.4, function (x) { x.boatTrips -= 1; return x; });

    if (plansOn(a, 'jams') && a.jamDrink === 'buy' && a.jams > 0) add('jamdrink', 'Street jams: bring your own bottle instead of buying there', 0.7, function (x) { x.jamDrink = 'byob'; return x; });
    if (plansOn(a, 'jams') && a.jams > 1) add('jamnum', plural(a.jams - 1, 'street jam') + ' instead of ' + o.jams, 1.2, function (x) { x.jams -= 1; return x; });

    if (!travelling(a) && plansOn(a, 'shortlet') && Array.isArray(a.slNights) && a.slNights.length) {
      var pricey = a.slNights.slice().sort(function (p, q) { return shortletRate(1, 'lekki', q) - shortletRate(1, 'lekki', p) || (p < q ? 1 : -1); })[0];
      var origN = (o.slNights || []).length;
      add('slnights', 'Shortlet: ' + plural(a.slNights.length - 1, 'night') + ' instead of ' + origN, 1.5, function (x) { x.slNights = x.slNights.filter(function (d) { return d !== pricey; }); return x; });
      if ((a.slShare || 1) < 6) add('slshare', 'Shortlet: split it ' + ((a.slShare || 1) + 1) + ' ways instead of ' + (o.slShare || 1), 1, function (x) { x.slShare = (x.slShare || 1) + 1; return x; });
      if ((a.slBeds || 1) > 1) add('slbeds', 'Shortlet: ' + (a.slBeds - 1) + '-bed instead of ' + (o.slBeds || 1) + '-bed', 1.1, function (x) { x.slBeds -= 1; return x; });
      if (AREA_DOWN[a.slArea]) add('slarea', 'Shortlet in ' + AREA_NAME[AREA_DOWN[a.slArea]] + ' instead of ' + AREA_NAME[o.slArea || 'lekki'], 1.2, function (x) { x.slArea = AREA_DOWN[x.slArea]; return x; });
    }
    if (travelling(a)) {
      if (a.stay === 'hotel') add('stay', 'Sleep: a Lekki shortlet instead of a hotel', 1, function (x) { x.stay = 'shortlet'; x.slBeds = x.slBeds || 1; x.slArea = x.slArea || 'lekki'; x.slShare = x.slShare || 1; return x; });
      if (a.stay === 'shortlet' && (a.slShare || 1) < 6) add('slshare', 'Shortlet: split it ' + ((a.slShare || 1) + 1) + ' ways instead of ' + (o.slShare || 1), 1, function (x) { x.slShare = (x.slShare || 1) + 1; return x; });
      if (a.stay === 'shortlet' && AREA_DOWN[a.slArea]) add('slarea', 'Shortlet in ' + AREA_NAME[AREA_DOWN[a.slArea]] + ' instead of ' + AREA_NAME[o.slArea || 'lekki'], 1.2, function (x) { x.slArea = AREA_DOWN[x.slArea]; return x; });
      if (a.stay === 'shortlet' || a.stay === 'hotel') add('stay:home', 'Sleep at the family house', 2.5, function (x) { x.stay = 'family'; if (['restaurants', 'gram'].indexOf(x.food) === -1) x.food = 'pot_out'; return x; });
    }

    var fitDown = { every: 'big', big: 'repeat' };
    if (fitDown[a.fits]) add('fits', fitDown[a.fits] === 'big' ? 'New fits for the big nights only' : 'Repeat outfits (nobody is counting)', 1.1, function (x) { x.fits = fitDown[x.fits]; return x; });
    if (a.glam === 'full') add('glam', 'Light glam instead of the full works', 1.2, function (x) { x.glam = 'fresh'; return x; });
    var home = a.stay === 'family' ? 'family' : (!travelling(a) || a.stay === 'home') ? 'home' : 'away';
    var foodDown = home === 'family' ? { gram: 'restaurants', restaurants: 'pot_out', chowdeck: 'pot_out', pot_out: 'pot' }
      : home === 'home' ? { gram: 'restaurants', restaurants: 'cook_order', chowdeck: 'cook_order' } : { gram: 'restaurants', restaurants: 'chowdeck', chowdeck: 'cook_order' };
    if (foodDown[a.food]) add('food', 'Food: ' + FOOD_LABEL[foodDown[a.food]] + ' instead of ' + FOOD_LABEL[o.food], 1, function (x) { x.food = foodDown[x.food]; return x; });
    var rideDown = { driver: 'bolt', bolt: 'danfo' };
    if (rideDown[a.transport]) add('ride', 'Getting around: ' + RIDE_LABEL[rideDown[a.transport]] + ' instead of ' + RIDE_LABEL[o.transport], a.transport === 'driver' ? 1 : 1.5, function (x) { x.transport = rideDown[x.transport]; return x; });

    var impDown = { 5: 2.5, 2.5: 1, 1: 0 };
    if (impDown[a.impromptu] != null) add('imp', 'Unplanned link-ups ' + IMP_LABEL[impDown[a.impromptu]] + ' instead of ' + IMP_LABEL[o.impromptu], 1.1, function (x) { x.impromptu = impDown[x.impromptu]; return x; });
    var lateDown = { always: 'sometimes', sometimes: 'never' };
    if (lateDown[a.lateFood]) add('late', '3am food runs ' + LATE_LABEL[lateDown[a.lateFood]] + ' instead of ' + LATE_LABEL[o.lateFood], 0.9, function (x) { x.lateFood = lateDown[x.lateFood]; return x; });
    var boredDown = { 4: 2, 2: 1, 1: 0 };
    if (boredDown[a.boredRuns] != null) add('bored', boredDown[a.boredRuns] ? 'Bored food runs ' + plural(boredDown[a.boredRuns], 'time') + ' a week instead of ' + o.boredRuns : 'No bored 2am food runs. Cook noodles.', 0.8, function (x) { x.boredRuns = boredDown[x.boredRuns]; return x; });

    if (a.crossover === 'party') add('xo', 'Beach countdown instead of a crossover party', 1, function (x) { x.crossover = 'beach'; return x; });
    var famDown = { village: 'siblings', siblings: 'parents', parents: 'none' };
    if (famDown[a.family]) add('family', 'Black tax: ' + FAM_LABEL[famDown[a.family]] + ' instead of ' + FAM_LABEL[o.family], 2.5, function (x) { x.family = famDown[x.family]; return x; });
    var giftDown = { iphone: 'staycation', staycation: 'perfume', perfume: 'vibes' };
    if (giftDown[a.partnerGift] && (a.crew === 'couple' || a.crew === 'sponsored')) add('gift', 'Gift: ' + GIFT_LABEL[giftDown[a.partnerGift]] + ' instead of ' + GIFT_LABEL[o.partnerGift], 1.6, function (x) { x.partnerGift = giftDown[x.partnerGift]; return x; });
    return out;
  }

  function targetLimit(target) { return target === 'christmas' ? '2026-12-25' : target === 'nye' ? '2026-12-31' : target === 'jan3' ? D.season.dettyEnd : '9999-12-31'; }
  // Spending that lands before the target date is what actually moves the landfall.
  function spendUntil(r, limit) { return r.timeline.reduce(function (s, d) { return d.date <= limit ? s + d.spend : s; }, 0); }

  function planWith(a, target, opts, base, mode) {
    var limit = targetLimit(target);
    var cur = clone(a), res = base, steps = [], byKey = {}, guard = 0;
    while (!reached(res, target) && guard++ < 24) {
      // 'window' cuts whatever lands before the target date; 'landfall' cuts what lands on or before today's landfall
      var lim = mode === 'landfall' && res.sapaDate && res.sapaDate < limit ? res.sapaDate : limit;
      var best = null, before = spendUntil(res, lim);
      moves(cur, a).forEach(function (m) {
        var next = m.apply(clone(cur)), r2 = forecast(next, opts);
        var inWindow = before - spendUntil(r2, lim);
        var saving = res.damage - r2.damage;
        if (inWindow < 1000) return;
        var score = inWindow / m.cost + saving / 1e9;
        if (!best || score > best.score) best = { m: m, next: next, r2: r2, saving: saving, score: score };
      });
      if (!best) break;
      if (byKey[best.m.key]) {
        var st = byKey[best.m.key];
        st.label = best.m.label; st.saving += best.saving; st.times++;
      } else {
        if (steps.length >= 7) break;
        byKey[best.m.key] = { key: best.m.key, label: best.m.label, saving: best.saving, times: 1 };
        steps.push(byKey[best.m.key]);
      }
      cur = best.next; res = best.r2;
    }
    return { already: false, base: base, steps: steps, after: res, answers: cur, reached: reached(res, target) };
  }

  function saveMe(a, target, opts) {
    var base = forecast(a, opts);
    if (reached(base, target)) return { already: true, base: base, steps: [], after: base, reached: true };
    var plans = [planWith(a, target, opts, base, 'window'), planWith(a, target, opts, base, 'landfall')];
    // if the date is out of reach, an easier target's plan can still push landfall further
    if (target !== 'christmas' && !plans[0].reached && !plans[1].reached) {
      var easier = planWith(a, 'christmas', opts, base, 'window');
      easier.reached = reached(easier.after, target);
      plans.push(easier);
    }
    var rank = function (p) { return [p.reached ? 1 : 0, p.after.sapaDate || '9999', -p.steps.length]; };
    return plans.reduce(function (best, p) {
      var rb = rank(best), rp = rank(p);
      for (var i = 0; i < rb.length; i++) { if (rb[i] !== rp[i]) return rp[i] > rb[i] ? p : best; }
      return best;
    });
  }

  // Re-run a plan with only some of its steps switched on.
  function applyPlan(a, steps, enabled, opts) {
    var cur = clone(a);
    steps.forEach(function (st, i) {
      if (enabled && enabled[i] === false) return;
      for (var t = 0; t < st.times; t++) {
        var m = moves(cur, a).filter(function (x) { return x.key === st.key; })[0];
        if (m) cur = m.apply(cur);
      }
    });
    return { answers: cur, result: forecast(cur, opts) };
  }

  // ---------- group chat leaderboard (lives entirely in the link) ----------
  function groupEntry(name, r) {
    return [String(name || '').slice(0, 20), r.sapaDate ? daysBetween(D.season.start, r.sapaDate) : -1,
      PERSONA_IDS.indexOf(r.personaId), Math.round(r.damage / 1000), r.daysBroke];
  }
  function cleanEntry(e) {
    if (!Array.isArray(e) || typeof e[0] !== 'string') return null;
    var name = e[0].replace(/[\u0000-\u001f]/g, '').slice(0, 20).trim();
    var s = Number.isInteger(e[1]) && e[1] >= -1 && e[1] <= 61 ? e[1] : -1;
    var p = Number.isInteger(e[2]) && e[2] >= 0 && e[2] < PERSONA_IDS.length ? e[2] : 5;
    var dmg = typeof e[3] === 'number' && isFinite(e[3]) && e[3] >= 0 ? Math.min(e[3], 1e8) : 0;
    var broke = Number.isInteger(e[4]) && e[4] >= 0 && e[4] <= 62 ? e[4] : 0;
    return name ? [name, s, p, dmg, broke] : null;
  }
  function rankGroup(entries) {
    return entries.slice().sort(function (x, y) {
      var ax = x[1] < 0 ? 1e6 - x[3] / 1e6 : x[1], ay = y[1] < 0 ? 1e6 - y[3] / 1e6 : y[1];
      return ax - ay;
    });
  }
  function entryDate(e) { return e[1] < 0 ? null : addDays(D.season.start, e[1]); }


  // ---------- Lagos talk: hail or shade, mostly in pidgin ----------
  var ADVICE = [
    'Whatever you do this period sha, no lose your phone for concert or settings. You go cry tire.',
    'Waka jeje make police no carry you this period o. Bail money no dey your budget.',
    'No borrow money pay for gate. January no dey forgive anybody.',
    'If Bolt surge pass 2x, trek small. Your legs no dey charge surge.',
    'Hold your phone like say na your last money. E fit be am.',
    'Make you no enter one chance o. Na Bolt or stay house.',
    'If dem talk “make everybody drop something for table”, look your phone like say network bad.',
    'Chop before you comot. Small chops for party no be food.',
    'Leave your ATM card for house. December get as e dey do am.',
    'Charge your phone full before you comot. If e die for 3am, nobody go borrow you Bolt money.',
    'Snap your pictures early. By 1am your outfit go don tire, your money too.',
    'No drink pass your account balance. Water for bar na free.',
    'If your guy talk “I go send am tomorrow”, collect am today.',
    'No go Ilashe if na only one way boat money you get. You no fit swim reach Lagos.'
  ];
  // Roast the plan, never the person. Blunt sometimes, light sometimes. Same plan, same line.
  function seedOf(r) { return Math.round(r.damage / 1000) + Math.round(r.wallet / 1000) * 7 + r.counts.shows * 31 + r.counts.clubs * 17 + r.counts.owambe * 13; }
  function fillIn(t, v) { return t.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? String(v[k]) : m; }); }

  function bestFix(a, opts, base) {
    base = base || forecast(a, opts);
    if (!base.sapaDate) return null;
    var best = null;
    moves(a, a).forEach(function (m) {
      var after = forecast(m.apply(clone(a)), opts);
      var gain = after.sapaDate ? daysBetween(base.sapaDate, after.sapaDate) : 99;
      if (gain >= 1 && (!best || gain > best.gain || (gain === best.gain && m.cost < best.cost))) best = { label: m.label, date: after.sapaDate, gain: gain, cost: m.cost };
    });
    return best;
  }

  function talk(a, r, fix) {
    var c = r.counts, seed = seedOf(r), crewId = (a.crew || 'solo');
    var clubs = plansOn(a, 'clubs') ? (a.clubs || {}) : {};
    var bigSplit = 0, mintNote = 0;
    Object.keys(clubs).forEach(function (id) {
      var x = clubs[id]; if (!CLUBS[id] || !x || !(clubNightsCount(x) > 0)) return;
      if (x.pay === 'split') bigSplit = Math.max(bigSplit, x.split || 4);
      if ((x.mint === 200 || x.mint === 500) && x.bundles > 0) mintNote = Math.max(mintNote, x.mint);
    });
    var outings = c.shows + c.clubs + c.owambe + c.beach + c.boat + c.jams;
    var v = { wallet: fmtNaira(r.wallet), damage: fmtNaira(r.damage), date: r.sapaDate ? fmtDate(r.sapaDate) : '', days: r.daysBroke,
      shows: c.shows, bundles: c.mintBundles, note: mintNote, people: bigSplit, outings: outings, nights: c.shortletNights,
      spend: fmtNaira(r.clubSpend || 0), left: r.sapaDate ? Math.max(0, daysBetween(r.sapaDate, '2026-12-31')) : 0 };
    var early = !!r.sapaDate && r.sapaDate < '2026-12-10', preXmas = !!r.sapaDate && r.sapaDate < '2026-12-25';
    var out = [];
    function say(kind, score, lines) { out.push({ kind: kind, score: score, line: fillIn(lines[seed % lines.length], v) }); }

    // hail
    if (r.clubTitle === 'odogwu') say('hail', 90, ['Odogwu! DJ go hail you tire. Bottle girls go dey find your table like free Wi-Fi.',
      'You no dey spend money, you dey distribute am. Odogwu with full chest.']
      .concat((r.clubSpend || 0) >= 2000000 ? ['{spend} for club alone? Chairman, na you be the economy this December.'] : [])
      .concat(c.mintBundles > 0 ? ['Mint for hand, sparklers for table. Odogwu, the DJ don already learn your name.'] : []));
    if (c.mintBundles >= 2) say('hail', 88, ['{bundles} bundles of mint? Omo, Central Bank go soon call you for meeting.']);
    if (r.clubTitle === 'big_baller') say('hail', 80, ['Big Baller! Bottle girls don cram your table number.', 'Na your type dey make DJ stop song. We see you, chairman.',
      'Big Baller with {spend} for table. Bouncers go open gate before you reach.']);
    if (r.clubTitle === 'baller' && !preXmas) say('hail', 60, ['Baller with sense. You go enjoy, you go still see January.', 'Table don set, vibes don set. Baller, carry go!']);
    if (crewId === 'settings' || r.clubTitle === 'settings') say('hail', 70, ['Zero naira, full attendance. You sabi this December game pass all of us.',
      'You no pay for anything, but your pictures go pass everybody own. Legend.', 'Settings no be beans. You go chop, drink, dance, and your account no go hear anything.']);
    if (!r.sapaDate && outings >= 6) say('hail', 85, ['{outings} outings and sapa no fit find your house. Abeg run class for us.',
      'You enjoy December and still get change. Who be your financial advisor? Share contact.']);
    if (!r.sapaDate) say('hail', 62, ['Sapa no go see your address this season. Enjoy am well.', 'Money go still dey for January? Main character energy.']);
    if (r.wallet >= 10000000) say('hail', 75, ['Your account get liver. Lagos don ready for you.']);
    if (a.traveller === 'ijgb' && !r.sapaDate) say('hail', 72, ['IJGB wey get sense! You no go return with overdraft this time.']);
    if (r.verdict && r.verdict.id === 'detty') say('hail', 55, ['Certified detty, and the account still dey breathe. Who be your accountant?']);

    // shade
    if (r.wallet <= 0 && r.moneyIn <= 0) say('shade', 95, ['₦0 for wallet, full plan for December. Faith na wonderful thing.', 'Zero naira and you still dey plan December. Na God go do am.']);
    if (early) say('shade', 92, ['Sapa go land {date}. December never even warm, you don fall hand.', '{date}?? Omo, na first week you wan finish the money? Christmas never reach o.']);
    else if (preXmas) say('shade', 85, ['Sapa go land {date}, and December still get {left} days. Who go feed you?',
      'By {date} you go dey type “abeg who get extra plate” for group chat.', 'From {date} na garri and group chat begging. Who send you?']);
    if (mintNote && preXmas) say('shade', 90, ['You dey spray ₦{note} bundles but sapa go land {date}. Na your money dey spray you.']);
    if (r.ratio > 3) say('shade', 86, ['Your plan cost {damage} and you get {wallet}. Maths no dey do vibes.', 'Your plans na champagne, your account na zobo. Una never meet.']);
    if (c.shows >= 5 && r.wallet < 300000) say('shade', 88, ['{shows} shows with {wallet}? Na prayer you wan take pay gate fee?', 'Your show list long pass your account balance. Who send you?']);
    if (a.traveller === 'ijgb' && r.sapaDate) say('shade', 80, ['You land with accent, you go return with overdraft. Welcome home.']);
    if (r.verdict && r.verdict.id === 'dirty') say('shade', 78, ['You don broke and you no even enjoy am. Abeg rethink this December.']);
    if (r.sapaDate && !preXmas && r.daysBroke >= 10) say('shade', 70, ['You go reach Christmas, but January go collect your shoe. {days} days broke, brace.',
      '{days} days broke for January. Na garri and prayers be the plan?']);
    if (a.transport === 'danfo' && (r.clubSpend || 0) >= 500000) say('shade', 75, ['{spend} for club, but you wan enter danfo go there? Odogwu with Oshodi spirit.']);
    if (a.horizon === 'december' && a.traveller !== 'ijgb') say('shade', 62, ['You talk say you no mind broke for January. January dey hear you o.']);
    if (bigSplit >= 8) say('shade', 60, ['{people} of una dey split one table? Na table or na cooperative society?']);
    if (a.friend === 'pay') say('shade', 58, ['Your guy “forget” wallet again and you pay? Na you be ATM wey get legs.']);
    if (crewId === 'couple') say('shade', 56, ['Sponsor of the season! Your babe go enjoy, your account go cry for corner.', 'Two of everything, one salary. Love sweet, but e no dey pay rent.']);
    if (a.stay === 'shortlet' && c.shortletNights >= 7) say('shade', 55, ['{nights} nights for shortlet. Landlord (temporary), your rent don pass your salary.']);
    if (a.food === 'chowdeck') say('shade', 54, ['Chowdeck riders don sabi your gate code. Kitchen na decoration for your house.']);
    if (a.impromptu >= 5) say('shade', 52, ['“Just one drink” every two days. Your one drink don turn subscription.']);
    if (a.fits === 'every') say('shade', 52, ['New outfit for every outing? Na runway you dey go or na party?']);
    if (crewId === 'squad') say('shade', 50, ['Squad treasurer, by January everybody go dey say “I go send am tomorrow”.']);
    if (a.lateFood === 'always') say('shade', 50, ['Every night 3am shawarma. Your belle dey work night shift.']);
    if (r.verdict && r.verdict.id === 'dry') say('shade', 48, ['Money survive, but vibes die. Na so you wan take do December?']);
    if (outings <= 1 && !r.sapaDate) say('shade', 45, ['Your December na AC, jollof and Netflix. Even sapa no know your address.']);

    var broke = preXmas || r.daysBroke > 7;
    out.forEach(function (o) { if (o.kind === 'shade' && broke) o.score += 15; });
    // Free advice for anyone sapa is coming for: jokes, but true.
    var needy = (!!r.sapaDate && (preXmas || r.daysBroke >= 7)) || (r.wallet + r.moneyIn) < 150000;
    var tip = needy ? ADVICE[(seed * 7 + c.clubs * 3 + c.beach) % ADVICE.length] : null;
    out.sort(function (x, y) { return y.score - x.score; });
    var main = out[0] || { kind: 'hail', score: 0, line: r.persona ? r.persona.roast : '' };
    var other = out.filter(function (o) { return o.kind !== main.kind; })[0] || null;
    var fixLine = null;
    if (fix && r.sapaDate) fixLine = 'Quick fix: ' + fix.label.replace(/\.$/, '') + (fix.date ? '. Sapa go shift go ' + fmtDate(fix.date) + '.' : ', and sapa no go find you at all.');
    return { kind: main.kind, line: main.line, other: other ? other.line : null, otherKind: other ? other.kind : null, fix: fixLine, tip: tip };
  }

  // One line for the live ticker, built from a saved plan (no names unless they added a handle).
  function tickerLine(row) {
    var who = row.handle ? '@' + row.handle : null, damage = fmtNaira(+row.damage_ngn || 0), wallet = fmtNaira(+row.wallet_ngn || 0);
    var date = row.sapa_date ? fmtDate(row.sapa_date) : null, title = row.club_title;
    if (title === 'odogwu') return (who || 'Odogwu alert! Somebody') + ' just plan ' + damage + ' for December. DJ, ready your mic.';
    if (title === 'big_baller') return 'Big Baller alert: ' + (who || 'somebody') + ' plan ' + damage + '. Bottle girls, stand by.';
    if (row.sapa_date && row.sapa_date < '2026-12-10') return (who ? who + ', your' : 'Somebody') + ' sapa go land ' + fmtDate(row.sapa_date) + '. Pray for am.';
    if ((+row.shows || 0) >= 5 && (+row.wallet_ngn || 0) < 300000) return (who || 'Person') + ' plan ' + row.shows + ' shows with ' + wallet + '. Who sponsor am?';
    if (row.crew === 'settings') return (who || 'A settings babe') + ' just enter: ₦0 for table, full attendance.';
    if (!date) return (who || 'Somebody') + ' plan ' + damage + ' and sapa no fit find am. Legend.';
    return (who || 'Somebody') + ' just plan ' + damage + '. Sapa go land ' + fmtDate(row.sapa_date) + '.';
  }
  function xPost(row, url, head) {
    var text = (head ? head + ' ' : '') + tickerLine(row);
    var tail = '\n\nWhen will Detty December finish your money? ' + (url || '');
    return (text + tail).length > 280 ? text.slice(0, 280 - tail.length - 1) + '…' + tail : text + tail;
  }

  // ---------- the 30-second forecast: a whole December from a vibe ----------
  // Four answers (crew, money, vibe, how long it must last) become a full plan on real dates. The vibe says how hard
  // you go, the wallet says at what price: a Detty month on ₦200k is Tarkwa and a split table, on ₦5m it's Quilox.
  var VIBES = ['calm', 'steady', 'detty', 'odogwu'];
  function walletLevel(n) { return n < 250000 ? 0 : n < 800000 ? 1 : n < 3000000 ? 2 : n < 10000000 ? 3 : 4; }
  function planStart(a, opts) {
    var t = (opts && opts.today) || todayLagos(), s = t > D.season.start ? t : D.season.start;
    if (travelling(a) && a.arrival && a.arrival > s) s = a.arrival;
    return s;
  }
  function openDate(e, start) { for (var i = 0; i < e.dates.length; i++) if (e.dates[i] >= start && e.dates[i] <= D.season.dettyEnd) return e.dates[i]; return null; }
  // club nights per vibe and wallet level: [club, nights, who pays, split, table, mint, bundles, parade]
  var VIBE_CLUBS = {
    calm: [[], [], [], [], []],
    steady: [[], [['redroom', 1, 'split', 5]], [['hotbox', 1, 'split', 4]], [['dna', 1, 'split', 3]], [['quilox', 1, 'split', 3]]],
    detty: [[['redroom', 1, 'split', 6]], [['hotbox', 1, 'split', 4], ['bayrock', 1, 'split', 4]], [['dna', 1, 'split', 3], ['library', 1, 'split', 3]],
      [['quilox', 2, 'split', 2]], [['quilox', 1, 'alone'], ['vaniti', 1, 'split', 2]]],
    odogwu: [[['hotbox', 2, 'split', 6]], [['dna', 2, 'split', 4], ['redroom', 1, 'split', 4]], [['quilox', 2, 'split', 3, 0, 200, 1], ['library', 1, 'split', 3]],
      [['quilox', 2, 'alone', 0, 0, 200, 1], ['vaniti', 1, 'split', 2]], [['vaniti', 2, 'alone', 0, 1, 500, 1, true], ['quilox', 1, 'alone', 0, 1]]]
  };
  var VIBE_NIGHTS = ['2026-12-19', '2026-12-26', '2026-12-18', '2026-12-24', '2026-12-12', '2027-01-01', '2026-12-27', '2026-12-11', '2026-12-20',
    '2027-01-02', '2026-12-05', '2026-12-04', '2026-12-23', '2026-12-22', '2026-12-30', '2026-12-29'];
  function showScore(e, L) {
    var t = e.tags, s = 0;
    if (t.indexOf('headliner') !== -1) s += 6;
    if (t.indexOf('intl') !== -1) s += 4;
    if (t.indexOf('party') !== -1) s += 3;
    if (t.indexOf('street') !== -1) s += L <= 1 ? 3 : 1;
    if (t.indexOf('alte') !== -1) s += 1;
    return s;
  }
  function vibeTier(e, vibe, L) {
    var i = vibe === 'odogwu' ? (L >= 4 ? 2 : L >= 2 ? 1 : 0) : vibe === 'detty' && L >= 3 ? 1 : 0;
    i = Math.min(i, e.tiers.length - 1);
    while (i > 0 && /table|section/i.test(e.tiers[i][0])) i--; // nobody gets defaulted into a table share
    return i;
  }
  function vibePlan(a, vibe, opts) {
    if (VIBES.indexOf(vibe) === -1) vibe = 'steady';
    var b = clone(a), crew = crewOf(b), start = planStart(b, opts), end = D.season.dettyEnd;
    var L = walletLevel(Math.max(0, toNaira(b.wallet, b.currency)));
    var V = { calm: 0, steady: 1, detty: 2, odogwu: 3 }[vibe];
    var busy = {};
    var free = function (d) { return d >= start && d <= end && !busy[d]; };

    // shows: the big names first, at a ticket the wallet can stand
    var nShows = [1, 2, 4, 6][V], cap = [40000, 60000, 120000, Infinity, Infinity][L];
    var events = D.events.map(function (e, i) { return { e: e, i: i, d: openDate(e, start) }; })
      .filter(function (x) { return x.d && x.e.tiers[0][1] <= cap; })
      .sort(function (x, y) { return showScore(y.e, L) - showScore(x.e, L) || x.i - y.i; });
    b.picks = {};
    events.forEach(function (x) {
      if (Object.keys(b.picks).length >= nShows || !free(x.d)) return;
      b.picks[x.e.id] = { tier: vibeTier(x.e, vibe, L), qty: crew.plusOne ? 2 : 1, free: !!crew.invited };
      busy[x.d] = true;
    });
    b.noShows = !Object.keys(b.picks).length;

    // club nights on the big nights, never on top of a show
    b.clubs = {};
    var nights = VIBE_NIGHTS; // New Year's Eve stays free for crossover night
    VIBE_CLUBS[vibe][L].forEach(function (s) {
      var c = CLUBS[s[0]]; if (!c) return;
      var dates = [];
      nights.forEach(function (d) { if (dates.length < s[1] && free(d)) { dates.push(d); busy[d] = true; } });
      if (!dates.length) return;
      var pay = crew.invited ? 'settings' : s[2];
      b.clubs[c.id] = { dates: dates.sort(), n: dates.length, table: Math.min(s[4] || 0, c.tables.length - 1), pay: pay,
        split: Math.max(s[3] || 4, crew.squad || 0), drinks: 0, parade: !!s[7] && pay !== 'settings', mint: crew.invited ? 0 : s[5] || 0, bundles: s[6] || 1 };
    });

    // beach days on Sundays and holidays
    var beachDays = D.calendar.beach.filter(function (d) { return d >= start && d <= end; });
    var takeBeach = function () { for (var i = 0; i < beachDays.length; i++) if (free(beachDays[i])) { busy[beachDays[i]] = true; return beachDays[i]; } return null; };
    var bp = { tarkwa: 0, tarkwaDates: [], tarkwaLevel: [0, L >= 2 ? 1 : 0, L ? 1 : 0, 2][V], ilashe: 0, ilasheDates: [], ilasheRole: L >= 4 ? 'baller' : 'split', ilasheGroup: 10,
      bclub: 0, bclubDates: [], bclubVenue: 'nautica', bclubMode: vibe === 'odogwu' && L >= 3 ? 'daybed' : 'entry', bclubSplit: 4 };
    var want = vibe === 'calm' ? ['tarkwa'] : vibe === 'steady' ? [L >= 2 ? 'bclub' : 'tarkwa'] : vibe === 'detty' ? (L ? ['tarkwa', 'bclub'] : ['tarkwa', 'tarkwa']) : ['ilashe', 'bclub'];
    want.forEach(function (k) { var d = takeBeach(); if (d) { bp[k + 'Dates'].push(d); bp[k + 'Dates'].sort(); bp[k] = bp[k + 'Dates'].length; } });
    b.beachPlan = bp;

    // a boat cruise for the big vibes
    var boat = vibe === 'detty' ? [['ticket', 1], ['ticket', 1], ['allin', 1], ['private', 6], ['private', 6]][L]
      : vibe === 'odogwu' ? [['allin', 1], ['allin', 1], ['private', 10], ['private', 6], ['private', 4]][L] : null;
    b.boatKind = boat ? boat[0] : null; b.boatTrips = boat ? 1 : null; b.boatSplit = boat && boat[0] === 'private' ? boat[1] : null;

    delete b.owambeDates; delete b.jamDates; delete b.boatDates; // a new vibe lays everything out fresh
    b.jams = [0, 1, 2, 2][V]; b.jamDrink = vibe === 'odogwu' ? 'buy' : 'byob';
    b.owambes = [1, 2, 2, 4][V]; b.owambeStyle = vibe === 'odogwu' ? (L >= 2 ? 'glam' : 'asoebi') : V && L >= 2 ? 'asoebi' : 'mine';
    b.impromptu = [0, 1, 2.5, 5][V]; b.lateFood = ['never', 'sometimes', L >= 2 ? 'always' : 'sometimes', 'always'][V]; b.boredRuns = [0, 0, 1, 2][V];

    // the Odogwu with real money takes a shortlet for the big weekend
    b.slNights = [];
    if (vibe === 'odogwu' && L >= 3 && !travelling(b)) {
      b.slNights = ['2026-12-18', '2026-12-19'].filter(function (d) { return d >= start && d < end; });
      b.slBeds = 2; b.slArea = L >= 4 ? 'vi' : 'lekki'; b.slShare = L >= 4 ? 1 : 2;
    }

    if (!travelling(b)) b.stay = L === 0 ? 'family' : 'home';
    else b.stay = b.stay || 'family';
    var home = b.stay === 'family' ? 'family' : (!travelling(b) || b.stay === 'home') ? 'home' : 'away';
    b.food = home === 'family' ? (V ? 'pot_out' : 'pot') : home === 'home' ? [V ? 'cook_order' : 'stock', 'cook_order', L >= 2 ? 'chowdeck' : 'cook_order', 'chowdeck'][V] : 'cook_order';
    b.transport = L === 0 ? 'danfo' : vibe === 'odogwu' && L >= 4 ? 'driver' : 'bolt';
    b.fits = ['repeat', L >= 2 ? 'big' : 'repeat', L >= 3 ? 'every' : L ? 'big' : 'repeat', L ? 'every' : 'big'][V];
    b.glam = ['none', 'fresh', L >= 3 ? 'full' : 'fresh', L >= 2 ? 'full' : 'fresh'][V];
    b.family = ['parents', L ? 'siblings' : 'parents', 'siblings', 'village'][V];
    b.crossover = ['service', L >= 2 ? 'party' : L ? 'beach' : 'service', L ? 'party' : 'beach', 'party'][V];
    b.friend = vibe === 'odogwu' || (vibe === 'detty' && L >= 3) ? 'pay' : 'split';
    b.partnerGift = b.crew === 'couple' || b.crew === 'sponsored'
      ? ['vibes', L ? 'perfume' : 'vibes', L >= 2 ? 'staycation' : 'perfume', L >= 3 ? 'iphone' : L >= 2 ? 'staycation' : 'perfume'][V] : null;

    var nBeach = bp.tarkwa + bp.ilashe + bp.bclub;
    b.plans = { shows: !b.noShows, clubs: Object.keys(b.clubs).length > 0, beach: nBeach > 0, boat: !!boat, jams: b.jams > 0, owambe: b.owambes > 0, shortlet: b.slNights.length > 0 };
    b.vibe = vibe;
    return b;
  }

  // ---------- the road map: a December you can read, week by week ----------
  function refKey(ref) { return ref ? [ref.k, ref.id || ref.b || '', ref.d || (ref.n != null ? ref.n : '')].join(':') : ''; }
  function weekStart(d) { var dow = new Date(toUTC(d)).getUTCDay(); return addDays(d, -((dow + 6) % 7)); } // weeks start on Monday
  function roadmap(r) {
    var dettyEnd = D.season.dettyEnd, byDate = {}, weeks = [], wk = null, plans = 0;
    (r.agenda || []).forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
    r.timeline.forEach(function (d) {
      if (d.date > dettyEnd) return;
      var ws = weekStart(d.date);
      if (!wk || wk.start !== ws) { wk = { start: ws, from: d.date, to: d.date, days: [], left: d.left, zone: false }; weeks.push(wk); }
      wk.to = d.date; wk.left = d.left;
      var zone = !!r.sapaDate && d.date >= r.sapaDate;
      if (zone) wk.zone = true;
      var entries = (byDate[d.date] || []).map(function (e) {
        var key = refKey(e.ref), amt = 0;
        d.items.forEach(function (it) { if (it.ref && refKey(it.ref) === key) amt += it.amount; });
        return { ref: e.ref, key: key, label: e.label, amount: amt, swap: e.ref.k === 'show' || e.ref.k === 'club' || e.ref.k === 'beach' };
      });
      var credits = (d.credits || []).filter(function (c) { return !c.refund; }).map(function (c) { return { label: c.label, amount: c.amount }; });
      var landfall = d.date === r.sapaDate;
      if (!entries.length && !credits.length && !landfall) return;
      var planned = entries.reduce(function (s, e) { return s + e.amount; }, 0);
      var spend = d.items.reduce(function (s, it) { return it.cat === 'deposit' ? s : s + it.amount; }, 0);
      plans += entries.length;
      wk.days.push({ date: d.date, entries: entries, credits: credits, other: Math.max(0, spend - planned), spend: spend, left: d.left, landfall: landfall, zone: zone });
    });
    var jan = r.timeline.filter(function (d) { return d.date > dettyEnd; });
    return {
      weeks: weeks, plans: plans, sapaDate: r.sapaDate,
      january: jan.length ? { from: jan[0].date, to: jan[jan.length - 1].date, days: jan.length, left: jan[jan.length - 1].left,
        amount: jan.reduce(function (s, d) { return s + d.spend; }, 0), landfall: !!r.sapaDate && r.sapaDate > dettyEnd } : null
    };
  }
  // Pin the days the forecast gave owambes, boat cruises and street jams, so changing one plan never reshuffles the others,
  // and a check-in knows which of them already happened. Pins someone already has are kept.
  function pinDates(a, r) {
    var b = clone(a), got = { owambe: [], jam: [], boat: [] }, key = { owambe: 'owambeDates', jam: 'jamDates', boat: 'boatDates' };
    if (r && r.placed) Object.keys(got).forEach(function (k) { got[k] = (r.placed[k] || []).slice(); });
    else (r && r.agenda || []).forEach(function (e) { if (got[e.ref.k]) got[e.ref.k].push(e.date); });
    Object.keys(got).forEach(function (k) {
      var have = pickedDays(b[key[k]]) || [], all = have.concat(got[k].filter(function (d) { return have.indexOf(d) === -1; }));
      if (all.length) b[key[k]] = all.sort();
    });
    return b;
  }
  // Drop one plan from the road map
  function roadmapRemove(a, ref, r) {
    var b = r ? pinDates(a, r) : clone(a);
    if (!ref) return b;
    var off = function (k) { if (b.plans) b.plans[k] = false; };
    if (ref.k === 'show') {
      if (b.picks) delete b.picks[ref.id];
      if (!Object.keys(b.picks || {}).length) b.noShows = true;
    } else if (ref.k === 'club') {
      var x = b.clubs && b.clubs[ref.id]; if (!x) return b;
      var p = pickedDays(x.dates);
      if (p) { x.dates = p.filter(function (d) { return d !== ref.d; }); x.n = x.dates.length; } else x.n = Math.max(0, clampInt(x.n, 0, 20, 0) - 1);
      if (!(x.n > 0)) delete b.clubs[ref.id];
    } else if (ref.k === 'beach') {
      var bp = b.beachPlan = b.beachPlan || {}, k = ref.b, list = pickedDays(bp[k + 'Dates']);
      if (list) { bp[k + 'Dates'] = list.filter(function (d) { return d !== ref.d; }); bp[k] = bp[k + 'Dates'].length; } else bp[k] = Math.max(0, clampInt(bp[k], 0, 8, 0) - 1);
    } else if (ref.k === 'boat') {
      if (ref.d && b.boatDates) b.boatDates = b.boatDates.filter(function (d) { return d !== ref.d; });
      b.boatTrips = Math.max(0, clampInt(b.boatTrips, 0, 4, 1) - 1);
      if (!b.boatTrips) { b.boatKind = null; b.boatTrips = null; b.boatSplit = null; off('boat'); }
    } else if (ref.k === 'jam') {
      if (ref.d && b.jamDates) b.jamDates = b.jamDates.filter(function (d) { return d !== ref.d; });
      b.jams = Math.max(0, (+b.jams || 0) - 1); if (!b.jams) off('jams');
    } else if (ref.k === 'owambe') {
      if (ref.d && b.owambeDates) b.owambeDates = b.owambeDates.filter(function (d) { return d !== ref.d; });
      b.owambes = Math.max(0, (+b.owambes || 0) - 1); if (!b.owambes) { b.owambeStyle = null; off('owambe'); }
    }
    else if (ref.k === 'crossover') b.crossover = 'sleep';
    else if (ref.k === 'family') b.family = 'none';
    else if (ref.k === 'gift') b.partnerGift = 'vibes';
    else if (ref.k === 'shortlet') { b.slNights = (b.slNights || []).filter(function (d) { return d !== ref.d; }); if (!b.slNights.length) off('shortlet'); }
    return b;
  }
  // Swap one plan for the nearest thing at a similar price: another show, another club the same night, the other beach
  function roadmapSwap(a, ref, opts, avoid, r) {
    avoid = avoid || [];
    if (!ref) return null;
    var b = r ? pinDates(a, r) : clone(a), start = planStart(a, opts);
    if (ref.k === 'show') {
      var cur = EVENTS[ref.id], p = b.picks && b.picks[ref.id];
      if (!cur || !p) return null;
      var price = cur.tiers[Math.min(p.tier || 0, cur.tiers.length - 1)][1], busy = {};
      Object.keys(b.picks).forEach(function (id) { if (id !== ref.id && EVENTS[id]) { var d0 = openDate(EVENTS[id], start); if (d0) busy[d0] = true; } });
      var near = function (e) { var best = 0; e.tiers.forEach(function (t, i) { if (Math.abs(t[1] - price) < Math.abs(e.tiers[best][1] - price)) best = i; }); return best; };
      var cands = D.events.filter(function (e) { var d1 = openDate(e, start); return e.id !== ref.id && !b.picks[e.id] && avoid.indexOf(e.id) === -1 && d1 && !busy[d1]; })
        .map(function (e) { var t = near(e); return { e: e, t: t, diff: Math.abs(e.tiers[t][1] - price), d: openDate(e, start) }; })
        .sort(function (x, y) { return x.diff - y.diff || (x.d < y.d ? -1 : x.d > y.d ? 1 : 0); });
      if (!cands.length) return null;
      delete b.picks[ref.id];
      b.picks[cands[0].e.id] = { tier: cands[0].t, qty: p.qty, free: p.free };
      return { answers: b, from: ref.id, to: cands[0].e.id, name: cands[0].e.short };
    }
    if (ref.k === 'club') {
      var x = b.clubs && b.clubs[ref.id], c0 = CLUBS[ref.id];
      if (!x || !c0) return null;
      var price0 = clubTable(c0, x)[1];
      var list = D.clubs.filter(function (c) { return c.id !== ref.id && avoid.indexOf(c.id) === -1 && !(b.clubs[c.id] && (pickedDays(b.clubs[c.id].dates) || []).indexOf(ref.d) !== -1); })
        .sort(function (p1, p2) { return Math.abs(p1.tables[0][1] - price0) - Math.abs(p2.tables[0][1] - price0) || Math.abs(p1.tier - c0.tier) - Math.abs(p2.tier - c0.tier) || CLUB_RANK[p1.id] - CLUB_RANK[p2.id]; });
      if (!list.length || !pickedDays(x.dates)) return null;
      var nc = list[0];
      b = roadmapRemove(b, ref);
      var y = b.clubs[nc.id] || { dates: [], n: 0, table: 0, pay: x.pay, split: x.split, drinks: 0, parade: false, mint: x.mint || 0, bundles: x.bundles || 1 };
      y.dates = (pickedDays(y.dates) || []).concat([ref.d]).sort(); y.n = y.dates.length;
      b.clubs[nc.id] = y;
      return { answers: b, from: ref.id, to: nc.id, name: nc.name };
    }
    if (ref.k === 'beach') {
      if (!pickedDays((b.beachPlan || {})[ref.b + 'Dates'])) return null; // only days someone picked can move
      var to = ref.b === 'tarkwa' ? 'bclub' : 'tarkwa';
      if (ref.b === 'ilashe') to = 'bclub';
      b = roadmapRemove(b, ref);
      var bp = b.beachPlan, days = pickedDays(bp[to + 'Dates']) || [];
      if (days.indexOf(ref.d) === -1) days.push(ref.d);
      bp[to + 'Dates'] = days.sort(); bp[to] = days.length;
      if (to === 'bclub') { bp.bclubVenue = bp.bclubVenue || 'nautica'; bp.bclubMode = bp.bclubMode || 'entry'; }
      return { answers: b, from: ref.b, to: to, name: to === 'bclub' ? (BEACH_CLUBS[bp.bclubVenue] || 'a beach club').split(',')[0] : 'Tarkwa Bay' };
    }
    return null;
  }

  // ---------- running commentary: what a change did to your sapa date ----------
  // short enough for one line of the live bar on a phone
  var REACT = {
    closer: ['Ehen! Sapa don move {n} {days} closer 😭', 'Omo. Sapa just shift {n} {days} closer.', 'That one cost you {n} {days} of peace.'],
    later: ['You just buy yourself {n} more {days} 🙏', 'Sapa don shift back {n} {days}. Sense!', '{n} more {days} of enjoyment. Hold am.'],
    landed: ['Sapa don land. E reach!', 'Sapa don enter. Red line crossed.'],
    cleared: ['Sapa no fit find you again. Odogwu!', 'Clear skies. Your wallet dey breathe.'],
    more: ['+{amt}. Your wallet dey feel am.', '+{amt}. Account no happy.'],
    less: ['−{amt}. Your account say thank you.', '−{amt} saved. Sense don enter.']
  };
  function reaction(prev, next) {
    if (!prev || !next) return '';
    var dmg = next.damage - prev.damage, seed = Math.abs(Math.round((next.damage || 0) / 1000)), pick = function (k, v) { return fillIn(REACT[k][seed % REACT[k].length], v || {}); };
    if (prev.sapa && next.sapa && prev.sapa !== next.sapa) {
      var n = daysBetween(prev.sapa, next.sapa), v = { n: Math.abs(n), days: Math.abs(n) === 1 ? 'day' : 'days' };
      return pick(n < 0 ? 'closer' : 'later', v);
    }
    if (!prev.sapa && next.sapa) return pick('landed');
    if (prev.sapa && !next.sapa) return pick('cleared');
    if (Math.abs(dmg) >= 1000) return pick(dmg > 0 ? 'more' : 'less', { amt: fmtNaira(Math.abs(dmg)) });
    return '';
  }
  // A check-in: what someone has now against what their plan said they'd have by today
  function checkinLine(planned, actual, seed) {
    seed = Math.abs(Math.round(seed || 0));
    if (planned == null) return { kind: 'hail', line: 'Forecast updated from what you have today.' };
    var diff = actual - planned, amt = fmtNaira(Math.abs(diff)), v = { amt: amt, planned: fmtNaira(planned), actual: fmtNaira(actual) };
    var lines = diff <= -10000 ? ['{amt} don waka pass your plan. Who dey chop your money?', 'You don spend {amt} pass wetin you plan. Calm down small.',
      'Your plan talk {planned}, your account talk {actual}. Something dey leak.']
      : diff >= 10000 ? ['You dey {amt} ahead of your plan. Sense don enter!', '{amt} better than your plan. Odogwu of discipline.', 'Your account dey {amt} ahead. Who dey advise you? Keep am up.']
        : ['You dey on track. Your plan and your account still dey talk.', 'Right on plan. Steady like Third Mainland at 4am.'];
    return { kind: diff <= -10000 ? 'shade' : 'hail', line: fillIn(lines[seed % lines.length], v), diff: diff };
  }

  var API = {
    forecast: forecast, weatherFor: weatherFor, WEATHER: WEATHER, PERSONAS: PERSONAS, PERSONA_IDS: PERSONA_IDS,
    personaFor: personaFor, skyFor: skyFor, stripDays: stripDays, saveMe: saveMe, applyPlan: applyPlan, moves: moves, reached: reached,
    groupEntry: groupEntry, cleanEntry: cleanEntry, rankGroup: rankGroup, entryDate: entryDate, EVENTS: EVENTS, clone: clone,
    fmtDate: fmtDate, fmtShort: fmtShort, fmtDayMonth: fmtDayMonth, fmtNaira: fmtNaira, fmtNairaFull: fmtNairaFull, fmtMoney: fmtMoney,
    toNaira: toNaira, addDays: addDays, daysBetween: daysBetween, dateRange: dateRange, todayLagos: todayLagos, lastDay: lastDay,
    CLUBS: CLUBS, BEACH_CLUBS: BEACH_CLUBS, AREA_NAME: AREA_NAME, VERDICTS: VERDICTS, shortletRate: shortletRate, plansOn: plansOn,
    talk: talk, bestFix: bestFix, tickerLine: tickerLine, xPost: xPost,
    pickedDays: pickedDays, clubNightsCount: clubNightsCount, beachCount: beachCount,
    CLUB_RANK: CLUB_RANK, CLUB_TITLES: CLUB_TITLES, TITLE_ORDER: TITLE_ORDER, clubNight: clubNight, clubTable: clubTable, clubDrinks: clubDrinks, paradeCost: paradeCost,
    VIBES: VIBES, walletLevel: walletLevel, vibePlan: vibePlan, planStart: planStart, refKey: refKey, roadmap: roadmap, roadmapRemove: roadmapRemove, pinDates: pinDates,
    roadmapSwap: roadmapSwap, reaction: reaction, checkinLine: checkinLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SapaModel = API;
})(typeof window !== 'undefined' ? window : this);
