# Pasaraya Mesra — Cosy Malaysian Supermarket: Design

Date: 2026-12-01
Status: agreed with the human in the grilling session of 2026-12-01 (52 decisions). This is the living spec: the milestone checklist at the bottom is ticked as work lands. There are no separate plan files for this work.

Supersedes `2026-11-18-supermarket-sim-design.md` where the two conflict:

- The "no management" anti-goal is relaxed to a light supervisor layer (below). Hiring, expansion and price-setting stay out.
- Shoplifter spotting is dropped. Price checks fold into floor requests.
- The fixed, clamped till camera is replaced by a soft station.

## Intent

A polished, cosy, first-person Malaysian supermarket job sim in the browser. It takes its perspective from *Supermarket Simulator* (free-roam first person, data on in-world screens) and its warmth from *Fresh Today: Cozy Supermarket* (pastel, rounded, unhurried). Both are inspiration only: no assets, names or layouts are copied.

Success is a player who finishes a day feeling calm and quietly accomplished.

## Constraints carried over

- Desktop browser only, keyboard and mouse. No touch.
- Plain Three.js with an HTML/CSS overlay. No new runtime libraries.
- Single-player, no server, one store building. 60 fps on an integrated laptop GPU.
- Free assets only, committed to the repo and listed in `ATTRIBUTION.md`: CC0, CC-BY, SIL OFL fonts, MIT or ISC icon sets. No paid packs.
- Old saves may be reset.
- The assistant never commits. The human commits between milestones.

## Game shape

- **Worker first, with a light supervisor layer.** You order stock, pick the day's promo, and spend savings on upgrades and decor. No hiring, no expansion, no price-setting.
- **No pressure.** No timers, no game over, no impatient customers. Rewards only: a happy reaction, tips, a "happy customers" count. Mistakes are corrected kindly and only cost the bonus.
- **Free roam.** Demands appear on their own (a queue forms, a shelf runs low, an order ticket arrives) and the player chooses. Task chips show what is waiting.
- **Unmanned till.** Customers wait calmly in the queue with no penalty. A co-worker cashier is backlog.

## The day

1. **Before opening.** No clock. Stock is waiting, you restock, pick one of three offered promos, then raise the roller shutter yourself to open.
2. **Trading, 9:00 to 22:00**, compressed into 8, 12 or 20 real minutes (setting).
3. **Closing.** Last customer, drawer count, day summary, then tomorrow's stock order.

- The game saves at day end only. A reload restarts the current day from the morning and keeps nothing from the partial day.
- Shelf stock persists between days. A night crew tops every product up to a minimum so the store can never run empty.
- Jobs unlock over the first days, each introduced by Kak Rosnah: day 1 till and packing, day 2 restocking, day 3 floor requests, day 4 delivery orders, day 5 promo and stock ordering. The start menu offers "all jobs from day 1".

## Jobs

### Till

- The handheld scanner stays: pick it up, click the pack at the scan line.
- Cash: you take the tender, click the till's **CASH** key to open the drawer, pick the change onto the tray, hand it over. The drawer closes itself. No typing of amounts.
- Card: you click the terminal to send the amount, the customer taps their card, it beeps. No typing.
- QR: scan the customer's phone with the scanner, as now.
- Cash totals round to the nearest 5 sen, as now.

### Packing

- After a scan the pack slides to a bagging area. Click it, or hold to sweep several, into the open bag.
- The customer says "own bag" or "plastic, please". The bill counts the plastic bags you actually open (20 sen each).
- You may pack while scanning or after the last scan. Payment is offered once every scanned pack is bagged.
- Bonus-only rules: heavy items first, eggs and bread last, swap a full bag. No penalties.

### Restocking

- Cartons, one product each, wait on a stock trolley by the staff door. There is no walk-in storeroom (deferred).
- Pick up a carton; it stays visible low in view. Aim at that product's shelf space and hold click: units pop onto the shelf one by one.
- Wrong shelf: the carton shakes "no" and the right aisle is hinted. The empty carton goes in a bin.
- Customers really take units off the shelves, so gaps appear. The customer's basket is what they took.

### Floor requests

- A customer with a request waves and shows a speech bubble. Walk up and click (or press E).
- "Where is X?": lead them to the shelf and aim at the product.
- Price check: aim at the product; the price is read out.
- "Got stock?": the shelf is empty, so bring a carton.
- Reward: a heart and a tip. An ignored customer shrugs and carries on.

### Delivery orders

