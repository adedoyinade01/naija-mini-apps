const test = require("node:test");
const assert = require("node:assert");
const M = require("../sapa/js/model.js");

const TODAY = { today: "2026-12-01" };
const base = () => ({
  traveller: "local", crew: "solo", currency: "NGN", wallet: 700000, payday: "2027-01-29", horizon: "payday", inflowWhen: "none", inflowAmount: 0,
  picks: { wizkid: { tier: 0, qty: 1 }, asake: { tier: 0, qty: 1 } },
  clubs: { quilox: { n: 2, spot: 0, pay: "me" } },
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
  const heavy = M.forecast({ ...base(), clubs: { quilox: { n: 4, spot: 2, pay: "baller" } } }, TODAY);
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

test("clubs: dance floor, split table, main baller, invited, and the mint", () => {
  const one = (x, crew) => M.forecast({ ...base(), crew: crew || "solo", clubs: { quilox: { n: 1, ...x } } }, TODAY);
  const table = 500000 * 1.1;
  assert.strictEqual(cat(one({ spot: 0, pay: "me" }), "clubs"), 100000 * 1.05);
  assert.strictEqual(cat(one({ spot: 2, pay: "baller" }), "clubs"), Math.round(table * 1.05));
  assert.strictEqual(cat(one({ spot: 2, pay: "split", split: 5 }), "clubs"), Math.round((table / 5) * 1.05));
  assert.strictEqual(cat(one({ spot: 2, pay: "split", split: 5 }, "couple"), "clubs"), Math.round(((table / 5) * 2) * 1.05));
  assert.strictEqual(cat(one({ spot: 2, pay: "settings" }), "clubs"), 0);
  assert.strictEqual(cat(one({ spot: 0, pay: "me", mint: 200, bundles: 2 }), "mint"), Math.round(2 * 200000 * 1.65));
  const split = one({ spot: 2, pay: "split", split: 5 }).splits.find((s) => s.kind === "club");
  assert.strictEqual(split.people, 5);
  assert.strictEqual(Math.round(split.each), Math.round(table / 5));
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
  const a = { ...base(), wallet: 1200000, crew: "couple", food: "chowdeck", picks: { asake: { tier: 2, qty: 2 } } };
  const plan = M.saveMe(a, "christmas", TODAY);
  assert.ok(!plan.already);
  assert.ok(plan.reached);
  assert.ok(plan.steps.length > 0 && plan.steps.length <= 7);
  assert.ok(!plan.after.sapaDate || plan.after.sapaDate > "2026-12-25");
  const again = M.applyPlan(a, plan.steps, null, TODAY);
  assert.strictEqual(again.result.damage, plan.after.damage);
  const none = M.applyPlan(a, plan.steps, plan.steps.map(() => false), TODAY);
  assert.strictEqual(none.result.damage, plan.base.damage);
  const keys = M.moves({ ...base(), clubs: { quilox: { n: 2, spot: 2, pay: "baller", mint: 500, bundles: 2 } }, slNights: ["2026-12-24", "2026-12-25"], slBeds: 2, slArea: "vi", beachPlan: { ilashe: 1, ilasheRole: "baller" } }).map((m) => m.key.split(":")[0]);
  ["cspot", "cpay", "cnights", "mintnote", "slnights", "slshare", "slbeds", "slarea", "ilrole", "il2tk", "imp", "late"].forEach((k) => assert.ok(keys.includes(k), k));
});

test("save me says so when you're already safe", () => {
  const plan = M.saveMe({ ...base(), wallet: 9000000 }, "payday", TODAY);
  assert.ok(plan.already);
});

test("group chat entries survive a round trip, new personas included, and junk is cleaned", () => {
  const r = M.forecast({ ...base(), clubs: { quilox: { n: 3, spot: 0, pay: "me", mint: 500, bundles: 3 } } }, TODAY);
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
