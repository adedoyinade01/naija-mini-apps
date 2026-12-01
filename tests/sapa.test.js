const test = require("node:test");
const assert = require("node:assert");
const M = require("../sapa/js/model.js");

const TODAY = { today: "2026-12-01" };
const base = () => ({
  traveller: "local", crew: "solo", currency: "NGN", wallet: 700000, payday: "2027-01-29", inflowWhen: "none", inflowAmount: 0,
  picks: { wizkid: { tier: 0, qty: 1 }, asake: { tier: 0, qty: 1 } },
  clubNights: 4, clubStyle: "dance", owambes: 2, owambeStyle: "asoebi", fits: "big", glam: "fresh",
  stay: "home", transport: "bolt", food: "mix", beach: 2, family: "parents", crossover: "party", friend: "split",
});
const showCost = (r) => r.totals.shows;

test("locals are forecast to the day before January payday", () => {
  const r = M.forecast(base(), TODAY);
  assert.strictEqual(r.timeline[0].date, "2026-12-01");
  assert.strictEqual(r.timeline.at(-1).date, "2027-01-28");
  assert.ok(r.timeline.some((d) => d.items.some((i) => i.cat === "januwary")));
  const sumCats = Object.values(r.totals).reduce((s, x) => s + x, 0);
  assert.strictEqual(sumCats, r.damage);
  r.timeline.forEach((d) => assert.ok(Number.isFinite(d.left)));
});

test("no salary means the forecast runs to 31 January; IJGBs fly out on 3 January", () => {
  assert.strictEqual(M.forecast({ ...base(), payday: "none" }, TODAY).end, "2027-01-31");
  const ijgb = M.forecast({ ...base(), traveller: "ijgb", currency: "GBP", wallet: 2000, arrival: "2026-12-17" }, TODAY);
  assert.strictEqual(ijgb.end, "2027-01-03");
  assert.strictEqual(ijgb.totals.januwary, 0);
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
  const lite = M.forecast({ ...base(), clubNights: 0 }, TODAY);
  const heavy = M.forecast({ ...base(), clubNights: 8, clubStyle: "bottle" }, TODAY);
  assert.ok(heavy.damage > lite.damage);
});

test("every show has its own tier, +1 doubles it, and invited shows cost nothing", () => {
  const reg = M.forecast({ ...base(), picks: { fola: { tier: 0, qty: 1 } } }, TODAY);
  const vip = M.forecast({ ...base(), picks: { fola: { tier: 2, qty: 1 } } }, TODAY);
  const two = M.forecast({ ...base(), picks: { fola: { tier: 0, qty: 2 } } }, TODAY);
  const free = M.forecast({ ...base(), picks: { fola: { tier: 2, qty: 1, free: true } } }, TODAY);
  assert.ok(showCost(vip) > showCost(reg));
  assert.strictEqual(showCost(two), showCost(reg) * 2);
  assert.strictEqual(showCost(free), 0);
  assert.strictEqual(free.counts.shows, 1);
  const mixed = M.forecast({ ...base(), picks: { asake: { tier: 2, qty: 1 }, fola: { tier: 0, qty: 1 } } }, TODAY);
  assert.ok(mixed.timeline.find((d) => d.date === "2026-12-20").items.some((i) => i.label === "Asake: VIP Bleachers"));
});

test("IJGB forecast starts on landing day, converts at street rate, skips shows before landing", () => {
  const r = M.forecast({ ...base(), traveller: "ijgb", currency: "USD", wallet: 3000, arrival: "2026-12-20" }, TODAY);
  assert.strictEqual(r.timeline[0].date, "2026-12-20");
  assert.strictEqual(r.wallet, 3000 * 1450);
  assert.ok(r.timeline[0].items.some((i) => i.label === "Airport pickup"));
  assert.strictEqual(r.counts.shows, 1);
});

test("two shows on one night are flagged; Davido's residency moves to a free night", () => {
  const r = M.forecast({ ...base(), picks: { wizkid: { tier: 0 }, ybnl: { tier: 0 }, davido: { tier: 0 } } }, TODAY);
  assert.strictEqual(r.clashes.length, 1);
  assert.strictEqual(r.clashes[0].date, "2026-12-18");
});

test("money coming in can pull you out of sapa", () => {
  const plain = M.forecast({ ...base(), wallet: 300000 }, TODAY);
  const paid = M.forecast({ ...base(), wallet: 300000, inflowWhen: "2026-12-24", inflowAmount: 1500000 }, TODAY);
  assert.ok(paid.daysBroke < plain.daysBroke);
  assert.strictEqual(paid.moneyIn, 1800000);
});

test("crews change the maths and the persona", () => {
  const solo = M.forecast(base(), TODAY);
  const couple = M.forecast({ ...base(), crew: "couple", partnerGift: "perfume" }, TODAY);
  const settings = M.forecast({ ...base(), crew: "settings" }, TODAY);
  assert.ok(couple.damage > solo.damage);
  assert.ok(settings.damage < solo.damage);
  assert.strictEqual(couple.personaId, "sponsor_season");
  assert.strictEqual(settings.personaId, "settings_babe");
  const indie = M.forecast({ ...base(), crew: "independent", picks: { fola: { tier: 1 } } }, TODAY);
  assert.strictEqual(indie.personaId, "independent_era");
  assert.match(indie.persona.roast, /FOLA/);
});

test("save me reaches Christmas with a short plan, and applying it gives the same result", () => {
  const a = { ...base(), wallet: 1200000, crew: "couple", food: "restaurants", clubStyle: "split", picks: { asake: { tier: 2, qty: 2 } } };
  const plan = M.saveMe(a, "christmas", TODAY);
  assert.ok(!plan.already);
  assert.ok(plan.reached);
  assert.ok(plan.steps.length > 0 && plan.steps.length <= 7);
  assert.ok(!plan.after.sapaDate || plan.after.sapaDate > "2026-12-25");
  const again = M.applyPlan(a, plan.steps, null, TODAY);
  assert.strictEqual(again.result.damage, plan.after.damage);
  const none = M.applyPlan(a, plan.steps, plan.steps.map(() => false), TODAY);
  assert.strictEqual(none.result.damage, plan.base.damage);
});

test("save me says so when you're already safe", () => {
  const plan = M.saveMe({ ...base(), wallet: 9000000 }, "payday", TODAY);
  assert.ok(plan.already);
});

test("group chat entries survive a round trip and junk is cleaned", () => {
  const r = M.forecast(base(), TODAY);
  const e = M.cleanEntry(JSON.parse(JSON.stringify(M.groupEntry("Tolu", r))));
  assert.strictEqual(e[0], "Tolu");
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
