import { COPY } from "./copy";
import { deriveFlag } from "./flag";
import { limitKey } from "./limit";
import { extractReport as callModel } from "./model";
import { RawExtractionSchema, type Lang, type ReportValue, type Scan } from "./schema";

export class ExtractError extends Error {
  constructor(
    public status: number,
    public key: keyof typeof COPY.en.errors,
  ) {
    super(COPY.en.errors[key]);
  }
}

export type Extraction = {
  reportDate: string | null;
  summary: string | null;
  values: (ReportValue & { urgent: boolean | null; aboutTest: string | null; generalContext: string | null })[];
  scan?: Scan;
};

const clean = (s: string | null) => s?.trim() || null;

type Model = (bytes: Uint8Array, mediaType: string, lang?: Lang) => Promise<unknown>;

function mapModelError(e: unknown): ExtractError {
  const status = (e as { statusCode?: number })?.statusCode;
  const limit = limitKey(e);
  if (limit) return new ExtractError(429, limit);
  if (status === 401 || status === 403 || status === 404 || /api key/i.test((e as Error)?.message ?? ""))
    return new ExtractError(500, "notConfigured");
  if (status === 400) return new ExtractError(422, "unreadable");
  return new ExtractError(502, "readFailed");
}

export async function extractValues(
  bytes: Uint8Array,
  mediaType: string,
  model: Model = callModel,
  lang?: Lang,
): Promise<Extraction> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let out: unknown;
    try {
      out = await model(bytes, mediaType, lang);
    } catch (e) {
      throw mapModelError(e);
    }
    const parsed = RawExtractionSchema.safeParse(out);
    if (!parsed.success) continue;
    const { kind, reportDate, summary, values, scan } = parsed.data;
    if (kind === "other") throw new ExtractError(422, "notReport");
    if (kind !== "lab") {
      if (!scan) continue;
      const base = { type: clean(scan.type), bodyPart: clean(scan.bodyPart), urgent: scan.urgent };
      if (kind === "scanImage") {
        const visible = scan.visible.map((s) => s.trim()).filter(Boolean);
        const image = { visible, hasAreaToAsk: scan.hasAreaToAsk, areaToAsk: clean(scan.areaToAsk) };
        return { reportDate, summary: null, values: [], scan: { source: "image", ...base, ...image } };
      }
      const findings = scan.findings
        .map((f) => ({ quote: f.quote.trim(), plain: clean(f.plain) }))
        .filter((f) => f.quote);
      if (findings.length === 0) throw new ExtractError(422, "noResults");
      return { reportDate, summary, values: [], scan: { source: "report", ...base, findings } };
    }
    if (values.length === 0) throw new ExtractError(422, "noResults");
    return {
      reportDate,
      summary,
      values: values.map((r) => ({
        name: r.name,
        value: r.value,
        numericValue: r.numericValue,
        unit: r.unit,
        range: r.rangeText ? { text: r.rangeText, low: r.rangeLow, high: r.rangeHigh } : null,
        ...deriveFlag(r),
        urgent: r.urgent,
        aboutTest: r.aboutTest,
        generalContext: r.generalContext,
      })),
    };
  }
  throw new ExtractError(502, "readFailed");
}
