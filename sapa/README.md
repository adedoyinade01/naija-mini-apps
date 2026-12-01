# Sapa Forecast

**When will Detty December finish your money?**

A weather report for your wallet. Tell Sapa Forecast how you're doing December in Lagos: who you're rolling with, what's on your December (shows and party nights, clubs, beach days, boat cruises, street jams, owambes, a shortlet), where you're sleeping and how you're eating. It lays every plan on the real December 2026 calendar, prices each day, runs your wallet forward and tells you the exact date your money runs out ("sapa makes landfall"), whether your December is Detty or Dirty, and how to push the date back.

Live: https://adedoyinade01.github.io/naija-mini-apps/sapa/

<img src="img/sample-card.jpg" width="270" alt="Example share card: Certified Odogwu. Sapa makes landfall Thu 31 Dec. 75% Detty, Detty now, Dirty later.">

## What it does

- **Exact money, honest live forecast.** You type your wallet to the naira (or pound), with quick-add buttons. The live bar only counts what you've answered so far and recalculates when you stop typing.
- **December only, or till payday.** Say whether the money has to carry you to January salary. "December only" stops counting on 31 December. You can flip between the two on the results.
- **Pick your December first.** Tick what you're actually doing and only those sections get asked.
- **Six crews, different maths.** Just me; me and my babe (paying for two, and two shares of any split); my partner is sponsoring; independent babe; settings babe (every invitation honoured); the squad.
- **Shows and party nights, a ticket for each.** 42 real December 2026 events with published tiers: Asake, Wizkid, FOLA and BNXN at ICONIQ Fest, Davido's residency, Obi's House every Monday from 7 Dec, South Social every Friday, Roadblock on 19 Dec, and more.
- **Clubs with real minimum spends.** Quilox, Vaniti, The Library, Loud, Zorya, Boho, Zaza, DNA, Hotbox, Bayrock, Mako, Voyage, Xtacy. Pick nights, the spot (dance floor or a table), who's paying (splitting with however many, main baller, or invited), and the odogwu question: mint, in ₦200k or ₦500k bundles with the vendor's 60–70% on top.
- **Beach days.** Tarkwa Bay at three levels of settings, an Ilashe beach house where you're the main baller, contributing or the settings, or a beach club like Nautica or KYMA.
- **Boat cruises and street jams.** A boat party ticket, an all-inclusive cruise or a private boat split with your people. Street jams where you bring your own bottle or buy one there.
- **Shortlet nights, not guesses.** Tap the exact nights on a calendar, pick bedrooms, area and how many you're splitting with. Peak nights cost more, the caution fee leaves your account and comes back after checkout, and there's a Prince Ebeano run for essentials.
- **Food that depends on where you sleep.** At your parents' the festive pot is free. Living alone means a foodstuff shop or Chowdeck. Shortlet nights eat like a shortlet.
- **The nights nobody plans.** Last-minute link-ups and 3am runs to Jay's Diner or Norma, after nights out and when you're bored at home.
- **Detty or Dirty.** A verdict that weighs how much you went out against how long you're broke: Certified Detty, Detty now Dirty later, Dry December or Dirty December.
- **Change anything from the results.** Tap a section or a threat, change it, and the whole forecast updates. Cancel puts it back.
- **Money to collect.** Every table, beach house, shortlet or boat you're splitting gets a "send to the group" message with each person's share.
- **Save me.** A planner tries every cut you could make (drop a tier, ₦200k mint instead of ₦500k, Tarkwa instead of Ilashe, one more person on the split, one fewer shortlet night, and more), keeps the ones that buy the most days for the least fun, and proposes up to seven. Apply it, or undo.
- **Debit alerts, the wallet chart and the group chat leaderboard.** Your December as bank alerts, caution refunds included. The share link carries everyone's results, so the group chat ranks itself with no login.
- **Built to spread.** A 1080×1920 card for WhatsApp status and Instagram stories with your verdict on it, the phone's share sheet, WhatsApp and X buttons. Share links use whichever address the person opened, so a mirror keeps working on networks that can't reach the other.
- **Optional live stats.** "You vs Lagos": how your damage compares with everyone and with your own crew.

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, works on GitHub Pages.

