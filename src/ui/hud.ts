// HUD overlay. Free roam shows only three things: the day and clock pill,
// task chips for what is waiting, and one prompt under the crosshair. The
// rest (till key strip, closing banner, toasts, change read-out) appears only
// when it applies. Plain DOM; knows nothing about three.js. Every setter
// skips the DOM write when nothing changed, so it is safe to call each frame.
import { formatRinggit } from "../register/money";
import { icon } from "./icons";

export interface ChangeStatus {
  dueSen: number;
  onTraySen: number;
  hint: string | null;
}

export interface Hud {
  setClock(day: number, label: string): void;
  /** Task chip: customers waiting at the till; 0 hides it. */
  setQueue(count: number): void;
  /** Prompt under the crosshair, with an optional key cap; null hides it. */
  setPrompt(text: string | null, key?: string): void;
  /** "Click to resume…" hint; null hides it. */
  setResume(text: string | null): void;
  setLegendVisible(visible: boolean): void;
  setBannerVisible(visible: boolean): void;
  /** Change owed and on the tray while counting change; null hides the panel. */
  setChange(status: ChangeStatus | null): void;
  toast(text: string): void;
}

function setText(el: HTMLElement, text: string | null): void {
  if (el.hidden !== (text === null)) el.hidden = text === null;
  if (text !== null && el.textContent !== text) el.textContent = text;
}

function setHidden(el: HTMLElement, hidden: boolean): void {
  if (el.hidden !== hidden) el.hidden = hidden;
}

function add(id: string, html = "", hidden = true): HTMLDivElement {
  const el = document.createElement("div");
  el.id = id;
  el.hidden = hidden;
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

export function buildHud(): Hud {
  const clock = add("clock-hud", `${icon("clock")}<span></span>`, false);
  const clockText = clock.querySelector("span")!;

  const chips = add("task-chips", `<div class="chip" hidden>${icon("queue")}<span></span></div>`, false);
  const queueChip = chips.querySelector<HTMLElement>(".chip")!;
  const queueText = queueChip.querySelector("span")!;

  const prompt = add("interact-prompt", `<kbd></kbd><span></span>`);
  const promptKey = prompt.querySelector("kbd")!;
  const promptText = prompt.querySelector("span")!;

  const resume = document.getElementById("lock-hint") ?? add("lock-hint");
  resume.hidden = true;

  // One slim line of keys: the pill under the crosshair says what a click
  // does, and the till screen says what to do next.
  const legend = add("till-legend", `<b>Click</b> use · <b>Right-click</b> zoom · <kbd>WASD</kbd> step around · <kbd>Esc</kbd> pause`);
  const banner = add("close-banner", `<b>Kedai tutup!</b> Everyone's served — press <kbd>E</kbd> at the till to close up and count the drawer.`);
  const toastRoot = add("toasts", "", false);

  const change = add(
    "change-panel",
    `<div class="cp-row"><span>Change / Baki</span><b class="cp-due"></b></div>
    <div class="cp-row"><span>On tray</span><b class="cp-tray"></b></div>
    <div class="cp-hint"></div>`,
  );
  const changeDue = change.querySelector<HTMLElement>(".cp-due")!;
  const changeTray = change.querySelector<HTMLElement>(".cp-tray")!;
  const changeHint = change.querySelector<HTMLElement>(".cp-hint")!;
  let lastChangeKey = "";

  return {
    setClock: (day, label) => setText(clockText, `Hari ${day} · ${label}`),
    setQueue(count) {
      setHidden(queueChip, count <= 0);
      if (count > 0) setText(queueText, `${count} waiting at the till`);
    },
    setPrompt(text, key) {
      setHidden(prompt, text === null);
      if (text === null) return;
      setText(promptKey, key ?? null);
      setText(promptText, text);
    },
    setResume: (text) => setText(resume, text),
    setLegendVisible: (visible) => setHidden(legend, !visible),
    setBannerVisible: (visible) => setHidden(banner, !visible),
    setChange(status) {
      const key = status ? `${status.dueSen}|${status.onTraySen}|${status.hint ?? ""}` : "";
      if (key === lastChangeKey) return;
      lastChangeKey = key;
      change.hidden = status === null;
      if (!status) return;
      changeDue.textContent = formatRinggit(status.dueSen);
      changeTray.textContent = formatRinggit(status.onTraySen);
      changeTray.dataset.state =
        status.onTraySen === status.dueSen ? "exact" : status.onTraySen > status.dueSen ? "over" : "short";
      changeHint.hidden = status.hint === null;
      changeHint.textContent = status.hint ? `Hint: ${status.hint}` : "";
    },
    toast(text) {
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = text;
      toastRoot.appendChild(el);
      window.setTimeout(() => el.classList.add("toast-out"), 3800);
      window.setTimeout(() => el.remove(), 4300);
    },
  };
}
