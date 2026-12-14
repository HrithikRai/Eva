import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ model: undefined as unknown }));
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => () => h.model }));
vi.mock("@/lib/sources", () => ({ searchMedical: vi.fn() }));
import { searchMedical } from "@/lib/sources";
import { COPY } from "@/lib/copy";
import { chatPrompt } from "@/prompts/chat";
import { POST } from "./route";

const search = vi.mocked(searchMedical);
const SECRET = "SecretAnalyteXYZ";
const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } };
const finish = (unified: string) => ({ type: "finish", finishReason: { unified, raw: unified }, usage });
const text = (delta: string) => [
  { type: "text-start", id: "t" },
  { type: "text-delta", id: "t", delta },
  { type: "text-end", id: "t" },
  finish("stop"),
];
const toolCall = [
  { type: "tool-call", toolCallId: "c1", toolName: "searchMedical", input: '{"topic":"anaemia","research":"iron"}' },
  finish("tool-calls"),
];

// One array of stream parts per model request; an Error makes that request fail.
function model(...steps: (object[] | Error)[]) {
  let i = 0;
  const m = new MockLanguageModelV4({
    doStream: async () => {
      const step = steps[Math.min(i++, steps.length - 1)];
      if (step instanceof Error) throw step;
      return {
        stream: new ReadableStream({
          start(c) {
            for (const part of step) c.enqueue(part as never);
            c.close();
          },
        }),
      };
    },
  });
  h.model = m;
  return m;
}

const value = {
  name: SECRET, value: "9", numericValue: 9, unit: "g/dL", range: null, flag: "low", flagSource: "report",
};
const body = (content = "hi") => ({
  messages: [{ role: "user", content }],
  reports: [{ reportDate: "5 Mar 2026", values: [value] }],
});
const send = (b: unknown) =>
  POST(new Request("http://x/api/chat", { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b) }));
const rateLimit = () => Object.assign(new Error(SECRET), { statusCode: 429 });

