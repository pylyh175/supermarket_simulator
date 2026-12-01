import { describe, it, expect } from "vitest";
import {
  resolveTooltip,
  tagProduct,
  TOOLTIP_MAX_DISTANCE_M,
} from "../src/game/hover";
import { PRODUCTS } from "../src/data/products";
import { formatRinggit } from "../src/register/money";

describe("resolveTooltip", () => {
  it("resolves every catalogue id to its name and formatted price", () => {
    for (const p of PRODUCTS) {
      expect(resolveTooltip(p.id)).toEqual({ title: p.name, price: formatRinggit(p.priceSen) });
    }
  });

  it("resolves soap-bar to its name and formatted price", () => {
    expect(resolveTooltip("soap-bar")).toEqual({ title: "Sabun Mandi 115g", price: "RM2.49" });
  });

  it("returns null for an unknown id", () => {
    expect(resolveTooltip("nonsense-id")).toBeNull();
  });

  it("returns null for undefined input", () => {
    expect(resolveTooltip(undefined)).toBeNull();
  });

  it("returns null for null input", () => {
    expect(resolveTooltip(null)).toBeNull();
  });
});

describe("TOOLTIP_MAX_DISTANCE_M", () => {
  it("is 2.2 meters", () => {
    expect(TOOLTIP_MAX_DISTANCE_M).toBe(2.2);
  });
});

describe("tagProduct", () => {
  it("sets userData.productId and leaves other keys untouched", () => {
    const obj = { userData: { productId: "old", other: "keep-me", count: 42 } };
    tagProduct(obj, "mi-kari-5pk");
    expect(obj.userData.productId).toBe("mi-kari-5pk");
    expect(obj.userData.other).toBe("keep-me");
    expect(obj.userData.count).toBe(42);
  });
});
