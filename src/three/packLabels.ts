// Pack labels, painted on 2D canvases: the brand's name and motif, the Malay
// product name, the weight, a faux barcode and a generic halal-style roundel.
// Everything is drawn here; nothing copies a real pack or a real mark (the
// official JAKIM halal logo is deliberately not imitated).
import * as THREE from "three";
import { BRANDS, type BrandId } from "../data/brands";
import type { PackSpec } from "../data/packSpecs";
import type { Product } from "../data/products";

/** Rounded UI font once it has loaded (see ui/fonts), with system fallbacks. */
export const LABEL_FONT = `"Nunito", "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif`;

const INK = "#3b2a1a";
const CREAM = "#fff8ea";
const PINK = "#e8799a";
const YELLOW = "#f2b632";
const GREEN = "#5a9a4a";
const BLUE = "#9fd3ea";
const BROWN = "#a8703f";

/** Longest side of a label canvas, in pixels. */
const LABEL_PX = 256;

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Readable text colour (dark ink or cream) for a #rrggbb background. */
function contrastOn(hex: string): string {
  const value = hex.replace("#", "");
  const channel = (i: number): number => {
    const c = parseInt(value.slice(i * 2, i * 2 + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
  return luminance > 0.35 ? INK : CREAM;
}

/** "Kicap Manis 620ml" → ["Kicap Manis", "620ml"]; "(5 paket)" counts as the size too. */
export function splitNameAndSize(name: string): [string, string] {
  const match = /^(.*?)\s+(\([^)]*\)|[\d.]+\s?(?:g|kg|ml|L))$/.exec(name);
  return match ? [match[1], match[2].replace(/^\(|\)$/g, "")] : [name, ""];
}

// ---------------------------------------------------------------------------
// Brand motifs — drawn in a unit circle (centre 0,0; radius 1; +y down).
// ---------------------------------------------------------------------------

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rotation = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
}

const MOTIFS: Record<BrandId, (ctx: CanvasRenderingContext2D) => void> = {
  tapir(ctx) {
    ctx.fillStyle = INK;
    for (const x of [-0.34, -0.08, 0.3, 0.52]) ctx.fillRect(x, 0.3, 0.14, 0.36);
    ellipse(ctx, 0.08, 0.12, 0.62, 0.38);
    ctx.fill();
    // The white saddle, kept inside the body.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = CREAM;
    ctx.fillRect(0.02, -0.4, 0.5, 1);
    ctx.restore();
    ellipse(ctx, -0.52, -0.06, 0.27, 0.23);
    ctx.fill();
    ellipse(ctx, -0.8, 0.1, 0.1, 0.2, 0.35);
    ctx.fill();
    ellipse(ctx, -0.4, -0.3, 0.07, 0.11, -0.3);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ellipse(ctx, -0.6, -0.1, 0.04, 0.04);
    ctx.fill();
  },
  beca(ctx) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.09;
    for (const x of [-0.45, 0.5]) {
      ellipse(ctx, x, 0.45, 0.26, 0.26);
      ctx.stroke();
    }
    ctx.fillStyle = PINK;
    ctx.fillRect(-0.72, -0.02, 0.62, 0.34);
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    ctx.moveTo(-0.8, -0.1);
    ctx.quadraticCurveTo(-0.45, -0.85, 0.05, -0.1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.1, 0.3);
    ctx.lineTo(0.5, 0.45);
    ctx.lineTo(0.3, -0.25);
    ctx.lineTo(0.55, -0.3);
    ctx.stroke();
  },
  kelip(ctx) {
    ctx.fillStyle = "rgba(242, 182, 50, 0.45)";
    ellipse(ctx, 0.22, 0.38, 0.5, 0.5);
    ctx.fill();
    ctx.fillStyle = YELLOW;
    ellipse(ctx, 0.2, 0.36, 0.24, 0.24);
    ctx.fill();
    ctx.fillStyle = BLUE;
    ellipse(ctx, -0.28, -0.28, 0.16, 0.36, -0.2);
    ctx.fill();
    ellipse(ctx, 0.14, -0.4, 0.16, 0.36, 0.9);
    ctx.fill();
    ctx.fillStyle = INK;
    ellipse(ctx, -0.02, 0.02, 0.17, 0.4, -0.6);
    ctx.fill();
    ellipse(ctx, -0.3, -0.38, 0.12, 0.12);
    ctx.fill();
  },
  kantan(ctx) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 0.12;
    ctx.beginPath();
    ctx.moveTo(0, 0.1);
    ctx.lineTo(0, 0.85);
    ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.strokeStyle = "#c4466d";
    ctx.lineWidth = 0.04;
    for (const turn of [-1.1, 1.1, -0.55, 0.55, 0]) {
      ctx.save();
      ctx.translate(0, 0.15);
      ctx.rotate(turn);
      ellipse(ctx, 0, -0.42, 0.19, 0.44);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },
  lesung(ctx) {
    ctx.fillStyle = BROWN;
    ctx.save();
    ctx.translate(0.2, -0.3);
    ctx.rotate(0.6);
    ctx.beginPath();
    ctx.roundRect(-0.11, -0.55, 0.22, 0.9, 0.1);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-0.68, -0.08);
    ctx.lineTo(0.68, -0.08);
    ctx.lineTo(0.44, 0.62);
    ctx.lineTo(-0.44, 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-0.74, -0.18, 1.48, 0.14);
  },
  sampan(ctx) {
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    ctx.moveTo(0.06, -0.72);
    ctx.lineTo(0.62, 0.08);
    ctx.lineTo(0.06, 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(-0.04, -0.78, 0.08, 0.98);
    ctx.beginPath();
    ctx.moveTo(-0.82, 0.18);
    ctx.quadraticCurveTo(0, 0.86, 0.82, 0.18);
    ctx.closePath();
    ctx.fill();
  },
  wau(ctx) {
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(0, -0.82);
    ctx.quadraticCurveTo(0.72, -0.3, 0, 0.28);
    ctx.quadraticCurveTo(-0.72, -0.3, 0, -0.82);
    ctx.fill();
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    ctx.moveTo(-0.58, 0.2);
    ctx.quadraticCurveTo(0, 0.95, 0.58, 0.2);
    ctx.quadraticCurveTo(0, 0.52, -0.58, 0.2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(0, -0.82);
    ctx.lineTo(0, 0.5);
    ctx.moveTo(-0.4, -0.28);
    ctx.lineTo(0.4, -0.28);
    ctx.stroke();
  },
  tampi(ctx) {
    ctx.fillStyle = "#e9cf9a";
    ellipse(ctx, 0, 0, 0.78, 0.78);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = BROWN;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    for (let k = -1.5; k <= 1.5; k += 0.3) {
      ctx.moveTo(k - 0.8, -0.8);
      ctx.lineTo(k + 0.8, 0.8);
      ctx.moveTo(k + 0.8, -0.8);
      ctx.lineTo(k - 0.8, 0.8);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.1;
    ellipse(ctx, 0, 0, 0.78, 0.78);
    ctx.stroke();
  },
  kuali(ctx) {
    ctx.strokeStyle = BROWN;
    ctx.lineWidth = 0.08;
    ctx.lineCap = "round";
    for (const x of [-0.32, 0, 0.32]) {
      ctx.beginPath();
      ctx.moveTo(x, -0.3);
      ctx.quadraticCurveTo(x + 0.16, -0.48, x, -0.62);
      ctx.quadraticCurveTo(x - 0.14, -0.74, x, -0.86);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, -0.08, 0.72, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-0.95, -0.14, 0.26, 0.11);
    ctx.fillRect(0.69, -0.14, 0.26, 0.11);
  },
  saji(ctx) {
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(0, 0.42, 0.78, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = YELLOW;
    ctx.lineWidth = 0.08;
    for (const r of [0.3, 0.55]) {
      ctx.beginPath();
      ctx.arc(0, 0.42, r, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    ellipse(ctx, 0, -0.42, 0.1, 0.1);
    ctx.fill();
    ctx.fillRect(-0.88, 0.42, 1.76, 0.1);
  },
  sarang(ctx) {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    for (const [x, turn] of [[-0.24, -0.2], [0.26, 0.25]] as const) {
      ellipse(ctx, x, -0.12, 0.27, 0.37, turn);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = BROWN;
    ctx.lineWidth = 0.12;
    ctx.lineCap = "round";
    for (const r of [0.5, 0.66, 0.82]) {
      ctx.beginPath();
      ctx.arc(0, -0.1, r, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
    }
  },
  buih(ctx) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    for (const [x, y, r] of [[-0.24, 0.16, 0.44], [0.4, -0.24, 0.3], [0.34, 0.5, 0.2]] as const) {
      ctx.fillStyle = BLUE;
      ellipse(ctx, x, y, r, r);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = CREAM;
      ellipse(ctx, x - r * 0.35, y - r * 0.35, r * 0.2, r * 0.2);
      ctx.fill();
    }
  },
  embun(ctx) {
    ctx.fillStyle = GREEN;
    ellipse(ctx, -0.12, 0.34, 0.74, 0.3, -0.35);
    ctx.fill();
    ctx.fillStyle = BLUE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(0.2, -0.8);
    ctx.bezierCurveTo(0.7, -0.2, 0.62, 0.32, 0.2, 0.32);
    ctx.bezierCurveTo(-0.22, 0.32, -0.3, -0.2, 0.2, -0.8);
    ctx.fill();
    ctx.stroke();
  },
};

/** The brand's mark: its motif on a cream disc with a coloured ring. */
function drawBrandMark(ctx: CanvasRenderingContext2D, brand: BrandId, cx: number, cy: number, radius: number, ring: string): void {
  ctx.fillStyle = CREAM;
  ellipse(ctx, cx, cy, radius, radius);
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(2, radius * 0.1);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radius * 0.74, radius * 0.74);
  MOTIFS[brand](ctx);
  ctx.restore();
}

/** Generic green "halal" disc — an invented mark, not the official logo. */
function drawHalalMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.fillStyle = "#2f7d3c";
  ellipse(ctx, cx, cy, radius, radius);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1, radius * 0.12);
  ellipse(ctx, cx, cy, radius * 0.8, radius * 0.8);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.max(6, radius * 0.52)}px ${LABEL_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HALAL", cx, cy + radius * 0.04);
}

/** Deterministic pseudo-barcode — same product id, same pattern. */
function drawBarcode(ctx: CanvasRenderingContext2D, seed: string, x: number, y: number, width: number, height: number): void {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  const next = (): number => {
    state = Math.imul(state ^ (state >>> 13), 0x5bd1e995);
    state ^= state >>> 15;
    return (state >>> 0) / 4294967296;
  };
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "#1c1c1c";
  let cursor = x + 2;
  while (cursor < x + width - 3) {
    const bar = 1 + Math.floor(next() * 3);
    ctx.fillRect(cursor, y + 2, bar, height - 4);
    cursor += bar + 1 + Math.floor(next() * 3);
  }
}

/** Wrap `text` into at most `maxLines` lines no wider than `maxWidth` at the current font. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] | null {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (!current || ctx.measureText(word).width > maxWidth) return null;
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines.length <= maxLines ? lines : null;
}

/** Draw `text` as large as fits a box, wrapped, centred on (cx, cy). */
function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  maxHeight: number,
  color: string,
  maxLines: number,
): void {
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let size = Math.min(44, Math.floor(maxHeight)); size >= 7; size -= 1) {
    ctx.font = `900 ${size}px ${LABEL_FONT}`;
    const lines = wrapLines(ctx, text, maxWidth, maxLines);
    const lineHeight = size * 1.04;
    if (!lines || lines.length * lineHeight > maxHeight) continue;
    lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * lineHeight));
    return;
  }
}

