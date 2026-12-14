import { findUnsafe } from "./safety";
import type { Lang, ReportResponse } from "./schema";

// The one walk over model-written text, so collecting and replacing cannot get out of order.
function mapTexts(report: ReportResponse, fn: (text: string) => string): ReportResponse {
  if (!report.explained) return report;
  const opt = (t: string | null) => (t ? fn(t) : t);
  const summary = report.summary && fn(report.summary);
  const values = report.values.map((v) => ({ ...v, aboutTest: opt(v.aboutTest), generalContext: opt(v.generalContext) }));
  let { scan } = report;
  if (scan?.source === "report")
    scan = { ...scan, bodyPart: opt(scan.bodyPart), findings: scan.findings.map((f) => ({ ...f, plain: opt(f.plain) })) };
  else if (scan)
    scan = { ...scan, bodyPart: opt(scan.bodyPart), visible: scan.visible.map(fn), areaToAsk: opt(scan.areaToAsk) };
  return { ...report, summary, values, ...(scan && { scan }) };
}

export function collectTexts(report: ReportResponse): string[] {
  const texts: string[] = [];
  mapTexts(report, (t) => (texts.push(t), t));
  return texts;
}

export function withTexts(report: ReportResponse, texts: string[]): ReportResponse {
  let i = 0;
  return mapTexts(report, (t) => texts[i++] ?? t);
}

type Model = (texts: string[], lang: Lang) => Promise<string[] | undefined>;

// All or nothing, with one retry. Null when both answers are invalid; provider errors are thrown.
export async function translate(texts: string[], lang: Lang, model: Model): Promise<string[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await model(texts, lang);
    if (out?.length === texts.length && out.every((t) => t.trim() && !findUnsafe(t))) return out;
  }
  return null;
}
