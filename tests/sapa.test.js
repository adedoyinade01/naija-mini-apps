const test = require("node:test");
const assert = require("node:assert");
const M = require("../sapa/js/model.js");

const TODAY = { today: "2026-12-01" };
const base = () => ({
  traveller: "local", crew: "solo", currency: "NGN", wallet: 700000, payday: "2027-01-29", horizon: "payday", inflowWhen: "none", inflowAmount: 0,
  picks: { wizkid: { tier: 0, qty: 1 }, asake: { tier: 0, qty: 1 } },
  clubs: { quilox: { n: 2, table: 0, pay: "split", split: 4 } },
  owambes: 2, owambeStyle: "asoebi", beachPlan: { tarkwa: 2, tarkwaLevel: 1 },
  fits: "big", glam: "fresh", stay: "home", transport: "bolt", food: "cook_order",
  family: "parents", crossover: "party", friend: "split", impromptu: 1, lateFood: "sometimes", boredRuns: 0,
});
const cat = (r, c) => r.totals[c] || 0;
const daysWith = (r, c) => r.timeline.filter((d) => d.items.some((i) => i.cat === c)).map((d) => d.date);

test("locals are forecast to the day before payday, and the categories add up to the damage", () => {
  const r = M.forecast(base(), TODAY);
  assert.strictEqual(r.timeline[0].date, "2026-12-01");
  assert.strictEqual(r.timeline.at(-1).date, "2027-01-28");
  assert.ok(cat(r, "januwary") > 0);
  const sum = Object.values(r.totals).reduce((s, x) => s + x, 0);
  assert.strictEqual(sum, r.damage);
  r.timeline.forEach((d) => assert.ok(Number.isFinite(d.left)));
});

test("no salary runs to 31 January; IJGBs fly out on 3 January", () => {
  assert.strictEqual(M.forecast({ ...base(), payday: "none" }, TODAY).end, "2027-01-31");
  const ijgb = M.forecast({ ...base(), traveller: "ijgb", currency: "GBP", wallet: 2000, arrival: "2026-12-17", stay: "family", food: "pot" }, TODAY);
  assert.strictEqual(ijgb.end, "2027-01-03");
  assert.strictEqual(cat(ijgb, "januwary"), 0);
});

test("December only stops on 31 December, drops January, and never brings sapa earlier", () => {
  const dec = M.forecast({ ...base(), horizon: "december" }, TODAY);
  assert.strictEqual(dec.end, "2026-12-31");
  assert.strictEqual(cat(dec, "januwary"), 0);
  assert.strictEqual(dec.horizon, "december");
  for (const wallet of [0, 100000, 400000, 900000, 3000000]) {
    const pay = M.forecast({ ...base(), wallet }, TODAY);
    const d = M.forecast({ ...base(), wallet, horizon: "december" }, TODAY);
    assert.ok(!d.sapaDate || (pay.sapaDate && d.sapaDate >= pay.sapaDate), "wallet " + wallet);
    assert.deepStrictEqual(daysWith(d, "owambe"), daysWith(pay, "owambe"));
  }
});

test("sapa date is the first negative day and days broke counts every negative day", () => {
  const r = M.forecast(base(), TODAY);
  const neg = r.timeline.filter((d) => d.left < 0);
  assert.strictEqual(r.sapaDate, neg.length ? neg[0].date : null);
  assert.strictEqual(r.daysBroke, neg.length);
});

test("a bigger wallet never brings sapa earlier, and more plans never cost less", () => {
  const small = M.forecast({ ...base(), wallet: 400000 }, TODAY);
  const big = M.forecast({ ...base(), wallet: 2500000 }, TODAY);
  assert.ok(!big.sapaDate || (small.sapaDate && big.sapaDate >= small.sapaDate));
  const lite = M.forecast({ ...base(), clubs: {} }, TODAY);
  const heavy = M.forecast({ ...base(), clubs: { quilox: { n: 4, table: 2, pay: "alone" } } }, TODAY);
  assert.ok(heavy.damage > lite.damage);
});

test("every show has its own tier, +1 doubles it, invited shows cost nothing, free tiers stay free", () => {
  const shows = (picks) => cat(M.forecast({ ...base(), picks }, TODAY), "shows");
  assert.ok(shows({ fola: { tier: 2 } }) > shows({ fola: { tier: 0 } }));
  assert.strictEqual(shows({ fola: { tier: 0, qty: 2 } }), shows({ fola: { tier: 0 } }) * 2);
  assert.strictEqual(shows({ fola: { tier: 2, free: true } }), 0);
  assert.strictEqual(shows({ roadblock: { tier: 0 } }), 0);
  const mixed = M.forecast({ ...base(), picks: { asake: { tier: 2 }, fola: { tier: 0 } } }, TODAY);
  assert.ok(mixed.timeline.find((d) => d.date === "2026-12-20").items.some((i) => i.label === "Asake: VIP Bleachers"));
});

test("IJGB forecast starts on landing day, converts at street rate, skips shows before landing", () => {
  const r = M.forecast({ ...base(), traveller: "ijgb", currency: "USD", wallet: 3000, arrival: "2026-12-20", stay: "family", food: "pot" }, TODAY);
  assert.strictEqual(r.timeline[0].date, "2026-12-20");
  assert.strictEqual(r.wallet, 3000 * 1450);
  assert.ok(r.timeline[0].items.some((i) => i.label === "Airport pickup"));
  assert.strictEqual(r.counts.shows, 1);
});

test("two shows on one night are flagged; multi-night events move to a free night", () => {
  const r = M.forecast({ ...base(), picks: { wizkid: { tier: 0 }, ybnl: { tier: 0 }, davido: { tier: 0 }, obishouse: { tier: 0 } } }, TODAY);
  assert.strictEqual(r.clashes.length, 1);
  assert.strictEqual(r.clashes[0].date, "2026-12-18");
  assert.ok(daysWith(r, "shows").includes("2026-12-07")); // Obi's House, first Monday
});

test("money coming in can pull you out of sapa", () => {
  const plain = M.forecast({ ...base(), wallet: 300000 }, TODAY);
  const paid = M.forecast({ ...base(), wallet: 300000, inflowWhen: "2026-12-24", inflowAmount: 1500000 }, TODAY);
  assert.ok(paid.daysBroke < plain.daysBroke);
  assert.strictEqual(paid.moneyIn, 1800000);
});

