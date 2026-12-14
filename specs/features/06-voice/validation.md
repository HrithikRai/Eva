# 06-voice: validation

## Commands (all must pass)
```
npm test
npm run lint
npx tsc --noEmit
npm run build
npm run e2e
```

## Tests to add
`lib/speech.test.ts` (Vitest, stubbed `speechSynthesis` and `SpeechSynthesisUtterance`)
- `[1][2]` removed; "12.5 g/dL" stays in one piece (reqs 11, 12)
- every chunk <= 200 chars, including one long sentence with no punctuation; no words lost (req 12)
- empty input gives no chunks
- `speak` uses `en-IN`; `onDone` fires once, after the last chunk or on error
- after `stopSpeaking` or a newer `speak`, old callbacks do nothing

`tests/e2e/voice.spec.ts` (fakes on `window` record `speak`/`cancel` and let the test emit results and errors)
- dictation fills the box after typed text; no request until Send (reqs 2, 4)
- dictate, Send: the reply is spoken without `[1]`; typed question and starter: not spoken (reqs 9, 11)
- Send while listening sends the text; a late result leaves the box empty (req 5)
- mic disabled while a reply is pending (req 6)
- `not-allowed` and `no-speech` show their lines; typing still sends (reqs 7, 15)
- Listen becomes Stop; only one reply plays; closing the dialog cancels (reqs 8, 13)
- dictate, Send, close before the reply arrives: nothing spoken (req 14)
- dictate, Send, 500, "Try again": the reply is spoken (req 10)
- recognition and synthesis removed: no mic, no Listen, chat works (reqs 1, 8, 15)
- privacy sentence visible; 320x640 has no horizontal overflow and all three form controls in view (reqs 16, 1)

`tests/e2e/chat.spec.ts` must pass unchanged. If the Listen button changes a reply's `toHaveText`, render it outside `.bubble`.

## Live checks (`npm run dev`, real `GEMINI_API_KEY`, sample report)
1. Chrome desktop: tap mic, allow, ask "What does my haemoglobin mean?". Words appear, fix if needed, Send: the reply is read aloud.
2. Tap Stop, then Listen: it replays from the start. Close the dialog mid-speech: silence.
3. Ask for a long answer ("Explain all my results"): it is read to the end.
4. Type a question: silent.
5. Block the mic in site settings: the message appears, typing works.
6. Reload mid-speech: silence.
7. Firefox: no mic button, chat works.

## Deploy (Vercel preview, real phones)
- Android Chrome: checks 1-3; the mic does not pick up Eva's own voice.
- iPhone Safari (if available): check 1. The automatic reading is the part most likely to fail; say so if it was not tested.
