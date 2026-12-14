# 05-text-chat: plan

## Approach
Upload: one `generateText` call returns values and explanation together. Session: React state mirrored to `sessionStorage`. Chat: one `streamText` call with an optional search tool; sources, if any, follow the text in the same stream. No new dependencies.

Follow `AGENTS.md`; check `streamText` in `node_modules/ai/docs/` before using it.

## Files
| File | Change |
|---|---|
| `specs/mission.md`, `specs/roadmap.md` | new safety stance and session comparison |
| `lib/schema.ts` | merged model schema, `reportDate`, `ChatRequestSchema`, `Source`; drop `RawExplanationSchema` |
| `prompts/extract.ts` | absorb the voice and explain rules; delete `prompts/explain.ts` |
| `lib/model.ts` | `extractReport` returns both; delete `explainValues`; add `streamAnswer` |
| `lib/extract.ts`, `lib/explain.ts` (+ tests) | `explain` becomes a pure check of the model's text, no model call |
| `app/api/extract/route.ts` (+ test) | one call |
| `lib/session.ts` (+ test) | load, save, clear; Zod on load |
| `lib/sources.ts` (+ test) | MedlinePlus + PubMed; never throws |
| `prompts/chat.ts`, `app/api/chat/route.ts` (+ test) | new |
| `lib/copy.ts` | chat and session strings |
| `app/upload.tsx` | holds the session, appends reports, "Add another report", "Start over" |
| `app/report-view.tsx` | heading per report; unique ids across reports |
| `app/chat.tsx`, `app/globals.css` | button, dialog, streaming client |
| `tests/e2e/chat.spec.ts`, `tests/e2e/report.spec.ts` | new; update mocks with `reportDate` |

## Steps (each verifiable on its own)
1. **Specs.** mission.md: "Eva is not a doctor; chat may discuss diagnosis and dosing as general information, cited when sources are found; the report explanation still does not", and comparison is allowed within one session. roadmap.md item 9: drop "refusal tests for diagnosis/dosing requests".
2. **One-call upload.** Tests first: the model is called once on success; unsafe or missing explanation gives `explained:false` with all values. In the merged prompt, explain using the printed flag, else by comparing with the printed range. Check: `npm test`, `npm run e2e`, and one live upload.
3. **Session.** `lib/session.ts`, then `upload.tsx` and `report-view.tsx`. Read storage in an effect, not during render, to avoid hydration mismatch. Check by hand: upload twice, reload, start over.
4. **Sources.** Tests first, mocked `fetch`. MedlinePlus XML holds escaped HTML in `<content name="title">` and `FullSummary`: unescape, then strip tags. PubMed: `esearch.fcgi?db=pubmed&retmode=json&sort=relevance&retmax=3&term=(…) AND (review[pt] OR practice guideline[pt]) AND english[la]`, then `efetch.fcgi?db=pubmed&retmode=xml&id=…`. Small regex parser with a `shortcut:` comment. `AbortSignal.timeout(4000)`, `Promise.allSettled`.
5. **Chat route.** Test first with model and sources mocked. `streamAnswer` puts all reports in the system prompt and defines `searchMedical`, whose result is the numbered sources. At most 2 steps, tools off in the second. `onError: () => {}`, `maxRetries: 0`. Iterate the full stream, error the response on an `error` part, append the sources block at the end; await the first part before returning, so a 429 keeps its status.
6. **Chat UI.** `<dialog>` with `showModal()`, `AbortController`, citations by splitting on `/(\[\d+\])/`.
7. **E2E**, with both APIs mocked through `page.route`.
8. **Live check** per validation.md, then tick item 5.
