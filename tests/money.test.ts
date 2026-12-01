import { describe, it, expect } from "vitest";
import { formatRinggit } from "../src/register/money";
import { PRODUCTS, SHOPPING_MISSIONS } from "../src/data/products";

describe("formatRinggit", () => {
  it("formats sen", () => { expect(formatRinggit(1345)).toBe("RM13.45"); });
  it("pads to two decimals", () => { expect(formatRinggit(1300)).toBe("RM13.00"); });
  it("formats zero", () => { expect(formatRinggit(0)).toBe("RM0.00"); });
});

describe("PRODUCTS", () => {
  it("stocks every product a shopping mission asks for", () => {
    const ids = new Set(PRODUCTS.map((p) => p.id));
    for (const mission of Object.values(SHOPPING_MISSIONS)) {
      for (const id of mission) expect(ids.has(id)).toBe(true);
    }
  });

  it("has stable kebab-case ids", () => {
    const ids = PRODUCTS.map((p) => p.id);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has valid entries", () => {
    for (const p of PRODUCTS) {
      expect(p.name.trim().length).toBeGreaterThan(0);
      // Integer sen, any sen digit: cash is rounded at the till, not on the shelf.
      expect(Number.isInteger(p.priceSen)).toBe(true);
      expect(p.priceSen).toBeGreaterThanOrEqual(5);
      expect(p.priceSen).toBeLessThanOrEqual(10000);
    }
  });
});
