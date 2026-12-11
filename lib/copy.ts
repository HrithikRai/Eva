import type { ReportValue } from "./schema";

export const DISCLAIMER = "Eva explains, your doctor decides. This is not medical advice.";
export const URGENT_TEXT =
  "This value looks well outside the usual range. Please see a doctor promptly.";
export const URGENT_SUMMARY_LINE =
  "Some values below need prompt attention. Please see a doctor promptly; they are marked at the top of their cards.";
export const FALLBACK_NOTE =
  "I couldn't write the explanations this time. Your values are above; you can try again.";

// App-written, from extracted data only. The model never writes this line.
export function factsLine(v: ReportValue): string {
  const val = v.unit ? `${v.value} ${v.unit}` : v.value;
  if (!v.range) return `Your result is ${val}. No range given in your report.`;
  if (v.flag === "unknown") return `Your result is ${val}; the range in your report is ${v.range.text}.`;
  const how =
    v.flagSource === "report"
      ? `your report marks it ${v.flag}`
      : `it is ${v.flag} compared with the range in your report`;
  return `Your result is ${val}; the range in your report is ${v.range.text}, and ${how}.`;
}
