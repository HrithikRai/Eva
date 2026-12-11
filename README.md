# Eva

Explains medical reports in plain language. See `specs/`.

- `npm install`, then copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`.
- `npm run dev` / `npm run build` / `npm run lint` / `npm test`.
- Health check: `GET /api/health`.
- Deploy: import the GitHub repo into Vercel, set `GEMINI_API_KEY` (Production and Preview).