test("clubs: table minimums, drinks budget, splits, invited, the parade and the mint", () => {
  const one = (x, crew) => M.forecast({ ...base(), crew: crew || "solo", clubs: { quilox: { n: 1, ...x } } }, TODAY);
  const fee = 1.05; // the friend-forgot-his-wallet answer in base()
  assert.strictEqual(cat(one({ table: 0, pay: "alone" }), "clubs"), Math.round(500000 * 1.1 * fee));
  assert.strictEqual(cat(one({ table: 0, pay: "alone", drinks: 100000 }), "clubs"), Math.round(500000 * 1.1 * fee), "never below the minimum");
  assert.strictEqual(cat(one({ table: 0, pay: "alone", drinks: 2500000 }), "clubs"), Math.round(2500000 * 1.1 * fee));
  assert.strictEqual(cat(one({ table: 1, pay: "split", split: 5 }), "clubs"), Math.round((1000000 * 1.1 / 5) * fee));
  assert.strictEqual(cat(one({ table: 1, pay: "split", split: 5 }, "couple"), "clubs"), Math.round((1000000 * 1.1 / 5) * 2 * fee));
  assert.strictEqual(cat(one({ table: 2, pay: "settings" }), "clubs"), 0);
  assert.strictEqual(cat(one({ table: 0, pay: "alone", parade: true }), "clubs"), Math.round((500000 * 1.1 + 5000000) * fee));
  assert.strictEqual(cat(one({ table: 0, pay: "split", mint: 200, bundles: 2 }), "mint"), Math.round(2 * 200000 * 1.65));
  const split = one({ table: 1, pay: "split", split: 5 }).splits.find((s) => s.kind === "club");
  assert.strictEqual(split.people, 5);
  assert.strictEqual(Math.round(split.each), Math.round(1000000 * 1.1 / 5));
});

test("club titles: Baller, Big Baller, Odogwu and Settings, by what you personally spend", () => {
  const title = (x) => M.forecast({ ...base(), wallet: 90000000, clubs: { quilox: { n: 1, ...x } } }, TODAY).clubTitle;
  assert.strictEqual(title({ table: 0, pay: "alone" }), "baller");
  assert.strictEqual(title({ table: 0, pay: "alone", drinks: 2500000 }), "big_baller");
  assert.strictEqual(title({ table: 0, pay: "alone", drinks: 5000000 }), "odogwu");
  assert.strictEqual(title({ table: 0, pay: "split", split: 5, drinks: 5000000 }), "baller");
  assert.strictEqual(title({ table: 0, pay: "settings" }), "settings");
  assert.strictEqual(title({ table: 0, pay: "settings", mint: 200, bundles: 1 }), "odogwu", "any mint makes you Odogwu");
  assert.strictEqual(M.forecast({ ...base(), clubs: {} }, TODAY).clubTitle, null);
});

test("clubs are ranked, start from ₦500k tables, and the new clubs are in", () => {
  const D = require("../sapa/js/data.js");
  const ranks = D.clubs.map((c) => M.CLUB_RANK[c.id]);
  assert.deepStrictEqual(ranks, D.clubs.map((_, i) => i + 1));
  D.clubs.forEach((c, i) => {
    assert.ok(c.tables.length >= 2 && c.tables.every((t) => t[1] >= 500000), c.id + " tables from ₦500k");
    assert.ok(c.tables.every((t, k) => k === 0 || t[1] > c.tables[k - 1][1]), c.id + " table levels go up");
    assert.ok(i === 0 || c.tier >= D.clubs[i - 1].tier, c.id + " tiers in rank order");
    assert.ok(c.perk && c.perk.length > 10, c.id + " has its own premium experience");
    assert.ok(!c.spots, "no dance-floor spots any more");
  });
  ["vein", "proxy", "redroom", "silverfox"].forEach((id) => assert.ok(M.CLUBS[id], id));
});

test("shortlets: priced by the night, caution goes out and comes back, damage ignores the deposit", () => {
  const nights = ["2026-12-24", "2026-12-25", "2026-12-26"];
  const r = M.forecast({ ...base(), slNights: nights, slBeds: 2, slArea: "lekki", slShare: 2 }, TODAY);
  const rate = M.shortletRate(2, "lekki", "2026-12-24");
  assert.strictEqual(rate, 170000 * 1.45);
  assert.strictEqual(cat(r, "stay"), Math.round(rate / 2) * 3);
  const out = r.timeline.find((d) => d.date === "2026-12-24").items.find((i) => i.label === "Shortlet caution fee");
  const back = r.timeline.find((d) => d.date === "2026-12-29").credits.find((c) => c.label === "Shortlet caution fee back");
  assert.strictEqual(out.amount, 50000);
  assert.strictEqual(back.amount, 50000);
  assert.ok(!("deposit" in r.totals) || r.totals.deposit === undefined);
  assert.ok(M.forecast({ ...base(), slNights: nights, slBeds: 2, slArea: "vi" }, TODAY).totals.stay > M.forecast({ ...base(), slNights: nights, slBeds: 2, slArea: "ajah" }, TODAY).totals.stay);
  assert.ok(r.splits.some((s) => s.kind === "shortlet" && s.people === 2));
});

test("food follows where you sleep", () => {
  const food = (x) => cat(M.forecast({ ...base(), ...x }, TODAY), "food");
  assert.strictEqual(food({ stay: "family", food: "pot" }), 0);
  assert.ok(food({ stay: "family", food: "chowdeck" }) > food({ stay: "family", food: "pot_out" }));
  assert.ok(food({ stay: "home", food: "chowdeck" }) > food({ stay: "home", food: "stock" }));
  const parents = M.forecast({ ...base(), stay: "family", food: "pot" }, TODAY);
  const alone = M.forecast({ ...base(), stay: "home", food: "stock" }, TODAY);
  assert.ok(cat(parents, "januwary") < cat(alone, "januwary"));
  const sl = M.forecast({ ...base(), stay: "family", food: "pot", slNights: ["2026-12-24"] }, TODAY);
  assert.ok(sl.timeline.find((d) => d.date === "2026-12-24").items.some((i) => i.label === "Food at the shortlet"));
});

