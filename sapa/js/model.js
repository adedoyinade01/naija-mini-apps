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
    shows: 'a heavy concert front', clubs: 'bottle-service thunderstorms', owambe: 'a band of aso-ebi showers',
    stay: 'shortlet humidity', transport: 'Bolt surge winds', food: 'a small chops heatwave',
    glam: 'a drip-and-glam heatwave', family: 'a black tax hailstorm', gift: 'a gift-shaped hailstone',
    beach: 'cabana sunburn', crossover: 'crossover gusts', vibes: 'scattered “abeg send 5k” showers',
    januwary: 'a long Januwary drought'
  };

  // Order matters: group-chat links store the index. Only ever append.
  var PERSONA_IDS = ['januwary_landlord', 'indoor_champion', 'champagne_plans', 'budget_baller', 'ijgb_menace', 'soft_life',
    'festival_rat', 'golden_circle', 'table_ambassador', 'club_commissioner', 'owambe_commissioner', 'lekki_landlord',
    'bolt_vip', 'traffic_resident', 'small_chops_minister', 'family_atm', 'cabana_correspondent', 'sponsor_season',
    'settings_babe', 'independent_era', 'sponsored_content', 'squad_treasurer', 'drip_minister'];

  var PERSONAS = {
    januwary_landlord: { name: 'Januwary Landlord', roast: 'While everyone is crying in January, you’ll be the one approving loan requests.' },
    indoor_champion: { name: 'Indoor Champion', roast: 'AC on 16, jollof on the stove, Netflix on loop. Your wallet sends its regards.' },
    champagne_plans: { name: 'Champagne Plans, Zobo Budget', roast: 'The plans are elite. The account balance did not get the memo.' },
    budget_baller: { name: 'Budget Baller', roast: 'Detty December on a danfo budget. Respect the hustle, fear the maths.' },
    ijgb_menace: { name: 'IJGB Menace', roast: 'You landed with an accent and you’re leaving with an overdraft.' },
    soft_life: { name: 'Soft Life Strategist', roast: 'Enjoying December and still paying rent in January? Teach us.' },
    festival_rat: { name: 'Festival Rat', roast: 'Your ticket app knows you better than your mum does.' },
    golden_circle: { name: 'Golden Circle Gang', roast: 'You don’t watch concerts. Concerts watch you.' },
    table_ambassador: { name: 'Table Ambassador', roast: 'Sparklers, your name on the LED screen, zero thoughts about January.' },
    club_commissioner: { name: 'Club Commissioner', roast: 'The bouncers know your name. So does your bank, for different reasons.' },
    owambe_commissioner: { name: 'Owambe Commissioner', roast: 'You’ll attend more weddings this month than the couple’s parents.' },
    lekki_landlord: { name: 'Lekki Landlord (Temporary)', roast: 'Paying hotel prices to sleep four hours a night.' },
    bolt_vip: { name: 'Bolt’s Favourite Customer', roast: 'Surge pricing has your photo on the office wall.' },
    traffic_resident: { name: 'Third Mainland Resident', roast: 'You’ll spend more of December in traffic than at the actual parties.' },
    small_chops_minister: { name: 'Small Chops Minister', roast: 'Every brunch spot on the island has your order memorised.' },
    family_atm: { name: 'Family ATM', roast: 'Your “what did you bring for me” list is longer than your playlist.' },
    cabana_correspondent: { name: 'Cabana Correspondent', roast: 'Your December is 80% sand, 20% suya.' },
    sponsor_season: { name: 'Sponsor of the Season', roast: 'Two tickets, two plates, one salary. Love is beautiful. Love is also expensive.' },
    settings_babe: { name: 'Certified Settings Babe', roast: 'You don’t buy tickets, you receive invitations. Your only real expense is looking like you belong there.' },
    independent_era: { name: 'Independent Babe Era', roast: 'Your money, your plans, your Bolt. Nobody can talk.' },
    sponsored_content: { name: 'Sponsored Content', roast: 'Your partner covers the outings. You cover looking like you deserve them.' },
    squad_treasurer: { name: 'Squad Treasurer', roast: 'You split everything four ways and somehow still paid the most.' },
    drip_minister: { name: 'Drip Minister', roast: 'You’ll spend more on outfits than on the actual events. Worth it, honestly.' }
  };

  function crewOf(a) { return D.crews[a.crew] || D.crews.solo; }
  function mult(a, cat) { var m = crewOf(a).mult || {}; return m[cat] != null ? m[cat] : 1; }
  function travelling(a) { return a.traveller === 'ijgb' || a.traveller === 'visitor'; }
  function lastDay(a) {
    if (a.traveller === 'ijgb') return D.season.dettyEnd;          // flying back after the season
    if (a.payday && a.payday !== 'none') return addDays(a.payday, -1);
    return D.season.end;
  }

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
    var add = function (date, cat, label, amount) {
      if (!items[date] || !(amount > 0)) return;
      items[date].push({ cat: cat, label: label, amount: Math.round(amount) });
    };

    var isIJGB = a.traveller === 'ijgb';
    var svc = isIJGB ? P.ijgbTax : (a.traveller === 'fake' ? P.audacityTax : 0);
    var friend = P.friend[a.friend] || 0;
    var counts = { shows: 0, clubs: 0, owambe: 0, beach: 0 };
    var outing = {}, showDays = {};

    // Shows: each pick has its own tier, ticket count and "someone else is paying".
    var picks = a.picks || {};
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
      if (!p.free) add(d, 'shows', label, tier[1] * qty * (1 + P.ticketFees));
      counts.shows++; outing[d] = true; showDays[d] = true;
    });
    var clashes = Object.keys(taken).filter(function (d) { return taken[d].length > 1; }).sort()
      .map(function (d) { return { date: d, names: taken[d] }; });

    // Clubs
    var nights = a.clubNights || 0;
    if (nights > 0) {
      var skipNye = a.crossover === 'party';
      var pool = CAL.club.filter(function (d) { return inDetty(d) && !(skipNye && d === CAL.nye); });
      if (pool.length < nights) days.forEach(function (d) { if (d <= dettyEnd && pool.indexOf(d) === -1 && !(skipNye && d === CAL.nye)) pool.push(d); });
      var style = a.clubStyle || 'split';
      var perNight = P.club[style] * (1 + svc) * (1 + friend) * mult(a, 'clubs');
      pool.slice(0, nights).forEach(function (d) {
        add(d, 'clubs', style === 'bottle' ? 'Bottle service' : style === 'split' ? 'Table split' : 'Club night', perNight);
        counts.clubs++; outing[d] = true;
      });
    }

    // Owambes
    if ((a.owambes || 0) > 0) {
      var owStyle = a.owambeStyle || 'asoebi';
      CAL.owambe.filter(inDetty).slice(0, a.owambes).forEach(function (d) {
        add(d, 'owambe', owStyle === 'mine' ? 'Owambe gift' : owStyle === 'glam' ? 'Owambe, full glam' : 'Aso-ebi + gift', P.owambe[owStyle] * mult(a, 'owambe'));
        counts.owambe++; outing[d] = true;
      });
    }

    // Beach
    if ((a.beach || 0) > 0) {
      CAL.beach.filter(inDetty).slice(0, a.beach).forEach(function (d) {
        add(d, 'beach', 'Beach day', (P.beachPerOuting[a.food || 'mix'] || 0) * (1 + svc) * mult(a, 'beach'));
        counts.beach++; outing[d] = true;
      });
    }

    // Crossover night
    if (a.crossover && inDetty(CAL.nye)) {
      var xo = (P.crossover[a.crossover] || 0) * mult(a, 'crossover');
      if (a.crossover === 'party' || a.crossover === 'beach') xo *= (1 + svc);
      add(CAL.nye, 'crossover', { service: 'Crossover service', party: 'Crossover party', beach: 'Beach countdown' }[a.crossover] || '', xo);
      if (a.crossover !== 'sleep') outing[CAL.nye] = true;
    }

    // Drip & glam: outfits and grooming for nights out
    var outDays = Object.keys(outing).sort();
    var byImportance = outDays.slice().sort(function (x, y) { return (showDays[y] ? 1 : 0) - (showDays[x] ? 1 : 0) || (x < y ? -1 : 1); });
    var fitDays = a.fits === 'every' ? byImportance.slice(0, P.maxFits) : a.fits === 'big' ? byImportance.slice(0, P.bigNightFits) : [];
    fitDays.forEach(function (d) { add(d, 'glam', 'New fit', P.fitPrice); });
    var glam = P.glam[a.glam || 'none'] || P.glam.none;
    if (glam.perOuting) outDays.forEach(function (d) { add(d, 'glam', a.glam === 'full' ? 'Full glam' : 'Barber / light beat', glam.perOuting); });
    if (glam.season && outDays.length) add(outDays[0], 'glam', 'Hair and nails for the season', glam.season);

    // Getting around: every outing day, half a fare on eat-out days, airport pickup
    var fare = (P.transportPerOuting[a.transport || 'bolt'] || 0) * (1 + svc) * mult(a, 'transport');
    var eatsOut = a.food === 'restaurants' || a.food === 'gram';
    var rideLabel = a.transport === 'car' ? 'Fuel & parking' : a.transport === 'driver' ? 'Driver & fuel' : a.transport === 'danfo' ? 'Danfo & keke' : 'Bolt rides';
    days.forEach(function (d) {
      if (d > dettyEnd) return;
      if (outing[d]) add(d, 'transport', rideLabel, fare);
      else if (eatsOut) add(d, 'transport', 'Ride to eat', fare * P.eatingOutTransport);
    });
    if (travelling(a)) add(start, 'transport', 'Airport pickup', P.airportPickup);

    // Food through the season, then plain January survival
    var perDay = (P.foodPerDay[a.food || 'mix'] || 0) * (1 + svc) * (1 + friend) * mult(a, 'food');
    days.forEach(function (d) {
      if (d <= dettyEnd) add(d, 'food', 'Food', perDay);
      else add(d, 'januwary', 'Food & transport', P.januarySurvival);
    });

    // Where you sleep
    var nightly = (P.stayPerNight[a.stay || 'home'] || 0) * mult(a, 'stay');
    if (nightly > 0) {
      if (travelling(a)) days.filter(function (d) { return d < dettyEnd; }).forEach(function (d) { add(d, 'stay', 'Night’s stay', nightly); });
      else P.localStayNights.filter(inDetty).forEach(function (d) { add(d, 'stay', 'Night’s stay', nightly); });
    }

    // Family, black tax and a gift for your babe
    var giftDay = inDetty(CAL.family) ? CAL.family : start;
    var famRule = P.family[a.family || 'none'] || P.family.none;
    var walletNgn = Math.max(0, toNaira(a.wallet, a.currency));
    var fam = Math.min(famRule.max, Math.max(famRule.min, walletNgn * famRule.pct)) * (isIJGB ? P.familyIjgbMultiplier : 1);
    add(giftDay, 'family', 'Family & gifts', fam);
    if ((a.crew === 'couple' || a.crew === 'sponsored') && a.partnerGift) add(giftDay, 'gift', 'Christmas gift for your babe', P.partnerGift[a.partnerGift] || 0);

    // Stuff you didn't plan: a slice of every season day's spending
    days.forEach(function (d) {
      if (d > dettyEnd) return;
      var sub = items[d].reduce(function (s, it) { return s + it.amount; }, 0);
      add(d, 'vibes', 'Unplanned stuff', sub * P.vibesTax);
    });

    // Money still coming in
    var inflow = 0;
    if (a.inflowWhen && a.inflowWhen !== 'none' && inRange(a.inflowWhen) && a.inflowAmount > 0) {
      inflow = toNaira(a.inflowAmount, a.currency);
      credits[a.inflowWhen] = { label: 'Money in', amount: Math.round(inflow) };
    }

    // ----- roll up -----
    var totals = {}; Object.keys(D.categories).forEach(function (k) { totals[k] = 0; });
    var balance = walletNgn, cap = walletNgn, cum = 0, sapaDate = null, peak = null, lastFlush = null, daysBroke = 0;
    var spells = [], spell = null;
    var timeline = days.map(function (d) {
      var credit = credits[d] ? credits[d].amount : 0;
      balance += credit; cap += credit;
      var spend = items[d].reduce(function (s, it) { totals[it.cat] += it.amount; return s + it.amount; }, 0);
      cum += spend; balance -= spend;
      var frac = cap > 0 ? balance / cap : (cum > 0 ? -1 : 0);
      var w = weatherFor(frac);
      if (balance < 0) {
        daysBroke++;
        if (!sapaDate) sapaDate = d;
        if (!spell) { spell = { from: d, to: d }; spells.push(spell); } else spell.to = d;
      } else spell = null;
      if (w === 'flush') lastFlush = d;
      if (d <= dettyEnd && (!peak || spend > peak.spend)) peak = { date: d, spend: spend };
      return { date: d, spend: spend, credit: credit, left: balance, frac: frac, weather: w, items: items[d] };
    });

    var moneyIn = walletNgn + inflow;
    var damage = cum;
    var ratio = moneyIn > 0 ? damage / moneyIn : (damage > 0 ? 99 : 0);
    var prob = Math.min(0.99, Math.max(0.01, 1 / (1 + Math.exp(-5 * (ratio - 1)))));
    var ranked = Object.keys(totals).filter(function (k) { return totals[k] > 0; })
      .sort(function (x, y) { return totals[y] - totals[x]; })
      .map(function (k) { return { cat: k, label: D.categories[k], amount: totals[k] }; });
    var top = ranked.filter(function (r) { return r.cat !== 'vibes' && r.cat !== 'januwary'; })[0] || { cat: 'food', amount: 0 };

    var res = {
      start: start, end: end, retro: retro, payday: (!isIJGB && a.payday && a.payday !== 'none') ? a.payday : null,
      hasJanuary: end > dettyEnd,
      wallet: walletNgn, inflow: inflow, moneyIn: moneyIn, damage: damage, left: balance, ratio: ratio, prob: prob,
      sapaDate: sapaDate, daysBroke: daysBroke, spells: spells, shortfall: Math.max(0, -balance),
      endWeather: timeline.length ? timeline[timeline.length - 1].weather : 'flush',
      timeline: timeline, totals: totals, ranked: ranked, top: top.cat,
      counts: counts, outings: outDays.length, clashes: clashes, peak: peak, lastFlush: lastFlush,
      minWageMonths: damage / D.minimumWage
    };
    res.personaId = pickPersona(a, res);
    res.persona = personaFor(res.personaId, a);
    res.severity = severity(ratio);
    res.narrative = narrative(res);
    return res;
  }

  function personaFor(id, a) {
    var p = PERSONAS[id] || PERSONAS.soft_life;
    var out = { id: id, name: p.name, roast: p.roast };
    if (id === 'independent_era' && a.picks && (a.picks.fola || a.picks.bnxn)) {
      out.roast = (a.picks.fola ? 'FOLA on the 20th' : 'BNXN on the 19th') + ', your own money, zero “abeg send fare”. This is the era.';
    }
    return out;
  }

  function pickPersona(a, r) {
    var t = r.totals, topCat = r.top;
    var core = r.damage - t.vibes - t.januwary;
    var topShare = core > 0 ? t[topCat] / core : 0;
    var outings = r.counts.shows + r.counts.clubs + r.counts.owambe + r.counts.beach;

    if (a.crew === 'settings') return 'settings_babe';
    if (a.crew === 'couple') return 'sponsor_season';
    if (a.crew === 'sponsored') return 'sponsored_content';
    if (a.crew === 'independent') return 'independent_era';
    if (a.crew === 'squad') return 'squad_treasurer';
    if (r.ratio > 3) return 'champagne_plans';

    if (outings <= 2 && topCat !== 'family') return 'indoor_champion';
    if (r.moneyIn < 250000 && r.ratio > 1) return 'budget_baller';
    if (r.ratio < 0.6) return 'januwary_landlord';
    if (a.traveller === 'ijgb' && r.ratio > 1 && ['shows', 'clubs', 'stay'].indexOf(topCat) !== -1) return 'ijgb_menace';
    if (r.ratio <= 1 && topShare < 0.3) return 'soft_life';
    switch (topCat) {
      case 'shows': {
        var pricey = Object.keys(a.picks || {}).some(function (id) { return (a.picks[id].tier || 0) > 0; });
        return pricey ? 'golden_circle' : 'festival_rat';
      }
      case 'clubs': return a.clubStyle === 'dance' ? 'club_commissioner' : 'table_ambassador';
      case 'owambe': return 'owambe_commissioner';
      case 'stay': return 'lekki_landlord';
      case 'transport': return a.transport === 'car' ? 'traffic_resident' : 'bolt_vip';
      case 'food': return 'small_chops_minister';
      case 'glam': return 'drip_minister';
      case 'family': case 'gift': return 'family_atm';
      case 'beach': return 'cabana_correspondent';
      default: return r.ratio <= 1 ? 'soft_life' : 'club_commissioner';
    }
  }

  function severity(ratio) {
    if (ratio < 0.75) return 'Clear skies';
    if (ratio < 1) return 'Survivable clouds';
    if (ratio < 1.5) return 'Sapa storm warning';
    return 'Category 5 sapa';
  }

  function narrative(r) {
    var parts = [];
    if (r.lastFlush === r.end) parts.push('Flush from start to finish.');
    else if (r.lastFlush && r.lastFlush !== r.start) parts.push('Flush conditions until ' + fmtDate(r.lastFlush) + '.');
    else if (r.lastFlush) parts.push('Flush for exactly one day. Enjoy ' + fmtDate(r.lastFlush) + '.');
    else parts.push('No sunshine in this forecast. You start under cloud.');
    if (r.peak && r.peak.spend > 0) parts.push('Main weather system: ' + THREAT_PHRASE[r.top] + '. Heaviest day: ' + fmtDate(r.peak.date) + ', when ' + fmtNaira(r.peak.spend) + ' leaves your account.');
    if (r.sapaDate) {
      var before = daysBetween(r.sapaDate, '2026-12-25');
      var when = before > 0 ? ', ' + before + (before === 1 ? ' day' : ' days') + ' before Christmas' : before === 0 ? ', on Christmas Day itself' : '';
      parts.push('Sapa makes landfall ' + fmtDate(r.sapaDate) + when + '.');
      if (r.spells.length > 1) parts.push('Money coming in pulls you out on ' + fmtDate(addDays(r.spells[0].to, 1)) + ', but sapa returns ' + fmtDate(r.spells[1].from) + '.');
      else if (r.spells.length === 1 && r.spells[0].to < r.end) parts.push('Money coming in rescues you on ' + fmtDate(addDays(r.spells[0].to, 1)) + '.');
      parts.push('That’s ' + r.daysBroke + (r.daysBroke === 1 ? ' day' : ' days') + ' broke' + (r.payday ? ' before January salary.' : r.hasJanuary ? ' by the end of January.' : ' before you fly out.'));
    } else {
      parts.push(r.hasJanuary
        ? 'No landfall expected. You reach ' + (r.payday ? 'payday on ' + fmtDate(r.payday) : 'the end of January') + ' with ' + fmtNaira(r.left) + ' still standing.'
        : 'No landfall expected. You fly out with ' + fmtNaira(r.left) + ' still standing.');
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
  var FOOD_LABEL = { gram: 'a new spot every day', restaurants: 'brunches and restaurants', mix: 'home food plus suya', home: 'Mama’s pot' };
  var CLUB_LABEL = { bottle: 'bottle service', split: 'splitting a table', dance: 'dancing and buying your own drinks' };
  var OW_LABEL = { glam: 'the full glam package', asoebi: 'buying the aso-ebi', mine: 'wearing what you already have' };
  var FAM_LABEL = { village: 'the whole family group chat', siblings: 'parents, siblings and that aunty', parents: 'just your parents', none: 'sending love instead of money (brave)' };
  var GIFT_LABEL = { iphone: 'the iPhone', staycation: 'a staycation', perfume: 'perfume and flowers', vibes: 'a card and good vibes' };
  var RIDE_LABEL = { driver: 'a driver', bolt: 'Bolt everywhere', danfo: 'BRT and danfo on the smaller nights', car: 'your car' };
  var STAY_LABEL = { hotel: 'a hotel', shortlet: 'a solo shortlet', shortlet_split: 'splitting the shortlet', family: 'the family house', home: 'your place' };

  // Every move describes the change against the ORIGINAL plan, so repeated moves merge into one step.
  function moves(a, o) {
    o = o || a;
    var out = [];
    var add = function (key, label, cost, apply) { out.push({ key: key, label: label, cost: cost, apply: apply }); };
    Object.keys(a.picks || {}).forEach(function (id) {
      var e = EVENTS[id], p = a.picks[id];
      if (!e || p.free) return;
      var origTier = o.picks && o.picks[id] ? o.picks[id].tier || 0 : p.tier || 0;
      if ((p.tier || 0) > 0) add('tier:' + id, e.short + ': ' + e.tiers[0][0] + ' instead of ' + e.tiers[origTier][0], 1, function (x) { x.picks[id].tier = 0; return x; });
      add('drop:' + id, 'Skip ' + e.short, e.tags.indexOf('headliner') !== -1 ? 3 : 2.2, function (x) { delete x.picks[id]; return x; });
    });
    var clubDown = { bottle: 'split', split: 'dance' };
    if ((a.clubNights || 0) > 0 && clubDown[a.clubStyle] && a.crew !== 'settings' && a.crew !== 'sponsored') {
      add('club:style', 'Clubbing: ' + CLUB_LABEL[clubDown[a.clubStyle]] + ' instead of ' + CLUB_LABEL[o.clubStyle], 1.2, function (x) { x.clubStyle = clubDown[x.clubStyle]; return x; });
    }
    if ((a.clubNights || 0) > 1) add('club:half', 'Club ' + plural(Math.floor(a.clubNights / 2), 'night') + ' instead of ' + o.clubNights, 2, function (x) { x.clubNights = Math.floor(x.clubNights / 2); return x; });
    var owDown = { glam: 'asoebi', asoebi: 'mine' };
    if ((a.owambes || 0) > 0 && owDown[a.owambeStyle]) add('ow:style', 'Owambes: ' + OW_LABEL[owDown[a.owambeStyle]] + ' instead of ' + OW_LABEL[o.owambeStyle], 1.2, function (x) { x.owambeStyle = owDown[x.owambeStyle]; return x; });
    if ((a.owambes || 0) > 1) add('ow:half', plural(Math.floor(a.owambes / 2), 'owambe') + ' instead of ' + o.owambes, 2, function (x) { x.owambes = Math.floor(x.owambes / 2); return x; });
    var fitDown = { every: 'big', big: 'repeat' };
    if (fitDown[a.fits]) add('fits', fitDown[a.fits] === 'big' ? 'New fits for the big nights only' : 'Repeat outfits (nobody is counting)', 1.1, function (x) { x.fits = fitDown[x.fits]; return x; });
    if (a.glam === 'full') add('glam', 'Light glam instead of the full works', 1.2, function (x) { x.glam = 'fresh'; return x; });
    var foodDown = { gram: 'restaurants', restaurants: 'mix', mix: 'home' };
    if (foodDown[a.food]) add('food', 'Food: ' + FOOD_LABEL[foodDown[a.food]] + ' instead of ' + FOOD_LABEL[o.food], 1, function (x) { x.food = foodDown[x.food]; return x; });
    var rideDown = { driver: 'bolt', bolt: 'danfo' };
    if (rideDown[a.transport]) add('ride', 'Getting around: ' + RIDE_LABEL[rideDown[a.transport]] + ' instead of ' + RIDE_LABEL[o.transport], a.transport === 'driver' ? 1 : 1.5, function (x) { x.transport = rideDown[x.transport]; return x; });
    var stayDown = travelling(a) ? { hotel: 'shortlet', shortlet: 'shortlet_split' } : { hotel: 'shortlet' };
    if (stayDown[a.stay]) add('stay', 'Sleep: ' + STAY_LABEL[stayDown[a.stay]] + ' instead of ' + STAY_LABEL[o.stay], 1, function (x) { x.stay = stayDown[x.stay]; return x; });
    if (a.stay === 'shortlet' || a.stay === 'hotel' || a.stay === 'shortlet_split') add('stay:home', 'Sleep at the family house instead of ' + STAY_LABEL[o.stay], 2.5, function (x) { x.stay = 'family'; return x; });
    if ((a.beach || 0) > 1) add('beach', plural(Math.floor(a.beach / 2), 'beach day') + ' instead of ' + o.beach, 1, function (x) { x.beach = Math.floor(x.beach / 2); return x; });
    if (a.crossover === 'party') add('xo', 'Beach countdown instead of a crossover party', 1, function (x) { x.crossover = 'beach'; return x; });
    var famDown = { village: 'siblings', siblings: 'parents', parents: 'none' };
    if (famDown[a.family]) add('family', 'Black tax: ' + FAM_LABEL[famDown[a.family]] + ' instead of ' + FAM_LABEL[o.family], 2.5, function (x) { x.family = famDown[x.family]; return x; });
    var giftDown = { iphone: 'staycation', staycation: 'perfume', perfume: 'vibes' };
    if (giftDown[a.partnerGift] && (a.crew === 'couple' || a.crew === 'sponsored')) add('gift', 'Gift: ' + GIFT_LABEL[giftDown[a.partnerGift]] + ' instead of ' + GIFT_LABEL[o.partnerGift], 1.6, function (x) { x.partnerGift = giftDown[x.partnerGift]; return x; });
    return out;
  }

  function targetLimit(target) { return target === 'christmas' ? '2026-12-25' : target === 'jan3' ? D.season.dettyEnd : '9999-12-31'; }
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

  var API = {
    forecast: forecast, weatherFor: weatherFor, WEATHER: WEATHER, PERSONAS: PERSONAS, PERSONA_IDS: PERSONA_IDS,
    personaFor: personaFor, skyFor: skyFor, stripDays: stripDays, saveMe: saveMe, applyPlan: applyPlan, moves: moves, reached: reached,
    groupEntry: groupEntry, cleanEntry: cleanEntry, rankGroup: rankGroup, entryDate: entryDate, EVENTS: EVENTS, clone: clone,
    fmtDate: fmtDate, fmtShort: fmtShort, fmtDayMonth: fmtDayMonth, fmtNaira: fmtNaira, fmtNairaFull: fmtNairaFull, fmtMoney: fmtMoney,
    toNaira: toNaira, addDays: addDays, daysBetween: daysBetween, dateRange: dateRange, todayLagos: todayLagos, lastDay: lastDay
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SapaModel = API;
})(typeof window !== 'undefined' ? window : this);
