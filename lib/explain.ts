import type { Extraction } from "./extract";
import { findUnsafe } from "./safety";
import { SCAN_MAX, type ReportResponse, type Scan } from "./schema";

const safe = (t: string | null) => !!t && !findUnsafe(t);
const cap = (s: string) => s.slice(0, SCAN_MAX.text);
const capNull = (s: string | null) => s && cap(s);

// Image slot text is deliberately not filtered; the app writes every sentence around it.
function explainScan(reportDate: string | null, summary: string | null, scan: Scan): ReportResponse {
  const base = { type: capNull(scan.type), bodyPart: capNull(scan.bodyPart), urgent: scan.urgent };
  if (scan.source === "image") {
    const visible = scan.visible.slice(0, SCAN_MAX.visible).map(cap);
    const image = { source: scan.source, ...base, visible, hasAreaToAsk: scan.hasAreaToAsk, areaToAsk: capNull(scan.areaToAsk) };
    return { reportDate, summary: "", explained: true, values: [], scan: image };
  }
  const explained = safe(summary) && scan.findings.every((f) => safe(f.plain));
  const findings = scan.findings
    .slice(0, SCAN_MAX.findings)
    .map((f) => ({ quote: cap(f.quote), plain: explained ? cap(f.plain!) : null }));
  return {
    reportDate,
    summary: explained ? summary! : "",
    explained,
    values: [],
    scan: { source: scan.source, ...base, findings },
  };
}

// All or nothing: one missing or unsafe text drops every explanation but keeps the values.
export function explain({ reportDate, summary, values, scan }: Extraction): ReportResponse {
  if (scan) return explainScan(reportDate, summary, scan);
  const texts = [summary, ...values.flatMap((v) => [v.aboutTest, v.generalContext])];
  const explained = values.every((v) => v.urgent !== null) && texts.every(safe);
  return {
    reportDate,
    summary: explained ? summary! : "",
    explained,
    values: values.map((v) =>
      explained ? { ...v, urgent: v.urgent! } : { ...v, urgent: false, aboutTest: null, generalContext: null },
    ),
  };
}