test("beach: Ilashe baller pays it all and gets the caution back, contributors pay a share, settings pay nothing", () => {
  const il = (role) => M.forecast({ ...base(), beachPlan: { ilashe: 1, ilasheRole: role, ilasheGroup: 10 } }, TODAY);
  const total = 1500000 + 200000 + 50000 * 10;
  assert.strictEqual(cat(il("baller"), "beach"), total);
  assert.strictEqual(cat(il("split"), "beach"), total / 10);
  assert.strictEqual(cat(il("settings"), "beach"), 0);
  const credits = il("baller").timeline.flatMap((d) => d.credits).filter((c) => c.refund);
  assert.strictEqual(credits[0].amount, 200000);
  const tk = (level) => cat(M.forecast({ ...base(), beachPlan: { tarkwa: 1, tarkwaLevel: level } }, TODAY), "beach");
  assert.deepStrictEqual([tk(0), tk(1), tk(2)], [50000, 100000, 150000]);
});

test("unplanned nights: more link-ups cost more, 3am runs follow nights out, same answers give the same days", () => {
  const imp = (n) => M.forecast({ ...base(), impromptu: n }, TODAY);
  assert.ok(cat(imp(5), "impromptu") > cat(imp(1), "impromptu"));
  assert.strictEqual(cat(imp(0), "impromptu"), 0);
  const always = M.forecast({ ...base(), lateFood: "always" }, TODAY);
  const never = M.forecast({ ...base(), lateFood: "never" }, TODAY);
  assert.ok(always.counts.late > 0 && never.counts.late === 0);
  assert.deepStrictEqual(daysWith(imp(2.5), "impromptu"), daysWith(imp(2.5), "impromptu"));
});

test("sections left off the menu cost nothing, even with old answers in them", () => {
  const all = M.forecast(base(), TODAY);
  const none = M.forecast({ ...base(), plans: {} }, TODAY);
  assert.ok(cat(all, "clubs") > 0 && cat(none, "clubs") === 0);
  assert.strictEqual(cat(none, "shows"), 0);
  assert.strictEqual(none.counts.beach, 0);
});

test("Detty or Dirty", () => {
  const indoor = M.forecast({ ...base(), plans: {}, impromptu: 0, lateFood: "never", crossover: "sleep", wallet: 5000000 }, TODAY);
  assert.strictEqual(indoor.verdict.id, "dry");
  const loud = M.forecast({ ...base(), wallet: 200000, picks: { asake: { tier: 0 }, fola: { tier: 0 }, wizkid: { tier: 0 } } }, TODAY);
  assert.strictEqual(loud.verdict.id, "detty_dirty");
  const rich = M.forecast({ ...base(), wallet: 20000000 }, TODAY);
  assert.strictEqual(rich.verdict.id, "detty");
  [indoor, loud, rich].forEach((r) => assert.ok(r.verdict.score >= 3 && r.verdict.score <= 99));
});

test("save me reaches Christmas with a short plan, applying it reproduces it, and it knows the new cuts", () => {
  const a = { ...base(), wallet: 1400000, crew: "couple", food: "chowdeck", picks: { asake: { tier: 2, qty: 2 } } };
  const plan = M.saveMe(a, "christmas", TODAY);
  assert.ok(!plan.already);
  assert.ok(plan.reached);
  assert.ok(plan.steps.length > 0 && plan.steps.length <= 7);
  assert.ok(!plan.after.sapaDate || plan.after.sapaDate > "2026-12-25");
  const again = M.applyPlan(a, plan.steps, null, TODAY);
  assert.strictEqual(again.result.damage, plan.after.damage);
  const none = M.applyPlan(a, plan.steps, plan.steps.map(() => false), TODAY);
  assert.strictEqual(none.result.damage, plan.base.damage);
  const keys = M.moves({ ...base(), clubs: { quilox: { n: 2, table: 2, pay: "alone", drinks: 5000000, parade: true, mint: 500, bundles: 2 } }, slNights: ["2026-12-24", "2026-12-25"], slBeds: 2, slArea: "vi", beachPlan: { ilashe: 1, ilasheRole: "baller" } }).map((m) => m.key.split(":")[0]);
  ["cparade", "ctable", "cdrinks", "cpay", "cnights", "mintnote", "slnights", "slshare", "slbeds", "slarea", "ilrole", "il2tk", "imp", "late"].forEach((k) => assert.ok(keys.includes(k), k));
});

test("save me says so when you're already safe", () => {
  const plan = M.saveMe({ ...base(), wallet: 9000000 }, "payday", TODAY);
  assert.ok(plan.already);
});

test("group chat entries survive a round trip, new personas included, and junk is cleaned", () => {
  const r = M.forecast({ ...base(), clubs: { quilox: { n: 3, table: 0, pay: "split", mint: 500, bundles: 3 } } }, TODAY);
  assert.strictEqual(r.personaId, "odogwu");
  const e = M.cleanEntry(JSON.parse(JSON.stringify(M.groupEntry("Tolu", r))));
  assert.strictEqual(e[0], "Tolu");
  assert.strictEqual(M.PERSONA_IDS[e[2]], "odogwu");
  assert.strictEqual(M.entryDate(e), r.sapaDate);
  assert.strictEqual(M.cleanEntry(["<b>x</b>".repeat(10), 999, -4, "lots", 3.5])[1], -1);
  assert.strictEqual(M.cleanEntry({ evil: true }), null);
  const ranked = M.rankGroup([["Late", -1, 0, 100, 0], ["Early", 3, 1, 900, 40], ["Mid", 20, 2, 500, 10]]);
  assert.deepStrictEqual(ranked.map((x) => x[0]), ["Early", "Mid", "Late"]);
});

test("naira formatting", () => {
  assert.strictEqual(M.fmtNaira(1840000), "₦1.84m");
  assert.strictEqual(M.fmtNaira(20000000), "₦20m");
  assert.strictEqual(M.fmtNaira(620400), "₦620k");
  assert.strictEqual(M.fmtNaira(-240000), "−₦240k");
});