- A ticket prints at the pick-up counter with a soft chime. A few orders per day.
- Take a crate, walk the aisles picking the listed packs (the list ticks off on screen), pack at the counter, hand over when the rider arrives. The rider waits calmly.

## Economy and progression

- You earn a daily wage plus tips and bonuses into your own **savings**. Store takings are a statistic.
- Savings buy, from a staff notice board beside the staff door: decor (appears at fixed preset spots; no free placement), comfort upgrades (faster scanner, bigger stock trolley, larger order cap), and new product ranges, each with the fixture that holds it.
- Stock orders are free but capped by a daily carton count, so the player can never go broke. The order clipboard comes prefilled with Kak Rosnah's suggestion.
- **Promo of the day:** the chosen product gets a yellow "JIMAT" tag and the promo row end, appears in more baskets, and the till applies its lower price automatically.
- **Bintang Mesra:** one store rating, 1 to 5 stars, earned from happy customers. It only goes up and unlocks upgrade tiers. No ending; days continue.
- The catalogue grows from 39 to about 60–70 products through the ranges: chilled drinks, frozen food, ice cream, kuih and kerepek, baby and personal care.

## Camera, controls, feel

- **Soft till station.** Your feet ease to the till spot. Your view direction is never taken over, look is unclamped, and you can walk away at any time: the sale pauses and the customer waits.
- **One control grammar everywhere.**
  - Left click: use what the dot aims at, including talking to people. E is an alias.
  - Hold left click: repeat (restock, sweep-pack).
  - Hold right click: zoom, anywhere.
  - Q: put down what you hold. H: help card. Shift: brisk walk (4 m/s; normal is 2.8 m/s). Esc: pause.
- Soft footsteps and a whisper of head bob. Bob is off under reduced motion.
- **Held items** sit low in view with a gentle sway and move toward the target when used. No hands (cartoon mitten hands are backlog).
- **One feedback kit for every job:** the object pops with a slight squash, a soft chime, a small sparkle puff, and a heart or "+RM0.50" floating up from the customer. Mistakes get a gentle wobble and a soft "uh-oh", never a red alarm.

## UI

- Free roam shows only three things: the day and clock pill, task chips (queue, low shelf, order waiting), and one context prompt under the crosshair. Takings live on the till screen and the day summary; savings in the menu and summary.
- One set of design tokens (colour, type scale, radius, spacing) used by every panel, including the ones built in TypeScript. One rounded font family, one icon set.
- Kak Rosnah guides each job one step at a time the first time it appears. After that, only the context prompt, plus a help card on H. The static till legend goes.
- Settings: sensitivity, shift length, change hint (existing); FOV 60 to 90, reduced motion, separate music and effects sliders (new). No key rebinding, no colour-blind modes.
- UI text is English. Product names and signs are Malay. Customer lines are Manglish with Malay sprinkles. No translation system.

## Look and content

- Keep the realistic pasaraya layout and proportions; change the mood: warmer light, rounder and chunkier props, soft blob shadows, rounded UI.
- **Kuih palette:** santan cream, pandan green, sirap pink, gula melaka brown, kunyit yellow.
- **Mascot:** a Malayan tapir named **Tenu**, on signs, the staff apron and the loading screen.
- **Shop cat:** **Oyen**, an orange bob-tailed kampung cat. Naps in a different spot each day, can be petted, asks for nothing.
- **Brands:** every real trademark (Milo, Maggi, 100Plus, Grab, DuitNow) is replaced by an invented brand in the local "Cap ___" style, with colours that hint at the category and copy no logo. The rider service and QR payment get generic invented names. Generic Malay names (Sirap Ros, Kicap Manis) stay. The assistant drafts the list; the human vetoes.
- **Pack labels** are drawn: brand mark, Malay product name, a simple motif, the weight, and a generic invented halal-style roundel. The official JAKIM logo is a protected mark and stays out.
- **Customers** keep the procedural rig and get cuter: slightly larger head, mouth and blush, expressions (happy, thinking, puzzled), and more looks including children and elderly shoppers.
- **Props** stay procedural-first. Kenney CC0 models only where procedural looks poor.
- **Signs** are Malay first with small English, plus one welcome sign at the entrance in Malay, English, Chinese and Tamil, and a few Chinese promo posters.
- **Fixtures** (Stage 2 from 2026-11-27): chillers, freezer, promo row ends, aisle signs, baskets and trolleys, terrazzo floor.
- **Time and weather:** the street view and store light shift with the clock (morning, afternoon, dusk, night). Random afternoon rain: rain sound and streaks on the shopfront glass.
- Store name stays Pasaraya Mesra, Seremban. The supervisor stays Kak Rosnah.

