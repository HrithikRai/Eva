import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { COPY } from "./copy";
import { findUnsafe } from "./safety";
import type { ReportValue } from "./schema";

const {
  DISCLAIMER, SCAN_FALLBACK_NOTE, SCAN_MUST_READ, SCAN_URGENT_IMAGE, SCAN_URGENT_REPORT,
  URGENT_SUMMARY_LINE, URGENT_TEXT, areaLine, factsLine, scanLine,
} = COPY.en;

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

describe("Hindi copy", () => {
  const { hi } = COPY;
  it("safety strings are exactly the ones in the spec table", () => {
    const spec = readFileSync("specs/features/08-hindi-support/requirements.md", "utf8");
    const rows = [...spec.matchAll(/^\| ([A-Z_]+) \| (.+?) \|\s*$/gm)];
    expect(rows).toHaveLength(7);
    for (const [, key, wording] of rows) expect(hi[key as "DISCLAIMER"]).toBe(wording);
  });
  it("facts line keeps value, unit and range as printed", () => {
    for (const o of [{}, { flagSource: "computed" as const }, { flag: "unknown" as const, flagSource: "none" as const }]) {
      const line = hi.factsLine(v(o));
      expect(line).toContain("9.1 g/dL");
      expect(line).toContain("12-16");
      expect(line).toMatch(/[\u0900-\u097F]/);
    }
    expect(hi.factsLine(v({ flag: "unknown", flagSource: "none", range: null }))).toContain("9.1 g/dL");
  });
  it("fixed sentences pass the safety filter", () => {
    for (const t of [
      hi.DISCLAIMER, hi.URGENT_TEXT, hi.URGENT_SUMMARY_LINE, hi.SCAN_MUST_READ, hi.SCAN_URGENT_IMAGE,
      hi.SCAN_URGENT_REPORT, hi.SCAN_FALLBACK_NOTE, hi.FALLBACK_NOTE, hi.areaLine(null), hi.scanLine(null, null),
      hi.factsLine(v()),
    ])
      expect(findUnsafe(t)).toBeNull();
  });
});

describe("limit, network and crash copy", () => {
  it.each(["en", "hi"] as const)("exists and is safe in %s", (lang) => {
    const c = COPY[lang];
    for (const t of [c.errors.busyToday, c.offline, c.timedOut, c.crashTitle, c.crashText, c.notFound, c.goHome]) {
      expect(t).toBeTruthy();
      expect(findUnsafe(t)).toBeNull();
    }
  });
});
