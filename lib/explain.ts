import { explainValues as callModel } from "./model";
import { findUnsafe } from "./safety";
import { RawExplanationSchema, type ReportResponse, type ReportValue } from "./schema";

type Model = (values: ReportValue[]) => Promise<unknown>;

// Never throws: an explanation failure must not lose the extracted values.
export async function explainValues(
  values: ReportValue[],
  model: Model = callModel,
): Promise<ReportResponse> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let out: unknown;
    try {
      out = await model(values);
    } catch {
      break;
    }
    const parsed = RawExplanationSchema.safeParse(out);
    if (!parsed.success || parsed.data.items.length !== values.length) continue;
    const { summary, items } = parsed.data;
    const texts = [summary, ...items.flatMap((i) => [i.aboutTest, i.generalContext])];
    if (texts.some(findUnsafe)) continue;
    return {
      summary,
      explained: true,
      values: values.map((v, i) => ({ ...v, ...items[i] })),
    };
  }
  return {
    summary: "",
    explained: false,
    values: values.map((v) => ({ ...v, urgent: false, aboutTest: null, generalContext: null })),
  };
}
