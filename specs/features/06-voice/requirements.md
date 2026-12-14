# 06-voice: requirements

Roadmap item 6: speech-to-text input and spoken replies in the chat, text fallback.

## Decisions
- Browser only: Web Speech API (speech-to-text) and `speechSynthesis` (text-to-speech). No new dependency, API route or model call.
- Dictated words go into the question box. The user checks them and taps Send.
- Eva reads a reply aloud by itself only when the question used the mic. Every reply also has a Listen button.
- Chat only. Report cards get no Listen button.
- English only, `en-IN`. Hindi is item 8.

## Microphone
1. The chat form has a mic button (>= 44px, `aria-pressed`, label "Speak your question" / "Stop listening"). It is absent when the browser has neither `SpeechRecognition` nor `webkitSpeechRecognition`.
2. Tapping it starts recognition (`lang: "en-IN"`, interim results, not continuous). Words appear in the question box as they are heard, after any text already there, cut at 2000 characters.
3. While listening, "Listening…" is visible (`role="status"`) and the box is read-only.
4. Recognition ends after a pause or a second tap. Heard text stays in the box. Nothing is sent by itself.
5. Sending while listening stops recognition and sends what is in the box. Late results never refill the cleared box.
6. The mic is disabled while a reply is loading. Starting it stops any speech.
7. Errors show one line near the form, cleared on the next mic tap or send:
   - `not-allowed`, `service-not-allowed`: "The microphone is blocked. Allow it in your browser, or type your question."
   - `no-speech`: "I didn't hear anything. Tap the mic to try again."
   - anything else except `aborted`: "Voice input isn't working right now. You can type your question."
   - `aborted`: nothing.

## Spoken replies
8. Each finished assistant reply has a "Listen" button (>= 44px) that becomes "Stop" while that reply plays. Only one reply plays at a time. No button without `speechSynthesis`.
9. A question that used the mic (even if then edited) has its reply read aloud when the stream ends. Typed questions and starters stay silent. Emptying the box by hand resets this.
10. "Try again" keeps the setting of the failed question. After a reload it is silent.
11. Spoken text omits citation markers (`[1]`) and the source list.
12. Long replies are spoken in pieces of at most 200 characters, split at sentence ends, else at spaces. Decimals such as "12.5" are not split.
13. Speech stops on: Stop, closing the dialog, sending a new question, starting the mic, "Start over", leaving or reloading the page.
14. A reply that finishes after the dialog was closed is not read aloud, then or on reopening.

## Fallback and privacy
15. With no voice support, a blocked mic or a failed voice, typed chat works as before.
16. The chat note adds: "If you use voice, your browser's speech service (from Google, Apple or Microsoft, for example) may receive what you say and the replies read aloud."
17. No audio or transcript is stored or logged by the app.

## Edge cases
- Mic tapped twice quickly: one recognition session.
- Recognition ends with nothing heard: the box keeps its earlier text.
- Failed or empty reply: nothing is spoken.
- A `speechSynthesis` error: the button returns to "Listen"; the text stays.
- Old utterance callbacks never change the state of a newer one.
- Every dictated question is on screen before it is sent, so a mishearing can be fixed.

## Out of scope
Listen buttons on report cards, hands-free conversation mode, wake word, voice or speed picker, Hindi (item 8), server-side speech models.

## Known limits
- Recognition needs HTTPS (or localhost) and a network. It works best in Chrome and Edge; Firefox has none.
- Recognition often mishears medical terms.
- Voice quality depends on the device. Without an `en-IN` voice the browser picks another.
- iOS allows speech only after a tap; the send tap unlocks it (req 9). Check on a real iPhone.
- Screen reader users who dictate may hear a reply twice (live region and speech).
