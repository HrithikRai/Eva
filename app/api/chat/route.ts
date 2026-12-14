import { isGeminiKeyConfigured } from "@/lib/env";
import { streamAnswer } from "@/lib/model";
import { ChatRequestSchema } from "@/lib/schema";

export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });
const FAILED = "Eva couldn't answer just now. Please try again.";

// No logging here on purpose: messages, values and error objects must never reach logs.
export async function POST(request: Request) {
  if (!isGeminiKeyConfigured()) return fail(500, "Eva isn't configured.");

  const body = ChatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "Eva couldn't read that message.");

  const answer = streamAnswer(body.data.messages, body.data.reports, request.signal);
  let first: IteratorResult<string>;
  try {
    // Waiting for the first text keeps a provider failure's HTTP status.
    first = await answer.next();
  } catch (e) {
    if ((e as { statusCode?: number })?.statusCode === 429) return fail(429, "Eva is busy, try again in a minute.");
    return fail(502, FAILED);
  }
  if (first.done) return fail(502, FAILED);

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
