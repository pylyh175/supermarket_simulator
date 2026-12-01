/**
 * Receipt lines and the printed receipt — pure. Groups a sale's items by
 * product and lays the receipt out in fixed-width columns.
 */
import { QR_BRAND, STORE_ADDRESS, STORE_NAME } from "../data/store";
import { BAG_PRICE_SEN, type Session } from "./session";

export const RECEIPT_WIDTH = 34;

export interface ReceiptLine {
  name: string;
  qty: number;
  unitSen: number;
  amountSen: number;
  /** Not scanned yet. */
  pending: boolean;
  bag: boolean;
}

/** Group items by product (2 x Mi Segera); not-yet-scanned items after scanned ones; bags last. */
export function receiptLines(s: Session): ReceiptLine[] {
  const out: ReceiptLine[] = [];
  const byKey = new Map<string, ReceiptLine>();
  s.items.forEach((item, i) => {
    const pending = i >= s.scanned;
    const key = `${item.id}:${pending ? "p" : "s"}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.qty += 1;
      existing.amountSen += item.priceSen;
    } else {
      const entry: ReceiptLine = { name: item.name, qty: 1, unitSen: item.priceSen, amountSen: item.priceSen, pending, bag: false };
      byKey.set(key, entry);
      out.push(entry);
    }
  });
  out.sort((a, b) => Number(a.pending) - Number(b.pending));
  if (s.bags > 0) {
    out.push({ name: "Beg Plastik", qty: s.bags, unitSen: BAG_PRICE_SEN, amountSen: s.bags * BAG_PRICE_SEN, pending: false, bag: true });
  }
  return out;
}

/** Sen as ringgit with an explicit sign: "+0.02", "-0.01", "0.00". */
export function signed(sen: number): string {
  return `${sen > 0 ? "+" : sen < 0 ? "-" : ""}${(Math.abs(sen) / 100).toFixed(2)}`;
}

const rm = (sen: number): string => (sen / 100).toFixed(2);

function pad(left: string, right: string): string {
  const l = left.length + right.length >= RECEIPT_WIDTH ? left.slice(0, RECEIPT_WIDTH - right.length - 1) : left;
  return l + " ".repeat(Math.max(1, RECEIPT_WIDTH - l.length - right.length)) + right;
}

function center(text: string): string {
  const t = text.slice(0, RECEIPT_WIDTH);
  return " ".repeat(Math.max(0, Math.floor((RECEIPT_WIDTH - t.length) / 2))) + t;
}

export interface ReceiptInfo {
  date: string;
  clock: string;
  customerId: number;
}

/** The printed receipt for a finished sale, one string with newlines. */
export function receiptText(s: Session, info: ReceiptInfo): string {
  const rule = "-".repeat(RECEIPT_WIDTH);
  const body: string[] = [
    center(STORE_NAME),
    ...STORE_ADDRESS.map(center),
    rule,
    pad(`${info.date} ${info.clock}`, `#${String(info.customerId).padStart(5, "0")}`),
    "Kasir: Anda (POS 01)",
    rule,
    ...receiptLines(s)
      .filter((l) => !l.pending)
      .flatMap((l) =>
        l.qty > 1
          ? [l.name.slice(0, RECEIPT_WIDTH), pad(`  ${l.qty} x ${rm(l.unitSen)}`, rm(l.amountSen))]
          : [pad(l.name, rm(l.amountSen))],
      ),
    rule,
    pad("SUBTOTAL", rm(s.subtotalSen)),
  ];
  if (s.method === "cash") body.push(pad("Rounding Adj", signed(s.roundingSen)));
  body.push(pad("JUMLAH / TOTAL", `RM${rm(s.totalDueSen)}`));
  if (s.method === "cash") {
    body.push(pad("TUNAI / CASH", rm(s.tenderedSen ?? 0)));
    body.push(pad("BAKI / CHANGE", rm(s.changeDueSen)));
  } else {
    body.push(pad(s.method === "qr" ? QR_BRAND.toUpperCase() : "KAD / CARD", rm(s.totalDueSen)));
  }
  body.push(rule, center("Terima kasih!"), center("Sila datang lagi :)"));
  return body.join("\n");
}
