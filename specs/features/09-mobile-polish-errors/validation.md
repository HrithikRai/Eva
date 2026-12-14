# 09-mobile-polish-errors: validation

## Commands (all must pass)
```
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run e2e
```

## Tests to add or update
`lib/limit.test.ts` (new)
- 429 with `PerDay` in the body → `busyToday`; 429 per-minute or with no body → `busy`; 503, 500, undefined → `null` (req 3)

`lib/model.test.ts`
- update "a rate limit costs one request": main 429 and backup 429 → two calls, status 429 (req 1, edge case)
- 429 then backup succeeds: extract and chat (req 1)
- chat: 429 on the second step (after the search tool call) also falls back (req 1)
- error chosen: daily+daily → daily; daily+per-minute → per-minute; per-minute+daily → per-minute; per-minute+404 → per-minute (req 4)
- 400 does not call the backup (req 2)

`lib/copy.test.ts`
- new strings exist in both languages and pass `findUnsafe` (req 20)

`app/api/{extract,chat,translate}/route.test.ts`
- daily limit → 429 with `busyToday`, in Hindi for `lang=hi`; nothing logged (reqs 5, 6)

`tests/e2e/errors.spec.ts` (new, APIs mocked)
- upload 429, "Try again": second request sent with no new file selection, report shows (req 7)
- upload 422 not-a-report, "Try again": no second request, upload box back (req 8)
- after a failed upload, `sessionStorage` holds no file data (req 9)
- `context.setOffline(true)` then upload, and then chat send: offline message (req 10)
- `page.clock` fast-forward 65 s on a hanging request: timeout message for upload, chat and translate; a later translation still runs (reqs 11, 13)
- 504 with an HTML body: timeout message (req 11)
- "Start over" during a hanging upload: no error (req 12)
- translate 429: note shows the server's text (req 13)
- `/nope`: both languages and a working home link (req 15)

`tests/e2e/mobile.spec.ts` (new, APIs mocked)
- for 320x568 and 375x800, en and hi, on each screen listed in requirements: `scrollWidth <= clientWidth` for the page and `.chat-log`; bounding box of every visible `button`, `.dropzone`, `.sources a`, `.chat-form input` is >= 44x44 (reqs 16, 17)
- 320x420 chat: input and send inside the viewport, `.chat-log` height >= 120 (req 18)
- `html { font-size: 200% }` at 375x800: no overflow (req 19)

Existing e2e specs pass unchanged.

## Manual checks
1. **Crash screen:** temporarily `throw new Error("x")` in `ReportView`, upload, check the screen in both languages, that no error text shows, and that "Start over" recovers. Remove the throw (`git diff` must not contain it). Repeat once on `npm run build && npm start`, where no dev overlay covers it.
2. **Real phone** (Android Chrome, plus iPhone Safari if available) on the Vercel preview:
   - photograph a report with the camera, then turn on airplane mode before it finishes: offline message, "Try again" works once back online
   - open chat and focus the input: it stays above the keyboard (iOS ignores `interactiveWidget`, so check this one carefully)
   - "Ask Eva" button clears the bottom bar; landscape is usable
3. **Real rate limit:** with a real key, send requests quickly until Gemini returns 429. Confirm the backup answers, and once both are out, the "in a minute" text.
4. **Daily limit:** the `PerDay` marker comes from Google's quota id format and is not verified here. If the daily quota is ever hit, confirm the "today's free limit" text appears. If it shows "in a minute" instead, check the response body.
5. Have someone who reads Hindi check the new `COPY.hi` strings.
