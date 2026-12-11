# 01-skeleton: requirements

Roadmap item 1: Next.js app on Vercel with health-check page, `GEMINI_API_KEY` env var, live URL.

## Requirements
1. The repo is a Next.js App Router project in strict TypeScript, using npm, with `engines.node` pinned to the current LTS.
2. `/` renders a page showing "Eva" and one line saying what Eva is (explains medical reports; not medical advice).
3. `GET /api/health` returns HTTP 200 and JSON `{ "ok": true, "geminiKeyConfigured": boolean }`.
4. `geminiKeyConfigured` is `true` only when `process.env.GEMINI_API_KEY` is a non-empty string. The key value never appears in any response, log or client bundle.
5. `/api/health` makes no network call to Gemini or any other service.
6. `.env.example` lists `GEMINI_API_KEY=`; `.env*.local` is git-ignored.
7. `npm run dev`, `npm run build`, `npm run lint` and `npm test` all work from a clean checkout after `npm install`.
8. The repo is pushed to GitHub and imported into one Vercel project; a push to `main` produces a live production URL.
9. `GEMINI_API_KEY` is set in Vercel project environment variables (Production and Preview).
10. The live `/api/health` shows `geminiKeyConfigured: true`; the live `/` renders.

## Edge cases
- Key missing or empty string: health returns 200 with `geminiKeyConfigured: false` (not an error).
- Key set to whitespace only: treated as not configured.
- Non-GET methods on `/api/health`: 405 (Next default for a route exporting only GET).
- The key must not be prefixed `NEXT_PUBLIC_`, since that would ship it to the browser.

## Out of scope
- Any Gemini call, upload, chat, voice, UI beyond the placeholder page, Playwright (arrives with the first end-to-end flow, item 2 or 3), custom domain.
