import type { ExplainedValue, ReportResponse } from "./schema";

export type Mood = "idle" | "reading" | "happy" | "concerned";
export type Group = { key: "attention" | "good" | "norange"; title: string; items: { v: ExplainedValue; index: number }[] };

const TITLES = { attention: "Needs attention", good: "Looking good", norange: "No range to compare" } as const;

// Groups keep input order; urgent items go first inside "attention". Empty groups are dropped.
export function groupValues(values: ExplainedValue[]): Group[] {
  const buckets: Record<Group["key"], Group["items"]> = { attention: [], good: [], norange: [] };
  values.forEach((v, index) => {
    const key = v.urgent || v.flag === "high" || v.flag === "low" ? "attention" : v.flag === "normal" ? "good" : "norange";
    buckets[key].push({ v, index });
  });
  buckets.attention.sort((a, b) => Number(b.v.urgent) - Number(a.v.urgent)); // stable sort
  return (Object.keys(buckets) as Group["key"][])
    .filter((key) => buckets[key].length)
    .map((key) => ({ key, title: TITLES[key], items: buckets[key] }));
}

// Marker position 0..1 on the track (normal band is the middle 50%), or null when no bar can be drawn.
export function rangePosition(v: Pick<ExplainedValue, "numericValue" | "range">): number | null {
  const r = v.range;
  if (v.numericValue == null || !r || r.low == null || r.high == null) return null;
  const { low, high } = r;
  const span = high - low;
  if (span <= 0) return v.numericValue === low ? 0.5 : v.numericValue < low ? 0 : 1;
  const t = 0.25 + ((v.numericValue - low) / span) * 0.5;
  return Math.min(1, Math.max(0, t));
}

export type UiState = "loading" | "error" | { report: ReportResponse } | null;

export function moodFor(state: UiState): Mood {
  if (state === "loading") return "reading";
  if (state === "error") return "concerned";
  if (!state) return "idle";
  const { report } = state;
  // A scan is never "happy": that would read as "normal".
  if (report.scan) return report.scan.urgent || !report.explained ? "concerned" : "idle";
  return !report.explained || report.values.some((v) => v.urgent) ? "concerned" : "happy";
}
