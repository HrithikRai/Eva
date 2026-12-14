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

it("a rate limit costs one request and keeps its status", async () => {
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({ message: "quota", url: "x", requestBodyValues: {}, statusCode: 429, isRetryable: true });
    },
  });
  h.model = model;
  await expect(extractValues(new Uint8Array([1]), "application/pdf")).rejects.toMatchObject({ status: 429 });
  expect(model.doGenerateCalls).toHaveLength(1);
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
