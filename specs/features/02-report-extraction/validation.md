# 02-report-extraction: validation

## Automated (`npm test`, `npm run lint`, `npm run build` all pass)
Tests to add:
- `lib/flag.test.ts`
  - printed `H`/`L`/`High`/`Low` -> high/low, source `report`.
  - printed flag wins over a contradicting computed result.
  - 5 in 4–10 -> normal/computed; 3 -> low; 11 -> high; 4 and 10 -> normal (boundaries).
  - `<200` range (high only) with 250 -> high; `>40` (low only) with 30 -> low.
  - no range, no printed flag -> unknown/none; qualitative value -> unknown.
- `lib/extract.test.ts` (mocked model)
  - valid output -> mapped `ReportValue[]` in order.
  - invalid then valid -> succeeds, model called twice.
  - invalid twice -> error mapped to 502.
  - `isLabReport: false` or zero values -> not-a-report error (422).
  - output schema has no patient-identity fields.
- `app/api/extract/route.test.ts`
  - no file 400; 4 MB+1 byte 413; `text/plain` 415; rate-limit error 429; success 200 shape.
- `lib/logging.test.ts` (or inside route test): spy on `console.*`; after success and failure runs, no call contains the fixture's text or values.

## Manual
1. `npm run dev`; open http://localhost:3000.
2. Upload `tests/fixtures/sample-report.pdf`: table shows every printed test with correct value, unit, range, flag; compare against the PDF by eye.
3. Upload a phone photo (> 5 MB original) of a printed report: it uploads (compressed) and returns values; unreadable rows are omitted, not invented.
4. Upload a chest X-ray image and a selfie: friendly "doesn't look like a lab report" message, no table.
5. Upload a `.txt` renamed or a >4 MB PDF: clear error, no crash.
6. Temporarily unset `GEMINI_API_KEY`: "Eva isn't configured", no key text anywhere.
7. Network tab: only one request to `/api/extract`; Application tab: nothing in localStorage/cookies.
8. Terminal output during steps 2–4 contains no report text or values.
9. After deploy to Vercel (key already set): repeat steps 2 and 4 on the live URL from a phone; confirm response time well under the function timeout.

## Done when
All requirements 1–17 hold, automated checks pass, manual steps 2–8 pass locally, step 9 passes on the live URL, and roadmap item 2 is ticked.
