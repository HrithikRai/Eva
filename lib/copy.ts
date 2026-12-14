import type { ReportValue } from "./schema";

const value = (v: ReportValue) => (v.unit ? `${v.value} ${v.unit}` : v.value);

const enMicBlocked = "The microphone is blocked. Allow it in your browser, or type your question.";

const en = {
  DISCLAIMER: "Eva explains, your doctor decides. This is not medical advice.",
  URGENT_TEXT: "This value looks well outside the usual range. Please see a doctor promptly.",
  URGENT_SUMMARY_LINE:
    "Some values below need prompt attention. Please see a doctor promptly; they are marked at the top of their cards.",
  FALLBACK_NOTE: "I couldn't write the explanations this time. Your values are above; you can try again.",

  // App-written, from extracted data only. The model never writes this line.
  factsLine(v: ReportValue): string {
    const val = value(v);
    if (!v.range) return `Your result is ${val}. No range given in your report.`;
    if (v.flag === "unknown") return `Your result is ${val}; the range in your report is ${v.range.text}.`;
    const how =
      v.flagSource === "report"
        ? `your report marks it ${v.flag}`
        : `it is ${v.flag} compared with the range in your report`;
    return `Your result is ${val}; the range in your report is ${v.range.text}, and ${how}.`;
  },

  SCAN_LABEL: "AI observation, not a diagnosis. I can be wrong.",
  SCAN_MUST_READ:
    "A doctor or radiologist must read this scan. I cannot tell whether anything is wrong, or that nothing is.",
  SCAN_URGENT_REPORT:
    "Your written report mentions something that may need prompt attention. Please see a doctor promptly.",
  SCAN_URGENT_IMAGE:
    "Something here may need prompt attention. I could be wrong, so please have a doctor look at this scan promptly.",
  SCAN_FALLBACK_NOTE:
    "I couldn't write the explanations this time. The words from your report are below; you can try again.",

  // The app writes every sentence about a scan image; the model only fills the slots.
  scanLine(type: string | null, bodyPart: string | null): string {
    const what = type ? `${/^([aeiou]|x.?ray|mr)/i.test(type) ? "an" : "a"} ${type}` : "a medical scan";
    return `This appears to be ${what}${bodyPart ? ` of the ${bodyPart}` : ""}.`;
  },
  areaLine(location: string | null): string {
    const where = location?.replace(/\.+$/, "");
    return `One area may be worth asking your doctor about${where ? `: ${where}` : ""}.`;
  },
  visibleLine: (visible: string[]) => `It appears to show: ${visible.join(", ")}.`,

  // home
  hero: "Hi, I'm Eva. Show me your report or scan and I'll explain it in plain words.",
  stages: ["Reading your report or scan…", "Looking at the details…", "Writing it in plain words…"],
  choose: "Choose a report or scan",
  addAnother: "Add another report or scan",
  dropHint: "PDF or photo. Drop it here, or tap to use camera or gallery.",
  uploadNotice: "Your upload is sent to Google's Gemini to read it. Not medical advice.",
  sentNotice: "Your upload was sent to Google's Gemini to read it.",
  decides: "Eva explains, your doctor decides.",
  steps: ["Upload your report or scan", "Eva explains it", "Ask your doctor"],
  startOver: "Start over",
  tryAgain: "Try again",
  REPORT_LIMIT_NOTE: "You've added 5 reports, the most for one visit. Start over to add new ones.",
  START_OVER_CONFIRM: "Start over? This clears your reports and chat.",
  badFile: "Eva can read PDFs and photos of your report or scan. Please choose one of those.",
  pdfTooBig: "This PDF is over 4 MB. Please upload a smaller file or a photo.",
  somethingWrong: "Something went wrong.",
  uploadFailed: "Couldn't upload this file. Please try again.",
  translating: "Translating…",
  translateFailed: "Couldn't translate this report.",
  offline: "You seem to be offline. Check your internet and try again.",
  timedOut: "This took too long. Please try again.",
  crashTitle: "Something went wrong.",
  crashText: "Try again. If it keeps happening, start over.",
  notFound: "I couldn't find that page.",
  goHome: "Go to Eva",

  // report
  report: (n: number) => `Report ${n}`,
  range: (text: string) => `Range: ${text}`,
  noRange: "No range given in your report",
  flags: { high: "high", low: "low", normal: "normal" },
  groups: { attention: "Needs attention", good: "Looking good", norange: "No range to compare" },
  saysFacts: "What your report says",
  goodToKnow: "Good to know (general information)",
  found: "Here's what I found",
  reportSays: "Your report says",
  inPlainWords: "In plain words",

  // chat
  askEva: "Ask Eva",
  closeChat: "Close chat",
  listen: "Listen",
  stop: "Stop",
  thinking: "Thinking…",
  listening: "Listening…",
  placeholder: "Type a health question",
  yourQuestion: "Your question",
  speakQuestion: "Speak your question",
  stopListening: "Stop listening",
  send: "Send",
  noHindiVoice: "This device has no Hindi voice, so I can't read this aloud. The text is above.",
  CHAT_GREETING: "Hi, ask me about your results or any other health question.",
  CHAT_STARTERS: ["Explain my results simply", "Which results need attention?", "What does a reference range mean?"],
  CHAT_PRIVACY:
    "Your messages, report values, scan report text and scan observations are sent to Google's Gemini. For medicine or diagnosis questions, medical terms are searched at the US National Library of Medicine. If you use voice, your browser's speech service (from Google, Apple or Microsoft, for example) may receive what you say and the replies read aloud.",
  CHAT_ERROR: "Eva couldn't answer just now.",
  MIC_ERROR: "Voice input isn't working right now. You can type your question.",
  MIC_ERRORS: {
    "not-allowed": enMicBlocked,
    "service-not-allowed": enMicBlocked,
    "no-speech": "I didn't hear anything. Tap the mic to try again.",
  } as Record<string, string>,

  // API
  errors: {
    notConfigured: "Eva isn't configured.",
    badMessage: "Eva couldn't read that message.",
    chatFailed: "Eva couldn't answer just now. Please try again.",
    busy: "Eva is busy, try again in a minute.",
    busyToday: "Eva has reached today's free limit. Please try again later today or tomorrow.",
    noFile: "Please upload a file.",
    badType: "Please upload a PDF or a JPEG/PNG/WebP image.",
    tooLarge: "File is too large (max 4 MB).",
    readFailed: "Eva couldn't read this report. Please try again.",
    unreadable: "Couldn't read this file.",
    notReport: "This doesn't look like a lab report or a scan.",
    noResults: "I couldn't find any results in this report.",
    badTranslate: "Eva couldn't read that request.",
    translateFailed: "Eva couldn't translate this report. Please try again.",
  },
};

