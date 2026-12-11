# 04-ui-design-pass: validation

## Automated
Run from repo root:
```
npm run lint
npm test
npm run build
npm run e2e
```
All green. `npm test` must include existing suites unchanged (req 31).

### Unit tests to add: `lib/report-layout.test.ts`
- `groupValues`: attention group = flag high/low or urgent; urgent first; normal -> good; unknown -> no-range; relative order preserved; empty input -> no groups.
- `rangePosition`: inside range -> 0..1 fraction; below low and above high clamp to ends; `range` null, `numericValue` null, or missing low/high -> `null`; `low === high` does not divide by zero.
- `moodFor`: loading -> reading; error -> concerned; report with urgent -> concerned; `explained:false` -> concerned; clean report -> happy; no state -> idle.

### E2E (Playwright, `/api/extract` stubbed, no real model)
Update `tests/e2e/report.spec.ts`:
- Explained report: summary visible; 3 `article`s; urgent card shows "see a doctor promptly" while collapsed and starts expanded; normal and high cards start collapsed (facts text not visible); clicking a card header expands it and shows "What your report says" and "Good to know (general information)"; `aria-expanded` toggles; disclaimer text appears twice; Google upload notice visible.
- Group headings: "Needs attention" and "Looking good" present, "No range to compare" absent when no unknown values.
- Unknown-range case: no range bar, "No range given in your report" visible, no urgent UI.
- `explained:false`: fallback note visible, cards still render.
- Error case: stub 500 with `{error}` -> message with `role=alert`, "Try again" returns to the empty state.
- Loading: delay the stub ~1.5 s, assert a loading message is visible and the input is disabled, then the report appears.
- Mobile project/viewport 375x667: home page shows hero, upload target, and privacy line without scrolling; `document.documentElement.scrollWidth <= 375`.
- Reduced motion: `page.emulateMedia({ reducedMotion: "reduce" })`, cards visible immediately (no hidden/opacity-0 state after load).
- Keyboard: Tab to a card header, press Enter, card expands.

## Manual
1. `npm run dev`, open http://localhost:3000 in Chrome with DevTools device mode at 375x667, then 768 and 1280.
2. Home: Eva idle animates, copy reads warm, upload target is big, privacy and not-medical-advice lines visible without scrolling, 3-step strip present. No horizontal scroll at 320px.
3. Drag a PDF over the target (desktop): drag-over state shows; drop uploads. Drop a `.txt`: friendly error, Eva concerned, "Try again" works.
4. Upload a real sample report (`tests/fixtures/sample-report.pdf`, real model): loading messages advance, Eva reading; report appears with stagger; groups ordered; urgent value (if any) banner visible while collapsed.
5. Tap/click through cards; expand/collapse animates; several can be open; range bar marker looks right for an in-range, a high and a low value.
6. Phone check: open the dev URL on a real phone on the same network (or the Vercel preview) and upload a photo from camera and from gallery.
7. Keyboard only: Tab through upload, cards, retry; focus ring always visible.
8. Screen reader spot-check (NVDA or VoiceOver): mascot not announced, loading messages announced, chip text read, errors announced.
9. OS "reduce motion" on: no bobbing, no stagger, instant expand.
10. Lighthouse (mobile) on the home page: Accessibility >= 95, no CLS > 0.1. Check `npm run build` output for first-load JS; note the size added by `motion`.
11. Confirm DevTools Network shows only `/api/extract` for data, and the server console logs no report content.
