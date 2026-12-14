# 06-voice: plan

## Approach
All in the browser. One small module, `lib/speech.ts`, wraps the two Web Speech APIs; `app/chat.tsx` uses it. The server, prompts and session schema do not change. "Came from the mic" is a ref, not saved state.

## Files
| File | Change |
|------|--------|
| `lib/speech.ts` (new) | `speechChunks(text)` (pure: strip `[n]`, split); `getRecognition()` returning the constructor or null, with a minimal local type (TypeScript's DOM lib has none); `speak(text, onDone)`; `stopSpeaking()` |
| `lib/speech.test.ts` (new) | chunking and `speak`/`stopSpeaking` with a stubbed `speechSynthesis` |
| `app/chat.tsx` | mic button, listening and error states, Listen/Stop per reply, auto-speak, stop-speech hooks |
| `lib/copy.ts` | mic error lines; voice sentence appended to `CHAT_PRIVACY` |
| `app/globals.css` | mic button (pressed state), listen button, status line |
| `tests/e2e/voice.spec.ts` (new) | fake recognition and synthesis via `page.addInitScript` |
| `specs/roadmap.md` | tick item 6 when validation passes |

## Steps
Each step ends green on `npm test`, `npm run lint`, `npx tsc --noEmit`.

1. `speechChunks` with its tests, written first (reqs 11, 12).
2. `speak` / `stopSpeaking` with tests: queue one utterance per chunk, `lang = "en-IN"`, `onDone` once after the last chunk or on error. A counter makes callbacks from a cancelled run do nothing.
3. Listen/Stop button in `Reply`; `speaking` index state in `Chat`. Check by hand: play, stop, switch replies (req 8).
4. Stop hooks: dialog `onClose`, `send`, unmount, `pagehide` (Chrome can keep talking after a reload) (req 13).
5. Mic button and recognition: one instance in a ref; on result, set input to earlier text plus transcript; `abort()` and detach handlers on send, close and unmount (reqs 1-7).
6. Auto-speak: a `spoken` ref set by dictation, read in `send`, kept for retry. In the send tap, when set, `speak` an empty utterance to unlock iOS. After `onMessages`, speak if set and the dialog is still open (reqs 9, 10, 14).
7. Copy and styles; check 320px (reqs 16, 1).
8. `tests/e2e/voice.spec.ts`, then the live checks in validation.md.
