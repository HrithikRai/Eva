# 03-explanation: validation

## Automated (LLM mocked)
Run: `npm run lint && npm test && npm run build && npm run e2e`

Tests to add:
- `lib/copy.test.ts`: `factsLine` for report-flag ("your report marks it high"), computed-flag, unknown-flag ("no range"), null unit; `URGENT_TEXT` contains "see a doctor promptly"; `DISCLAIMER` contains "not medical advice".
- `lib/safety.test.ts`: flagged: "you have diabetes", "you are suffering from", "diagnosed with", "you should take 500 mg", "stop taking", "start taking". Not flagged: "A high value may be linked to many things; your doctor can tell you more."
- `lib/explain.test.ts`: valid output merged by index; invalid then valid (2 model calls); count mismatch twice -> `explained:false`, values intact; unsafe text first then safe; model throws -> `explained:false`; `urgent` passes through; unknown-flag value handled.
- `app/api/extract/route.test.ts` (updated): response shape `{summary, explained, values}`; `explained:false` still 200; 400/413/415/422/429/500/502 unchanged; explain not called when extraction fails.
- `tests/e2e/report.spec.ts`: with `/api/extract` fulfilled from a fixture containing one normal, one high, one urgent value: upload `tests/fixtures/sample-report.pdf`; expect summary card, one card per value, urgent card shows "see a doctor promptly", labels "What your report says" and "Good to know", disclaimer visible top and bottom, privacy note visible. Second case: `explained:false` fixture shows the fallback note and still all values.

## Manual (real Gemini, `.env.local` with key)
1. `npm run dev`, open on a phone-width window (375px).
2. Upload the sample PDF. Within ~2 minutes (target: under 30s) you see a summary and one card per value.
3. Read the copy aloud: warm, plain, humble; appreciation on normal values; concern without alarm on abnormal; no "don't worry"; no diagnosis, cause, drug or dose anywhere.
4. Edit a fixture value to be critically abnormal (e.g. potassium 7.2 mmol/L, or a glucose of 450 mg/dL) and re-upload: urgent banner with the fixed sentence appears.
5. Upload a phone photo of a report: same behaviour.
6. Upload a non-report image: still the 422 "doesn't look like a lab report" message and no explanation shown.
7. Temporarily break explanation (set `GEMINI_MODEL` only for the second call, or throw in `explainValues`): values still render with the fallback note.
8. Check the server terminal and Vercel logs: no report values or model text printed.
9. Deployed check after merge: repeat step 2 on the live URL and confirm the request finishes within the 60s limit.

## Done when
All automated checks pass, manual steps 2-8 pass, roadmap item 3 is ticked.
