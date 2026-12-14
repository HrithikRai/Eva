# 08-hindi-support: requirements

Decisions: all of Eva is available in Hindi; existing reports are translated on switch; Hindi is simple everyday Hindi in Devanagari.

## Choosing the language
1. A two-button switch, `English` | `हिंदी`, is always visible on the main page, with `aria-pressed` on the selected one. Default is English.
2. The choice is kept in `sessionStorage` with the session, survives reload and "Start over", and sets `<html lang>`.
3. A session saved before this feature loads unchanged, in English.

## App-written text
4. In Hindi, every user-visible string written by the app is Hindi: hero, upload box, steps, notices, loading stages, report headings, group titles, flag chips, cards, facts line, scan lines, disclaimer, warnings, chat (title, greeting, starters, placeholder, buttons, privacy note, mic messages), confirm dialog, client errors and API errors. Exceptions: the names "Eva" and "Gemini", and page metadata.
5. English wording is byte-for-byte what it is today.
6. The safety strings are exactly:

| English constant | Hindi |
|---|---|
| DISCLAIMER | Eva समझाती है, फ़ैसला आपके डॉक्टर करते हैं। यह मेडिकल सलाह नहीं है। |
| URGENT_TEXT | यह नतीजा सामान्य सीमा से काफ़ी बाहर लग रहा है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ। |
| URGENT_SUMMARY_LINE | नीचे के कुछ नतीजों पर जल्द ध्यान देना ज़रूरी है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ; उनके कार्ड पर ऊपर निशान लगा है। |
| SCAN_LABEL | यह AI का अनुमान है, निदान नहीं। मुझसे गलती हो सकती है। |
| SCAN_MUST_READ | इस scan को डॉक्टर या रेडियोलॉजिस्ट का पढ़ना ज़रूरी है। मैं यह नहीं बता सकती कि कुछ गड़बड़ है या सब ठीक है। |
| SCAN_URGENT_REPORT | आपकी लिखी हुई रिपोर्ट में ऐसी बात है जिस पर जल्द ध्यान देना पड़ सकता है। कृपया जल्द से जल्द डॉक्टर को दिखाएँ। |
| SCAN_URGENT_IMAGE | यहाँ कुछ ऐसा है जिस पर जल्द ध्यान देना पड़ सकता है। मैं गलत हो सकती हूँ, इसलिए कृपया जल्द से जल्द यह scan डॉक्टर को दिखाएँ। |

## Model-written text
7. A file uploaded in Hindi gets `summary`, `aboutTest`, `generalContext`, `plain`, `bodyPart`, `visible` and `areaToAsk` in Hindi.
8. Never translated: test names, values, units, ranges, report quotes, `scan.type`, report date. Flags and urgency are unaffected by language.
9. Hindi style: everyday spoken Hindi, Devanagari, digits 0-9, test names, units and common medical words (scan, X-ray, Hemoglobin) in English.
10. All existing safety rules (no diagnosis or dosing in explanations, image hedging, anatomy only) hold in Hindi.
11. The safety filter catches Hindi diagnosis and dosing wording (निदान, खुराक, डोज़, mg amounts in Hindi, "take/start/stop the medicine", "आपको <disease> है", पीड़ित), whichever Unicode form the nukta letters use. It passes ordinary Hindi explanation sentences.

## Translating reports already on screen
12. When the selected language differs from a report's language, its model-written text (req 7) is translated by `POST /api/translate`, one report at a time.
13. Translation changes only those strings. Values, quotes, flags and urgency cannot change.
14. All or nothing: a wrong count, an empty string or one unsafe string rejects the whole translation.
15. While translating, or after a failure, the report stays readable in its original language with a short note; a failure has a "Try again" button. No automatic retry loop.
16. A translation is stored in the session. Switching back and forth costs no further calls.
17. A report with no model text (failed explanation) makes no call.
18. `/api/translate` validates input with Zod (at most 500 strings of 2000 characters), returns 429 with the busy message on rate limit, and logs nothing.

## Chat
19. In Hindi, Eva replies in Hindi (req 9) even if the question is typed in English. Search terms sent to NLM stay English.
20. Past chat messages are not translated.
21. The emergency rule stays: the first sentence says to get medical help now.

## Voice
22. Speech-to-text uses `hi-IN` when Hindi is selected, else `en-IN`.
23. A reply is read with `hi-IN` if it contains Devanagari, else `en-IN`, whatever the switch says.
24. Long Hindi replies are split at `।` as well as `.!?`.
25. If the device lists voices but none is Hindi, "Listen" on a Hindi reply shows a message instead of playing silence or garbled sound. Text stays.

## Edge cases
- Switching language during an upload: the result arrives in the upload's language, then is translated.
- Switching during a translation: the finished translation is kept; nothing is lost.
- "Start over" during a translation aborts it.
- 320px width: no horizontal overflow in Hindi.

## Out of scope
Other languages, auto-detecting the device language, translating chat history, Hindi search sources (citation titles stay English), a custom Devanagari font (system font is used).