const hiFlags = { high: "ज़्यादा", low: "कम", normal: "सामान्य" };
const hiMicBlocked = "माइक्रोफ़ोन बंद है। अपने browser में इसकी अनुमति दें, या अपना सवाल लिखें।";

const hi: typeof en = {
  DISCLAIMER: "Eva समझाती है, फ़ैसला आपके डॉक्टर करते हैं। यह मेडिकल सलाह नहीं है।",
  URGENT_TEXT: "यह नतीजा सामान्य सीमा से काफ़ी बाहर लग रहा है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ।",
  URGENT_SUMMARY_LINE:
    "नीचे के कुछ नतीजों पर जल्द ध्यान देना ज़रूरी है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ; उनके कार्ड पर ऊपर निशान लगा है।",
  FALLBACK_NOTE: "इस बार मैं समझा नहीं पाई। आपके नतीजे ऊपर हैं; आप दोबारा कोशिश कर सकते हैं।",

  factsLine(v) {
    const val = value(v);
    if (!v.range) return `आपका नतीजा ${val} है। आपकी रिपोर्ट में कोई सीमा नहीं दी गई है।`;
    if (v.flag === "unknown") return `आपका नतीजा ${val} है; आपकी रिपोर्ट में सीमा ${v.range.text} है।`;
    const how =
      v.flagSource === "report"
        ? `आपकी रिपोर्ट इसे ${hiFlags[v.flag]} बताती है`
        : `रिपोर्ट की सीमा के हिसाब से यह ${hiFlags[v.flag]} है`;
    return `आपका नतीजा ${val} है; आपकी रिपोर्ट में सीमा ${v.range.text} है, और ${how}।`;
  },

  SCAN_LABEL: "यह AI का अनुमान है, निदान नहीं। मुझसे गलती हो सकती है।",
  SCAN_MUST_READ:
    "इस scan को डॉक्टर या रेडियोलॉजिस्ट का पढ़ना ज़रूरी है। मैं यह नहीं बता सकती कि कुछ गड़बड़ है या सब ठीक है।",
  SCAN_URGENT_REPORT:
    "आपकी लिखी हुई रिपोर्ट में ऐसी बात है जिस पर जल्द ध्यान देना पड़ सकता है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ।",
  SCAN_URGENT_IMAGE:
    "यहाँ कुछ ऐसा है जिस पर जल्द ध्यान देना पड़ सकता है। मैं गलत हो सकती हूँ, इसलिए कृपया जल्द से जल्द यह scan डॉक्टर को दिखाएँ।",
  SCAN_FALLBACK_NOTE: "इस बार मैं समझा नहीं पाई। आपकी रिपोर्ट के शब्द नीचे हैं; आप दोबारा कोशिश कर सकते हैं।",

  scanLine: (type, bodyPart) => `यह ${bodyPart ? `${bodyPart} का ` : ""}${type ?? "मेडिकल scan"} लगता है।`,
  areaLine(location) {
    const where = location?.replace(/[.।]+$/, "");
    return `एक हिस्से के बारे में डॉक्टर से पूछना अच्छा रहेगा${where ? `: ${where}` : ""}।`;
  },
  visibleLine: (visible) => `इसमें यह दिखाई देता लगता है: ${visible.join(", ")}।`,

  hero: "नमस्ते, मैं Eva हूँ। अपनी रिपोर्ट या scan दिखाइए, मैं आसान शब्दों में समझाऊँगी।",
  stages: ["आपकी रिपोर्ट या scan पढ़ रही हूँ…", "बारीकियाँ देख रही हूँ…", "आसान शब्दों में लिख रही हूँ…"],
  choose: "रिपोर्ट या scan चुनें",
  addAnother: "एक और रिपोर्ट या scan जोड़ें",
  dropHint: "PDF या फ़ोटो। यहाँ छोड़ें, या camera या gallery के लिए दबाएँ।",
  uploadNotice: "आपकी फ़ाइल पढ़ने के लिए Google के Gemini को भेजी जाती है। यह मेडिकल सलाह नहीं है।",
  sentNotice: "आपकी फ़ाइल पढ़ने के लिए Google के Gemini को भेजी गई थी।",
  decides: "Eva समझाती है, फ़ैसला आपके डॉक्टर करते हैं।",
  steps: ["अपनी रिपोर्ट या scan डालें", "Eva समझाएगी", "अपने डॉक्टर से पूछें"],
  startOver: "फिर से शुरू करें",
  tryAgain: "दोबारा कोशिश करें",
  REPORT_LIMIT_NOTE: "आप 5 रिपोर्ट जोड़ चुके हैं, एक बार में इतनी ही हो सकती हैं। नई जोड़ने के लिए फिर से शुरू करें।",
  START_OVER_CONFIRM: "फिर से शुरू करें? इससे आपकी रिपोर्ट और बातचीत मिट जाएँगी।",
  badFile: "Eva आपकी रिपोर्ट या scan की PDF और फ़ोटो पढ़ सकती है। कृपया इनमें से कोई चुनें।",
  pdfTooBig: "यह PDF 4 MB से बड़ी है। कृपया छोटी फ़ाइल या फ़ोटो डालें।",
  somethingWrong: "कुछ गड़बड़ हो गई।",
  uploadFailed: "यह फ़ाइल भेजी नहीं जा सकी। कृपया दोबारा कोशिश करें।",
  translating: "अनुवाद हो रहा है…",
  translateFailed: "अनुवाद नहीं हो पाया।",
  offline: "लगता है आप offline हैं। अपना internet जाँचें और दोबारा कोशिश करें।",
  timedOut: "इसमें बहुत समय लग गया। कृपया दोबारा कोशिश करें।",
  crashTitle: "कुछ गड़बड़ हो गई।",
  crashText: "दोबारा कोशिश करें। अगर ऐसा बार-बार हो, तो फिर से शुरू करें।",
  notFound: "मुझे वह पेज नहीं मिला।",
  goHome: "Eva पर जाएँ",

  report: (n) => `रिपोर्ट ${n}`,
  range: (text) => `सीमा: ${text}`,
  noRange: "आपकी रिपोर्ट में कोई सीमा नहीं दी गई है",
  flags: hiFlags,
  groups: { attention: "ध्यान देने की ज़रूरत", good: "अच्छे नतीजे", norange: "तुलना के लिए सीमा नहीं" },
  saysFacts: "आपकी रिपोर्ट क्या कहती है",
  goodToKnow: "जानने लायक (सामान्य जानकारी)",
  found: "मुझे यह मिला",
  reportSays: "आपकी रिपोर्ट में लिखा है",
  inPlainWords: "आसान शब्दों में",

  askEva: "Eva से पूछें",
  closeChat: "बातचीत बंद करें",
  listen: "सुनें",
  stop: "रोकें",
  thinking: "सोच रही हूँ…",
  listening: "सुन रही हूँ…",
  placeholder: "सेहत से जुड़ा सवाल लिखें",
  yourQuestion: "आपका सवाल",
  speakQuestion: "अपना सवाल बोलें",
  stopListening: "सुनना बंद करें",
  send: "भेजें",
  noHindiVoice: "इस फ़ोन या कंप्यूटर में हिंदी आवाज़ नहीं है, इसलिए मैं इसे पढ़कर नहीं सुना सकती। जवाब ऊपर लिखा है।",
  CHAT_GREETING: "नमस्ते, अपने नतीजों के बारे में या सेहत से जुड़ा कोई भी सवाल पूछें।",
  CHAT_STARTERS: ["मेरे नतीजे आसान भाषा में समझाइए", "किन नतीजों पर ध्यान देना ज़रूरी है?", "reference range का क्या मतलब होता है?"],
  CHAT_PRIVACY:
    "आपके संदेश, रिपोर्ट के नतीजे, scan रिपोर्ट के शब्द और scan के अनुमान Google के Gemini को भेजे जाते हैं। दवा या बीमारी के सवालों पर, मेडिकल शब्द US National Library of Medicine में खोजे जाते हैं। आवाज़ इस्तेमाल करने पर, आपके browser की speech सेवा (जैसे Google, Apple या Microsoft की) को आपकी बोली बातें और पढ़कर सुनाए गए जवाब मिल सकते हैं।",
  CHAT_ERROR: "Eva अभी जवाब नहीं दे पाई।",
  MIC_ERROR: "आवाज़ से लिखना अभी काम नहीं कर रहा। आप अपना सवाल लिख सकते हैं।",
  MIC_ERRORS: {
    "not-allowed": hiMicBlocked,
    "service-not-allowed": hiMicBlocked,
    "no-speech": "मुझे कुछ सुनाई नहीं दिया। दोबारा बोलने के लिए mic दबाएँ।",
  },

  errors: {
    notConfigured: "Eva अभी तैयार नहीं है।",
    badMessage: "Eva यह संदेश पढ़ नहीं पाई।",
    chatFailed: "Eva अभी जवाब नहीं दे पाई। कृपया दोबारा कोशिश करें।",
    busy: "Eva अभी व्यस्त है, एक मिनट बाद कोशिश करें।",
    busyToday: "Eva की आज की मुफ़्त सीमा पूरी हो गई है। कृपया आज बाद में या कल कोशिश करें।",
    noFile: "कृपया कोई फ़ाइल डालें।",
    badType: "कृपया PDF या JPEG/PNG/WebP फ़ोटो डालें।",
    tooLarge: "फ़ाइल बहुत बड़ी है (अधिकतम 4 MB)।",
    readFailed: "Eva यह रिपोर्ट पढ़ नहीं पाई। कृपया दोबारा कोशिश करें।",
    unreadable: "यह फ़ाइल पढ़ी नहीं जा सकी।",
    notReport: "यह lab रिपोर्ट या scan नहीं लगता।",
    noResults: "इस रिपोर्ट में मुझे कोई नतीजा नहीं मिला।",
    badTranslate: "Eva यह अनुरोध पढ़ नहीं पाई।",
    translateFailed: "Eva इस रिपोर्ट का अनुवाद नहीं कर पाई। कृपया दोबारा कोशिश करें।",
  },
};

export const COPY = { en, hi };
