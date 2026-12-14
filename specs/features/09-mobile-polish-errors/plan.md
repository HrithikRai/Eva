# 09-mobile-polish-errors: plan

## Approach
- One small shared module, `lib/limit.ts`, says what kind of limit an error is. The model middleware and all three routes use it. It is separate from `lib/model.ts` because route tests mock that.
- Fallback stays in the existing `wrapLanguageModel` middleware.
- Client timeouts use the existing `AbortController`s with `ctrl.abort("timeout")`, told apart by `ctrl.signal.reason`. No `AbortSignal.any` (older phones).
- Upload keeps the file inside the error state, so it is dropped whenever the error is.
- Mobile: write the failing layout checks first, fix only what they or the manual phone pass find.

No new dependencies. Read the Next docs before the crash screens (`node_modules/next/dist/docs/app/api-reference/file-conventions/error.md`): in this version the reset prop is `retry`.

## Files
| File | Change |
|---|---|
| `lib/limit.ts` (new) | `limitKey(e)`, `TIMEOUT_MS = 65_000` |
| `lib/model.ts` | backup on 429; choose which error to report |
| `lib/extract.ts` | `mapModelError` uses `limitKey` |
| `app/api/chat/route.ts`, `app/api/translate/route.ts` | use `limitKey` |
| `lib/copy.ts` | new en/hi strings |
| `app/upload.tsx` | resend, offline, timeout, 504, translate message |
| `app/chat.tsx` | offline, timeout, 504; privacy note focusable |
| `app/error.tsx`, `app/not-found.tsx` (new) | friendly screens |
| `app/globals.css` | phone-size fixes |
| tests | see validation.md |

## Steps
Each step: test first, then code, then `npm test`.

1. **`lib/limit.ts`.** `limitKey(e)` duck-types `statusCode` and `responseBody`: returns `"busyToday"` for 429 with `/PerDay/i`, `"busy"` for any other 429, `null` otherwise. No APICallError instance check, so plain test objects work.
2. **Fallback.** In `lib/model.ts`, replace `onOverload`: retry on 503 or `limitKey(e)`. If the backup throws `e2`, throw `limitKey(e) === "busyToday" && (limitKey(e2) || e2.statusCode === 503) ? e2 : e`. This gives requirement 4. Update the existing "costs one request" test to two requests.
3. **Copy.** Add `errors.busyToday`, `offline`, `timedOut`, `crashTitle`, `crashText`, `notFound`, `goHome` to both languages. Suggested English:
   - busyToday: "Eva has reached today's free limit. Please try again later today or tomorrow."
   - offline: "You seem to be offline. Check your internet and try again."
   - timedOut: "This took too long. Please try again."
   - crashTitle: "Something went wrong."; crashText: "Try again. If it keeps happening, start over."
   - notFound: "I couldn't find that page."; goHome: "Go to Eva"
4. **Routes and extract.** Replace the three `statusCode === 429` checks with `limitKey`; `busyToday` and `busy` are both HTTP 429.
5. **Upload retry.** `error` state becomes `{ text: string; file?: File } | null`. Split `onFile` into validate/compress, then `send(upload)`. Set `file` only for the cases in requirement 7. "Try again": clear the error, then `send(file)` if present; guard on `loading`.
6. **Upload offline/timeout.** Timer in `send`, cleared in `finally`. Check `res.status === 504` before `res.json()`. In `catch`: `signal.reason === "timeout"` → `timedOut`; else if aborted → nothing; else offline or `uploadFailed`. The `ctrl.signal.aborted` early returns must not swallow a timeout.
7. **Translate.** Same timer. Keep the failure message in state next to `failed` and render it in the translate note. Change the early return to `if (ctrl.signal.aborted && ctrl.signal.reason !== "timeout") return;`, otherwise `translating.current` stays set and translation locks up.
8. **Chat.** Same timer, 504 and offline handling around the existing fetch and stream loop. Unmount abort stays silent.
9. **Crash screens.** `app/error.tsx` (client; reads `loadSession().lang`; `retry` and confirmed "Start over") and `app/not-found.tsx` (both languages, `lang="hi"` on the Hindi part). Reuse `Eva`, `.status`, `.btn`, `.link-btn`.
10. **Phone checks.** Write `tests/e2e/mobile.spec.ts`, run it, fix failures in `globals.css`. Expected: at short heights the long privacy note squeezes the chat log. Fix with `@media (max-height: 500px) { .chat-note { max-height: 4em; overflow-y: auto; } }` and `tabIndex={0}` on the note.
11. **Full gate and phone pass** from validation.md. Then tick item 9 in `specs/roadmap.md`.