### Brands as built (the human may veto any name)

| Brand | On |
| --- | --- |
| Cap Tapir | koko malt, soya, milk, condensed milk, butter |
| Cap Beca | kopi and teh tarik 3-in-1 |
| Cap Kelip-Kelip | isotonic drink, mineral water |
| Cap Bunga Kantan | sirap ros, kaya pandan |
| Cap Lesung | kicap manis, sos cili, sambal, belacan |
| Cap Sampan | sardines, ikan bilis, keropok ikan |
| Cap Wau | instant noodles, mee hoon |
| Cap Tampi | rice, sugar, flour, salt, soda bikarbonat |
| Cap Kuali | cooking oil |
| Cap Tudung Saji | bread, crackers, kuih bahulu, nasi lemak, roti canai |
| Cap Sarang | eggs |
| Cap Buih | soap, detergent, dish liquid |
| Cap Embun | tissue, toothpaste |

The rider service is **KancilGo** and the scan-to-pay scheme is **QR Bayar**. None of these names has been checked against a trademark register.

## Audio

- Quiet in-store radio music (CC0 loops), a PA chime, shopper murmur, fridge hum.
- Customers make soft synthesised babble blips while a speech bubble shows, with a pitch per customer and an off switch.
- Interaction sounds stay synthesised with WebAudio.

## Code and process

- Targeted refactor only, behaviour preserved: one shared tween helper; DOM UI moved out of `main.ts` into UI modules; `cashierMachine.ts` split into meshes, screens and interaction; a small typed event emitter so jobs notify HUD, audio and feedback; each new job in its own folder with pure, tested logic.
- Dev-only URL flags (skip intro, jump to a day phase, preset states) so each change can be launched and screenshotted.
- After each milestone: run tests and build, check it in the browser, update the README, then stop for the human's playtest. Their verdict is the gate.

## Out of scope

Shoplifters, mopping, trolley collecting, key rebinding, colour-blind modes, mid-day resume, free decor placement, hosting and deployment, hiring, expansion, price-setting.

## Backlog (after M8)

- A produce corner with a weighing scale as a seventh job.
- Festive decor sets: Raya, CNY, Deepavali, Merdeka.
- A co-worker who opens counter 2 when the queue grows.
- Cartoon mitten hands, only if a playtest says actions feel disembodied.

## Reference notes (researched 2026-12-01)

- *Supermarket Simulator* (Nokta Games): the clock stays frozen until you open; queues carry no penalty. Player complaints this design answers: no tutorial (Kak Rosnah), restock tedium (hold-to-fill, night crew), stock orders that cannot be automated (prefilled order), typing card totals (card tap).
- *Fresh Today: Cozy Supermarket* (Beek Game Studio, Android): fixed station views, not free roam (inferred from store screenshots). Hold-to-stock, "heavy first, eggs last" bagging, no rush timers, pastel rounded UI.
- Not verified: no gameplay video was watched for either game.

## Milestones

- [x] **M0 Foundation** — green tests, bug fixes (tote origin, void drawer), targeted refactor, dev flags. Built 2026-12-01; awaiting playtest.
- [x] **M1 Look** — design tokens, font, icons, lean HUD, warm lighting, "Cap ___" brands and drawn labels, cuter customers. Built 2026-12-01; awaiting playtest.
- [ ] **M2 Feel** — soft till station, one control grammar, walking feel, held-item view, feedback kit, CASH key, card tap, new settings.
  - Done early (2026-12-01, after the M0 playtest): the soft till station, right-click zoom anywhere, and the click-hint pill at the till. The old 75° look clamp made the 50 sen slot unreachable.
- [ ] **M3 Packing**
- [ ] **M4 Restocking** — real shelf stock, cartons, day phases and shutter, persistence, night crew.
- [ ] **M5 Floor requests**
- [ ] **M6 Delivery orders**
- [ ] **M7 Supervisor layer** — stock order clipboard, promo, savings and notice-board catalogue, Bintang Mesra, job unlock pacing.
- [ ] **M8 Atmosphere** — chillers, freezer, promo ends, aisle signs, baskets and trolleys, terrazzo, new product ranges, multilingual signs, time of day and rain, radio music, babble voices, Oyen.
