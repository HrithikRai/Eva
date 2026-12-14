import { COPY } from "@/lib/copy";
import { isGeminiKeyConfigured } from "@/lib/env";
import { limitKey } from "@/lib/limit";
import { streamAnswer } from "@/lib/model";
import { ChatRequestSchema, LangSchema } from "@/lib/schema";

export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });

// No logging here on purpose: messages, values and error objects must never reach logs.
export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const { errors } = COPY[LangSchema.catch("en").parse(json?.lang)];
  if (!isGeminiKeyConfigured()) return fail(500, errors.notConfigured);

  const body = ChatRequestSchema.safeParse(json);
  if (!body.success) return fail(400, errors.badMessage);

  const answer = streamAnswer(body.data.messages, body.data.reports, request.signal, body.data.lang);
  let first: IteratorResult<string>;
  try {
    // Waiting for the first text keeps a provider failure's HTTP status.
    first = await answer.next();
  } catch (e) {
    const limit = limitKey(e);
    return limit ? fail(429, errors[limit]) : fail(502, errors.chatFailed);
  }
  if (first.done) return fail(502, errors.chatFailed);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(encoder.encode(first.value)),
    async pull(c) {
      try {
        const next = await answer.next();
        if (next.done) c.close();
        else c.enqueue(encoder.encode(next.value));
      } catch {
        c.error(new Error("stream failed")); // a fresh error: the provider's holds the request body
      }
    },
    async cancel() {
      await answer.return(undefined);
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
