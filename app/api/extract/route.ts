import { isGeminiKeyConfigured } from "@/lib/env";
import { explainValues } from "@/lib/explain";
import { ExtractError, extractValues } from "@/lib/extract";

export const maxDuration = 60;

const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

const fail = (status: number, error: string) => Response.json({ error }, { status });

// No logging here on purpose: report content must never reach logs.
export async function POST(request: Request) {
  if (!isGeminiKeyConfigured()) return fail(500, "Eva isn't configured.");

  let file: unknown;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return fail(400, "Please upload a file.");
  }
  if (!(file instanceof File) || file.size === 0) return fail(400, "Please upload a file.");
  if (!TYPES.includes(file.type)) return fail(415, "Please upload a PDF or a JPEG/PNG/WebP image.");
  if (file.size > MAX_BYTES) return fail(413, "File is too large (max 4 MB).");

  try {
    const values = await extractValues(new Uint8Array(await file.arrayBuffer()), file.type);
    return Response.json(await explainValues(values));
  } catch (e) {
    if (e instanceof ExtractError) return fail(e.status, e.message);
    return fail(502, "Eva couldn't read this report. Please try again.");
  }
}
