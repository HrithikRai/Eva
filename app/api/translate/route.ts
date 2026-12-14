import { COPY } from "@/lib/copy";
import { isGeminiKeyConfigured } from "@/lib/env";
import { limitKey } from "@/lib/limit";
import { translateTexts } from "@/lib/model";
import { LangSchema, TranslateRequestSchema } from "@/lib/schema";
import { translate } from "@/lib/translate";

export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });

// No logging here on purpose: report text and error objects must never reach logs.
export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const { errors } = COPY[LangSchema.catch("en").parse(json?.lang)];
  if (!isGeminiKeyConfigured()) return fail(500, errors.notConfigured);

  const body = TranslateRequestSchema.safeParse(json);
  if (!body.success) return fail(400, errors.badTranslate);

  try {
    const texts = await translate(body.data.texts, body.data.lang, translateTexts);
    return texts ? Response.json({ texts }) : fail(502, errors.translateFailed);
  } catch (e) {
    const limit = limitKey(e);
    return limit ? fail(429, errors[limit]) : fail(502, errors.translateFailed);
  }
}
