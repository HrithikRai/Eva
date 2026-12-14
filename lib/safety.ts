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
  // Hindi. \u093C is the nukta, optional. Narrower than the English list: the prompt is the main guard.
  /निदान/,
  /ख\u093C?ुराक/,
  /डोज/,
  /पीड\u093C?ित/,
  /\d\s*(मिलीग्राम|मि\.?\s?ग्रा)/,
  /(दवा|दवाई|गोली)[^।.?!]{0,20}(लें|लीजिए|लेनी|शुरू कर|बंद कर)/,
  /आपको[^।.?!]{0,30}(डायबिटीज|मधुमेह|एनीमिया|खून की कमी|कैंसर|बीमारी|रोग)[^।.?!]{0,15}है/,
];

// NFC splits nukta letters into letter + nukta, so the patterns see one form.
export const findUnsafe = (text: string) => {
  const t = text.normalize("NFC");
  return BANNED.find((r) => r.test(t))?.source ?? null;
};
