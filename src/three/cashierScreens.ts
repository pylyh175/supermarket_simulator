// The till's three in-world screens, drawn on 2D canvases and shown as
// textures: the POS monitor, the customer display and the card terminal.
// Drawing only — what to show is decided by cashierMachine.ts.
import * as THREE from "three";
import { DENOM_LABELS } from "../data/denominations";
import { QR_BRAND, STORE_NAME } from "../data/store";
import { makeChange } from "../register/change";
import { receiptLines, signed } from "../register/receipt";
import type { PaymentMethod, Session } from "../register/session";

export const SCREEN_PX_W = 1024;
export const SCREEN_PX_H = 722;
/** VOID key in the POS screen header (canvas px). */
export const VOID_KEY_PX = { x: SCREEN_PX_W - 152, y: 9, w: 140, h: 46 };
const VFD_PX_W = 512;
const VFD_PX_H = 128;

/** Everything the POS monitor shows for one frame of the sale. */
export interface PosView {
  /** null between customers. */
  session: Session | null;
  customerName: string;
  clockLabel: string;
  message: string;
  messageIsError: boolean;
  showChangeHint: boolean;
  /** Sales rung up today, shown between customers. */
  daySalesSen: number;
}

export class CashierScreens {
  readonly pos: THREE.CanvasTexture;
  readonly vfd: THREE.CanvasTexture;
  readonly terminal: THREE.CanvasTexture;
  private readonly posCtx: CanvasRenderingContext2D;
  private readonly vfdCtx: CanvasRenderingContext2D;
  private readonly terminalCtx: CanvasRenderingContext2D;

  constructor() {
    let canvas: HTMLCanvasElement;
    [canvas, this.posCtx] = canvas2d(SCREEN_PX_W, SCREEN_PX_H);
    this.pos = toTexture(canvas);
    [canvas, this.vfdCtx] = canvas2d(VFD_PX_W, VFD_PX_H);
    this.vfd = toTexture(canvas);
    [canvas, this.terminalCtx] = canvas2d(128, 96);
    this.terminal = toTexture(canvas);
  }

  drawPos(view: PosView): void {
    const ctx = this.posCtx;
    const W = SCREEN_PX_W;
    const H = SCREEN_PX_H;
    const s = view.session;
    ctx.fillStyle = "#13171c";
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = "#b45309";
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = "#fff7e6";
    ctx.font = "800 34px system-ui, 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${STORE_NAME} · POS 01`, 22, 33);
    ctx.textAlign = "right";
    ctx.font = "700 28px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText(s ? view.customerName : view.clockLabel, s ? VOID_KEY_PX.x - 18 : W - 22, 33);
    if (s) {
      const k = VOID_KEY_PX;
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(k.x, k.y, k.w, k.h);
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 2;
      ctx.strokeRect(k.x + 1, k.y + 1, k.w - 2, k.h - 2);
      ctx.fillStyle = "#fff1f1";
      ctx.textAlign = "center";
      ctx.font = "800 26px system-ui, 'Segoe UI', sans-serif";
      ctx.fillText("VOID", k.x + k.w / 2, k.y + k.h / 2 + 1);
    }

    if (!s) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#e8dcc8";
      ctx.font = "800 64px system-ui, 'Segoe UI', sans-serif";
      ctx.fillText("Selamat Datang", W / 2, H / 2 - 40);
      ctx.font = "600 30px system-ui, 'Segoe UI', sans-serif";
      ctx.fillStyle = "#a89a7c";
      ctx.fillText(view.message || "Waiting for the next customer…", W / 2, H / 2 + 30);
      ctx.font = "700 34px ui-monospace, Consolas, monospace";
      ctx.fillStyle = "#ffd54f";
      ctx.fillText(`Jualan hari ini  RM${(view.daySalesSen / 100).toFixed(2)}`, W / 2, H / 2 + 130);
      this.pos.needsUpdate = true;
      return;
    }

    // Left: grouped line items (receipt style)
    const lines = receiptLines(s);
    const listX = 22;
    const listW = 600;
    let y = 116;
    ctx.textBaseline = "alphabetic";
    ctx.font = "700 33px ui-monospace, 'Cascadia Mono', Consolas, monospace";
    for (const l of lines.slice(-10)) {
      ctx.fillStyle = l.pending ? "#6c6656" : l.bag ? "#9cc3ff" : "#e8dcc8";
      ctx.textAlign = "left";
      ctx.fillText(truncate(ctx, `${l.qty > 1 ? `${l.qty} x ` : ""}${l.name}`, listW - 140), listX, y);
      ctx.textAlign = "right";
      ctx.fillText(l.pending ? "" : (l.amountSen / 100).toFixed(2), listX + listW, y);
      y += 46;
    }
    ctx.fillStyle = "#8a826e";
    ctx.textAlign = "left";
    ctx.font = "600 24px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText(`Items ${s.scanned}/${s.items.length}   Plastic bags ${s.bags}`, listX, 600);