test("hail and shade: pidgin lines that fit the plan, with a fix when sapa lands early", () => {
  const odogwu = { ...base(), wallet: 90000000, clubs: { vaniti: { n: 2, table: 2, pay: "alone", drinks: 10000000, mint: 500, bundles: 2 } } };
  const r1 = M.forecast(odogwu, TODAY), t1 = M.talk(odogwu, r1, null);
  assert.strictEqual(t1.kind, "hail");
  assert.match(t1.line, /Odogwu|bundles|Chairman|economy/);
  const broke = { ...base(), wallet: 300000, picks: {}, clubs: { quilox: { n: 1, table: 0, pay: "alone" } } };
  const r2 = M.forecast(broke, TODAY), fix = M.bestFix(broke, TODAY, r2), t2 = M.talk(broke, r2, fix);
  assert.strictEqual(t2.kind, "shade");
  assert.ok(r2.sapaDate < "2026-12-25");
  assert.ok(fix && fix.label && (!fix.date || fix.date > r2.sapaDate), "the fix pushes landfall later");
  assert.match(t2.fix, /^Quick fix: /);
  assert.ok(t2.tip && /\b(dey|no|go|na|sha|o)\b/.test(t2.tip), "people sapa is coming for get free advice");
  assert.strictEqual(t1.tip, null, "the odogwu needs no advice");
  assert.deepStrictEqual(M.talk(broke, r2, fix), t2, "same plan, same line");
  const pidgin = /\b(dey|na|go|una|wey|abeg|omo|sabi|don|o)\b/i;
  assert.match(t1.line, pidgin); assert.match(t2.line, pidgin);
});