```
sapa/
  index.html
  config.js            site URL, mirrors, X handle, optional Supabase keys
  css/style.css
  js/data.js           every show, club, price, crew and source, in one place
  js/model.js          forecast engine, Detty or Dirty, splits, save-me planner (pure functions, runs in Node too)
  js/card.js           weather icons, share card and link preview, drawn on canvas
  js/stats.js          optional anonymous stats
  js/app.js            questions, live forecast, results, editing, chart, group links, sharing
  supabase/schema.sql  table, row-level security and stats function
  fonts/               Big Shoulders Display + Familjen Grotesk (OFL), self-hosted
  img/                 link preview, icon, sample card
```

How the engine works, briefly:

- `forecast(answers)` builds a timeline from today (or landing day) to the day before payday, 31 December, or 31 January with no salary. Plans are placed on real dates (December first, January only once December is full), each day lists what was spent, what came in and what's held as a deposit, and landfall is the first day below zero.
- `saveMe(answers, target)` is a greedy search. Each candidate cut is scored by money saved before the target date per unit of fun lost; two strategies run side by side and the plan that reaches the target in the fewest steps wins.
- Unplanned nights land on a fixed shuffle of the season, so the same answers always give the same days.
- The group leaderboard is base64url JSON in the URL hash. Every entry is validated and capped, and names are escaped before they touch the page.

Run locally: `python3 -m http.server` from the repo root and go to `/sapa/` (fonts need a server, not a file:// URL). Add `?today=2026-12-01` to test the app as if it were a different day.

Tests live with the other JS engine tests in the repo's root `tests/` folder and run on every push:

```
node --test tests/sapa.test.js
```

## A second address for networks that can't reach GitHub Pages

Some Nigerian mobile networks have trouble reaching certain hosting providers. A free mirror on Netlify or Cloudflare Pages, connected to this repo, updates on every push and gives people a second link to try. Share links automatically use whichever address the person opened. For a custom domain, add it to `mirrors` in `config.js`.

## Turning on live stats (optional, about 5 minutes)

1. Create a free project at supabase.com.
2. Open SQL Editor, paste everything in `supabase/schema.sql`, and run it.
3. In Project Settings > API, copy the Project URL and the publishable (or anon) key into `config.js`.
4. Push. The "You vs Lagos" panel appears on the results page.

The public key can only add anonymous rows and read aggregate numbers. Row-level security blocks reading, editing or deleting individual forecasts, and check constraints reject anything the app wouldn't send. Names never leave the phone, and each phone submits at most one forecast a day. The bottom of `schema.sql` has ready-made queries for a results thread.

## Updating prices

Everything lives in `js/data.js`. Shows have `dates` and `tiers`; clubs have `spots` (per person or table minimum). Mark a show or club `est: true` when its prices are your estimate. Shortlet, beach, boat, street jam, food and mint prices are under `prices`.

## Sources

Checked 1 December 2026. Full links are in `js/data.js` and in the app under "How we worked this out": show and party-night listings (Brand Icon Image, TheRadar, notJustOk, Pulse, Obi's House, South Social, The Guardian, Lagos State's December calendar), club minimums (Plot Insider, Pulse, Xtacy), Ilashe and Tarkwa (Nigeria Property Centre, Eko Shortlets, Ikeja Record), boat cruises (Pulse, Travelocity), bottle prices (Naija Liquor), shortlets (Mushrooms, Nigeria Property Centre, Jiji), food (Techpoint, Chowdeck fees, Daily Trust, Awajis), late-night food (Foodie in Lagos), plus aso-ebi, transport, exchange rates and minimum wage sources. Tarkwa settings prices and the mint premium come from Lagos locals.

Everything is an estimate for fun. Real prices move daily, especially in December.

Built by Adedoyin ([@Aded0yin_](https://x.com/Aded0yin_)).
