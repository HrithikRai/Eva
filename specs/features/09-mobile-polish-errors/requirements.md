# 09-mobile-polish-errors: requirements

Roadmap: Phase 3 item 9, "Mobile polish plus clear rate-limit and error states for the free tier."

## Decisions
- Mobile: fix measurable defects at phone sizes. No redesign, no install/PWA, no service worker.
- Rate limit: try the backup model on 429; if that fails too, say whether to wait a minute or come back later.
- Upload "Try again" resends the same file.
- Cover offline, timeout, crash and not-found.

## Rate limit
1. A 429 from the main model is retried once on the backup model, for extraction, translation and chat (every chat step).
2. A 503 still goes to the backup, as today. No other status does.
3. A "daily limit" is a 429 whose response body contains `PerDay`.
4. The user is told the daily limit (`busyToday`) only when both models are out: main is a daily 429 and the backup also answers a daily 429. Which error is reported when both fail:
   - Main per-minute 429 or 503, backup anything: the main model's (a 429 reads `busy`, "try again in a minute"; a 503 gives the generic failure text).
   - Main daily, backup per-minute 429: the backup's, so `busy` (it recovers sooner).
   - Main daily, backup 503: the backup's, so the generic failure text.
   - Main daily, backup any other status: the main model's, so `busyToday`.
5. `/api/extract`, `/api/chat`, `/api/translate` answer both cases with HTTP 429 and the matching text in the request's language.
6. No route or client logs the error object or its response body.

## Upload retry
7. After a network failure, timeout, offline, HTTP 429 or HTTP >= 500, "Try again" resends the same (already compressed) file without opening the picker, in the currently selected language.
8. After any other failure (wrong type, too large, unreadable, not a report, no results, image compression failed), "Try again" only closes the message.
9. The file is held in component memory only. It is never written to `sessionStorage` or any other storage. Closing the error, switching language, "Start over" or choosing a new file drops it.

## Offline and timeout
10. A request that fails while `navigator.onLine` is false shows the offline message (upload and chat).
11. A request with no complete response after 65 s is aborted and shows the timeout message (upload, chat, translate). HTTP 504 shows the same message, even though its body is not JSON.
12. "Start over", unmount and closing still cancel silently: no error message.
13. A failed translation shows the server's message (so a limit reads as a limit), or the offline/timeout message, otherwise the current `translateFailed`. "Try again" still works, and a timeout does not block later translations.

## Crash and not-found
14. A render crash shows a friendly Eva screen in the session's language with "Try again" and "Start over". "Start over" asks for confirmation, clears the session and reloads, so a bad session cannot trap the user. It never shows the error's message or stack.
15. An unknown URL shows a friendly not-found screen with text in English and Hindi and a link home.

## Phone sizes
Sizes: 320x568 and 375x800. Languages: English and Hindi. Screens: home, loading, upload error, lab report, scan report, chat with messages, chat error, not-found.

16. No horizontal page or chat overflow.
17. Every button, standalone link and form control is at least 44x44 px. Inline citation links inside a sentence are exempt.
18. With the chat open in a 320x420 viewport (keyboard up), the input and send button are fully visible and the message log is at least 120 px tall. The privacy note stays reachable.
19. With the root font size at 200% at 375x800, nothing overflows horizontally and every control stays usable.
20. All new text is in `COPY.en` and `COPY.hi`, and passes `findUnsafe`.

## Edge cases
- Both models limited: two provider calls per user action, never more (no loop).
- Extraction with invalid output still retries as today; a 429 ends it at once.
- Limit hit after chat text already streamed: unchanged, generic chat error plus "Try again".
- Retry pressed twice quickly: one request.
- Offline but `navigator.onLine` true (captive portal, dead wifi): generic message, or timeout after 65 s.
- Daily quota resets on Google's clock (US Pacific), so the wording says "later today or tomorrow", with no exact time.

## Out of scope
Countdown timers, automatic retry, request queueing, per-user throttling, service worker, PWA manifest, visual redesign.