/**
 * Paint one label panel into the rectangle (x0, y0, w, h): brand band on top,
 * brand mark and product name in the middle, size and barcode along the base.
 */
function drawPanel(
  ctx: CanvasRenderingContext2D,
  panelX: number,
  y0: number,
  panelW: number,
  h: number,
  product: Product,
  spec: PackSpec,
  /** Fraction of the width, each side, left empty (round packs curve away there). */
  sideInset = 0,
): void {
  const [name, size] = splitNameAndSize(product.name);
  const x0 = panelX + panelW * sideInset;
  const w = panelW * (1 - 2 * sideInset);
  const onBody = contrastOn(spec.body);
  const onAccent = contrastOn(spec.accent);
  ctx.save();
  ctx.beginPath();
  ctx.rect(panelX, y0, panelW, h);
  ctx.clip();
  ctx.fillStyle = spec.body;
  ctx.fillRect(panelX, y0, panelW, h);

  // Top band: brand name.
  const bandH = Math.max(16, Math.round(h * 0.17));
  ctx.fillStyle = spec.accent;
  ctx.fillRect(panelX, y0, panelW, bandH);
  drawTextBlock(ctx, BRANDS[product.brand].name.toUpperCase(), x0 + w / 2, y0 + bandH / 2 + 1, w - 10, bandH - 4, onAccent, 1);

  // Base strip: size on the left, barcode on the right when there is room.
  const stripH = Math.max(14, Math.round(h * 0.15));
  const stripY = y0 + h - stripH;
  ctx.fillStyle = spec.accent;
  ctx.fillRect(panelX, stripY, panelW, stripH);
  const barcodeW = w >= 110 ? Math.min(64, w * 0.3) : 0;
  if (barcodeW > 0) drawBarcode(ctx, product.id, x0 + w - barcodeW - 5, stripY + 2, barcodeW, stripH - 4);
  if (size) drawTextBlock(ctx, size, x0 + (w - barcodeW) / 2, stripY + stripH / 2 + 1, w - barcodeW - 12, stripH - 3, onAccent, 1);

  // Middle: brand mark + name, side by side on wide packs, stacked on tall ones.
  const midY = y0 + bandH;
  const midH = stripY - midY;
  const pad = Math.max(4, Math.round(Math.min(w, midH) * 0.06));
  if (w / midH >= 1.5) {
    const r = (midH - pad * 2) / 2;
    drawBrandMark(ctx, product.brand, x0 + pad + r, midY + midH / 2, r, spec.accent);
    const textX = x0 + pad * 2 + r * 2;
    const halalR = Math.min(r * 0.5, 14);
    drawTextBlock(ctx, name, (textX + x0 + w - pad - halalR * 2) / 2, midY + midH / 2, x0 + w - pad * 2 - halalR * 2 - textX, midH - pad * 2, onBody, 2);
    drawHalalMark(ctx, x0 + w - pad - halalR, midY + midH - pad - halalR, halalR);
  } else {
    const r = Math.min(w * 0.3, midH * 0.27);
    drawBrandMark(ctx, product.brand, x0 + w / 2, midY + pad + r, r, spec.accent);
    const textTop = midY + pad * 2 + r * 2;
    const halalR = Math.min(w * 0.1, 14);
    const textH = stripY - pad - textTop;
    drawTextBlock(ctx, name, x0 + w / 2, textTop + textH / 2, w - pad * 2 - halalR * 2, textH, onBody, 3);
    drawHalalMark(ctx, x0 + w - pad - halalR, stripY - pad - halalR, halalR);
  }
  ctx.restore();
}

