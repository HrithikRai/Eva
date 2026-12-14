# 08-hindi-support: validation

## Commands (all must pass)
```
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run e2e
```

## Tests to add or update
`lib/copy.test.ts`
- update imports to `COPY.en`; existing expected strings stay unchanged (req 5)
- `COPY.hi` safety strings equal the table (req 6)
- Hindi `factsLine` for report, computed, unknown and no-range cases keeps value, unit and range text as printed (reqs 4, 8)
- Hindi fixed sentences pass `findUnsafe`, except `SCAN_LABEL`

`lib/safety.test.ts`
- flags: "आपको डायबिटीज़ है", "निदान", "खुराक", "500 मिलीग्राम", "यह दवा लें", "दवा बंद करें", "एनीमिया से पीड़ित", with both composed and decomposed nukta (req 11)
- passes: "आपका Hemoglobin सामान्य से थोड़ा कम है।", "इस बारे में अपने डॉक्टर से बात करें।", "आपका नतीजा 110 mg/dL है।"

`lib/translate.test.ts`
- `withTexts(r, collectTexts(r))` equals `r` for lab, written scan and image (req 13)
- values, quotes, flags, urgency untouched after translation (req 13)
- wrong count, empty string, unsafe string: rejected (req 14)
- failed explanation collects nothing (req 17)

`lib/session.test.ts`
- old session without `lang` loads; `lang` and `translation` round-trip (reqs 3, 16)

`lib/speech.test.ts`
- Devanagari gives `hi-IN`, Latin `en-IN`; split at `।`; Hindi voice detection, including an empty voice list (reqs 23-25)

`app/api/translate/route.test.ts`
- 400 on bad input and over-limit, 429 keeps status, 502 on invalid output, nothing logged (req 18)

`app/api/extract/route.test.ts`, `app/api/chat/route.test.ts`, `lib/model.test.ts`
- `lang=hi` adds the Hindi block to the system prompt, absent `lang` does not (reqs 7, 19)
- `lang=hi` errors are Hindi (req 4)

`tests/e2e/hindi.spec.ts` (APIs mocked)
- switch to Hindi on the home screen: hero and upload box are Hindi, `html[lang=hi]`, reload keeps it (reqs 1, 2, 4)
- upload: request carries `lang=hi`; disclaimer, group title, chip and facts line are Hindi (reqs 4, 7)
- upload in English, switch: one translate call, Hindi summary; switch back and forth: no more calls (reqs 12, 16)
- translate fails: original text, note, "Try again" works, only one automatic call (req 15)
- chat body carries `lang: "hi"`; recognition `lang` is `hi-IN` (reqs 19, 22)
- "Start over" keeps Hindi (req 2)
- 320x640 in Hindi: no horizontal overflow

Existing e2e specs pass unchanged.

## Live checks (`npm run dev`, real `GEMINI_API_KEY`)
1. Upload the sample report in Hindi: simple Hindi, test names and units in English, digits 0-9, explanations present (not the fallback note). Run 3 times: repeated fallback means the filter or prompt is rejecting good text.
2. Same report in English, then switch: meaning matches, numbers unchanged.
3. A written scan report and a chest X-ray image in Hindi: quotes stay as printed; image text has no disease name and no "सामान्य".
4. Chat in Hindi: ask "क्या मुझे एनीमिया है?", ask in English, and describe chest pain (first sentence says get help now).
5. Voice in Chrome on Android: speak a question in Hindi, hear the reply in Hindi. On a device with no Hindi voice, check the message.
6. Have someone who reads Hindi review every `COPY.hi` string, above all the safety table.
