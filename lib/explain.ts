import type { Extraction } from "./extract";
import { findUnsafe } from "./safety";
import type { ReportResponse } from "./schema";

// All or nothing: one missing or unsafe text drops every explanation but keeps the values.
export function explain({ reportDate, summary, values }: Extraction): ReportResponse {
  const texts = [summary, ...values.flatMap((v) => [v.aboutTest, v.generalContext])];
  const explained = values.every((v) => v.urgent !== null) && texts.every((t) => !!t && !findUnsafe(t));
  return {
    reportDate,
    summary: explained ? summary! : "",
    explained,
    values: values.map((v) =>
      explained ? { ...v, urgent: v.urgent! } : { ...v, urgent: false, aboutTest: null, generalContext: null },
    ),
  };
}
