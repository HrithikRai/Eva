# 03-explanation: plan

## Approach
- Extend `/api/extract` (user's choice): after `extractValues`, a second call explains the values. Input is JSON of the extracted values, so it is cheap, grounded and the file is not re-sent.
- Keep the app in charge of facts, urgent wording and disclaimer (pure functions in `lib/copy.ts`, unit-tested). The model only writes warm, plain `summary`, `aboutTest`, `generalContext`, and the `urgent` boolean.
- Explanation failure never discards extraction (req 5). This is the mitigation for the "one request does both" trade-off.
- Reuse the retry-once + model-injection pattern from `lib/extract.ts`; provider code stays in `lib/model.ts`.
- Safety post-check (`lib/safety.ts`) runs on model text before it is accepted.
- UI: simple, warm-copy cards now; the real design pass is roadmap item 4.

## Files to touch
- `lib/schema.ts`: `RawExplanationSchema` (`summary`, `items[]: {urgent, aboutTest, generalContext}`), `ExplainedValueSchema`, `ReportResponseSchema`.
- `prompts/explain.ts`: system prompt: voice rules (reqs 16-19), "explain, don't diagnose", brevity, urgent criteria, items in same order/count.
- `lib/model.ts`: add `explainValues(values)` using `generateText` + `Output.object` (same pattern as `extractReport`).
- `lib/safety.ts` + `lib/safety.test.ts`: `findUnsafe(text)` with the banned-pattern array.
- `lib/copy.ts` + `lib/copy.test.ts`: `DISCLAIMER`, `URGENT_TEXT`, `factsLine(value)`.
- `lib/explain.ts` + `lib/explain.test.ts`: `explainValues(values, model)`: call, Zod parse, count check, safety check, retry once, merge; returns `{summary, explained, values}`; never throws.
- `app/api/extract/route.ts` (+ update `route.test.ts`): call explain, new response shape, `maxDuration`.
- `app/upload.tsx`: consume new shape; extract rendering into `app/report-view.tsx` (summary card, value cards, urgent banner, disclaimer top/bottom).
- `playwright.config.ts`, `tests/e2e/report.spec.ts`, `package.json` script `e2e`.
- `specs/roadmap.md`: tick item 3 (item 4, UI design pass, already added).

## Steps (verify each before the next)
1. Schemas. `npx tsc --noEmit` passes.
2. TDD `lib/copy.ts`: facts line for report-flag, computed-flag, unknown-flag, missing unit; constants non-empty and contain "see a doctor promptly".
3. TDD `lib/safety.ts`: each banned phrase flagged; ordinary warm sentences pass (including "doctor", "may be linked to").
4. `prompts/explain.ts` and `lib/model.ts#explainValues`.
5. TDD `lib/explain.ts` with mocked model: valid; invalid then valid; count mismatch twice -> `explained:false`; unsafe text then safe; model throws -> `explained:false`; urgent passes through.
6. Route: update tests (mock `extractValues` and explain). New shape, `explained:false` path, error codes unchanged, no explain call when extraction fails.
7. UI: `report-view.tsx` cards, loading copy, fallback note. Check at 375px width.
8. Playwright: intercept `/api/extract` with a fixture response (`page.route`), upload the sample PDF, assert summary, an urgent banner, both disclaimers, labelled facts vs context. No real model in CI.
9. `npm run lint && npm test && npm run build && npm run e2e`. Manual run with the real model per `validation.md`.
10. Tick roadmap item 3.

## Out of scope
Visual design, animation, branding (item 4); chat, doctor questions, voice, scans, static range cross-check (item 10), Hindi, regenerate button.

## Risks
- One request, two sequential model calls: slower and nearer the timeout; mitigated by `maxDuration`, short outputs, req 5. If it proves slow, split into `/api/explain` later (the shape already allows it).
- Model-judged `urgent` can miss or over-fire until item 10 cross-checks it; the wording says "see a doctor promptly", never a diagnosis.
