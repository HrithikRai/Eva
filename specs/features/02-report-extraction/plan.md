# 02-report-extraction: plan

## Approach
- Gemini reads the PDF/image directly (no OCR). Structured output via Vercel AI SDK with a Zod schema.
- The model returns raw facts only (printed value, range bounds, printed flag). Final `flag` is derived in a pure function, so it is unit-testable and the LLM is mocked in tests.
- Provider isolated in `lib/model.ts`; route and tests depend on a small `extractReport(file)` interface.
- Minimal client page: upload -> POST -> table. Real UI comes with item 3.

## Files to touch
- `package.json`: add `ai`, `@ai-sdk/google`, `zod`.
- `lib/schema.ts`: `RawExtractionSchema` (model output) and `ReportValueSchema` (API output).
- `lib/flag.ts` + `lib/flag.test.ts`: `deriveFlag(raw)`.
- `prompts/extract.ts`: system prompt.
- `lib/model.ts`: `extractReport(bytes, mimeType)` calling Gemini; model id from constant, overridable by optional `GEMINI_MODEL`.
- `lib/extract.ts`: orchestration: call model, validate, retry once, map raw -> `ReportValue`, detect "not a lab report".
- `app/api/extract/route.ts`: parse form data, type/size checks, status mapping.
- `lib/compress-image.ts`: browser canvas resize.
- `app/page.tsx` (+ small client component `app/upload.tsx`): upload UI.
- `.env.example`: `GEMINI_MODEL` (optional).
- `tests/fixtures/`: one sample lab report PDF (synthetic, no real patient data) for manual and e2e use.

## Steps
1. `npm i ai @ai-sdk/google zod`. Check the installed AI SDK version's structured-output API and the current free-tier Gemini model id before coding.
2. `lib/schema.ts`: raw schema has `name, value, numericValue, unit, rangeText, rangeLow, rangeHigh, printedFlag (enum incl. null), isLabReport`.
3. TDD `lib/flag.ts`: table tests for every rule in requirements 6 and the range edge cases. Make them pass.
4. `prompts/extract.ts` and `lib/model.ts`.
5. TDD `lib/extract.ts` with a mocked model: valid, invalid-then-valid (retry), invalid twice (502), empty/not-report (422).
6. Route: tests for 400/413/415 and status mapping (mock `extract`). Then implement.
7. `lib/compress-image.ts` and the upload component.
8. Run lint, test, build. Manual run per `validation.md` with the sample PDF and a phone photo.
9. Tick roadmap item 2.

## Out of scope
Explanations, urgent-value wording, chat, scans, static range cross-check (item 9), Hindi, Playwright (added with item 3 when there is a full flow).