    ctx.fillStyle = "#2b3138";
    ctx.fillRect(650, 80, 3, 530);

    // Right: totals
    const rx = W - 26;
    const row = (label: string, value: string, yy: number, color = "#c9bea6", size = 32): void => {
      ctx.font = `600 ${size}px system-ui, 'Segoe UI', sans-serif`;
      ctx.fillStyle = "#8a826e";
      ctx.textAlign = "left";
      ctx.fillText(label, 676, yy);
      ctx.textAlign = "right";
      ctx.fillStyle = color;
      ctx.font = `700 ${size}px ui-monospace, Consolas, monospace`;
      ctx.fillText(value, rx, yy);
    };
    row("Subtotal", (s.subtotalSen / 100).toFixed(2), 112);
    if (s.method === "cash") row("Rounding Adj", signed(s.roundingSen), 152);
    ctx.fillStyle = "#8a826e";
    ctx.textAlign = "left";
    ctx.font = "700 26px system-ui, 'Segoe UI', sans-serif";
    ctx.fillText("TOTAL", 676, 210);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd54f";
    ctx.font = "800 66px ui-monospace, Consolas, monospace";
    ctx.fillText(`RM${(s.totalDueSen / 100).toFixed(2)}`, rx, 276);

    if (s.method) row("Payment", methodLabel(s.method), 330, "#9fd8a8");
    if (s.method === "cash") {
      row("Tendered", s.tenderedSen === null ? "—" : (s.tenderedSen / 100).toFixed(2), 372);
      if (s.phase === "change" || (s.phase === "done" && s.changeDueSen > 0)) {
        row("CHANGE", (s.changeDueSen / 100).toFixed(2), 430, "#7fe0a0", 40);
        row("On tray", (s.givenSen / 100).toFixed(2), 478, s.givenSen === s.changeDueSen ? "#7fe0a0" : "#ffb38a");
      }
    }
    if (s.phase === "change" && view.showChangeHint) {
      const remaining = s.changeDueSen - s.givenSen;
      if (remaining > 0) {
        const hint = changeHintText(remaining);
        ctx.textAlign = "left";
        ctx.font = "600 22px system-ui, 'Segoe UI', sans-serif";
        ctx.fillStyle = "#caa46a";
        wrapText(ctx, `Hint: ${hint}`, 676, 516, W - 700, 28);
      }
    }

    // Status bar — what to do next.
    ctx.fillStyle = view.messageIsError ? "#5a2320" : "#1f3a2a";
    ctx.fillRect(0, H - 96, W, 96);
    ctx.fillStyle = view.messageIsError ? "#ffd2c8" : "#d8f5dd";
    ctx.textAlign = "left";
    ctx.font = "700 32px system-ui, 'Segoe UI', sans-serif";
    wrapText(ctx, view.message, 22, H - 56, W - 44, 36);
    this.pos.needsUpdate = true;
  }

  /** Two-line green customer display. */
  drawVfd(line1: string, line2: string): void {
    const ctx = this.vfdCtx;
    ctx.fillStyle = "#06120c";
    ctx.fillRect(0, 0, VFD_PX_W, VFD_PX_H);
    ctx.fillStyle = "#38f7a0";
    ctx.shadowColor = "#38f7a0";
    ctx.shadowBlur = 8;
    ctx.font = "700 40px ui-monospace, Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(line1.slice(0, 20), 16, 36);
    ctx.fillText(line2.slice(0, 20), 16, 92);
    ctx.shadowBlur = 0;
    this.vfd.needsUpdate = true;
  }

  drawTerminal(text: string, color: string): void {
    const ctx = this.terminalCtx;
    ctx.fillStyle = "#101418";
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = color;
    ctx.font = "800 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 48);
    this.terminal.needsUpdate = true;
  }
}

/** Fewest-pieces breakdown of an amount, e.g. "RM10 + 2×RM1 + 50 sen". */
export function changeHintText(sen: number): string {
  const counts = new Map<string, number>();
  for (const d of makeChange(sen)) counts.set(DENOM_LABELS[d], (counts.get(DENOM_LABELS[d]) ?? 0) + 1);
  return [...counts].map(([k, n]) => (n > 1 ? `${n}×${k}` : k)).join(" + ");
}

/** Clip a product name to the customer display's 20 columns. */
export function fitVfd(text: string): string {
  return text.length > 20 ? `${text.slice(0, 19)}…` : text;
}

function methodLabel(m: PaymentMethod): string {
  return m === "cash" ? "Cash" : m === "qr" ? QR_BRAND : "Card";
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number): void {
  let lineText = "";
  let yy = y;
  for (const word of text.split(" ")) {
    const test = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(test).width > maxW && lineText) {
      ctx.fillText(lineText, x, yy);
      lineText = word;
      yy += lineH;
    } else {
      lineText = test;
    }
  }
  if (lineText) ctx.fillText(lineText, x, yy);
}

export function canvas2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [canvas, ctx];
}

export function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
