import { APICallError } from "ai";
import { convertArrayToReadableStream, MockLanguageModelV4 } from "ai/test";
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ model: undefined as unknown, backup: undefined as unknown }));
vi.mock("@ai-sdk/google", () => ({
  createGoogleGenerativeAI: () => (id: string) => (id === "gemini-3.1-flash-lite" ? h.backup : h.model),
}));
import { extractValues } from "./extract";
import { extractReport, streamAnswer, translateTexts } from "./model";

const overloaded = async (): Promise<never> => {
  throw new APICallError({ message: "high demand", url: "x", requestBodyValues: {}, statusCode: 503, isRetryable: true });
};
const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const finishReason = { unified: "stop" as const, raw: "STOP" };

const apiError = (statusCode: number, responseBody?: string) =>
  new APICallError({ message: "quota", url: "x", requestBodyValues: {}, statusCode, responseBody, isRetryable: true });
const failing = (e: Error) => {
  const fail = async (): Promise<never> => {
    throw e;
  };
  return new MockLanguageModelV4({ doGenerate: fail, doStream: fail });
};
const daily = () => apiError(429, "GenerateRequestsPerDayPerProjectPerModel");
const minute = () => apiError(429, "GenerateRequestsPerMinutePerProjectPerModel");
const answer = (delta: string) => ({
  stream: convertArrayToReadableStream([
    { type: "text-start" as const, id: "1" },
    { type: "text-delta" as const, id: "1", delta },
    { type: "text-end" as const, id: "1" },
    { type: "finish" as const, finishReason, usage },
  ]),
});
const chat = async () => {
  let reply = "";
  for await (const part of streamAnswer([{ role: "user", content: "Hi" }], [])) reply += part;
  return reply;
};

it("both models rate limited: two requests, status 429", async () => {
  const model = failing(minute());
  const backup = failing(minute());
  h.model = model;
  h.backup = backup;
  await expect(extractValues(new Uint8Array([1]), "application/pdf")).rejects.toMatchObject({ status: 429 });
  expect(model.doGenerateCalls).toHaveLength(1);
  expect(backup.doGenerateCalls).toHaveLength(1);
});

it("a rate-limited model falls back to the backup for extraction and chat", async () => {
  h.model = failing(minute());
  h.backup = new MockLanguageModelV4({
    doGenerate: async () => ({ content: [{ type: "text", text: '{"texts":["b"]}' }], finishReason, usage, warnings: [] }),
    doStream: async () => answer("Hello."),
  });
  expect(await translateTexts(["a"], "hi")).toEqual(["b"]);
  expect(await chat()).toBe("Hello.");
});

it("chat falls back when the second step is rate limited", async () => {
  let step = 0;
  h.model = new MockLanguageModelV4({
    doStream: async () => {
      if (step++) throw minute();
      return {
        stream: convertArrayToReadableStream([
          { type: "tool-call" as const, toolCallId: "c", toolName: "searchMedical", input: "{}" },
          { type: "finish" as const, finishReason: { unified: "tool-calls" as const, raw: "STOP" }, usage },
        ]),
      };
    },
  });
  h.backup = new MockLanguageModelV4({ doStream: async () => answer("From the backup.") });
  expect(await chat()).toBe("From the backup.");
});

const d = daily(), m = minute(), down = apiError(503), gone = apiError(404);
it.each([
  ["daily, daily", d, daily(), "backup"],
  ["daily, per-minute", d, m, "backup"],
  ["daily, 503", d, down, "backup"],
  ["daily, 404", d, gone, "main"],
  ["per-minute, daily", m, d, "main"],
  ["per-minute, 404", m, gone, "main"],
  ["503, daily", down, d, "main"],
])("both fail (%s): reports the %s", async (_, main, second, which) => {
  h.model = failing(main);
  h.backup = failing(second);
  await expect(translateTexts(["a"], "hi")).rejects.toBe(which === "main" ? main : second);
});

it("a 400 does not call the backup", async () => {
  const backup = failing(minute());
  h.model = failing(apiError(400));
  h.backup = backup;
  await expect(translateTexts(["a"], "hi")).rejects.toMatchObject({ statusCode: 400 });
  expect(backup.doGenerateCalls).toHaveLength(0);
});

it("an overloaded model falls back to the backup when reading a report", async () => {
  h.model = new MockLanguageModelV4({ doGenerate: overloaded });
  const backup = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify({ kind: "other", reportDate: null, summary: null, values: [], scan: null }) }],
      finishReason,
      usage,
      warnings: [],
    }),
  });
  h.backup = backup;
  // 422 "not a lab report or a scan" means the backup's answer was read.
  await expect(extractValues(new Uint8Array([1]), "application/pdf")).rejects.toMatchObject({ status: 422 });
  expect(backup.doGenerateCalls).toHaveLength(1);
});

it("an overloaded model falls back to the backup in chat", async () => {
  h.model = new MockLanguageModelV4({ doStream: overloaded });
  h.backup = new MockLanguageModelV4({
    doStream: async () => ({
      stream: convertArrayToReadableStream([
        { type: "text-start" as const, id: "1" },
        { type: "text-delta" as const, id: "1", delta: "Hello." },
        { type: "text-end" as const, id: "1" },
        { type: "finish" as const, finishReason, usage },
      ]),
    }),
  });
  let reply = "";
  for await (const part of streamAnswer([{ role: "user", content: "Hi" }], [])) reply += part;
  expect(reply).toBe("Hello.");
});

it("adds the Hindi block to the system prompt only for hi", async () => {
  const model = new MockLanguageModelV4({
    doGenerate: async () => ({ content: [{ type: "text", text: '{"texts":["a"]}' }], finishReason, usage, warnings: [] }),
  });
  h.model = model;
  await extractReport(new Uint8Array([1]), "application/pdf", "hi");
  await extractReport(new Uint8Array([1]), "application/pdf");
  await translateTexts(["a"], "hi");
  await translateTexts(["a"], "en");
  const hindi = model.doGenerateCalls.map((c) => JSON.stringify(c.prompt[0]).includes("Devanagari"));
  expect(hindi).toEqual([true, false, true, false]);
});
