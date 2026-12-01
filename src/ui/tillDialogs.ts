// DOM pieces the till shows over the 3D view: the void confirm dialog and the
// printed receipt card.

/** "Void this transaction?" dialog, hidden until the caller shows it. */
export function buildVoidPrompt(onAnswer: (yes: boolean) => void): HTMLDivElement {
  const el = document.createElement("div");
  el.id = "void-prompt";
  el.hidden = true;
  el.innerHTML = `
    <div class="void-card">
      <div class="void-title">Void this transaction?</div>
      <div class="void-body">The customer leaves without paying.</div>
      <div class="void-actions">
        <button type="button" class="void-yes">Void</button>
        <button type="button" class="void-no">Keep serving <kbd>Esc</kbd></button>
      </div>
    </div>`;
  el.querySelector(".void-yes")!.addEventListener("click", () => onAnswer(true));
  el.querySelector(".void-no")!.addEventListener("click", () => onAnswer(false));
  document.body.appendChild(el);
  return el;
}

export interface ReceiptCard {
  /** Slide the receipt in; it fades out by itself a few seconds later. */
  show(text: string): void;
}

export function createReceiptCard(): ReceiptCard {
  const el = document.createElement("div");
  el.id = "receipt-card";
  el.hidden = true;
  document.body.appendChild(el);
  let timers: number[] = [];
  return {
    show(text) {
      el.textContent = text;
      el.hidden = false;
      el.classList.remove("receipt-out");
      for (const t of timers) window.clearTimeout(t);
      timers = [
        window.setTimeout(() => el.classList.add("receipt-out"), 4200),
        window.setTimeout(() => {
          el.hidden = true;
        }, 4800),
      ];
    },
  };
}
