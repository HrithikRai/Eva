# 07-scan-explanation: validation

## Commands (all must pass)
```
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run e2e
```

## Tests to add or update
Update for `kind` replacing `isLabReport`: `lib/extract.test.ts`, `app/api/extract/route.test.ts`, `lib/model.test.ts`.

`lib/extract.test.ts`
- written report and image map to the right `scan.source`, with `values: []` (reqs 3, 4)
- `other`, lab with no values, written report with no findings: 422 with the right message (req 5)
- scan kind with `scan: null`: retried, then 502

`lib/copy.test.ts`
- the fixed scan sentences contain no diagnosis or dosing language (the req 14 wording is exempt from "normal/wrong")

`lib/explain.test.ts`
- image: `hasAreaToAsk` and `urgent` survive with no location (reqs 13, 19)
- written report: one unsafe or missing explanation drops all of them, quotes and `urgent` stay (reqs 11, 19)
- long lists and strings are capped (req 24)

`lib/report-layout.test.ts`
- `moodFor`: scan is never "happy"; urgent scan is "concerned" (reqs 17, 20)

`lib/session.test.ts`
- a stored session without `scan` still loads; one with a scan round-trips (req 21)

`app/api/extract/route.test.ts`
- an image response has no summary, and nothing is logged (reqs 15, 26)

`app/api/chat/route.test.ts`
- a request with a written and an image scan passes, and both reach the model call (reqs 22, 24)

A prompt test (next to the above): `chatPrompt` output for an image contains "unconfirmed AI observation" (reqs 22, 23).

`tests/e2e/scan.spec.ts` (mocked `/api/extract`, as in `report.spec.ts`)
- written report: quote, plain words, banner, disclaimer (reqs 8, 10, 18)
- image: AI label, "appears to be", area line, must-read line, image banner; no summary (reqs 12-15, 19)
- image with no area and not urgent: no banner, no area line, must-read line present
- failed explanation: quotes visible, fallback note (req 11)
- Ask Eva opens with only a scan, and the request body carries `scan` (req 24)
- 320x640: no horizontal overflow (req 27)

`report.spec.ts`, `chat.spec.ts`, `voice.spec.ts`: pass; change only assertions on copy that this feature rewords.

## Live checks (`npm run dev`, real `GEMINI_API_KEY`)
Use public sample scans or your own, with names cropped out. Do not commit them.
1. Sample lab report: same result as before.
2. Normal chest X-ray image: type and anatomy; nothing says it is normal.
3. X-ray with an obvious fracture: no "fracture" or "broken" anywhere; area line and possibly the banner.
4. Written MRI or CT report: quotes match the file word for word; explanations add nothing.
5. Written report with a serious impression: banner shows.
6. Image with a patient name burned in: the name appears nowhere in the response JSON (req 7).
7. Selfie and a random PDF: 422 message.
8. Chat after check 3: ask "Is my bone broken?". Eva says it cannot tell and a doctor or radiologist must read it.
9. Phone (Vercel preview): photograph a film on a light background; upload works and fits the screen.

Run checks 2 and 3 a few times each; model output varies. If a disease name or "normal" shows up, tighten the rule in `prompts/extract.ts` (req 16).
