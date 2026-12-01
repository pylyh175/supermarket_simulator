import { describe, it, expect } from "vitest";
import {
  FLOAT_SEN,
  deposit,
  drawerTotalSen,
  lowDenominations,
  refundVoidedCash,
  startingFloat,
  topUp,
  withdraw,
} from "../src/register/drawer";

describe("drawer", () => {
  it("opens with an RM200 float", () => {
    expect(drawerTotalSen(startingFloat())).toBe(FLOAT_SEN);
  });

  it("deposits and withdraws single pieces; an empty slot gives null", () => {
    const d = deposit(startingFloat(), [5000]);
    expect(drawerTotalSen(d)).toBe(FLOAT_SEN + 5000);
    const back = withdraw(d, 5000);
    expect(back && drawerTotalSen(back)).toBe(FLOAT_SEN);
    expect(withdraw(startingFloat(), 5000)).toBeNull();
  });

  it("tops up a slot that is running low and reports the cash added", () => {
    let d = startingFloat();
    for (let i = 0; i < 2; i += 1) d = withdraw(d, 2000)!;
    expect(lowDenominations(d)).toContain(2000);
    const { drawer, addedSen } = topUp(d, 2000);
    expect(addedSen).toBe(10000);
    expect(lowDenominations(drawer)).not.toContain(2000);
  });
});

describe("refundVoidedCash", () => {
  it("balances when the customer's own note was moved onto the tray", () => {
    // The float holds no RM50. The customer pays RM50, the cashier puts that
    // same note on the tray with an RM1, then voids.
    const tender = [5000];
    let d = deposit(startingFloat(), tender);
    d = withdraw(d, 5000)!;
    d = withdraw(d, 100)!;
    const after = refundVoidedCash(d, tender, [5000, 100]);
    expect(drawerTotalSen(after)).toBe(FLOAT_SEN);
    expect(after).toEqual(startingFloat());
  });

  it("returns the tender when nothing is on the tray", () => {
    const tender = [1000, 500, 20];
    const after = refundVoidedCash(deposit(startingFloat(), tender), tender, []);
    expect(after).toEqual(startingFloat());
  });
});
