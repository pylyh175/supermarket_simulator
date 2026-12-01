import { describe, it, expect } from "vitest";
import { Emitter } from "../src/game/events";

interface TestEvents {
  ping: void;
  note: string;
}

describe("Emitter", () => {
  it("delivers a payload to every listener of that event only", () => {
    const bus = new Emitter<TestEvents>();
    const notes: string[] = [];
    let pings = 0;
    bus.on("note", (text) => notes.push(text));
    bus.on("note", (text) => notes.push(text.toUpperCase()));
    bus.on("ping", () => (pings += 1));
    bus.emit("note", "hai");
    expect(notes).toEqual(["hai", "HAI"]);
    expect(pings).toBe(0);
    bus.emit("ping");
    expect(pings).toBe(1);
  });

  it("stops delivering after unsubscribe, even mid-emit", () => {
    const bus = new Emitter<TestEvents>();
    let count = 0;
    const off = bus.on("ping", () => {
      count += 1;
      off();
    });
    bus.emit("ping");
    bus.emit("ping");
    expect(count).toBe(1);
  });

  it("ignores an event nobody listens to", () => {
    expect(() => new Emitter<TestEvents>().emit("ping")).not.toThrow();
  });
});
