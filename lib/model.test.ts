import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ model: undefined as unknown }));
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => () => h.model }));
import { extractValues } from "./extract";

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
