import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/model", () => ({ translateTexts: vi.fn() }));
import { translateTexts } from "@/lib/model";
import { COPY } from "@/lib/copy";
import { POST } from "./route";

const model = vi.mocked(translateTexts);
const SECRET = "SecretAnalyteXYZ";
const send = (b: unknown) =>
  POST(new Request("http://x/api/translate", { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b) }));
const body = { texts: [SECRET], lang: "hi" };

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "k");
  model.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/translate", () => {
  it.each<[string, unknown]>([
    ["bad JSON", "{"],
    ["no texts", { texts: [], lang: "hi" }],
    ["501 texts", { texts: Array(501).fill("a"), lang: "hi" }],
    ["over 2000", { texts: ["x".repeat(2001)], lang: "hi" }],
    ["unknown lang", { texts: ["a"], lang: "fr" }],
  ])("400 %s", async (_, b) => {
    expect((await send(b)).status).toBe(400);
    expect(model).not.toHaveBeenCalled();
  });

  it("500 without key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await send(body)).status).toBe(500);
  });

  it("returns the translation", async () => {
    model.mockResolvedValue(["एक"]);
    expect(await (await send(body)).json()).toEqual({ texts: ["एक"] });
  });

  it("429 keeps its status, 502 on invalid output, and nothing is logged", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((n) => vi.spyOn(console, n));
    model.mockRejectedValue(Object.assign(new Error(SECRET), { statusCode: 429 }));
    expect((await send(body)).status).toBe(429);
    model.mockReset();
    model.mockResolvedValue([]);
    expect((await send(body)).status).toBe(502);
    expect(JSON.stringify(spies.flatMap((s) => s.mock.calls))).not.toContain(SECRET);
  });

  it("a daily limit says so, in the request's language, and logs nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((n) => vi.spyOn(console, n));
    model.mockRejectedValue(Object.assign(new Error(SECRET), { statusCode: 429, responseBody: "PerDay" }));
    const res = await send(body);
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe(COPY.hi.errors.busyToday);
    expect(spies.flatMap((s) => s.mock.calls)).toEqual([]);
    spies.forEach((s) => s.mockRestore());
  });
});
