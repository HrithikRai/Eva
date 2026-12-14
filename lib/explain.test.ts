import { describe, expect, it } from "vitest";
import { explain } from "./explain";
import type { Extraction } from "./extract";
import { ChatRequestSchema } from "./schema";

const val = (o: Partial<Extraction["values"][number]> = {}): Extraction["values"][number] => ({
  name: "Hb", value: "9.1", numericValue: 9.1, unit: "g/dL",
  range: { text: "12-16", low: 12, high: 16 }, flag: "low", flagSource: "report",
  urgent: false, aboutTest: "Measures X.", generalContext: "Low can have many reasons.", ...o,
});
const good: Extraction = {
  reportDate: "5 Mar 2026",
  summary: "I am an AI, not a doctor. Some good news.",
  values: [val({ urgent: true }), val({ name: "WBC", flag: "unknown", flagSource: "none", range: null })],
};

describe("explain", () => {
  it("passes a safe explanation through", () => {
    const r = explain(good);
    expect(r).toMatchObject({ explained: true, summary: good.summary, reportDate: "5 Mar 2026" });
    expect(r.values.map((v) => v.urgent)).toEqual([true, false]);
    expect(r.values[1]).toMatchObject({ name: "WBC", aboutTest: "Measures X." });
  });

  it.each<[string, Extraction]>([
    ["unsafe summary", { ...good, summary: "You have anaemia." }],
    ["unsafe item", { ...good, values: [val({ generalContext: "Take 500 mg daily." })] }],
    ["missing summary", { ...good, summary: null }],
    ["missing item text", { ...good, values: [val(), val({ aboutTest: null })] }],
    ["empty item text", { ...good, values: [val({ generalContext: "" })] }],
    ["missing urgent", { ...good, values: [val({ urgent: null })] }],
  ])("%s -> explained:false, all values kept", (_, input) => {
    const r = explain(input);
    expect(r).toMatchObject({ explained: false, summary: "", reportDate: "5 Mar 2026" });
    expect(r.values).toHaveLength(input.values.length);
    for (const v of r.values) expect(v).toMatchObject({ urgent: false, aboutTest: null, generalContext: null });
  });
});

describe("explain scans", () => {
  const base = { type: "CT scan", bodyPart: "head", urgent: true };
  const run = (scan: NonNullable<Extraction["scan"]>, summary: string | null = "I am an AI.") =>
    explain({ reportDate: null, summary, values: [], scan });

  it("keeps an image's area flag and urgency with no location", () => {
    const r = run({ source: "image", ...base, visible: [], hasAreaToAsk: true, areaToAsk: null }, null);
    expect(r).toMatchObject({ summary: "", explained: true, scan: { hasAreaToAsk: true, urgent: true, areaToAsk: null } });
  });

  it.each([null, "Take 500 mg daily."])("plain %j drops all explanations, keeps quotes and urgency", (plain) => {
    const r = run({ source: "report", ...base, findings: [{ quote: "a", plain: "fine" }, { quote: "b", plain }] });
    expect(r).toMatchObject({
      explained: false,
      summary: "",
      scan: { urgent: true, findings: [{ quote: "a", plain: null }, { quote: "b", plain: null }] },
    });
  });

  it("drops explanations when the summary is missing", () => {
    expect(run({ source: "report", ...base, findings: [{ quote: "a", plain: "b" }] }, null).explained).toBe(false);
  });

  it("caps long lists and strings so chat accepts them", () => {
    const long = "x".repeat(1500);
    const reports = [
      run({ source: "report", ...base, type: long, findings: Array(60).fill({ quote: long, plain: long }) }),
      run({ source: "image", ...base, visible: Array(30).fill(long), hasAreaToAsk: true, areaToAsk: long }),
    ];
    expect(ChatRequestSchema.safeParse({ messages: [{ role: "user", content: "hi" }], reports }).success).toBe(true);
    expect(reports[0].scan).toMatchObject({ type: "x".repeat(1000) });
  });
});