test("hail and shade never leave a blank, a {placeholder}, undefined or NaN, across many plans", () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const one = (xs) => xs[Math.floor(rnd() * xs.length)];
  const D = require("../sapa/js/data.js");
  const kinds = { hail: 0, shade: 0 };
  for (let i = 0; i < 150; i++) {
    const clubs = {};
    D.clubs.forEach((c) => { if (rnd() < 0.15) clubs[c.id] = { n: one([1, 3]), table: Math.floor(rnd() * c.tables.length), pay: one(["alone", "split", "settings"]), split: one([2, 9]), drinks: one([0, 2500000, 6000000]), parade: rnd() < 0.2, mint: one([0, 500]), bundles: 1 }; });
    const a = { ...base(), crew: one(Object.keys(D.crews)), traveller: one(["local", "ijgb"]), currency: "NGN", wallet: one([0, 80000, 600000, 4000000, 30000000]),
      horizon: one(["payday", "december"]), transport: one(["bolt", "danfo"]), friend: one(["pay", "split"]), clubs, impromptu: one([0, 5]), fits: one(["repeat", "every"]) };
    const r = M.forecast(a, TODAY), t = M.talk(a, r, null);
    kinds[t.kind]++;
    [t.line, t.other, t.tip].filter(Boolean).forEach((l) => assert.ok(l.length > 15 && !/\{|undefined|NaN/.test(l), l));
    assert.ok(!/\{|undefined|NaN/.test(M.tickerLine({ damage_ngn: r.damage, wallet_ngn: r.wallet, sapa_date: r.sapaDate, club_title: r.clubTitle, shows: r.counts.shows, crew: a.crew })));
  }
  assert.ok(kinds.hail > 10 && kinds.shade > 10, JSON.stringify(kinds));
});

test("ticker lines and X posts: handles only when given, under 280 characters", () => {
  assert.match(M.tickerLine({ damage_ngn: 8200000, club_title: "odogwu" }), /^Odogwu alert! Somebody just plan ₦8.2m/);
  assert.match(M.tickerLine({ damage_ngn: 8200000, club_title: "odogwu", handle: "tolu_x" }), /^@tolu_x just plan/);
  assert.match(M.tickerLine({ damage_ngn: 150000, wallet_ngn: 120000, sapa_date: "2026-12-06", shows: 9 }), /Sun 6 Dec\. Pray for am\./);
  assert.match(M.tickerLine({ damage_ngn: 150000, wallet_ngn: 120000, sapa_date: "2026-12-20", shows: 9 }), /9 shows with ₦120k\. Who sponsor am\?/);
  const post = M.xPost({ damage_ngn: 9e9, club_title: "odogwu", handle: "a".repeat(15) }, "https://adedoyinade01.github.io/naija-mini-apps/sapa/", "Odogwu of the day:");
  assert.ok(post.length <= 280);
  assert.match(post, /naija-mini-apps\/sapa\/$/);
});

test("picked days: club nights and beach days land on the dates people tap", () => {
  const a = { ...base(), picks: { wizkid: { tier: 0, qty: 1 } }, clubs: { quilox: { dates: ["2026-12-18", "2026-12-31", "2026-12-04"], table: 0, pay: "alone" } },
    beachPlan: { tarkwaDates: ["2026-12-26"], tarkwaLevel: 1, ilasheDates: ["2027-01-01"], ilasheRole: "split", ilasheGroup: 10, bclubDates: [] } };
  const r = M.forecast(a, TODAY);
  assert.deepStrictEqual(daysWith(r, "clubs"), ["2026-12-04", "2026-12-18", "2026-12-31"]);
  assert.strictEqual(r.counts.clubs, 3);
  assert.deepStrictEqual(daysWith(r, "beach"), ["2026-12-26", "2027-01-01"]);
  assert.ok(r.clashes.some((c) => c.date === "2026-12-18" && c.names.includes("Wizkid") && c.names.includes("Club Quilox")), "Wizkid and Quilox on the same night is flagged");
  const dec = M.forecast({ ...a, horizon: "december" }, TODAY);
  assert.deepStrictEqual(daysWith(dec, "beach"), ["2026-12-26"], "December only leaves the 1 Jan beach day out");
  const junk = M.forecast({ ...a, clubs: { quilox: { dates: ["2026-12-18", "2026-12-18", "nope", "2027-03-01", 5], table: 0, pay: "alone" } } }, TODAY);
  assert.deepStrictEqual(daysWith(junk, "clubs"), ["2026-12-18"], "repeats and junk are ignored");
  const none = M.forecast({ ...a, clubs: { quilox: { dates: [], table: 0, pay: "alone" } } }, TODAY);
  assert.strictEqual(none.counts.clubs, 0, "a club with no nights picked costs nothing");
  const m = M.moves(a).find((x) => x.key === "cnights:quilox");
  assert.strictEqual(m.label, "Club Quilox: 2 nights instead of 3");
  assert.deepStrictEqual(m.apply(JSON.parse(JSON.stringify(a))).clubs.quilox.dates, ["2026-12-18", "2026-12-31"], "the earliest night goes first");
  const two = { ...a, beachPlan: { ...a.beachPlan, tarkwaDates: ["2026-12-26", "2026-12-20"] } };
  const tk = M.moves(two).find((x) => x.key === "tknum");
  assert.deepStrictEqual(tk.apply(JSON.parse(JSON.stringify(two))).beachPlan.tarkwaDates, ["2026-12-26"]);
  const il = M.moves(a).find((x) => x.key === "il2tk").apply(JSON.parse(JSON.stringify(a))).beachPlan;
  assert.deepStrictEqual([il.ilasheDates, il.tarkwaDates], [[], ["2026-12-26", "2027-01-01"]], "Tarkwa instead of Ilashe keeps the day");
  const plan = M.saveMe({ ...a, wallet: 400000 }, "christmas", TODAY);
  const again = M.applyPlan({ ...a, wallet: 400000 }, plan.steps, null, TODAY);
  assert.strictEqual(again.result.damage, plan.after.damage, "a plan with picked days replays exactly");
});

// ---------- v5 and v6: the road map, check-ins, the vibe and "not sure of the dates yet" ----------
const D = require("../sapa/js/data.js");
const quick = (over = {}) => ({ traveller: "local", crew: "solo", currency: "NGN", wallet: 650000, inflowWhen: "none", payday: "2027-01-25", horizon: "payday", ...over });
const dowOf = (d) => new Date(d + "T12:00:00Z").getUTCDay();

// A full December for a vibe and a wallet, like the old 30-second forecast used to plan. The app no longer picks plans
// for anyone; these are just varied, realistic plans to test the road map, drops, swaps, pins and check-ins on.
function samplePlan(a, vibe, O) {
  const b = JSON.parse(JSON.stringify(M.vibeStyle(a, vibe))), crew = D.crews[b.crew] || D.crews.solo, start = M.planStart(b, O), end = D.season.dettyEnd;
  const L = M.walletLevel(Math.max(0, M.toNaira(b.wallet, b.currency))), V = M.VIBES.indexOf(vibe), busy = {};
  const free = (d) => d >= start && d <= end && !busy[d];
  const openDate = (e) => e.dates.find((d) => d >= start && d <= end) || null;
  const score = (e) => (e.tags.includes("headliner") ? 6 : 0) + (e.tags.includes("intl") ? 4 : 0) + (e.tags.includes("party") ? 3 : 0) + (e.tags.includes("street") ? 1 : 0);
  const cap = [40000, 60000, 120000, Infinity, Infinity][L];
  b.picks = {};
  D.events.map((e, i) => ({ e, i, d: openDate(e) })).filter((x) => x.d && x.e.tiers[0][1] <= cap).sort((x, y) => score(y.e) - score(x.e) || x.i - y.i)
    .forEach((x) => { if (Object.keys(b.picks).length < [1, 2, 4, 6][V] && free(x.d)) { b.picks[x.e.id] = { tier: V === 3 && L >= 2 && x.e.tiers.length > 1 && !/table|section/i.test(x.e.tiers[1][0]) ? 1 : 0, qty: crew.plusOne ? 2 : 1, free: !!crew.invited }; busy[x.d] = true; } });
  b.clubs = {};
  const clubs = [[], [["redroom", 1, "split", 5]], [["hotbox", 1, "split", 4], ["dna", 1, "split", 3]], [["quilox", 2, "alone", 0, 200, 1], ["vaniti", 1, "split", 2]]][V];
  clubs.forEach(([id, n, pay, split, mint, bundles], k) => {
    const nights = ["2026-12-19", "2026-12-26", "2026-12-18", "2026-12-24", "2026-12-12", "2027-01-01", "2026-12-27"].filter(free).slice(0, n);
    if (!nights.length) return;
    nights.forEach((d) => { busy[d] = true; });
    // every other club has no dates yet, so both kinds are always tested
    const unsure = k % 2 === 1;
    b.clubs[id] = { dates: unsure ? null : nights, n: nights.length, table: 0, pay: crew.invited ? "settings" : pay, split: split || 4, drinks: 0, parade: false, mint: crew.invited ? 0 : mint || 0, bundles: bundles || 1 };
  });
  const beach = D.calendar.beach.filter(free);
  b.beachPlan = { tarkwa: 0, tarkwaDates: [], tarkwaLevel: 1, ilashe: 0, ilasheDates: [], ilasheRole: L >= 4 ? "baller" : "split", ilasheGroup: 10, bclub: 0, bclubDates: [], bclubVenue: "nautica", bclubMode: "entry", bclubSplit: 4 };
  if (beach[0]) { b.beachPlan.tarkwaDates = [beach[0]]; b.beachPlan.tarkwa = 1; b.beachPlan.tarkwaOn = true; busy[beach[0]] = true; }
  if (V >= 2) { b.beachPlan.bclubDates = null; b.beachPlan.bclub = 1; b.beachPlan.bclubOn = true; }   // not sure of the date
  if (V === 3) { b.beachPlan.ilasheDates = null; b.beachPlan.ilashe = 1; b.beachPlan.ilasheOn = true; }
  b.boatKind = V >= 2 ? (L >= 2 ? "private" : "ticket") : null; b.boatTrips = V >= 2 ? 1 : null; b.boatSplit = 6;
  b.jams = [0, 1, 2, 2][V]; b.jamDrink = "byob"; b.owambes = [1, 2, 2, 4][V]; b.owambeStyle = V === 3 ? "glam" : "asoebi";
  b.slNights = null; b.slCount = V === 3 && !(b.traveller === "ijgb" || b.traveller === "visitor") ? 2 : 0; b.slBeds = 2; b.slArea = "lekki"; b.slShare = 2;
  b.crossover = ["service", "beach", "party", "party"][V];
  b.plans = { shows: Object.keys(b.picks).length > 0, clubs: Object.keys(b.clubs).length > 0, beach: true, boat: !!b.boatKind, jams: b.jams > 0, owambe: b.owambes > 0, shortlet: b.slCount > 0 };
  return b;
}

test("the vibe sets how you live around the plans, and never picks a plan", () => {
  const O = { today: "2026-12-02" };
  const plans = { picks: { asake: { tier: 1, qty: 1 } }, clubs: { quilox: { dates: null, n: 1, table: 0, pay: "split", split: 4 } }, crossover: "sleep",
    beachPlan: { tarkwa: 1, tarkwaDates: ["2026-12-27"], tarkwaOn: true, tarkwaLevel: 0 }, plans: { shows: true, clubs: true, beach: true } };
  for (const wallet of [100000, 600000, 2000000, 6000000, 25000000]) {
    const dmg = M.VIBES.map((v) => {
      const a = M.vibeStyle(quick({ wallet, ...plans }), v);
      assert.strictEqual(a.vibe, v);
      assert.deepStrictEqual([a.picks, a.clubs, a.beachPlan, a.crossover, a.plans], [plans.picks, plans.clubs, plans.beachPlan, "sleep", plans.plans], "the vibe changed a plan");
      ["stay", "food", "transport", "fits", "glam", "family", "friend", "impromptu", "lateFood", "boredRuns"].forEach((k) => assert.ok(a[k] != null, k + " not set"));
      return M.forecast(a, O).damage;
    });
    for (let i = 1; i < dmg.length; i++) assert.ok(dmg[i] > dmg[i - 1], `${M.VIBES[i]} should cost more than ${M.VIBES[i - 1]} on ${wallet}`);
  }
  assert.strictEqual(M.vibeStyle(quick({ wallet: 100000 }), "calm").transport, "danfo");
  assert.strictEqual(M.vibeStyle(quick({ crew: "solo" }), "detty").partnerGift, null);
  assert.ok(M.vibeStyle(quick({ crew: "couple", wallet: 900000 }), "detty").partnerGift);
  assert.strictEqual(M.vibeStyle(quick(), "nonsense").vibe, "steady");
});

test("the plans say a vibe in the same four words: calm, steady, detty, odogwu", () => {
  const O = { today: "2026-12-02" }, says = (over) => M.plansVibe(M.forecast(M.vibeStyle(quick({ wallet: 2000000, ...over }), "calm"), O));
  assert.strictEqual(says({}), "calm");
  assert.strictEqual(says({ picks: { asake: { tier: 0 } }, plans: { shows: true } }), "calm");
  assert.strictEqual(says({ picks: { southsocial: { tier: 0 }, roadblock: { tier: 0 }, smalldoctor: { tier: 0 } }, plans: { shows: true } }), "steady");
  const six = { southsocial: {}, roadblock: {}, smalldoctor: {}, victony: {}, ladydonli: {}, ayomaff: {} };
  Object.keys(six).forEach((id) => assert.ok(M.EVENTS[id], id));
  assert.strictEqual(says({ picks: six, plans: { shows: true } }), "detty");
  assert.strictEqual(says({ clubs: { quilox: { dates: ["2026-12-19"], table: 0, pay: "split", split: 4, mint: 200, bundles: 1 } }, plans: { clubs: true } }), "odogwu");
});

test("not sure of the dates: plans land on likely days, pinning fixes them, and nothing else moves", () => {
  const O = { today: "2026-12-02" };
  const a = M.vibeStyle(quick({ wallet: 3000000, crossover: "sleep",
    clubs: { quilox: { dates: null, n: 2, table: 0, pay: "split", split: 4 } },
    beachPlan: { bclub: 1, bclubDates: null, bclubOn: true, bclubVenue: "kyma", bclubMode: "entry", tarkwa: 0, tarkwaDates: [] },
    owambes: 1, owambeStyle: "mine", slNights: null, slCount: 3, slBeds: 1, slArea: "lekki", slShare: 1,
    plans: { clubs: true, beach: true, owambe: true, shortlet: true } }), "steady");
  const r = M.forecast(a, O);
  assert.deepStrictEqual(r.placed.club.quilox, ["2026-12-18", "2026-12-19"], "the biggest nights first");
  assert.deepStrictEqual(r.placed.shortlet, ["2026-12-18", "2026-12-19", "2026-12-20"], "the big weekend first");
  assert.strictEqual(r.placed.beach.bclub.length, 1);
  assert.ok(D.calendar.beach.includes(r.placed.beach.bclub[0]) && r.placed.beach.bclub[0] !== r.placed.owambe[0], "a Sunday or holiday, not on top of the owambe");
  assert.strictEqual(r.counts.shortletNights, 3);
  const p = M.pinDates(a, r);
  assert.deepStrictEqual(p.clubs.quilox.dates, ["2026-12-18", "2026-12-19"]);
  assert.deepStrictEqual(p.beachPlan.bclubDates, r.placed.beach.bclub);
  assert.deepStrictEqual(p.slNights, ["2026-12-18", "2026-12-19", "2026-12-20"]);
  const r2 = M.forecast(p, O);
  assert.strictEqual(r2.damage, r.damage, "pinning changes nothing");
  // dropping one night drops exactly that night
  const fri = r.agenda.find((e) => e.ref.k === "club" && e.date === "2026-12-18");
  const r3 = M.forecast(M.roadmapRemove(a, fri.ref, r), O);
  assert.deepStrictEqual(r3.agenda.filter((e) => e.ref.k === "club").map((e) => e.date), ["2026-12-19"]);
  // the last beach-club day gone: it's off, and so is the beach
  const bc = r.agenda.find((e) => e.ref.k === "beach");
  const off = M.roadmapRemove(a, bc.ref, r);
  assert.strictEqual(off.beachPlan.bclubOn, false);
  assert.strictEqual(off.plans.beach, false);
  // save me can cut a shortlet night that has no date yet
  const cut = M.moves(a).find((m) => m.key === "slnights");
  assert.ok(cut && /2 nights instead of 3/.test(cut.label));
  assert.strictEqual(cut.apply(JSON.parse(JSON.stringify(a))).slCount, 2);
  // a check-in after the big weekend keeps those nights in the past
  const later = M.forecast({ ...p, wallet: 900000, checkin: { since: "2026-12-02", base: 3000000 } }, { today: "2026-12-21" });
  assert.strictEqual(later.counts.shortletNights, 0, "past shortlet nights aren't moved into the future");
  assert.strictEqual(later.counts.clubs, 0);
});

test("the road map lists every plan once, with what it costs and what's left after the day", () => {
  const O = { today: "2026-12-02" };
  const a = samplePlan(quick({ wallet: 1500000, inflowWhen: "2026-12-24", inflowAmount: 400000 }), "detty", O);
  const r = M.forecast(a, O), rm = M.roadmap(r);
  const entries = rm.weeks.flatMap((w) => w.days.flatMap((d) => d.entries.map((e) => ({ ...e, date: d.date }))));
  assert.strictEqual(entries.length, r.agenda.length);
  assert.strictEqual(rm.plans, r.agenda.length);
  rm.weeks.forEach((w) => {
    assert.strictEqual(dowOf(w.start), 1, "weeks start on Monday");
    const last = r.timeline.find((d) => d.date === w.to);
    assert.strictEqual(w.left, last.left, "the checkpoint is the balance at the end of the week");
    w.days.forEach((d) => {
      const day = r.timeline.find((t) => t.date === d.date);
      assert.strictEqual(d.left, day.left);
      assert.ok(d.entries.reduce((s, e) => s + e.amount, 0) <= d.spend);
      assert.strictEqual(d.zone, !!r.sapaDate && d.date >= r.sapaDate);
    });
  });
  assert.ok(rm.weeks.some((w) => w.days.some((d) => d.credits.some((c) => c.amount === 400000))), "money coming in shows on its day");
  assert.ok(rm.january && rm.january.days > 0);
  // a settings night costs nothing but still shows
  const s = samplePlan(quick({ crew: "settings", wallet: 1500000 }), "detty", O), rs = M.forecast(s, O);
  const free = M.roadmap(rs).weeks.flatMap((w) => w.days.flatMap((d) => d.entries)).filter((e) => e.ref.k === "club");
  assert.ok(free.length > 0 && free.every((e) => e.amount === 0));
});

test("dropping a plan from the road map never brings sapa earlier or costs more, and it's gone", () => {
  for (const today of ["2026-12-02", "2026-12-20"]) {
    for (const vibe of M.VIBES) {
      for (const wallet of [150000, 600000, 2000000, 20000000]) {
        for (const horizon of ["payday", "december"]) {
          const O = { today }, a = samplePlan(quick({ wallet, crew: "couple", horizon }), vibe, O), r = M.forecast(a, O);
          r.agenda.forEach((e) => {
            const r2 = M.forecast(M.roadmapRemove(a, e.ref, r), O);
            assert.ok(r2.damage <= r.damage, "dropping " + M.refKey(e.ref) + " cost more");
            if (r.sapaDate && r2.sapaDate) assert.ok(r2.sapaDate >= r.sapaDate, "dropping " + M.refKey(e.ref) + " brought sapa earlier");
            if (!["crossover", "family", "gift"].includes(e.ref.k)) assert.ok(!r2.agenda.some((x) => x.date === e.date && M.refKey(x.ref) === M.refKey(e.ref)), M.refKey(e.ref) + " is still there");
          });
        }
      }
    }
  }
});

test("swapping finds a different show, another club on the same night, or the other beach", () => {
  const O = { today: "2026-12-02" }, a = samplePlan(quick({ wallet: 1500000 }), "detty", O), r = M.forecast(a, O);
  const show = r.agenda.find((e) => e.ref.k === "show"), club = r.agenda.find((e) => e.ref.k === "club"), beach = r.agenda.find((e) => e.ref.k === "beach");
  const s1 = M.roadmapSwap(a, show.ref, O, [], r);
  assert.ok(s1.to !== show.ref.id && s1.answers.picks[s1.to] && !s1.answers.picks[show.ref.id]);
  assert.strictEqual(Object.keys(s1.answers.picks).length, Object.keys(a.picks).length);
  const again = M.roadmapSwap(s1.answers, { k: "show", id: s1.to }, O, [show.ref.id]);
  assert.ok(again.to !== show.ref.id, "a swap doesn't bounce straight back");
  const s2 = M.roadmapSwap(a, club.ref, O, [], r);
  assert.ok(s2.to !== club.ref.id && s2.answers.clubs[s2.to].dates.includes(club.ref.d));
  assert.ok(!(s2.answers.clubs[club.ref.id] || { dates: [] }).dates.includes(club.ref.d));
  const s3 = M.roadmapSwap(a, beach.ref, O, [], r);
  assert.ok(s3.answers.beachPlan[s3.to + "Dates"].includes(beach.ref.d));
  assert.strictEqual(M.roadmapSwap(a, { k: "owambe", n: 0 }, O), null, "owambes can be dropped, not swapped");
  // a club night with no date yet can be swapped too: it's pinned to the night it was on first
  const unsure = r.agenda.find((e) => e.ref.k === "club" && !Array.isArray(a.clubs[e.ref.id].dates));
  assert.ok(unsure, "the sample has an unsure club");
  const s4 = M.roadmapSwap(a, unsure.ref, O, [], r);
  assert.ok(s4 && s4.answers.clubs[s4.to].dates.includes(unsure.ref.d));
});

test("a check-in re-runs from today: one-off costs already paid, black tax from the plan, past owambes stay past", () => {
  const plan = samplePlan(quick({ wallet: 2000000 }), "steady", { today: "2026-12-02" });
  plan.food = "stock"; plan.owambes = 3;
  const r0 = M.forecast(plan, { today: "2026-12-02" });
  const pinned = M.pinDates(plan, r0);
  assert.strictEqual(pinned.owambeDates.length, 3);
  const a = { ...pinned, wallet: 900000, checkin: { since: "2026-12-02", base: 2000000 } };
  const r = M.forecast(a, { today: "2026-12-14" });
  assert.strictEqual(r.since, "2026-12-02");
  assert.ok(!r.timeline.some((d) => d.items.some((i) => i.label === "Foodstuff shopping")), "the big shop was already done");
  assert.strictEqual(daysWith(r, "owambe").length, pinned.owambeDates.filter((d) => d >= "2026-12-14").length, "past owambes aren't moved into the future");
  const fresh = M.forecast({ ...a, checkin: undefined }, { today: "2026-12-14" });
  assert.ok(cat(r, "family") > cat(fresh, "family"), "black tax follows the wallet they planned with");
  assert.ok(fresh.timeline.some((d) => d.items.some((i) => i.label === "Foodstuff shopping")));
});

test("pins keep plans that fall outside the window, so a re-run adds nothing", () => {
  for (const vibe of ["detty", "odogwu"]) {
    const O = { today: "2026-12-20" };
    const a = samplePlan(quick({ wallet: 600000, horizon: "december", payday: "none" }), vibe, O), r = M.forecast(a, O);
    const p = M.pinDates(a, r), r2 = M.forecast(p, O);
    assert.strictEqual(p.jamDates.length, a.jams);
    assert.strictEqual(r2.damage, r.damage);
    assert.deepStrictEqual(r2.agenda.map((e) => e.date + M.refKey(e.ref)), r.agenda.map((e) => e.date + M.refKey(e.ref)));
  }
});

test("reactions and check-in lines talk in pidgin, and match what happened", () => {
  assert.match(M.reaction({ sapa: "2026-12-20", damage: 1e6 }, { sapa: "2026-12-17", damage: 1.2e6 }), /3 days closer|3 days of peace/);
  assert.match(M.reaction({ sapa: "2026-12-20", damage: 1e6 }, { sapa: "2026-12-21", damage: 9e5 }), /1 more day|back 1 day/);
  assert.match(M.reaction({ sapa: null, damage: 1e6 }, { sapa: "2026-12-21", damage: 2e6 }), /Sapa don (land|enter)/);
  assert.match(M.reaction({ sapa: "2026-12-21", damage: 2e6 }, { sapa: null, damage: 1e6 }), /no fit find you|Clear skies/);
  assert.match(M.reaction({ sapa: null, damage: 1e6 }, { sapa: null, damage: 9e5 }), /^−₦100k/);
  assert.strictEqual(M.reaction({ sapa: null, damage: 1e6 }, { sapa: null, damage: 1e6 }), "");
  assert.strictEqual(M.checkinLine(300000, 200000, 1).kind, "shade");
  assert.strictEqual(M.checkinLine(300000, 400000, 1).kind, "hail");
  assert.match(M.checkinLine(300000, 305000, 1).line, /on track|on plan/i);
});

test("eating at home with foodstuff already bought, own car and no family money costs nothing before any plans", () => {
  const a = { ...base(), wallet: 1000000, horizon: "december", payday: "none", picks: {}, clubs: {}, owambes: 0, beachPlan: {},
    stay: "home", food: "pot", transport: "car", family: "none", fits: "repeat", glam: "none", crossover: "sleep",
    impromptu: 0, lateFood: "never", boredRuns: 0 };
  const r = M.forecast(a, TODAY);
  assert.strictEqual(cat(r, "food"), 0);
  assert.strictEqual(cat(r, "family"), 0);
  assert.strictEqual(cat(r, "transport"), 0);
  assert.strictEqual(r.damage, 0);
});

test("buying foodstuff still costs the big shop and the mid-month top-up", () => {
  const a = { ...base(), stay: "home", food: "stock" };
  assert.ok(cat(M.forecast(a, TODAY), "food") > 0);
});

test("a New Year's Eve show is the crossover night, so the crossover item isn't counted twice", () => {
  const a = { ...base(), picks: { countdowncasa: { tier: 0, qty: 1 } }, crossover: "party", horizon: "december", payday: "none" };
  const r = M.forecast(a, TODAY);
  assert.strictEqual(cat(r, "crossover"), 0);
  assert.ok(daysWith(r, "shows").includes("2026-12-31"));
  const b = { ...a, picks: {} };
  assert.ok(cat(M.forecast(b, TODAY), "crossover") > 0);
});

test("a sold-out show can't be planned and costs nothing", () => {
  const a = { ...base(), picks: { ekogroove: { tier: 0, qty: 1 } }, clubs: {}, owambes: 0, beachPlan: {} };
  const r = M.forecast(a, TODAY);
  assert.strictEqual(cat(r, "shows"), 0);
});

test("Dance Èkó is two separate days you can pick one or both of", () => {
  const a = { ...base(), picks: { danceeko1: { tier: 0, qty: 1 }, danceeko2: { tier: 1, qty: 1 } }, clubs: {} };
  const days = daysWith(M.forecast(a, TODAY), "shows");
  assert.ok(days.includes("2026-12-19") && days.includes("2026-12-20"));
});

test("following a friend to a show (carpool) makes that night's ride ₦0, and only that night", () => {
  const a = { ...base(), picks: { asake: { tier: 0, qty: 1 }, davido: { tier: 0, qty: 1 } }, clubs: {}, owambes: 0, beachPlan: {}, crossover: "sleep",
    impromptu: 0, food: "stock", horizon: "december", payday: "none" };
  const both = M.forecast(a, TODAY);
  const rideDays = daysWith(both, "transport");
  assert.strictEqual(rideDays.length, 2);
  const one = M.forecast({ ...a, picks: { asake: { tier: 0, qty: 1, ride: "friend" }, davido: { tier: 0, qty: 1 } } }, TODAY);
  assert.strictEqual(cat(one, "transport"), cat(both, "transport") / 2);
  const none = M.forecast({ ...a, picks: { asake: { tier: 0, qty: 1, ride: "friend" }, davido: { tier: 0, qty: 1, ride: "friend" } } }, TODAY);
  assert.strictEqual(cat(none, "transport"), 0);
  assert.strictEqual(cat(none, "shows"), cat(both, "shows")); // tickets still cost the same
  assert.ok(none.agenda.some((x) => x.ref && x.ref.id === "asake" && /following a friend there/.test(x.label)));
});

test("a carpooled show doesn't cover a club night on the same day: you still need a ride for that", () => {
  const show = M.EVENTS.asake, day = show.dates[0];
  const a = { ...base(), picks: { asake: { tier: 0, qty: 1, ride: "friend" } }, clubs: { quilox: { dates: [day], n: 1, table: 0, pay: "split", split: 4 } },
    owambes: 0, beachPlan: {}, crossover: "sleep", impromptu: 0, food: "stock", horizon: "december", payday: "none" };
  const r = M.forecast(a, TODAY);
  assert.ok(daysWith(r, "transport").includes(day));
});

test("the save-me plan can suggest following a friend to your shows, and it isn't offered once you already are", () => {
  const a = { ...base(), picks: { asake: { tier: 0, qty: 1 }, davido: { tier: 0, qty: 1 } } };
  const m = M.moves(a).find((x) => x.key === "carpool");
  assert.ok(m && /Follow a friend to your shows/.test(m.label));
  const after = m.apply(JSON.parse(JSON.stringify(a)));
  assert.ok(Object.values(after.picks).every((p) => p.ride === "friend"));
  assert.strictEqual(M.moves(after).find((x) => x.key === "carpool"), undefined);
  assert.strictEqual(M.moves({ ...a, transport: "danfo" }).find((x) => x.key === "carpool") !== undefined, true);
  assert.strictEqual(M.moves({ ...a, transport: "none" }).find((x) => x.key === "carpool"), undefined);
});