/** Flat label for a box face `widthM` × `heightM`; the canvas keeps that aspect. */
export function makeFaceLabel(product: Product, spec: PackSpec, widthM: number, heightM: number): THREE.CanvasTexture {
  const scale = LABEL_PX / Math.max(widthM, heightM);
  const w = Math.max(48, Math.round(widthM * scale));
  const h = Math.max(48, Math.round(heightM * scale));
  const [canvas, ctx] = makeCanvas(w, h);
  drawPanel(ctx, 0, 0, w, h, product, spec);
  return toTexture(canvas);
}

/**
 * Wrap-around label for a round pack. The panel is painted twice, half a
 * turn apart, so one copy always faces the aisle. `band` gives the label's
 * height range (0 = base, 1 = top) and the cap line; omit it for a tin, whose
 * whole side is label.
 */
export function makeWrapLabel(product: Product, spec: PackSpec, band?: { capFrom: number; labelTo: number; labelFrom: number }): THREE.CanvasTexture {
  const width = LABEL_PX * 2;
  const height = LABEL_PX;
  const [canvas, ctx] = makeCanvas(width, height);
  const y = (t: number): number => Math.round((1 - t) * height);
  ctx.fillStyle = spec.body;
  ctx.fillRect(0, 0, width, height);
  let top = 0;
  let bottom = height;
  if (band) {
    ctx.fillStyle = spec.side;
    ctx.fillRect(0, 0, width, y(band.capFrom));
    top = y(band.labelTo);
    bottom = y(band.labelFrom);
  }
  for (const x0 of [0, width / 2]) drawPanel(ctx, x0, top, width / 2, bottom - top, product, spec, 0.17);
  const texture = toTexture(canvas);
  // u = 0 is the +Z (aisle) side of a cylinder or lathe: shift a quarter turn
  // so a panel's centre, not the seam between panels, faces front.
  texture.wrapS = THREE.RepeatWrapping;
  texture.offset.x = 0.25;
  return texture;
}
