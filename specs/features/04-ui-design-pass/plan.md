# 04-ui-design-pass: plan

## Approach
- Presentation-only refactor of `app/`. Data flow, API and `lib/` stay as they are; `report-view.tsx` keeps using `factsLine`, `DISCLAIMER`, `URGENT_TEXT`, `URGENT_SUMMARY_LINE`, `FALLBACK_NOTE` from `lib/copy.ts` so safety wording is not re-typed.
- Styling: plain CSS in `app/globals.css` with CSS variables as design tokens, plus CSS Modules or class names per component. No Tailwind/UI kit (not installed; avoids new deps beyond `motion`).
- Motion: `motion` package (framer-motion) for card stagger, expand/collapse and mascot moods; `useReducedMotion()` plus a CSS `@media (prefers-reduced-motion)` guard.
- Mascot: one SVG component with mood props; CSS keyframes for idle/blink; `motion` for happy bounce.
- Keep pure helpers testable: group/sort logic and range-bar position in `lib/report-layout.ts` (unit-tested, no React).
- Mood derivation also pure (`moodFor(state, report)`) in the same file.
- Respect `AGENTS.md`/Next 16 notes: read the relevant guide in `node_modules/next/dist/docs/` before touching `layout.tsx` fonts or client/server boundaries.

## Files to touch
- `package.json`: add `motion`.
- `app/globals.css`: tokens, base styles, utility classes, reduced-motion guard; drop the dark-mode block.
- `app/layout.tsx`: display font via `next/font/google` (pick one bold rounded face, e.g. a Fredoka/Baloo-style font; confirm it exists in `next/font/google`), theme-color meta.
- `app/page.tsx`: hero, 3-step strip, server-rendered shell.
- `app/eva.tsx` (new): mascot SVG + moods.
- `app/upload.tsx`: state machine `idle | loading | error | done`, dropzone, drag-over, staged loading messages, retry, focus management.
- `app/report-view.tsx`: summary hero, groups, expandable cards, range bar, urgent banner.
- `lib/report-layout.ts` + `lib/report-layout.test.ts` (new): `groupValues`, `rangePosition`, `moodFor`.
- `tests/e2e/report.spec.ts`: update selectors for collapsed/expanded cards; add mobile viewport and reduced-motion cases.
- `specs/roadmap.md`: tick item 4.

## Steps (verify each before the next)
1. `npm i motion`. `npm run build` still passes.
2. TDD `lib/report-layout.ts`: grouping (attention / good / no-range, urgent first, stable order), `rangePosition` (inside, below low, above high clamped, null range, null numericValue, low==high), `moodFor`. `npm test`.
3. Tokens + base CSS + fonts (`globals.css`, `layout.tsx`). Check contrast of every token pair listed in a comment against 4.5:1 / 3:1.
4. `app/eva.tsx` with four moods. Throwaway check: render all four on the home page temporarily, eyeball, remove.
5. Home: `page.tsx` hero + steps; `upload.tsx` dropzone with drag-over, camera/gallery input, 4 MB rule, disabled-while-loading. Check at 375x667.
6. Loading: staged messages (timer cleaned up on unmount/response), Eva `reading`, `aria-live`.
7. Errors and retry: concerned Eva, `role="alert"`, "Try again", focus management.
8. Report view: summary hero, groups, collapsed card with chip + range bar + urgent banner, expand with `aria-expanded`, urgent starts expanded, stagger entrance.
9. Reduced motion: CSS guard + `useReducedMotion`; verify with emulated media.
10. Update Playwright tests; add 375px viewport run and reduced-motion case.
11. `npm run lint && npm test && npm run build && npm run e2e`; manual run per `validation.md`.
12. Tick roadmap item 4.

## Out of scope
Chat, doctor questions, voice (items 5-7); dark mode; Hindi/i18n; sample-report button; sound; illustrations beyond the mascot; changing any wording in `lib/copy.ts` or prompts; PWA/offline.

## Risks
- Playful style vs. medical gravity: mitigated by mascot `concerned` mood and a calm, non-red-alarm treatment for "needs attention" (only `urgent` gets the strongest color).
- Display font availability in `next/font/google` and bundle weight: pick one family, <= 2 weights, `display: swap`.
- `motion` adds ~50 KB client JS; use `LazyMotion` + `m` components if the bundle is noticeably heavy (check build output).
- Expandable cards hide the facts/context text, so existing e2e assertions on counts change; update them deliberately, not by loosening checks.
- Disclaimer and Google-upload notice must never be pushed below the fold or hidden by styling.
