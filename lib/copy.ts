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

export const SCAN_LABEL = "AI observation, not a diagnosis. I can be wrong.";
export const SCAN_MUST_READ =
  "A doctor or radiologist must read this scan. I cannot tell whether anything is wrong, or that nothing is.";
export const SCAN_URGENT_REPORT =
  "Your written report mentions something that may need prompt attention. Please see a doctor promptly.";
export const SCAN_URGENT_IMAGE =
  "Something here may need prompt attention. I could be wrong, so please have a doctor look at this scan promptly.";
export const SCAN_FALLBACK_NOTE =
  "I couldn't write the explanations this time. The words from your report are below; you can try again.";

// The app writes every sentence about a scan image; the model only fills the slots.
export function scanLine(type: string | null, bodyPart: string | null): string {
  const what = type ? `${/^([aeiou]|x.?ray|mr)/i.test(type) ? "an" : "a"} ${type}` : "a medical scan";
  return `This appears to be ${what}${bodyPart ? ` of the ${bodyPart}` : ""}.`;
}

export function areaLine(location: string | null): string {
  const where = location?.replace(/\.+$/, "");
  return `One area may be worth asking your doctor about${where ? `: ${where}` : ""}.`;
}

export const CHAT_GREETING = "Hi, ask me about your results or any other health question.";
export const CHAT_STARTERS = [
  "Explain my results simply",
  "Which results need attention?",
  "What does a reference range mean?",
];
export const CHAT_PRIVACY =
  "Your messages, report values, scan report text and scan observations are sent to Google's Gemini. For medicine or diagnosis questions, medical terms are searched at the US National Library of Medicine. If you use voice, your browser's speech service (from Google, Apple or Microsoft, for example) may receive what you say and the replies read aloud.";
export const MIC_ERROR = "Voice input isn't working right now. You can type your question.";
const MIC_BLOCKED = "The microphone is blocked. Allow it in your browser, or type your question.";
export const MIC_ERRORS: Record<string, string> = {
  "not-allowed": MIC_BLOCKED,
  "service-not-allowed": MIC_BLOCKED,
  "no-speech": "I didn't hear anything. Tap the mic to try again.",
};
export const CHAT_ERROR = "Eva couldn't answer just now.";
export const REPORT_LIMIT_NOTE = "You've added 5 reports, the most for one visit. Start over to add new ones.";
export const START_OVER_CONFIRM = "Start over? This clears your reports and chat.";
