export function isGeminiKeyConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (env.GEMINI_API_KEY ?? "").trim().length > 0;
}
