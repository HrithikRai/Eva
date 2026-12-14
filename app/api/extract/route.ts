import { COPY } from "@/lib/copy";
import { isGeminiKeyConfigured } from "@/lib/env";
import { explain } from "@/lib/explain";
import { ExtractError, extractValues } from "@/lib/extract";
import { LangSchema } from "@/lib/schema";

export const maxDuration = 60;

const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

const fail = (status: number, error: string) => Response.json({ error }, { status });

// No logging here on purpose: report content must never reach logs.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const lang = LangSchema.catch("en").parse(form?.get("lang"));
  const { errors } = COPY[lang];
  if (!isGeminiKeyConfigured()) return fail(500, errors.notConfigured);

  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(400, errors.noFile);
  if (!TYPES.includes(file.type)) return fail(415, errors.badType);
  if (file.size > MAX_BYTES) return fail(413, errors.tooLarge);

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return Response.json(explain(await extractValues(bytes, file.type, undefined, lang)));
  } catch (e) {
    if (e instanceof ExtractError) return fail(e.status, errors[e.key]);
    return fail(502, errors.readFailed);
  }
}
