# Roadmap

Each item ships and tests on its own. Phase 1 is the thinnest end-to-end slice.

## Phase 1: Upload → explanation

- [x] 1. Skeleton: Next.js app on Vercel with health-check page, `GEMINI_API_KEY` env var, live URL.
- [ ] 2. Report extraction: upload PDF/photo, return Zod-validated values (name, value, unit, range, flag).
- [ ] 3. Plain-language explanation per value, report facts separate from general context, with disclaimer and urgent-value wording.

## Phase 2: Talk to Eva

- [ ] 4. Streaming text chat grounded in the extracted report.
- [ ] 5. Doctor-question generator: 3–5 questions after the explanation.
- [ ] 6. Voice: speech-to-text input and spoken replies, text fallback.

## Phase 3: Scans, trust, polish

- [ ] 7. Scan image explanation: hedged, AI-observation wording, with or without a written report; never a definitive finding.
- [ ] 8. Safety pass: refusal tests for diagnosis/dosing requests, urgent-value handling, visible privacy note.
- [ ] 9. Static reference-range table to cross-check the model's flags.
- [ ] 10. Hindi support for explanation and voice.
- [ ] 11. Mobile polish plus clear rate-limit and error states for the free tier.

## Later (needs a database, breaks the free single-deploy constraint)

- Accounts and Health Vault, multi-report comparison, family profiles, ABHA/ABDM, payments, video.
