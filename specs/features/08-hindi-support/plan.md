# 08-hindi-support: plan

## Approach
- No i18n library. `lib/copy.ts` holds `const en = {...}; const hi: typeof en = {...}; export const COPY = { en, hi }`, so a missing Hindi string fails the type check.
- `Lang = "en" | "hi"` in `lib/schema.ts`. It is optional everywhere it is added (session, report, requests); absent means English, so old data and tests still work.
- One Hindi style block in `prompts/hindi.ts`, appended by the extract, chat and translate prompts.
- Translation works on a plain string list. `lib/translate.ts`: `collectTexts(report): string[]` and `withTexts(report, texts): ReportResponse` walk the same fields in the same order. A report keeps `lang` (language it was made in) and `translation?: string[]` (the other language; two languages need one slot).

## Files
| File | Change |
|---|---|
| `lib/schema.ts` | `LangSchema`; `lang` on session, report, chat request; `translation` on report; `TranslateRequestSchema` |
| `lib/copy.ts`, `lib/copy.test.ts` | `COPY` object; all UI and error strings move here |
| `lib/safety.ts` | Hindi patterns, NFC normalise |
| `lib/translate.ts` (new), test | `collectTexts`, `withTexts`, `translate(texts, lang, model)` with checks and one retry on invalid output |
| `lib/model.ts` | `extractReport(bytes, mediaType, lang)`, `streamAnswer(..., lang)`, `translateTexts` |
| `lib/extract.ts` | pass `lang` through; `ExtractError` takes an error key, keeps the English message |
| `lib/report-layout.ts` | group titles come from `COPY` (return keys only) |
| `lib/speech.ts` | voice by script, `।` split, `hasHindiVoice()` |
| `prompts/hindi.ts` (new), `prompts/translate.ts` (new), `prompts/chat.ts` | style and safety rules |
| `app/api/extract/route.ts`, `app/api/chat/route.ts` | read `lang`, localised errors |
| `app/api/translate/route.ts` (new), test | same shape as the chat route |
| `app/upload.tsx` | language switch, translate effect, strings |
| `app/report-view.tsx`, `app/chat.tsx` | `lang` prop, strings |
| `app/globals.css` | switch style |
| `tests/e2e/hindi.spec.ts` (new) | end-to-end |

## Steps (each verifiable)
1. **Copy**: build `COPY.en` from today's strings (including those inline in the three components and two routes), switch callers to `COPY.en`. Verify: all tests and e2e pass with no wording change.
2. **Hindi strings and switch**: add `COPY.hi`, `LangSchema`, the switch, `<html lang>`, `lang` props. `startOver` keeps `lang`. Verify: by eye, all app text flips.
3. **Safety**: add patterns after `text.normalize("NFC")`. Write nukta as `़?`:
   - `निदान`, `ख़?ुराक`, `डोज`, `पीड़?ित`
   - `\d\s*(मिलीग्राम|मि\.?\s?ग्रा)`
   - `(दवा|दवाई|गोली)[^।.?!]{0,20}(लें|लीजिए|लेनी|शुरू कर|बंद कर)`
   - `आपको[^।.?!]{0,30}(डायबिटीज|मधुमेह|एनीमिया|खून की कमी|कैंसर|बीमारी|रोग)[^।.?!]{0,15}है`

   Tests first. Verify: `npm test -- safety`.
4. **Upload in Hindi**: `prompts/hindi.ts`; client sends `lang` in the form data; route and `extractValues` pass it to the model; client stores `lang` on the report. Verify: mocked tests show the Hindi block in the system prompt only for `hi`.
5. **Chat in Hindi**: `lang` in the request body and `chatPrompt(reports, lang)`. Verify: route test.
6. **Translate**: `lib/translate.ts`, the model call, the route. Verify: unit and route tests.
7. **Translate in the UI**: effect in `upload.tsx` picks the first report where `lang` differs and `translation` is missing and it has not failed; renders `withTexts(report, report.translation)` when the selected language differs from `report.lang`. Verify: e2e.
8. **Voice**: `speak` chooses `u.lang` by `/[ऀ-ॿ]/`; recognition uses the switch; missing-voice message. Verify: unit tests, e2e.
9. **Live checks** from `validation.md`; tighten prompts if needed.

## Known limits
- The Hindi safety filter is narrower than the English one: a disease not in the list ("आपको X है") passes. The prompt rule is the main guard. Extend the list if live checks find one.
- A translation is one extra Gemini call per report, which counts against the free tier.
