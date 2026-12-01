# Sapa Forecast

**When will Detty December finish your money?**

A weather report for your wallet. Tell Sapa Forecast how you're doing December in Lagos: who you're rolling with, which shows and which ticket for each, clubs, owambes, drip, where you're sleeping, how you're moving. It lays every plan on the real December 2026 calendar, prices each day, runs your wallet forward to January payday and tells you the exact date your money runs out ("sapa makes landfall"). Then it shows you how to push that date back.

Live: https://adedoyinade01.github.io/naija-mini-apps/sapa/

<img src="img/sample-card.jpg" width="270" alt="Example share card: Independent Babe Era. Sapa makes landfall Sat 19 Dec.">

## What it does

- **Six crews, different maths.** Just me; me and my babe (paying for two); my partner is sponsoring; independent babe; settings babe (every invitation honoured, someone else's card); the squad (tables, shortlets and Bolt split four ways). Each crew changes ticket defaults, who pays for what, which questions get asked and which persona you can land.
- **39 real shows, a ticket for each.** Real Detty December 2026 dates and published tiers: VIP Bleachers for Asake on 20 Dec, Regular for FOLA's Cloud 9 the same night at ICONIQ Fest, BNXN on 19 Dec, Wizkid opening Detty December Fest, Davido's ORIADÉ residency and more. Each show gets its own tier, a +1 or an "I'm invited", filters for headliners, international acts, alté, street and under ₦40k, and a warning when two shows land on the same night.
- **Only the questions that apply.** IJGBs pick a currency and landing date and skip January salary. Settings and sponsored crews don't get asked how they pay for tables. No owambes means no aso-ebi question. Partner gifts only show up when there's a partner.
- **A live forecast while you answer.** A sticky bar under the header recomputes your landfall date on every tap and shows what each choice just did ("+₦250k, sapa moved 4 days earlier"). The sky behind the app moves from harmattan sun to storm as the damage piles up.
- **A real cash-flow simulation.** Shows on their dates, club nights on the big weekends, owambes on Saturdays, beach on Sundays and public holidays, black tax on Christmas Eve, crossover night on 31 December, daily food and transport, and January survival until the day before payday. December salary, a bonus or "help" from abroad is credited on the day it lands, so you can be broke, rescued, then broke again. IJGBs are converted at street rates and the forecast ends when they fly out on 3 January.
- **Save me.** A planner tries every cut it can make to your plans (drop a tier, skip a show, split instead of bottle, repeat outfits, Bolt to BRT and more), picks the ones that buy the most days for the least fun, and proposes up to seven. Untick any step, apply the plan, and the whole forecast is rerun. Undo puts your original plans back.
- **Debit alerts.** Your December written out as bank alerts, with times, from the first ticket to the day the balance goes red.
- **The wallet chart.** Day-by-day balance with shows, money in and landfall marked. Tap or hover any day to see what hit you.
- **Group chat leaderboard, no login.** Your result rides inside the share link. Friends who open it see your sapa date, take the forecast, and get a link carrying both results, so the whole group chat ranks itself. No server, no accounts.
- **Built to spread.** A 1080×1920 card drawn on canvas for WhatsApp status and Instagram stories, the phone's own share sheet, WhatsApp and X buttons, and a link preview image.
- **Optional live stats.** "You vs Lagos": how your damage compares with everyone else's and with people in your crew, typical damage, % broke before Christmas, most common persona, most popular show.

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, works on GitHub Pages.

```
sapa/
  index.html
  config.js            site URL, X handle, optional Supabase keys
  css/style.css
  js/data.js           every show, tier, price, crew and source, in one place
  js/model.js          forecast engine and the save-me planner (pure functions, runs in Node too)
  js/card.js           weather icons, share card and link preview, drawn on canvas
  js/stats.js          optional anonymous stats
  js/app.js            questions, live forecast, results tabs, chart, group links, sharing
  supabase/schema.sql  table, row-level security and stats function
  fonts/               Big Shoulders Display + Familjen Grotesk (OFL), self-hosted
  img/                 link preview, icon, sample card
```

How the engine works, briefly:

- `forecast(answers)` builds a timeline from today (or landing day) to the day before payday, or 31 January with no salary. Each day lists what was spent, what came in and what's left. Landfall is the first day below zero; it also counts days broke, rescues by incoming money, and how much you're short.
- `saveMe(answers, target)` is a greedy search. Each candidate cut is scored by money saved before the target date per unit of fun lost, and two strategies run side by side (cut before the target, or cut before the current landfall). It keeps whichever plan reaches the target in the fewest steps, or pushes landfall furthest if nothing reaches it.
- The group leaderboard is base64url JSON in the URL hash. Every entry is validated and capped, and names are escaped before they touch the page.

Run locally: `python3 -m http.server` from the repo root and go to `/sapa/` (fonts need a server, not a file:// URL). Add `?today=2026-12-01` to test the app as if it were a different day.

Tests live with the other JS engine tests in the repo's root `tests/` folder and run on every push:

```
node --test tests/sapa.test.js
```

## Turning on live stats (optional, about 5 minutes)

1. Create a free project at supabase.com.
2. Open SQL Editor, paste everything in `supabase/schema.sql`, and run it.
3. In Project Settings > API, copy the Project URL and the publishable (or anon) key into `config.js`.
4. Push. The "You vs Lagos" panel appears on the results page.

The public key can only add anonymous rows and read aggregate numbers. Row-level security blocks reading, editing or deleting individual forecasts, and check constraints reject anything the app wouldn't send. Names never leave the phone, and each phone submits at most one forecast a day. The bottom of `schema.sql` has ready-made queries for a results thread: damage by crew, IJGB vs locals, most popular shows, what the guys are buying their babes.

## Updating prices

Everything lives in `js/data.js`. Each show has `dates` and `tiers` as `[name, price]` pairs, cheapest first. Living costs are under `prices`, exchange rates under `fx`, and crews under `crews` (the `mult` values say how much of each cost that crew actually pays).

## Sources

Checked 1 December 2026. Full links are in `js/data.js` and in the app under "How we worked this out": Brand Icon Image, TheRadar, notJustOk, Pulse and Lagos feat. Paris (show dates and ticket tiers), Nigeria Property Centre and Nairametrics (shortlets), Plot Insider and AP (club tables and bottles), Lagos.Cool, Elowell Max and TrustAm (aso-ebi, hair, nails, makeup), Lagos.Cool and Legit (Bolt, danfo, airport taxis, Uber's exit), Aboki Forex (petrol), Nairametrics and Zikoko (food and monthly spending), Landmark Beach (day passes), TechCabal (iPhone prices), Within Nigeria and FXFeed (exchange rates), The Will (minimum wage).

Everything is an estimate for fun. Real prices move daily, especially in December.

Built by Adedoyin ([@Aded0yin_](https://x.com/Aded0yin_)).
