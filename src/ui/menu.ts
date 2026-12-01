// Start / pause menu with the settings panel.
import { STORE_NAME } from "../data/store";
import { formatRinggit } from "../register/money";
import { icon } from "./icons";
import { mascotSvg } from "./mascot";
import type { Settings } from "../state/settings";

export interface Menu {
  root: HTMLDivElement;
  onPlay: (() => void) | null;
  /** Show the menu under `title`; "Paused" turns the button into Resume. */
  show(title: string): void;
  /** Day number and takings to date, shown under the title. */
  setDay(day: number, takingsSen: number): void;
}

export function buildMenu(initial: Settings, onChange: (s: Settings) => void): Menu {
  const root = document.createElement("div");
  root.id = "menu";
  root.innerHTML = `
    <div class="menu-card">
      ${mascotSvg()}
      <div class="menu-store">${STORE_NAME}</div>
      <div class="menu-title">Selamat datang!</div>
      <div class="menu-sub"></div>
      <button class="menu-play" type="button">Mula kerja — Start shift</button>
      <div class="menu-grid">
        <div class="menu-controls">
          <div class="menu-h">Controls</div>
          <div><kbd>WASD</kbd> walk · mouse to look</div>
          <div><kbd>E</kbd> serve the customer at the till</div>
          <div>Aim at a shelf item to see its price</div>
          <div>Hold right-click to zoom</div>
          <div><kbd>Esc</kbd> pause</div>
        </div>
        <div class="menu-settings">
          <div class="menu-h">Settings</div>
          <label><span>${icon("mouse")}Mouse sensitivity</span> <input data-k="sensitivity" type="range" min="0.3" max="2" step="0.05"></label>
          <label><span>${icon("volume")}Volume</span> <input data-k="volume" type="range" min="0" max="1" step="0.05"></label>
          <label><span>${icon("coins")}Show suggested change</span> <input data-k="changeHint" type="checkbox"></label>
          <label><span>${icon("shift")}Shift length</span>
            <select data-k="shiftMinutes">
              <option value="8">8 min (busy)</option>
              <option value="12">12 min</option>
              <option value="20">20 min (relaxed)</option>
            </select>
          </label>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const title = root.querySelector<HTMLDivElement>(".menu-title")!;
  const sub = root.querySelector<HTMLDivElement>(".menu-sub")!;
  const play = root.querySelector<HTMLButtonElement>(".menu-play")!;
  const sens = root.querySelector<HTMLInputElement>('[data-k="sensitivity"]')!;
  const vol = root.querySelector<HTMLInputElement>('[data-k="volume"]')!;
  const hint = root.querySelector<HTMLInputElement>('[data-k="changeHint"]')!;
  const shift = root.querySelector<HTMLSelectElement>('[data-k="shiftMinutes"]')!;
  sens.value = String(initial.sensitivity);
  vol.value = String(initial.volume);
  hint.checked = initial.changeHint;
  shift.value = String(initial.shiftMinutes);
  const emit = (): void => {
    onChange({
      sensitivity: Number(sens.value),
      volume: Number(vol.value),
      changeHint: hint.checked,
      shiftMinutes: Number(shift.value) as Settings["shiftMinutes"],
    });
  };
  for (const el of [sens, vol, hint, shift]) el.addEventListener("input", emit);
  const menu: Menu = {
    root,
    onPlay: null,
    show(text: string) {
      title.textContent = text;
      play.textContent = text === "Paused" ? "Sambung — Resume" : "Mula kerja — Start shift";
      root.hidden = false;
    },
    setDay(day, takingsSen) {
      sub.textContent = `Hari ${day} · 9:00 AM – 10:00 PM · Takings so far ${formatRinggit(takingsSen)}`;
    },
  };
  play.addEventListener("click", () => menu.onPlay?.());
  return menu;
}
