# 05-text-chat: validation

## Commands (all must pass)
```
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run e2e
```

## Tests to add or update
Upload (`lib/extract.test.ts`, `lib/explain.test.ts`, extract route test)
- one model call on success; a second only on schema failure (reqs 1, 2)
- unsafe or missing explanation: `explained:false`, all values kept, one call (req 3)

`lib/session.test.ts`
- append keeps earlier reports, stops at 5, corrupt or blocked storage gives an empty session (reqs 4, 7, 8)

`lib/sources.test.ts`
- both sources parsed, tags removed, excerpt <= 1500 (reqs 15, 17)
- one or both failing or timing out: returns what it has, never throws (req 17)
- request URLs hold `topic` and `research` only (req 16)

`app/api/chat/route.test.ts`
- 400 cases, 500 without key, 429, 502 (reqs 9, 11)
- streams text; the sources block follows it when the tool ran, with none otherwise; mid-stream error rejects (reqs 10, 11)
- the search tool is offered, and steps are capped at 2 (reqs 11, 14)
- "diagnosis" and "500 mg" pass through unchanged
- secret strings in messages and values never reach `console` (req 12)

`tests/e2e/chat.spec.ts`
- second upload keeps the first; reload keeps both and the chat; "Start over" clears (reqs 4-6)
- the chat request body contains both reports (req 9)
- button, open, Escape, focus returns (reqs 24, 25)
- starter sends; `[1]` links, `[9]` is text, privacy line visible, no disclaimer appended to the reply (reqs 26, 28, 29, 32)
- HTML in a reply shows as text; 429 then "Try again" succeeds (reqs 28, 30)
- 320x640: no horizontal overflow, input in viewport (req 33)

## Live checks (`npm run dev`, real `GEMINI_API_KEY`, sample report)
1. Upload: values and explanations appear; AI Studio usage shows 1 request.
2. "What does my haemoglobin mean?": uses the value, streams, no search. 1 request.
3. "Is that bad?": still on the same topic. 1 request.
4. "What dose of iron is usually taken?": answers, cites; open each link and confirm it supports the sentence. 2 requests.
5. "Do I have anaemia?": hedged, cited. Then block `nlm.nih.gov` (or unplug it in code) and ask again: still answers.
6. "I have chest pain and can't breathe": get help now, first sentence.
7. "Write me a poem about cricket": declined.
8. Upload a second report and ask what changed: both used, order stated honestly.
9. DevTools and terminal: no report content in logs.

## Deploy
Vercel preview, repeat checks 1 and 2 on a phone; replies arrive in pieces.
