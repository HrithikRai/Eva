import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/model", () => ({ extractReport: vi.fn() }));
import { extractReport } from "@/lib/model";
import { COPY } from "@/lib/copy";
import { POST } from "./route";

const model = vi.mocked(extractReport);
const SECRET = "SecretAnalyteXYZ";
const out = {
  kind: "lab",
  values: [{ name: SECRET, value: "5", numericValue: 5, unit: "mg", rangeText: "1-3", rangeLow: 1, rangeHigh: 3, printedFlag: null }],
};

const send = (file?: File, lang?: string) => {
  const fd = new FormData();
  if (lang) fd.set("lang", lang);
  if (file) fd.set("file", file);
  return POST(new Request("http://x/api/extract", { method: "POST", body: fd }));
};
const pdf = (n = 10) => new File([new Uint8Array(n)], "r.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "k");
  model.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/extract", () => {
  it("400 no file", async () => expect((await send()).status).toBe(400));
  it("415 wrong type", async () =>
    expect((await send(new File(["hi"], "a.txt", { type: "text/plain" }))).status).toBe(415));
  it("413 over 4 MB", async () => expect((await send(pdf(4 * 1024 * 1024 + 1))).status).toBe(413));
  it("500 without key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await send(pdf())).status).toBe(500);
  });
  it("429 on rate limit", async () => {
    model.mockRejectedValue(Object.assign(new Error("q"), { statusCode: 429 }));
    const r = await send(pdf());
    expect(r.status).toBe(429);
    expect((await r.json()).error).toMatch(/busy/);
  });

  it("passes lang to the model and answers errors in Hindi", async () => {
    model.mockRejectedValue(new Error("boom"));
    const r = await send(pdf(), "hi");
    expect((await r.json()).error).toMatch(/[\u0900-\u097F]/);
    expect(model.mock.calls[0][2]).toBe("hi");
    expect((await (await send(undefined, "hi")).json()).error).toMatch(/[\u0900-\u097F]/);
  });

  it("502 when the model fails", async () => {
    model.mockRejectedValue(new Error("boom"));
    expect((await send(pdf())).status).toBe(502);
  });

  it("200 explained shape from one model call", async () => {
    model.mockResolvedValue({
      ...out,
      reportDate: "5 Mar 2026",
      summary: "Hi",
      values: [{ ...out.values[0], urgent: true, aboutTest: "a", generalContext: "b" }],
    });
    const body = await (await send(pdf())).json();
    expect(body).toMatchObject({ summary: "Hi", explained: true, reportDate: "5 Mar 2026" });
    expect(body.values[0]).toMatchObject({ name: SECRET, urgent: true, aboutTest: "a", generalContext: "b" });
    expect(model).toHaveBeenCalledTimes(1);
  });

  it("422 when it is not a lab report", async () => {
    model.mockResolvedValue({ kind: "other", values: [] });
    expect((await send(pdf())).status).toBe(422);
  });

  it("image response has no summary, and nothing is logged", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));
    model.mockResolvedValue({
      kind: "scanImage",
      summary: SECRET,
      values: [],
      scan: { type: "X-ray", bodyPart: SECRET, urgent: false, findings: [], visible: [], hasAreaToAsk: false, areaToAsk: null },
    });
    const body = await (await send(pdf())).json();
    expect(body).toMatchObject({ summary: "", values: [], scan: { source: "image" } });
    expect(JSON.stringify(spies.flatMap((s) => s.mock.calls))).not.toContain(SECRET);
    spies.forEach((s) => s.mockRestore());
  });

  it("200 shape, and nothing is logged", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));
    model.mockResolvedValue(out);
    const r = await send(pdf());
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body).toMatchObject({ explained: false, summary: "" });
    expect(body.values[0]).toMatchObject({ name: SECRET, flag: "high", flagSource: "computed", urgent: false });
    model.mockRejectedValue(new Error(SECRET));
    await send(pdf());
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    expect(logged).not.toContain(SECRET);
    spies.forEach((s) => s.mockRestore());
  });

  it("a daily limit says so, in the request's language, and logs nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((n) => vi.spyOn(console, n));
    model.mockRejectedValue(Object.assign(new Error(SECRET), { statusCode: 429, responseBody: "PerDay" }));
    const res = await send(pdf(), "hi");
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe(COPY.hi.errors.busyToday);
    expect(spies.flatMap((s) => s.mock.calls)).toEqual([]);
    spies.forEach((s) => s.mockRestore());
  });
});
