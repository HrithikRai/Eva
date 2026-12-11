import { describe, expect, it, vi } from "vitest";
import { explainValues } from "./explain";
import type { ReportValue } from "./schema";

const val = (o: Partial<ReportValue> = {}): ReportValue => ({
  name: "Hb", value: "9.1", numericValue: 9.1, unit: "g/dL",
  range: { text: "12-16", low: 12, high: 16 }, flag: "low", flagSource: "report", ...o,
});
const values = [val(), val({ name: "WBC", flag: "unknown", flagSource: "none", range: null })];
const item = (o = {}) => ({ urgent: false, aboutTest: "Measures X.", generalContext: "Low can have many reasons.", ...o });
const good = { summary: "I am an AI, not a doctor. Some good news.", items: [item({ urgent: true }), item()] };

describe("explainValues", () => {
  it("merges by index and passes urgent through", async () => {
    const r = await explainValues(values, async () => good);
    expect(r.explained).toBe(true);
    expect(r.values.map((v) => v.urgent)).toEqual([true, false]);
    expect(r.values[1]).toMatchObject({ name: "WBC", flag: "unknown", aboutTest: "Measures X." });
  });

  it("unknown-flag value gets no range-based claims and one call handles 45 values", async () => {
    const many = Array.from({ length: 45 }, (_, i) => val({ name: `T${i}` }));
    const m = vi.fn().mockResolvedValue({ summary: "I am an AI.", items: many.map(() => item()) });
    const r = await explainValues(many, m);
    expect(m).toHaveBeenCalledTimes(1);
    expect(r.values).toHaveLength(45);
  });

  it("retries once after invalid output", async () => {
    const m = vi.fn().mockResolvedValueOnce({ junk: 1 }).mockResolvedValueOnce(good);
    expect((await explainValues(values, m)).explained).toBe(true);
    expect(m).toHaveBeenCalledTimes(2);
  });

  it("count mismatch twice -> explained:false, values intact", async () => {
    const m = vi.fn().mockResolvedValue({ ...good, items: [item()] });
    const r = await explainValues(values, m);
    expect(m).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ explained: false, summary: "" });
    expect(r.values).toHaveLength(2);
    expect(r.values[0]).toMatchObject({ name: "Hb", urgent: false, aboutTest: null, generalContext: null });
  });

  it("unsafe text first, then safe", async () => {
    const bad = { ...good, summary: "You have anaemia." };
    const m = vi.fn().mockResolvedValueOnce(bad).mockResolvedValueOnce(good);
    expect((await explainValues(values, m)).explained).toBe(true);
    expect(m).toHaveBeenCalledTimes(2);
  });

  it("model throws -> explained:false, no retry", async () => {
    const m = vi.fn().mockRejectedValue(new Error("boom"));
    const r = await explainValues(values, m);
    expect(r.explained).toBe(false);
    expect(r.values).toHaveLength(2);
  });
});
