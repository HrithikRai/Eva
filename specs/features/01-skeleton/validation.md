# 01-skeleton: validation

## Automated (local)
- `npm install` completes with no errors.
- `npm run lint` passes.
- `npm test` passes. Tests in `lib/env.test.ts` cover:
  - key undefined → false
  - key `""` → false
  - key `"   "` → false
  - key `"abc"` → true
- `npm run build` succeeds.

## Manual (local)
1. `npm run dev`, open http://localhost:3000: the page shows "Eva" and the one-line description.
2. With no `.env.local`: `curl http://localhost:3000/api/health` returns `{"ok":true,"geminiKeyConfigured":false}`.
3. Add `GEMINI_API_KEY=test` to `.env.local`, restart: the response shows `geminiKeyConfigured":true`, and the value `test` appears nowhere in the response.
4. `curl -X POST http://localhost:3000/api/health` returns 405.

## Key-leak check
- After `npm run build`, run a search of `.next/static` for the key value from step 3 (for example `grep -r "test" .next/static` using a more unique value such as `leakcheck123`): no match.
- `git grep GEMINI_API_KEY` shows only `.env.example`, `lib/env.ts`, docs and specs, never a real key.

## Live (Vercel)
1. Push to `main`; the Vercel deployment finishes green.
2. Open the production URL: the page renders.
3. `curl https://<production-url>/api/health` returns `{"ok":true,"geminiKeyConfigured":true}`.
4. Push a branch; Vercel creates a preview URL whose health route also reports `true` (proves the Preview env var).

## Done when
- All requirements 1–10 in `requirements.md` are met and roadmap item 1 is ticked.
