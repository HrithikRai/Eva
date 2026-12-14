# Tech stack

Why not the DPR/healthvault stack (Flask, FastAPI WebSockets, LangChain, ChromaDB): it needs a long-running Python server and on-disk vector DB. Vercel Hobby is serverless-only, and one URL is a hard constraint.

## Stack
- App: Next.js (App Router), TypeScript strict. UI and API routes in one repo, one deploy.
- LLM: Google Gemini free tier via Vercel AI SDK. Reads PDFs and images directly (no separate OCR), returns structured JSON, streams chat.
- Provider swap: all model calls go through one small module so Groq or another provider can replace Gemini.
- Voice: browser Web Speech API (speech-to-text) and `speechSynthesis` (text-to-speech). Best in Chrome/Edge. Text chat always works as fallback.
- Data store: none. Report data and chat live in the browser's `sessionStorage` until the tab closes; API routes are stateless.
- Grounding: bundled static JSON of reference ranges for common lab tests (Phase 3). Keeps report facts separate from general context.
- Deploy: Vercel Hobby, single project. `GEMINI_API_KEY` as a Vercel env var. Stream responses to stay inside function timeouts.

## Conventions
- Zod schemas on every API input and every LLM output; reject and retry on invalid output.
- Prompts live in one `prompts/` folder; they encode "explain, don't diagnose" for the report explanation (chat may discuss diagnosis and dosing) and the image-only hedging rule.
- Compress uploaded images in the browser (Vercel body limit ~4.5 MB).
- Never log report content.
- Mobile-first UI.

## Testing
- Vitest: range/flag logic, schema validation, safety wording.
- Playwright: one end-to-end run with a sample report.
- LLM is mocked in tests; safety wording gets dedicated cases.

## Known risks
- Gemini free-tier rate limits, and inputs may be used by Google; surface this in the UI.
- Web Speech support varies by browser.
- Free-tier model has no medical-image accuracy guarantee.
