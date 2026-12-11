# 01-skeleton: plan

## Approach
- Scaffold with `create-next-app` (TypeScript, App Router, ESLint, npm, default styling, no `src/` ambiguity: keep `app/` at root unless the scaffold picks `src/`; follow whatever it generates).
- Put the key check in a tiny pure function so it is unit-testable without running the server.
- Add Vitest now so every later item has a test runner. Playwright waits for the first e2e flow.
- Deploy through GitHub → Vercel import; no `vercel.json` needed.

## Files to touch
- `package.json`: scripts (`dev`, `build`, `lint`, `test`), `engines.node`.
- `app/page.tsx`: placeholder page.
- `app/api/health/route.ts`: GET handler.
- `lib/env.ts`: `isGeminiKeyConfigured(env = process.env): boolean`.
- `lib/env.test.ts`: unit tests.
- `vitest.config.ts`, `tsconfig.json` (strict on).
- `.env.example`, `.gitignore` check.
- `README.md`: 5 lines on run/deploy.

## Steps
1. Scaffold the app in the repo root without overwriting `specs/`, `CLAUDE.md`, the DPR PDF or the PPTX. Scaffold in a temp folder and move files in if the tool refuses a non-empty directory.
2. Confirm `strict: true`; set `engines.node`; confirm `npm run dev` shows the default page.
3. Write `lib/env.ts` and its tests first (empty, whitespace, undefined, set), watch them fail, then make them pass.
4. Add `app/api/health/route.ts` using `isGeminiKeyConfigured`; return `{ ok: true, geminiKeyConfigured }`.
5. Replace the default page with the placeholder (requirement 2); delete scaffold boilerplate assets not used.
6. Add `.env.example`; verify `.gitignore` covers `.env*.local`.
7. Run lint, test, build locally.
8. `git init`, commit, create the GitHub repo, push `main`.
9. In Vercel: import the repo, set `GEMINI_API_KEY` (Production and Preview), deploy.
10. Run the live checks in `validation.md`, then tick roadmap item 1.

## Manual steps you must do
- Create the GitHub repo and the Vercel project (needs your accounts).
- Create a free Gemini API key at Google AI Studio and paste it into Vercel env vars. Never commit it.
