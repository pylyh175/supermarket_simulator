// End-of-shift summary: the day's sales and the drawer count.
import { QR_BRAND, STORE_NAME } from "../data/store";
import type { ShiftStats } from "../game/shift";
import { formatRinggit } from "../register/money";
import { BAG_PRICE_SEN } from "../register/session";

export interface DrawerCount {
  floatSen: number;
  topUpsSen: number;
  cashSalesSen: number;
  expectedSen: number;
  countedSen: number;
}

export interface Summary {
  root: HTMLDivElement;
  onNextDay: (() => void) | null;
  render(day: number, s: ShiftStats, d: DrawerCount): void;
}

export function buildSummary(): Summary {
  const root = document.createElement("div");
  root.id = "summary";
  root.hidden = true;
  document.body.appendChild(root);
  const api: Summary = {
    root,
    onNextDay: null,
    render(day, s, d) {
      const rm = formatRinggit;
      const balanced = d.countedSen === d.expectedSen;
      const accuracy = s.changeGiven === 0 ? "—" : `${s.changeFirstTry} / ${s.changeGiven}`;
      root.innerHTML = `
        <div class="summary-card">
          <div class="menu-store">${STORE_NAME}</div>
          <div class="menu-title">Hari ${day} selesai!</div>
          <div class="summary-grid">
            <div class="summary-col">
              <div class="menu-h">Shift</div>
              <div class="srow"><span>Customers served</span><b>${s.customers}</b></div>
              <div class="srow"><span>Total sales</span><b>${rm(s.salesSen)}</b></div>
              <div class="srow"><span>Cash</span><b>${s.byMethod.cash.count} · ${rm(s.byMethod.cash.sen)}</b></div>
              <div class="srow"><span>${QR_BRAND}</span><b>${s.byMethod.qr.count} · ${rm(s.byMethod.qr.sen)}</b></div>
              <div class="srow"><span>Card</span><b>${s.byMethod.card.count} · ${rm(s.byMethod.card.sen)}</b></div>
              <div class="srow"><span>Plastic bags sold</span><b>${s.bagsSold} · ${rm(s.bagsSold * BAG_PRICE_SEN)}</b></div>
              <div class="srow"><span>Rounding (net)</span><b>${s.roundingSen >= 0 ? "+" : "−"}${rm(Math.abs(s.roundingSen))}</b></div>
              <div class="srow"><span>Change right first time</span><b>${accuracy}</b></div>
            </div>
            <div class="summary-col">
              <div class="menu-h">Drawer count</div>
              <div class="srow"><span>Opening float</span><b>${rm(d.floatSen)}</b></div>
              <div class="srow"><span>Supervisor top-ups</span><b>${rm(d.topUpsSen)}</b></div>
              <div class="srow"><span>Cash sales</span><b>${rm(d.cashSalesSen)}</b></div>
              <div class="srow total"><span>Expected</span><b>${rm(d.expectedSen)}</b></div>
              <div class="srow total"><span>Counted</span><b>${rm(d.countedSen)}</b></div>
              <div class="balanced ${balanced ? "ok" : "off"}">${balanced ? "✓ Drawer balanced — cun!" : `Off by ${rm(Math.abs(d.countedSen - d.expectedSen))}`}</div>
            </div>
          </div>
          <button class="menu-play" type="button">Buka kedai — Hari ${day + 1}</button>
        </div>`;
      root.querySelector<HTMLButtonElement>(".menu-play")!.addEventListener("click", () => api.onNextDay?.());
    },
  };
  return api;
}
