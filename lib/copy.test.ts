import { describe, expect, it } from "vitest";
import {
  DISCLAIMER, SCAN_FALLBACK_NOTE, SCAN_MUST_READ, SCAN_URGENT_IMAGE, SCAN_URGENT_REPORT,
  URGENT_SUMMARY_LINE, URGENT_TEXT, areaLine, factsLine, scanLine,
} from "./copy";
import { findUnsafe } from "./safety";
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

describe("scan copy", () => {
  it("picks the article and survives missing type or body part", () => {
    expect(scanLine("X-ray", "chest")).toBe("This appears to be an X-ray of the chest.");
    expect(scanLine("CT scan", null)).toBe("This appears to be a CT scan.");
    expect(scanLine(null, "knee")).toBe("This appears to be a medical scan of the knee.");
    expect(scanLine(null, null)).toBe("This appears to be a medical scan.");
  });
  it("area line with and without a location", () => {
    expect(areaLine("left lower chest.")).toBe("One area may be worth asking your doctor about: left lower chest.");
    expect(areaLine(null)).toBe("One area may be worth asking your doctor about.");
  });
  // SCAN_LABEL is left out: its required wording says "not a diagnosis".
  it("fixed sentences have no diagnosis or dosing language", () => {
    for (const t of [SCAN_MUST_READ, SCAN_URGENT_IMAGE, SCAN_URGENT_REPORT, SCAN_FALLBACK_NOTE, areaLine(null), scanLine(null, null)])
      expect(findUnsafe(t)).toBeNull();
  });
});
