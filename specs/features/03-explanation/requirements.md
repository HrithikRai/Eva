# 03-explanation: requirements

Scope: roadmap item 3. Functional and safety behaviour plus a simple card UI. Visual identity, motion and polish are item 4; do not gold-plate the UI here.

## API
1. `POST /api/extract` keeps its input and error codes (400/413/415/422/429/500/502). On success it returns `{ summary: string, explained: boolean, values: ExplainedValue[] }`.
2. `ExplainedValue` = existing `ReportValue` plus `urgent: boolean`, `aboutTest: string | null`, `generalContext: string | null`.
3. Explanation is a second Gemini call that receives only the extracted values as JSON, never the file. It is grounded in those values only.
4. Model output is Zod-validated, with one entry per input value (same count, matched by index). Invalid output is retried once.
5. If explanation fails after extraction succeeded (invalid twice, model error), the route still returns 200 with the values, `explained: false`, `summary: ""`, `aboutTest`/`generalContext` null, `urgent` false. Extraction is never lost to an explanation failure.
6. `export const maxDuration = 60` on the route (two sequential model calls on Hobby).

## Content separation (facts vs context)
7. The "What your report says" line is built by the app from extracted data (name, value, unit, range, flag, whether the flag came from the report or was computed). The model does not write it.
8. The model writes only `aboutTest` (what the test measures) and `generalContext` (general, educational meaning of a high/low/normal result). The UI labels them differently: "What your report says" vs "Good to know (general information)".
9. `generalContext` for a flag of `unknown` explains only what the test is, and says the report gave no range to compare against.

## Urgent values
10. The model sets `urgent` per value (critically high/low, or the report itself marks it critical/panic).
11. When `urgent` is true the UI shows a fixed, app-owned sentence containing "see a doctor promptly", at the top of that card, visually distinct. The model never writes this sentence.
12. If any value is urgent, the summary area also shows one fixed line pointing to the urgent cards.

## Safety and wording
13. Every results view shows the disclaimer ("Eva explains, your doctor decides. This is not medical advice.") above the results and again at the bottom. The existing privacy note (upload goes to Google Gemini) stays visible.
14. A post-check rejects model text (treated as invalid, so retried) that contains diagnosis or dosing language: "you have", "you are suffering", "diagnos(is|ed|e)", "you should take", "dose", "mg" preceded by a number in an instruction context, "stop taking", "start taking". Keep the list in one array so it is testable.
15. No report content in logs (no `console.log` of values or model output).

## Tone (prompt requirements)
16. Voice: Eva speaks as "I" to the reader as "you", humble and caring, plain words a senior can follow (about grade 6). It says it is an AI and not a doctor, once, in the summary.
17. Normal values get brief genuine appreciation ("this one is right where it should be, good news"). Out-of-range values get gentle concern without alarm and without false comfort: no "don't worry", no "nothing to worry about", no "you're fine".
18. `summary` is 2-4 sentences: acknowledges the person just received a report, names what looks good, names what is worth discussing with the doctor, never lists a diagnosis. It never names a cause.
19. Tone never overrides safety: warm wording must not soften or replace the fixed urgent sentence (req 11).

## UI (simple, replaced in item 4)
20. Results render as one card per value (mobile-first), not a table: name, value+unit, range, flag badge, urgent banner if any, facts line, context block. Summary card first.
21. Loading shows a friendly message ("Reading your report carefully…"), not a bare spinner-less line. Errors keep the existing messages.
22. When `explained` is false, cards show facts only plus a gentle note: "I couldn't write the explanations this time. Your values are above; you can try again."

## Edge cases
23. 40+ values: still one explanation call; response stays within `maxDuration`. (Prompt asks for brief text, max ~2 sentences per field.)
24. All values normal: summary celebrates gently, no urgent UI.
25. Values with `flag: "unknown"`: card shows "No range given in your report" and no flag badge colour.
26. Model returns a different number of items than values: invalid, retried, then req 5.
27. Not-a-lab-report and file errors behave exactly as in item 2 (no explanation call is made).
