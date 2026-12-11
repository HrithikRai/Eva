import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/model", () => ({ extractReport: vi.fn(), explainValues: vi.fn() }));
import { explainValues, extractReport } from "@/lib/model";
import { POST } from "./route";

const model = vi.mocked(extractReport);
const explain = vi.mocked(explainValues);
const SECRET = "SecretAnalyteXYZ";
const out = {
  isLabReport: true,
  values: [{ name: SECRET, value: "5", numericValue: 5, unit: "mg", rangeText: "1-3", rangeLow: 1, rangeHigh: 3, printedFlag: null }],
};

const send = (file?: File) => {
  const fd = new FormData();
  if (file) fd.set("file", file);
  return POST(new Request("http://x/api/extract", { method: "POST", body: fd }));
};
const pdf = (n = 10) => new File([new Uint8Array(n)], "r.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "k");
  model.mockReset();
  explain.mockReset();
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

  it("502 when the model fails", async () => {
    model.mockRejectedValue(new Error("boom"));
    expect((await send(pdf())).status).toBe(502);
  });

  it("200 explained shape", async () => {
    model.mockResolvedValue(out);
    explain.mockResolvedValue({ summary: "Hi", items: [{ urgent: true, aboutTest: "a", generalContext: "b" }] });
    const body = await (await send(pdf())).json();
    expect(body).toMatchObject({ summary: "Hi", explained: true });
    expect(body.values[0]).toMatchObject({ name: SECRET, urgent: true, aboutTest: "a", generalContext: "b" });
  });

  it("explain not called when extraction fails", async () => {
    model.mockResolvedValue({ isLabReport: false, values: [] });
    expect((await send(pdf())).status).toBe(422);
    expect(explain).not.toHaveBeenCalled();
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
});
