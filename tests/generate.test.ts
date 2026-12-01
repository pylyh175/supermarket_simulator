// tests/generate.test.ts
import { describe, it, expect } from "vitest";
import { makeQueue, seededRng } from "../src/customers/generate";
import { PRODUCTS } from "../src/data/products";
import { DENOMS_SEN } from "../src/data/denominations";
import { BAG_PRICE_SEN } from "../src/register/session";

const queue = () => makeQueue(200, seededRng(7));

describe("makeQueue", () => {
  it("makes n customers with 2-7 item baskets from the catalog", () => {
    for (const c of queue()) {
      expect(c.basket.length).toBeGreaterThanOrEqual(2);
      expect(c.basket.length).toBeLessThanOrEqual(7);
      for (const item of c.basket) {
        expect(PRODUCTS.some((p) => p.id === item.id)).toBe(true);
      }
    }
  });
  it("basketTotalSen matches the basket", () => {
    for (const c of queue()) {
      expect(c.basketTotalSen).toBe(c.basket.reduce((a, i) => a + i.priceSen, 0));
    }
  });
  it("amount due is basket plus bags, rounded to 5 sen for cash only", () => {
    for (const c of queue()) {
      const raw = c.basketTotalSen + c.bagsWanted * BAG_PRICE_SEN;
      if (c.payment === "cash") {
        expect(c.amountDueSen % 5).toBe(0);
        expect(Math.abs(c.amountDueSen - raw)).toBeLessThanOrEqual(2);
      } else {
        expect(c.amountDueSen).toBe(raw);
      }
    }
  });
  it("cash tender covers the bill in real denominations; QR and card hand over none", () => {
    for (const c of queue()) {
      expect(c.tenderSen).toBe(c.tender.reduce((a, d) => a + d, 0));
      if (c.payment !== "cash") {
        expect(c.tender).toEqual([]);
        continue;
      }
      expect(c.tenderSen).toBeGreaterThanOrEqual(c.amountDueSen);
      for (const d of c.tender) expect(DENOMS_SEN).toContain(d);
    }
  });
  it("returns the requested queue length", () => {
    expect(makeQueue(5)).toHaveLength(5);
  });
});
