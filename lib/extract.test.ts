import { describe, expect, it, vi } from "vitest";
import { ExtractError, extractValues } from "./extract";
import { RawValueSchema } from "./schema";

const row = (o = {}) => ({
  name: "Hemoglobin", value: "9.1", numericValue: 9.1, unit: "g/dL",
  rangeText: "12-16", rangeLow: 12, rangeHigh: 16, printedFlag: null, ...o,
});
const good = { isLabReport: true, reportDate: "5 Mar 2026", summary: "Hi", values: [row(), row({ name: "WBC", value: "Negative", numericValue: null, rangeText: null, rangeLow: null, rangeHigh: null })] };
const bytes = new Uint8Array([1]);

describe("extractValues", () => {
  it("maps valid output in order", async () => {
    const { values: r, reportDate, summary } = await extractValues(bytes, "application/pdf", async () => good);
    expect([reportDate, summary]).toEqual(["5 Mar 2026", "Hi"]);
    expect(r.map((v) => v.name)).toEqual(["Hemoglobin", "WBC"]);
    expect(r[0]).toMatchObject({ flag: "low", flagSource: "computed", range: { text: "12-16", low: 12, high: 16 } });
    expect(r[1]).toMatchObject({ flag: "unknown", range: null });
  });

  it("retries once after invalid output", async () => {
    const m = vi.fn().mockResolvedValueOnce({ junk: 1 }).mockResolvedValueOnce(good);
    expect((await extractValues(bytes, "image/png", m)).values).toHaveLength(2);
    expect(m).toHaveBeenCalledTimes(2);
  });

  it("missing explanation fields do not lose values or cost a second call", async () => {
    const m = vi.fn().mockResolvedValue({ isLabReport: true, values: [row()] });
    const r = await extractValues(bytes, "image/png", m);
    expect(r).toMatchObject({ summary: null, reportDate: null });
    expect(r.values[0]).toMatchObject({ name: "Hemoglobin", urgent: null, aboutTest: null, generalContext: null });
    expect(m).toHaveBeenCalledTimes(1);
  });

  it("502 when invalid twice", async () => {
    const m = vi.fn().mockResolvedValue(undefined);
    await expect(extractValues(bytes, "image/png", m)).rejects.toMatchObject({ status: 502 });
    expect(m).toHaveBeenCalledTimes(2);
  });

  it.each([{ isLabReport: false, values: [] }, { isLabReport: true, values: [] }])("422 for %j", async (out) => {
    await expect(extractValues(bytes, "image/png", async () => out)).rejects.toMatchObject({ status: 422 });
  });

  it("maps provider errors", async () => {
    const fail = (statusCode: number) => async () => { throw Object.assign(new Error("x"), { statusCode }); };
    await expect(extractValues(bytes, "image/png", fail(429))).rejects.toMatchObject({ status: 429 });
    await expect(extractValues(bytes, "image/png", fail(400))).rejects.toMatchObject({ status: 422 });
    await expect(extractValues(bytes, "image/png", fail(404))).rejects.toMatchObject({ status: 500 });
    const badKey = async () => { throw Object.assign(new Error("API key not valid."), { statusCode: 400 }); };
    await expect(extractValues(bytes, "image/png", badKey)).rejects.toMatchObject({ status: 500 });
    await expect(extractValues(bytes, "image/png", fail(500))).rejects.toBeInstanceOf(ExtractError);
  });

  it("schema has no patient-identity fields", () => {
    const keys = Object.keys(RawValueSchema.shape).join(" ").toLowerCase();
    expect(keys).not.toMatch(/patient|age|phone|address|labid|sex/);
  });
});
