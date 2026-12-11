import { describe, expect, it } from "vitest";
import { DISCLAIMER, URGENT_SUMMARY_LINE, URGENT_TEXT, factsLine } from "./copy";
import type { ReportValue } from "./schema";

const v = (o: Partial<ReportValue> = {}): ReportValue => ({
  name: "Hb", value: "9.1", numericValue: 9.1, unit: "g/dL",
  range: { text: "12-16", low: 12, high: 16 }, flag: "low", flagSource: "report", ...o,
});

describe("copy", () => {
  it("report flag", () => expect(factsLine(v())).toContain("your report marks it low"));
  it("computed flag", () => expect(factsLine(v({ flagSource: "computed" }))).toContain("compared with the range"));
  it("unknown flag", () =>
    expect(factsLine(v({ flag: "unknown", flagSource: "none", range: null }))).toContain("No range given"));
  it("unknown flag with a range text does not claim no range", () =>
    expect(factsLine(v({ flag: "unknown", flagSource: "none" }))).not.toContain("No range"));
  it("null unit", () => expect(factsLine(v({ unit: null }))).toBe(
    "Your result is 9.1; the range in your report is 12-16, and your report marks it low."));
  it("constants", () => {
    expect(URGENT_TEXT).toContain("see a doctor promptly");
    expect(URGENT_SUMMARY_LINE).toContain("see a doctor promptly");
    expect(DISCLAIMER).toContain("not medical advice");
  });
});
