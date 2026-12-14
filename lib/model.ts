import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, isStepCount, NoObjectGeneratedError, Output, streamText, tool, wrapLanguageModel } from "ai";
import { z } from "zod";
import { chatPrompt } from "@/prompts/chat";
import { EXTRACT_PROMPT } from "@/prompts/extract";
import { HINDI_SAFETY, HINDI_STYLE } from "@/prompts/hindi";
import { translatePrompt } from "@/prompts/translate";
import { limitKey } from "./limit";
import { RawExtractionSchema, type ChatRequest, type Lang, type Source } from "./schema";
import { searchMedical } from "./sources";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const BACKUP_MODEL = "gemini-3.1-flash-lite";

// An overloaded (503) or rate-limited (429) model: another one usually still works.
function geminiModel() {
  const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
  const backup = google(BACKUP_MODEL);
  const status = (e: unknown) => (e as { statusCode?: number })?.statusCode;
  const orBackup = async <T>(e: unknown, retry: () => PromiseLike<T>) => {
    if (status(e) !== 503 && !limitKey(e)) throw e;
    try {
      return await retry();
    } catch (e2) {
      // "Come back later" only when both are out; a backup that recovers sooner speaks for itself.
      throw limitKey(e) === "busyToday" && (limitKey(e2) || status(e2) === 503) ? e2 : e;
    }
  };
  return wrapLanguageModel({
    model: google(process.env.GEMINI_MODEL || DEFAULT_MODEL),
    middleware: {
      specificationVersion: "v4",
      wrapGenerate: async ({ doGenerate, params }) => {
        try {
          return await doGenerate();
        } catch (e) {
          return orBackup(e, () => backup.doGenerate(params));
        }
      },
      wrapStream: async ({ doStream, params }) => {
        try {
          return await doStream();
        } catch (e) {
          return orBackup(e, () => backup.doStream(params));
        }
      },
    },
  });
}

const HINDI_EXTRACT = `Write summary, aboutTest, generalContext, plain, scan.bodyPart, scan.visible and scan.areaToAsk in Hindi. Keep test names, values, units, ranges, quotes, scan.type and reportDate exactly as the rules above say. In image fields never write a disease name or a verdict such as सामान्य.
${HINDI_STYLE}
${HINDI_SAFETY}`;

// The only module that talks to the model provider. Returns undefined when output fails schema validation.
export async function extractReport(bytes: Uint8Array, mediaType: string, lang?: Lang): Promise<unknown> {
  try {
    const { output } = await generateText({
      model: geminiModel(),
      system: lang === "hi" ? `${EXTRACT_PROMPT}\n\n${HINDI_EXTRACT}` : EXTRACT_PROMPT,
      output: Output.object({ schema: RawExtractionSchema }),
      maxRetries: 0, // no same-model retries (503 goes to the backup); a retried 429 would also lose its status
      messages: [{ role: "user", content: [{ type: "file", data: bytes, mediaType }] }],
    });
    return output;
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) return undefined;
    throw e;
  }
}

export async function translateTexts(texts: string[], lang: Lang): Promise<string[] | undefined> {
  try {
    const { output } = await generateText({
      model: geminiModel(),
      system: translatePrompt(lang),
      output: Output.object({ schema: z.object({ texts: z.array(z.string()) }) }),
      maxRetries: 0,
      prompt: JSON.stringify(texts),
    });
    return output.texts;
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) return undefined;
    throw e;
  }
}

// Yields the reply as it arrives, then "\u001e" + sources JSON if a search found any. Throws on any failure.
export async function* streamAnswer(
  messages: ChatRequest["messages"],
  reports: ChatRequest["reports"],
  abortSignal?: AbortSignal,
  lang?: Lang,
): AsyncGenerator<string> {
  const sources: Source[] = [];
  const { stream } = streamText({
    model: geminiModel(),
    instructions: chatPrompt(reports, lang),
    messages,
    tools: {
      searchMedical: tool({
        description:
          "Search MedlinePlus and PubMed. Only for explicit questions about a medicine, a dose or a diagnosis. Medical terms only, never personal details.",
        inputSchema: z.object({
          topic: z.string().describe("Short health topic, e.g. 'iron deficiency anemia'"),
          research: z.string().describe("PubMed search terms, e.g. 'oral iron dose adults'"),
        }),
        execute: async ({ topic, research }) => {
          const found = await searchMedical(topic, research);
          const start = sources.length;
          sources.push(...found.map(({ title, url }) => ({ title, url })));
          return {
            howToCite: "Put the result's number, like [1], right after each sentence it supports.",
            results: found.map(({ title, excerpt }, i) => ({ n: start + i + 1, title, excerpt })),
          };
        },
      }),
    },
    stopWhen: isStepCount(2),
    prepareStep: ({ stepNumber }) => (stepNumber > 0 ? { toolChoice: "none" as const } : undefined),
    maxRetries: 0,
    abortSignal,
    onError: () => {}, // the SDK's default logs the error, which holds the request
  });
  let wrote = false;
  let gap = "";
  for await (const part of stream) {
    if (part.type === "error") throw part.error;
    if (part.type === "abort") throw new Error("aborted");
    if (part.type === "finish-step") {
      // Anything else (length, filter, error) means the reply stopped part way.
      if (part.finishReason !== "stop" && part.finishReason !== "tool-calls") throw new Error("cut off");
      if (wrote) gap = "\n\n";
    }
    if (part.type === "text-delta" && part.text) {
      yield gap + part.text;
      wrote = true;
      gap = "";
    }
  }
  if (wrote && sources.length) yield `\u001e${JSON.stringify(sources)}`;
}
