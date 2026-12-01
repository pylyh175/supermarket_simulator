import { describe, it, expect } from "vitest";
import { RECEIPT_WIDTH, receiptLines, receiptText, signed } from "../src/register/receipt";
import { addBag, createSession, receivePayment, scanNext, selectPayment, type Session } from "../src/register/session";

const ITEMS = [
  { id: "mi", name: "Mi Segera Ayam (5 paket)", priceSen: 549 },
  { id: "gula", name: "Gula Pasir 1kg", priceSen: 285 },
  { id: "mi", name: "Mi Segera Ayam (5 paket)", priceSen: 549 },
];

function scanned(count: number): Session {
  let s = createSession(ITEMS);
  for (let i = 0; i < count; i += 1) s = scanNext(s);
  return s;
}

describe("receiptLines", () => {
  it("groups the same product and keeps unscanned items after scanned ones", () => {
    const lines = receiptLines(scanned(1));
    expect(lines.map((l) => [l.name, l.qty, l.pending])).toEqual([
      ["Mi Segera Ayam (5 paket)", 1, false],
      ["Gula Pasir 1kg", 1, true],
      ["Mi Segera Ayam (5 paket)", 1, true],
    ]);
    const all = receiptLines(scanned(3));
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ qty: 2, unitSen: 549, amountSen: 1098 });
  });

  it("adds plastic bags as the last line at 20 sen each", () => {
    const lines = receiptLines(addBag(addBag(scanned(3))));
    expect(lines.at(-1)).toMatchObject({ name: "Beg Plastik", qty: 2, amountSen: 40, bag: true });
  });
});

describe("signed", () => {
  it("shows the sign of a rounding adjustment", () => {
    expect(signed(2)).toBe("+0.02");
    expect(signed(-1)).toBe("-0.01");
    expect(signed(0)).toBe("0.00");
  });
});

describe("receiptText", () => {
  const info = { date: "01/12/2026", clock: "1:05 PM", customerId: 42 };

  it("prints a cash sale with rounding, tender and change, within the paper width", () => {
    // 549 + 285 + 549 + 20 (bag) = 1403 → cash rounds to 1405.
    const sale = receivePayment(selectPayment(addBag(scanned(3)), "cash"), 2000);
    const text = receiptText(sale, info);
    for (const row of text.split("\n")) expect(row.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
    expect(text).toContain("#00042");
    expect(text).toMatch(/2 x 5\.49\s+10\.98/);
    expect(text).toMatch(/Rounding Adj\s+\+0\.02/);
    expect(text).toMatch(/JUMLAH \/ TOTAL\s+RM14\.05/);
    expect(text).toMatch(/TUNAI \/ CASH\s+20\.00/);
    expect(text).toMatch(/BAKI \/ CHANGE\s+5\.95/);
  });

  it("prints a card sale at the exact sen with no rounding line", () => {
    const text = receiptText(selectPayment(scanned(3), "card"), info);
    expect(text).not.toContain("Rounding Adj");
    expect(text).toMatch(/KAD \/ CARD\s+13\.83/);
  });
});
