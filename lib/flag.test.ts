import { describe, expect, it } from "vitest";
import { deriveFlag } from "./flag";

const base = { numericValue: null, rangeLow: null, rangeHigh: null, printedFlag: null } as const;

describe("deriveFlag", () => {
  it.each([
    ["high", "high"],
    ["low", "low"],
    ["normal", "normal"],
  ] as const)("printed %s -> report", (printedFlag, flag) => {
    expect(deriveFlag({ ...base, printedFlag })).toEqual({ flag, flagSource: "report" });
  });

  it("printed flag wins over contradicting computation", () => {
    const r = deriveFlag({ numericValue: 5, rangeLow: 4, rangeHigh: 10, printedFlag: "high" });
    expect(r).toEqual({ flag: "high", flagSource: "report" });
  });

  it.each([
    [5, "normal"],
    [3, "low"],
    [11, "high"],
    [4, "normal"],
    [10, "normal"],
  ] as const)("%s in 4-10 -> %s computed", (numericValue, flag) => {
    expect(deriveFlag({ ...base, numericValue, rangeLow: 4, rangeHigh: 10 })).toEqual({
      flag,
      flagSource: "computed",
    });
  });

  it("high-only range (<200)", () => {
    expect(deriveFlag({ ...base, numericValue: 250, rangeHigh: 200 }).flag).toBe("high");
    expect(deriveFlag({ ...base, numericValue: 200, rangeHigh: 200 }).flag).toBe("normal");
  });

  it("low-only range (>40)", () => {
    expect(deriveFlag({ ...base, numericValue: 30, rangeLow: 40 }).flag).toBe("low");
  });

  it("no range -> unknown", () => {
    expect(deriveFlag({ ...base, numericValue: 5 })).toEqual({ flag: "unknown", flagSource: "none" });
  });

  it("qualitative value -> unknown", () => {
    expect(deriveFlag({ ...base, rangeLow: 1, rangeHigh: 2 })).toEqual({
      flag: "unknown",
      flagSource: "none",
    });
  });
});
