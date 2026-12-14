import { deriveFlag } from "./flag";
import { extractReport as callModel } from "./model";
import { RawExtractionSchema, type ReportValue } from "./schema";

export class ExtractError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type Extraction = {
  reportDate: string | null;
  summary: string | null;
  values: (ReportValue & { urgent: boolean | null; aboutTest: string | null; generalContext: string | null })[];
};

type Model = (bytes: Uint8Array, mediaType: string) => Promise<unknown>;

function mapModelError(e: unknown): ExtractError {
  const status = (e as { statusCode?: number })?.statusCode;
  if (status === 429) return new ExtractError(429, "Eva is busy, try again in a minute.");
  if (status === 401 || status === 403 || status === 404 || /api key/i.test((e as Error)?.message ?? ""))
    return new ExtractError(500, "Eva isn't configured.");
  if (status === 400) return new ExtractError(422, "Couldn't read this file.");
  return new ExtractError(502, "Eva couldn't read this report. Please try again.");
}

export async function extractValues(
  bytes: Uint8Array,
  mediaType: string,
  model: Model = callModel,
): Promise<Extraction> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let out: unknown;
    try {
      out = await model(bytes, mediaType);
    } catch (e) {
      throw mapModelError(e);
    }
    const parsed = RawExtractionSchema.safeParse(out);
    if (!parsed.success) continue;
    const { isLabReport, reportDate, summary, values } = parsed.data;
    if (!isLabReport || values.length === 0) {
      throw new ExtractError(422, "This doesn't look like a lab report. Scan support is coming later.");
    }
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
  throw new ExtractError(502, "Eva couldn't read this report. Please try again.");
}
