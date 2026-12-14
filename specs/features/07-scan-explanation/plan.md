# 07-scan-explanation: plan

## Decisions (agreed with the product owner)
- Written scan reports and scan images are separate uploads, one file each. Both live in the same session.
- One upload box. The model decides: lab report, written scan report, scan image, or other.
- Image uploads: scan type, body part, visible anatomy, and at most one hedged "area worth asking about". Never a disease or injury name, never "normal".
- Ask Eva chat knows about both kinds, with image observations marked unconfirmed.
- The "see a doctor promptly" banner applies to both written reports and images.

## Approach
Extend the existing `/api/extract` call; no new route, no new dependency, no second model call.

For images the model supplies only small slots (type, body part, structure names, a location). The app writes every sentence around them, so the hedging is fixed code and testable. The slot text itself is not filtered (product owner's decision); the prompt is what keeps disease names and "normal" out of it. For written reports the model quotes the findings and explains each one in plain words; the quote is shown as "Your report says".

## Shapes (`lib/schema.ts`)
Model output (flat, no unions, to keep Gemini's structured output reliable):
- `isLabReport` is replaced by `kind: "lab" | "scanReport" | "scanImage" | "other"`.
- `scan`: nullable, `{ type, bodyPart, urgent: boolean, findings: [{ quote, plain }], visible: string[], hasAreaToAsk: boolean, areaToAsk: string | null }`. `type`, `bodyPart`, `plain`, `areaToAsk` fall back to null.

API response: `scan` is **optional** on `ReportResponseSchema` (absent = lab report, so saved sessions and existing test fixtures stay valid). It is a union on `source`:
- common: `type`, `bodyPart`, `urgent`
- `"report"`: `findings: [{ quote, plain | null }]`
- `"image"`: `visible: string[]`, `hasAreaToAsk`, `areaToAsk | null`

For scans `values` is `[]`; for images `summary` is `""`.

## Files to touch
| File | Change |
|---|---|
| `lib/schema.ts` | shapes above; `scan` also on the chat request's report items |
| `prompts/extract.ts` | classify the upload; rules for written reports and for images |
| `lib/extract.ts` | branch on `kind`; new 422 messages |
| `lib/explain.ts` | bound scan text; `findUnsafe` check on written report explanations |
| `lib/copy.ts` | scan labels and sentences; update `CHAT_PRIVACY` |
| `lib/report-layout.ts` | `moodFor` for scans (never "happy") |
| `app/report-view.tsx` | scan section |
| `app/upload.tsx` | hero, button and loading copy mention scans |
| `app/chat.tsx` | send `scan` with each report |
| `prompts/chat.ts` | include scans; hedging rules |
| `lib/model.ts` | only if types require it |
| tests | see validation.md |

## Steps (each verifiable on its own)
1. **Schema + extract.** Add shapes, switch to `kind`, branch in `extractValues`. Update `lib/extract.test.ts`, `app/api/extract/route.test.ts`, `lib/model.test.ts`. Check: `npm test`, `npx tsc --noEmit`.
2. **Explain.** Scan handling in `explain()`. Check: new cases in `lib/explain.test.ts`.
3. **Prompt.** Rewrite the classification and add scan rules in `prompts/extract.ts`. Check: live upload of one lab report, one written scan report, one scan image, one selfie; inspect the JSON in the network tab.
4. **UI.** Copy, scan section, mood, upload text. Check: `tests/e2e/scan.spec.ts`.
5. **Chat.** Send and prompt with scans, privacy sentence. Check: chat route test and live questions.
6. **Finish.** Run all commands in validation.md, then tick item 7 in `specs/roadmap.md`.

## Known limits
- Image slot text is not filtered. If the model ignores the prompt, a disease name or "normal" reaches the screen.
- The urgent flag is the model's judgement and can be wrong both ways.
- Chat replies stream unfiltered, so chat hedging relies on the prompt only.
- No DICOM files; users upload a photo, screenshot or PDF of the film.
