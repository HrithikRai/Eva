export const TIMEOUT_MS = 65_000;

// Duck-typed so plain objects work. "PerDay" is Google's quota id for the daily limit.
export function limitKey(e: unknown): "busy" | "busyToday" | null {
  const { statusCode, responseBody } = (e ?? {}) as { statusCode?: number; responseBody?: string };
  if (statusCode !== 429) return null;
  return /PerDay/i.test(responseBody ?? "") ? "busyToday" : "busy";
}

// The message for a failed request; null means it was cancelled on purpose, so stay quiet.
export function netError(signal: AbortSignal, t: { timedOut: string; offline: string }, fallback: string) {
  if (signal.reason === "timeout") return t.timedOut;
  if (signal.aborted) return null;
  return navigator.onLine ? fallback : t.offline;
}
