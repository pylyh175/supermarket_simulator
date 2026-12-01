import { describe, it, expect } from "vitest";
import { parseDevFlags } from "../src/dev/devFlags";

describe("parseDevFlags", () => {
  it("is off unless the query carries dev", () => {
    expect(parseDevFlags("")).toBeNull();
    expect(parseDevFlags("?day=3&clock=13:30")).toBeNull();
  });

  it("reads day, clock, pose and fast-forward", () => {
    expect(parseDevFlags("?dev&day=3&clock=13:30&pose=-7,3.4,180,-10&ff=45")).toEqual({
      day: 3,
      clockMinutes: 810,
      pose: { x: -7, z: 3.4, yawDeg: 180, pitchDeg: -10 },
      fastForwardS: 45,
    });
  });

  it("defaults yaw and pitch, and leaves the rest unset", () => {
    expect(parseDevFlags("?dev&pose=1,2")).toEqual({
      day: null,
      clockMinutes: null,
      pose: { x: 1, z: 2, yawDeg: 0, pitchDeg: 0 },
      fastForwardS: 0,
    });
  });

  it("ignores bad values instead of throwing", () => {
    expect(parseDevFlags("?dev&day=0&clock=25:99&pose=a,b&ff=-5")).toEqual({
      day: null,
      clockMinutes: null,
      pose: null,
      fastForwardS: 0,
    });
    expect(parseDevFlags("?dev&ff=999999")?.fastForwardS).toBe(3600);
  });
});
