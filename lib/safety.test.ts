import { describe, expect, it } from "vitest";
import { findUnsafe } from "./safety";

describe("findUnsafe", () => {
  it.each([
    "you have diabetes", "You are suffering from anaemia", "diagnosed with", "a diagnosis of",
    "you should take 500 mg", "the usual dose", "stop taking it", "start taking iron",
  ])("flags %s", (t) => expect(findUnsafe(t)).not.toBeNull());

  it.each([
    "A high value may be linked to many things; your doctor can tell you more.",
    "This one is right where it should be, good news.",
  ])("passes %s", (t) => expect(findUnsafe(t)).toBeNull());
});