const daily = () => Object.assign(new Error(SECRET), { statusCode: 429, responseBody: "PerDay" });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "k");
  search.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/chat", () => {
  const user = { role: "user", content: "hi" };
  it.each<[string, unknown]>([
    ["bad JSON", "{"],
    ["no messages", { messages: [], reports: [] }],
    ["21 messages", { messages: Array(21).fill(user), reports: [] }],
    ["last not from user", { messages: [user, { role: "assistant", content: "a" }], reports: [] }],
    ["blank", body("   ")],
    ["user over 2000", body("x".repeat(2001))],
    ["assistant over 8000", { messages: [{ role: "assistant", content: "x".repeat(8001) }, user], reports: [] }],
    ["system role", { messages: [{ role: "system", content: "x" }, user], reports: [] }],
    ["6 reports", { messages: [user], reports: Array(6).fill({ reportDate: null, values: [] }) }],
    ["201 values", { messages: [user], reports: [{ reportDate: null, values: Array(201).fill(value) }] }],
  ])("400 %s", async (_, b) => expect((await send(b)).status).toBe(400));

  it("500 without key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await send(body())).status).toBe(500);
  });

  it("429 keeps its status", async () => {
    model(rateLimit());
    const res = await send(body());
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/busy/);
  });

  it("a daily limit says so, in the request's language, and logs nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((n) => vi.spyOn(console, n));
    model(daily());
    const res = await send({ ...body(), lang: "hi" });
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe(COPY.hi.errors.busyToday);
    expect(spies.flatMap((s) => s.mock.calls)).toEqual([]);
  });

  it("adds the Hindi block and answers errors in Hindi for lang=hi", async () => {
    const m = model(text("ok"));
    await (await send({ ...body(), lang: "hi" })).text();
    await (await send(body())).text();
    expect(m.doStreamCalls.map((c) => JSON.stringify(c.prompt[0]).includes("Devanagari"))).toEqual([true, false]);
    model(rateLimit());
    expect((await (await send({ ...body(), lang: "hi" })).json()).error).toMatch(/[\u0900-\u097F]/);
  });

  it("502 on other failures and on an empty answer", async () => {
    model(new Error("boom"));
    expect((await send(body())).status).toBe(502);
    model([finish("stop")]);
    expect((await send(body())).status).toBe(502);
  });

  it("streams text with no sources block, offering the search tool once", async () => {
    const m = model(text("Your diagnosis? A 500 mg dose."));
    const res = await send(body());
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await res.text()).toBe("Your diagnosis? A 500 mg dose.");
    expect(m.doStreamCalls).toHaveLength(1);
    expect(m.doStreamCalls[0].tools?.map((t) => t.name)).toEqual(["searchMedical"]);
    expect(JSON.stringify(m.doStreamCalls[0].prompt)).toContain(SECRET);
    expect(search).not.toHaveBeenCalled();
  });

  it("accepts written and image scans and sends both to the model", async () => {
    const m = model(text("ok"));
    const base = { type: "X-ray", bodyPart: "chest", urgent: false };
    const res = await send({
      messages: [user],
      reports: [
        { reportDate: null, values: [], scan: { source: "report", ...base, findings: [{ quote: "QuoteABC", plain: null }] } },
        { reportDate: null, values: [], scan: { source: "image", ...base, visible: ["VisibleXYZ"], hasAreaToAsk: false, areaToAsk: null } },
      ],
    });
    expect(res.status).toBe(200);
    const prompt = JSON.stringify(m.doStreamCalls[0].prompt);
    expect(prompt).toContain("QuoteABC");
    expect(prompt).toContain("VisibleXYZ");
  });

  it("marks an image as unconfirmed in the prompt data", () => {
    const scan = { source: "image" as const, type: null, bodyPart: null, urgent: false, visible: [], hasAreaToAsk: false, areaToAsk: null };
    expect(chatPrompt([{ reportDate: null, values: [], scan }])).toContain('"kind":"unconfirmed AI observation');
  });

  it("appends the sources block after a search, with tools off in the second request", async () => {
    search.mockResolvedValue([{ title: "Anaemia", url: "https://medlineplus.gov/anemia.html", excerpt: "about" }]);
    const m = model(toolCall, text("See [1]."));
    const [answer, sources] = (await (await send(body())).text()).split("\u001e");
    expect(search).toHaveBeenCalledWith("anaemia", "iron");
    expect(answer).toBe("See [1].");
    expect(JSON.parse(sources)).toEqual([{ title: "Anaemia", url: "https://medlineplus.gov/anemia.html" }]);
    expect(m.doStreamCalls).toHaveLength(2);
    expect(m.doStreamCalls[1].toolChoice).toEqual({ type: "none" });
  });

  it("sends no sources block when the search finds nothing", async () => {
    search.mockResolvedValue([]);
    model(toolCall, text("No luck."));
    expect(await (await send(body())).text()).toBe("No luck.");
  });

  it.each(["length", "content-filter", "error"])("errors a reply cut off by %s", async (reason) => {
    model([...text("half a sent").slice(0, 3), finish(reason)]);
    await expect((await send(body())).text()).rejects.toThrow();
  });

  it("never makes a third request", async () => {
    search.mockResolvedValue([]);
    const m = model(toolCall, toolCall, text("x"));
    await send(body());
    expect(m.doStreamCalls).toHaveLength(2);
  });

  it("errors the stream on a mid-stream failure and logs nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((n) => vi.spyOn(console, n));
    model([{ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: "par" }, { type: "error", error: rateLimit() }]);
    const res = await send(body(SECRET));
    expect(res.status).toBe(200);
    await expect(res.text()).rejects.toThrow();
    model(rateLimit());
    await send(body(SECRET));
    expect(JSON.stringify(spies.flatMap((s) => s.mock.calls))).not.toContain(SECRET);
  });
});
