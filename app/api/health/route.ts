import { connection } from "next/server";
import { isGeminiKeyConfigured } from "@/lib/env";

export async function GET() {
  await connection(); // read env per request, not frozen at build time
  return Response.json({ ok: true, geminiKeyConfigured: isGeminiKeyConfigured() });
}
