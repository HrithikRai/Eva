import { describe, expect, it } from "vitest";
import { groupValues, moodFor, rangePosition } from "./report-layout";
import type { ExplainedValue, ReportResponse } from "./schema";

const mk = (name: string, o: Partial<ExplainedValue> = {}): ExplainedValue => ({
  name, value: "1", numericValue: 1, unit: null, range: { text: "0-2", low: 0, high: 2 },
  flag: "normal", flagSource: "report", urgent: false, aboutTest: null, generalContext: null, ...o,
});

describe("groupValues", () => {
  it("returns no groups for empty input", () => expect(groupValues([])).toEqual([]));
  it("groups, puts urgent first, keeps order", () => {
    const g = groupValues([
      mk("n1"), mk("h1", { flag: "high" }), mk("u", { flag: "high", urgent: true }),
      mk("h2", { flag: "low" }), mk("x", { flag: "unknown" }), mk("n2"),
    ]);
    expect(g.map((x) => x.key)).toEqual(["attention", "good", "norange"]);
    expect(g[0].items.map((i) => i.v.name)).toEqual(["u", "h1", "h2"]);
    expect(g[1].items.map((i) => i.v.name)).toEqual(["n1", "n2"]);
  });
  it("treats urgent with normal flag as attention", () => {
    expect(groupValues([mk("a", { urgent: true })])[0].key).toBe("attention");
  });
  it("drops empty groups", () => expect(groupValues([mk("a")]).map((x) => x.key)).toEqual(["good"]));
});

describe("rangePosition", () => {
  const r = (n: number | null, low: number | null = 10, high: number | null = 20) =>
    rangePosition({ numericValue: n, range: { text: "t", low, high } });
  it("maps inside the band to 0.25..0.75", () => {
    expect(r(10)).toBe(0.25);
    expect(r(15)).toBe(0.5);
    expect(r(20)).toBe(0.75);
  });
  it("clamps outside", () => {
    expect(r(-100)).toBe(0);
    expect(r(1000)).toBe(1);
  });
  it("returns null when it cannot draw", () => {
    expect(r(null)).toBeNull();
    expect(r(5, null, 20)).toBeNull();
    expect(r(5, 10, null)).toBeNull();
    expect(rangePosition({ numericValue: 5, range: null })).toBeNull();
  });
  it("handles low === high", () => {
    expect(r(10, 10, 10)).toBe(0.5);
    expect(r(9, 10, 10)).toBe(0);
    expect(r(11, 10, 10)).toBe(1);
  });
});

describe("moodFor", () => {
  const rep = (values: ExplainedValue[], explained = true): ReportResponse => ({ reportDate: null, summary: "s", explained, values });
  it("maps states", () => {
    expect(moodFor(null)).toBe("idle");
    expect(moodFor("loading")).toBe("reading");
    expect(moodFor("error")).toBe("concerned");
    expect(moodFor({ report: rep([mk("a", { urgent: true })]) })).toBe("concerned");
    expect(moodFor({ report: rep([mk("a")], false) })).toBe("concerned");
    expect(moodFor({ report: rep([mk("a")]) })).toBe("happy");
  });
  it("is never happy for a scan, and concerned when urgent", () => {
    const scan = (urgent: boolean): ReportResponse => ({
      ...rep([]),
      scan: { source: "image", type: null, bodyPart: null, urgent, visible: [], hasAreaToAsk: false, areaToAsk: null },
    });
    expect(moodFor({ report: scan(false) })).toBe("idle");
    expect(moodFor({ report: scan(true) })).toBe("concerned");
  });
});
