import { describe, expect, it } from "vitest";
import { isGeminiKeyConfigured } from "./env";

describe("isGeminiKeyConfigured", () => {
  it.each([
    [undefined, false],
    ["", false],
    ["   ", false],
    ["abc", true],
  ])("key %j -> %s", (key, expected) => {
    expect(isGeminiKeyConfigured({ GEMINI_API_KEY: key })).toBe(expected);
  });
});
