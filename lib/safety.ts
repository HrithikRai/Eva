// Diagnosis / dosing language the model must never produce. One array so it is testable.
export const BANNED: RegExp[] = [
  /\byou have\b/i,
  /\byou are suffering\b/i,
  /\bdiagnos(is|ed|e)\b/i,
  /\byou should take\b/i,
  /\bdos(e|es|age)\b/i,
  /\d\s*mg\b(?!\s*\/\s*(d?l|g|mmol)\b)/i, // lab units like mg/dL are not doses
  /\bstop taking\b/i,
  /\bstart taking\b/i,
];

export const findUnsafe = (text: string) => BANNED.find((r) => r.test(text))?.source ?? null;
