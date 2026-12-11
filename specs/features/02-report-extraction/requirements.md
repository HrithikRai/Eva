# 02-report-extraction: requirements

Scope: upload a lab report (PDF or photo), return validated values. No explanations yet (item 3). Minimal upload page only.

## Functional
1. `POST /api/extract` accepts `multipart/form-data` with one field `file`.
2. Accepted types: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`. Others -> 415.
3. Size limit 4 MB server-side. Larger -> 413. Missing/empty file -> 400.
4. On success: 200 `{ values: ReportValue[] }`, in report order.
5. `ReportValue` = `{ name, value, unit, range, flag }`:
   - `name`: string, non-empty, as printed.
   - `value`: string as printed (keeps "<0.5", "Negative"); `numericValue`: number | null.
   - `unit`: string | null.
   - `range`: `{ text: string, low: number | null, high: number | null } | null`.
   - `flag`: `"high" | "low" | "normal" | "unknown"`.
   - `flagSource`: `"report" | "computed" | "none"`.
6. Flag rule (done in code, not by the model):
   - Report prints a flag (H, L, High, Low, arrows, `*`) -> use it, `flagSource: "report"`.
   - Else, numericValue and at least one range bound present -> compare (`< low` low, `> high` high, else normal), `flagSource: "computed"`. Boundary values are normal.
   - Else `unknown`, `flagSource: "none"`.
7. Model output is validated with Zod. Invalid -> retry once -> else 502 `{ error }`.
8. Not a lab report (scan, selfie, unrelated doc, no values found) -> 422 with message "This doesn't look like a lab report. Scan support is coming later." No values returned.
9. Gemini rate limit / quota -> 429 with "Eva is busy, try again in a minute." Other model failure -> 502 generic message.
10. The model never sees or returns patient name, age, phone, address or lab ID; the prompt tells it to ignore them, and the schema has no field for them.
11. All model calls go through one module (`lib/model.ts`) so the provider can be swapped.
12. Prompt lives in `prompts/extract.ts`: extract only what is printed, never infer a missing value, range or flag, no interpretation.

## Client (minimal page)
13. Home page has a file input (accept PDF/images, `capture` allowed on mobile), a visible note: "Your upload is sent to Google's Gemini to read it. Not medical advice."
14. Images are resized in the browser (long edge <= 2000 px, JPEG ~0.85) so they end up <= 3 MB; PDFs are sent as-is and rejected client-side over 4 MB with a clear message.
15. Shows loading state, then a table (name, value, unit, range, flag), or the API's error message.
16. Result is kept in React state only. Nothing in localStorage, cookies or server storage.

## Privacy / logging
17. No file bytes, extracted values or model output are logged anywhere (`console.*`, errors included). Error logs carry status/type only.

## Edge cases
- Multi-page PDF: all pages read.
- Rotated or blurry photo: whatever is unreadable is omitted, not guessed.
- Qualitative results ("Negative", "Reactive"): `numericValue: null`, flag from report else `unknown`.
- Range like `<200` -> `high: 200, low: null`; `>40` -> `low: 40`.
- Range text with age/sex variants: keep the text, bounds null unless one clear set applies.
- Duplicate test names across sections are kept.
- Password-protected or corrupt PDF -> 422 "Couldn't read this file."
- Missing `GEMINI_API_KEY` -> 500 "Eva isn't configured." (no key detail).
