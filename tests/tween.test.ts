import { describe, it, expect } from "vitest";
import { Tweens, easeIn, easeOut, smoothstep } from "../src/game/tween";

describe("easing", () => {
  it("runs 0 to 1 and clamps smoothstep", () => {
    for (const ease of [smoothstep, easeIn, easeOut]) {
      expect(ease(0)).toBe(0);
      expect(ease(1)).toBe(1);
    }
    expect(smoothstep(0.5)).toBe(0.5);
    expect(smoothstep(-2)).toBe(0);
    expect(smoothstep(3)).toBe(1);
  });
});

describe("Tweens", () => {
  it("fires a delay once, on the update that uses it up", () => {
    const tweens = new Tweens();
    let fired = 0;
    tweens.after(0.25, () => (fired += 1));
    tweens.update(0.1);
    tweens.update(0.1);
    expect(fired).toBe(0);
    tweens.update(0.1);
    expect(fired).toBe(1);
    tweens.update(1);
    expect(fired).toBe(1);
    expect(tweens.pending).toBe(0);
  });

  it("steps a tween up to exactly 1, then calls done once", () => {
    const tweens = new Tweens();
    const seen: number[] = [];
    let done = 0;
    tweens.run(0.4, (u) => seen.push(u), () => (done += 1));
    for (let i = 0; i < 5; i += 1) tweens.update(0.1);
    expect(seen).toHaveLength(4);
    expect(seen[0]).toBeCloseTo(0.25);
    expect(seen[3]).toBe(1);
    expect(done).toBe(1);
  });

  it("starts a delayed tween on the update after the delay runs out", () => {
    const tweens = new Tweens();
    const seen: number[] = [];
    tweens.run(0.2, (u) => seen.push(u), undefined, 0.1);
    tweens.update(0.1);
    expect(seen).toEqual([]);
    tweens.update(0.1);
    expect(seen).toEqual([0.5]);
  });

  it("advances a job added by a callback in the same pass", () => {
    const tweens = new Tweens();
    const order: string[] = [];
    tweens.after(0, () => {
      order.push("first");
      tweens.after(0, () => order.push("second"));
    });
    tweens.update(0.016);
    expect(order).toEqual(["first", "second"]);
  });

  it("clear() from a callback drops everything still pending", () => {
    const tweens = new Tweens();
    let late = 0;
    tweens.after(0, () => tweens.clear());
    tweens.after(0, () => (late += 1));
    tweens.run(1, () => (late += 1));
    tweens.update(0.016);
    tweens.update(0.016);
    expect(late).toBe(0);
    expect(tweens.pending).toBe(0);
  });
});
