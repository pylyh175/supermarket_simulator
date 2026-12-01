# Pasaraya Mesra — Supermarket Simulator
Cozy first-person Malaysian supermarket cashier simulation for the browser — single-player, Three.js + TypeScript.

## Run
- `npm install`
- `npm run dev` — start the dev server (Vite prints the local URL)
- `npm test` — run the unit suite
- `npm run build` — type-check + production build into `dist/`

## The store
A 28 × 20 m neighbourhood pasaraya under warm strip lights, with cream tiles and a pandan-green band round the walls. You enter through the glass shopfront at the front-left, past the KancilGo rider pick-up counter. Seven double-sided gondolas and wall shelving run front to back, packed tight: snacks, biscuits and drinks at the front; noodles, canned food, sauces and dry staples in the middle; household and personal care at the back. Every pack carries a painted label from one of the store's own invented "Cap ___" brands (Cap Tapir, Cap Beca, Cap Wau…), and every product has a price tag on its shelf edge. Three checkout counters face the store; yours is the one nearest the entrance, and the other two are closed. Each day starts behind your till.

## Playing a shift
The store trades 9:00 AM – 10:00 PM, compressed into 8 / 12 / 20 real minutes (settings). Shoppers walk in (door chime), browse the aisles, queue at the till, and leave with their bag. It gets busier at lunch and after work. At 10 PM the doors close; once the last customer is served, press **E** at the till to close up and see the day's summary and drawer count.

### Walking
- WASD / arrows — walk · Mouse — look (click to lock the pointer) · Esc — pause / settings
- Aim at a shelf item (within ~2.2 m) to see its name and price.
- The screen stays clear: the day and clock top-right, a chip top-left when customers are waiting at the till, and a prompt under the dot when **E** does something.
- **E** at the till — serve the customer waiting there.

### At the till
Everything is done with the mouse: aim with the white dot in the middle of the screen. It turns into an amber ring over anything a click would use (shelf products too), and a small pill under it says what the click will do ("Take from drawer · 50 sen").

Pressing **E** eases your feet to a good spot at the till, and nothing else is taken over: you look anywhere and walk as usual. Step back for a better view into the drawer. If you walk out from behind the counter mid-sale, the till stops answering clicks and the customer waits until you come back.

- Click — use what the dot points at · Right-click (hold) — zoom in, anywhere · Esc — pause
- To void the transaction, click the **VOID** key on the till screen (asks first; Esc keeps serving).

| Click | Action |
| --- | --- |
| The handheld scanner (beside the belt) | Pick it up / put it back. It follows the dot while held |
| The pack at the scan line (scanner in hand) | Scan it — the scanner dips over the pack and beeps |
| The stack of plastic bags | Add a 20-sen bag (match what the customer asked for) |
| A placed bag | Take that bag back off the bill |
| What the customer holds out | Take payment: cash goes straight into the drawer, a card is charged, a QR phone is scanned with the scanner (keep it in hand) |
| Drawer slots | Pick notes / coins onto the change tray |
| A piece on the tray | Put it back in the drawer |
| The tray | Hand the change over |

The drawer opens and closes by itself. The POS keypad is decorative.

### Malaysian details
- Cash bills are rounded to the nearest 5 sen (Bank Negara rounding mechanism) and shown as a `Rounding Adj` line. QR and card pay the exact sen.
- Customers pay about 50 % cash, 30 % QR Bayar (scan-to-pay), 20 % card. Cash comes as a single note, notes to the next RM10, exact money, or "add coins so the change is round" (RM20.30 for RM17.30).
- Plastic bags cost 20 sen each; many customers bring their own bag.
- The drawer opens each day with an RM200 float; the supervisor tops up low denominations.
- No fail states: a short change is pointed out kindly, an over-payment is handed back.

## Save
- Progress: `localStorage["supermarket-sim-save"]` = `{ version: 2, moneySen, day }` (integer sen). Version-1 saves upgrade to day 1.
- Settings: `localStorage["supermarket-sim-settings"]`.
Clear site data to reset.

## Dev flags
The dev server (`npm run dev`) reads these from the URL; a production build ignores them. A dev-flag session never writes the save.

| Flag | Effect |
| --- | --- |
| `?dev` | Skip the start menu |
| `&day=3` | Start on day 3 |
| `&clock=13:30` | Set the in-game clock |
| `&pose=-7,3.4,180,-10` | Player x, z in metres, then yaw and pitch in degrees |
| `&ff=45` | Fast-forward the sim 45 s once loaded |

In the dev console, `__sim.advance(seconds)` fast-forwards, `__sim.state()` reports the day, clock, takings and till state, and `__sim.lineup()` stands one shopper of every look in a row.

## Code map
- `src/three/` — the 3D scene. `main.ts` wires everything; `cashierMachine.ts` is the till's interaction, `cashierMeshes.ts` its meshes, `cashierScreens.ts` its screens; `checkoutFlow.ts` runs the belt; `packLabels.ts` paints the pack labels.
- `src/ui/` — DOM overlay: HUD, menu, day summary, loading screen, till dialogs, icons and the mascot. Styles live in `src/style.css`, built on the design tokens at its top (kuih palette, type scale, radii, spacing).
- `src/data/` — the catalogue: products, their invented brands, pack shapes and colours, store identity.
- `src/game/` — store geometry, routes, customers, shift clock, plus `tween.ts` (shared delays and tweens) and `events.ts` (typed events between modules).
- `src/register/` — pure till logic: session, drawer, change, rounding, receipt.
- `src/dev/` — dev-only URL flags.

## Docs
Assets & licenses: ATTRIBUTION.md · Current design and milestones: docs/superpowers/specs/2026-12-01-cosy-pasaraya-design.md · Earlier spec: docs/superpowers/specs/2026-11-18-supermarket-sim-design.md · Earlier plans: docs/superpowers/plans/
