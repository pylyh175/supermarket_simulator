import { describe, it, expect } from "vitest";
import { BRANDS } from "../src/data/brands";
import { PACK_SPECS } from "../src/data/packSpecs";
import { PRODUCTS } from "../src/data/products";
import { QR_BRAND, RIDER_BRAND } from "../src/data/store";
import { line, type Moment } from "../src/customers/dialogue";
import { splitNameAndSize } from "../src/three/packLabels";

// Real marks the game used before its own brands were invented.
const REAL_MARKS = /milo|maggi|100\s?plus|grab|duitnow/i;

describe("brands", () => {
  it("gives every product an invented brand and a pack", () => {
    for (const p of PRODUCTS) {
      expect(BRANDS[p.brand], p.id).toBeDefined();
      expect(PACK_SPECS[p.id], p.id).toBeDefined();
    }
  });

  it("follows the Cap ___ convention", () => {
    for (const brand of Object.values(BRANDS)) expect(brand.name).toMatch(/^Cap \S/);
  });

  it("uses every brand on at least one product", () => {
    const used = new Set(PRODUCTS.map((p) => p.brand));
    expect([...used].sort()).toEqual(Object.keys(BRANDS).sort());
  });

  it("keeps real trademarks out of product, brand and service names", () => {
    const names = [...PRODUCTS.flatMap((p) => [p.id, p.name]), ...Object.values(BRANDS).map((b) => b.name), RIDER_BRAND, QR_BRAND];
    for (const name of names) expect(name).not.toMatch(REAL_MARKS);
  });

  it("keeps real trademarks out of what customers say", () => {
    const moments: Moment[] = ["greet", "browse", "payQr", "payCard", "payCash", "waiting", "thanks", "leave"];
    for (const moment of moments) {
      // Walk the whole pool: rng values 0, 0.05, … pick each line in turn.
      for (let r = 0; r < 1; r += 0.05) expect(line(moment, { rng: () => r })).not.toMatch(REAL_MARKS);
    }
  });
});

describe("splitNameAndSize", () => {
  it("splits a weight or a bracketed count off the end of a product name", () => {
    expect(splitNameAndSize("Kicap Manis 620ml")).toEqual(["Kicap Manis", "620ml"]);
    expect(splitNameAndSize("Minuman Isotonik 1.5L")).toEqual(["Minuman Isotonik", "1.5L"]);
    expect(splitNameAndSize("Mi Segera Kari (5 paket)")).toEqual(["Mi Segera Kari", "5 paket"]);
    expect(splitNameAndSize("Telur Ayam Gred B (10 biji)")).toEqual(["Telur Ayam Gred B", "10 biji"]);
  });

  it("leaves a name with no size alone", () => {
    expect(splitNameAndSize("Nasi Lemak Bungkus")).toEqual(["Nasi Lemak Bungkus", ""]);
  });

  it("finds a size on every product but the ones sold by the piece", () => {
    const unsized = PRODUCTS.filter((p) => splitNameAndSize(p.name)[1] === "").map((p) => p.id);
    expect(unsized).toEqual(["nasi-lemak-bungkus"]);
  });
});
