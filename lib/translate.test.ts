import { describe, expect, it, vi } from "vitest";
import type { ReportResponse } from "./schema";
import { collectTexts, translate, withTexts } from "./translate";

const lab: ReportResponse = {
  reportDate: "5 Mar 2026",
  summary: "Summary.",
  explained: true,
  values: [{
    name: "Hb", value: "9.1", numericValue: 9.1, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
    flag: "low", flagSource: "report", urgent: true, aboutTest: "About.", generalContext: null,
  }],
};
const written: ReportResponse = {
  reportDate: null, summary: "S.", explained: true, values: [],
  scan: { source: "report", type: "X-ray", bodyPart: "chest", urgent: false, findings: [{ quote: "Quote.", plain: "Plain." }] },
};
const image: ReportResponse = {
  reportDate: null, summary: "", explained: true, values: [],
  scan: { source: "image", type: "X-ray", bodyPart: "chest", urgent: true, visible: ["ribs"], hasAreaToAsk: true, areaToAsk: "left side" },
};

describe("collectTexts and withTexts", () => {
  it.each([lab, written, image])("round-trips", (r) => expect(withTexts(r, collectTexts(r))).toEqual(r));
  it("collects only model-written text", () => {
    expect(collectTexts(lab)).toEqual(["Summary.", "About."]);
    expect(collectTexts(written)).toEqual(["S.", "chest", "Plain."]);
    expect(collectTexts(image)).toEqual(["chest", "ribs", "left side"]);
  });
  it("leaves values, quotes, flags and urgency alone", () => {
    const up = (r: ReportResponse) => withTexts(r, collectTexts(r).map((t) => t.toUpperCase()));
    expect(up(lab)).toEqual({ ...lab, summary: "SUMMARY.", values: [{ ...lab.values[0], aboutTest: "ABOUT." }] });
    expect(up(written).scan).toEqual({ ...written.scan, bodyPart: "CHEST", findings: [{ quote: "Quote.", plain: "PLAIN." }] });
  });
  it("a failed explanation collects nothing", () =>
    expect(collectTexts({ ...written, explained: false, summary: "" })).toEqual([]));
});

describe("translate", () => {
  it.each([
    ["wrong count", ["एक"]],
    ["empty string", ["एक", " "]],
    ["unsafe string", ["एक", "यह दवा लें"]],
    ["not a list", undefined],
  ])("rejects %s after one retry", async (_, out) => {
    const model = vi.fn().mockResolvedValue(out);
    expect(await translate(["a", "b"], "hi", model)).toBeNull();
    expect(model).toHaveBeenCalledTimes(2);
  });
  it("accepts a good second answer", async () => {
    const model = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce(["एक"]);
    expect(await translate(["a"], "hi", model)).toEqual(["एक"]);
  });
});
