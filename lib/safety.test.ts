import { describe, expect, it } from "vitest";
import { findUnsafe } from "./safety";

describe("findUnsafe", () => {
  it.each([
    "you have diabetes", "You are suffering from anaemia", "diagnosed with", "a diagnosis of",
    "you should take 500 mg", "the usual dose", "stop taking it", "start taking iron",
    "take 500mg daily", "5 mg/kg", "200 mg/day",
  ])("flags %s", (t) => expect(findUnsafe(t)).not.toBeNull());

  it.each([
    "Your result is 110 mg/dL.", "a CRP of 12 mg/L", "30 mg/g", "3 mg/mmol",
    "A high value may be linked to many things; your doctor can tell you more.",
    "This one is right where it should be, good news.",
  ])("passes %s", (t) => expect(findUnsafe(t)).toBeNull());
});
