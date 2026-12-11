import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { EXTRACT_PROMPT } from "@/prompts/extract";
import { RawExtractionSchema } from "./schema";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

// The only module that talks to a provider. Returns undefined when output fails schema validation.
export async function extractReport(bytes: Uint8Array, mediaType: string): Promise<unknown> {
  const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
    const { output } = await generateText({
      model: google(process.env.GEMINI_MODEL || DEFAULT_MODEL),
      system: EXTRACT_PROMPT,
      output: Output.object({ schema: RawExtractionSchema }),
      messages: [{ role: "user", content: [{ type: "file", data: bytes, mediaType }] }],
    });
    return output;
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) return undefined;
    throw e;
  }
}
