# Roadmap

Each item ships and tests on its own. Phase 1 is the thinnest end-to-end slice.

## Phase 1: Upload → explanation

- [x] 1. Skeleton: Next.js app on Vercel with health-check page, `GEMINI_API_KEY` env var, live URL.
- [x] 2. Report extraction: upload PDF/photo, return Zod-validated values (name, value, unit, range, flag).
- [ ] 3. Plain-language explanation per value in a warm, humble voice (concern for what needs attention, appreciation for what is good), report facts separate from general context, with disclaimer and urgent-value wording. Simple card UI.
- [ ] 4. UI design pass: a distinctive, interactive, lovable interface (visual identity, motion, friendly loading and empty states, mobile-first) that carries Eva's personal, caring tone. Replaces the plain item 3 cards.

## Phase 2: Talk to Eva

- [ ] 5. Streaming text chat grounded in the extracted report.
- [ ] 6. Doctor-question generator: 3–5 questions after the explanation.
- [ ] 7. Voice: speech-to-text input and spoken replies, text fallback.

## Phase 3: Scans, trust, polish

- [ ] 8. Scan image explanation: hedged, AI-observation wording, with or without a written report; never a definitive finding.
- [ ] 9. Safety pass: refusal tests for diagnosis/dosing requests, urgent-value handling, visible privacy note.
- [ ] 10. Static reference-range table to cross-check the model's flags.
- [ ] 11. Hindi support for explanation and voice.
- [ ] 12. Mobile polish plus clear rate-limit and error states for the free tier.

## Later (needs a database, breaks the free single-deploy constraint)

- Accounts and Health Vault, multi-report comparison, family profiles, ABHA/ABDM, payments, video.
