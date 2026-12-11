# 04-ui-design-pass: requirements

Scope: presentation only. No change to API, schemas, prompts, safety or copy logic (`lib/copy.ts`, `lib/safety.ts`, `lib/explain.ts` untouched). Roadmap item 4.

## Decisions (from clarifying questions)
- Personality: playful and bold.
- Report layout: summary hero + tap-to-expand value cards.
- Character: inline SVG blob mascot drawn in code, with moods.
- Motion: `motion` package (framer-motion's current name) added as a dependency.
- Empty state: hero, drag-drop/camera upload, 3-step strip. No sample report.

## Visual identity
1. A design-token layer in `app/globals.css` (CSS variables): colors, radii, shadows, spacing, type scale. No inline `style={{}}` color/size literals remain in `app/*.tsx` except dynamic values (e.g. range-bar position).
2. Bold palette: one saturated brand color, one accent, a warm off-white background, and distinct status colors for normal / needs-attention / urgent. Text contrast >= 4.5:1 (body) and >= 3:1 (large text, UI borders) on every surface.
3. A display font for headings and the wordmark, Geist (already loaded) for body, both via `next/font`. No external font CSS links.
4. Dark mode: not supported in this item. Set `color-scheme: light` so the page does not render half-dark under a dark OS setting (removes the current `prefers-color-scheme` block).

## Eva mascot
5. `app/eva.tsx` exports `<Eva mood="idle|reading|happy|concerned" size?>`, pure inline SVG, no image files, decorative (`aria-hidden`), no text inside.
6. Moods are visibly different (eyes/mouth/animation): idle (gentle bob, blink), reading (eyes move side to side), happy (smile, small bounce), concerned (soft brows, no animation beyond a slow sway). `concerned` is never alarming or scary.
7. Mood mapping: home = idle, loading = reading, report with no urgent values = happy, report with any urgent value or `explained:false` = concerned, error = concerned.

## Home / empty state
8. Hero with wordmark, Eva (idle), and one warm sentence in Eva's voice. The not-medical-advice line and the "your upload is sent to Google's Gemini" line stay visible on the home screen without scrolling at 375x667.
9. One large upload target (min 56px tall, whole area clickable and keyboard-operable). Accepts PDF and images. On touch devices the same input offers camera capture (`accept="application/pdf,image/*"`, no `capture` attribute forced, so gallery and camera both stay available).
10. Desktop drag-and-drop onto the target works and shows a distinct drag-over state. Dropping a non-PDF/non-image file shows the friendly error (req 14), never crashes.
11. A 3-step strip: Upload -> Eva explains -> Ask your doctor. Text only plus simple icons/numbers, not interactive.
12. Existing size rule kept: PDF over 4 MB is rejected client-side with the existing message.

## Loading
13. While the request is in flight: Eva in `reading` mood and a staged message sequence advancing on a timer (e.g. "Reading your report...", "Checking each value...", "Writing it in plain words..."). Messages are announced via `aria-live="polite"`. The last message stays until the response arrives; it never loops back or shows a fake percentage. The upload target is disabled during loading.

## Error and fallback states
14. Errors (upload failure, API error, wrong file type, oversize PDF) show Eva `concerned`, the message text unchanged from the API/current copy, a "Try again" action that returns to the empty state, and `role="alert"`.
15. `explained:false` keeps the existing `FALLBACK_NOTE` text, in a friendly callout with Eva `concerned`; value cards still render.

## Report view
16. Order: disclaimer (top, `DISCLAIMER` exact text) -> summary hero card (Eva + `report.summary`, `data-testid="summary"`) -> "Needs attention" group (flag high/low or urgent) -> "Looking good" group (normal) -> "No range to compare" group (unknown), then disclaimer (bottom). Empty groups are not rendered, no group headings with zero cards.
17. Urgent: the summary shows `URGENT_SUMMARY_LINE` when any value is urgent. Every urgent card shows `URGENT_TEXT` in a prominent banner while collapsed (never hidden behind the expand). Urgent cards sort first in "Needs attention" and use the urgent status color plus an icon (color is never the only signal).
18. Collapsed card shows: name, value + unit, flag chip (high/low/normal, omitted when `unknown`), and a range bar. Tapping anywhere on the header expands it.
19. Range bar: a track with the normal band and a marker at the value's position, clamped to the track ends, with `aria-hidden` plus a text equivalent (`Range: ...` or `No range given in your report`). Not drawn when `range` is null or `numericValue` is null or the range has no low/high pair; text equivalent still shows.
20. Expanded card shows, in this order and labelled exactly as today: "What your report says" (`factsLine(v)`), then "Good to know (general information)" with `aboutTest` and `generalContext` when present. Report facts and general context stay visually separate (different background/label).
21. Expand/collapse is a real `<button>` with `aria-expanded` and `aria-controls`; operable with Enter/Space; visible focus ring. Multiple cards may be open at once. Cards start collapsed, except urgent cards start expanded.
22. Each value is still an `<article>`; headings use a sane hierarchy (one `h1`, `h2` per group, `h3` per card).

## Motion
23. Entrance: staggered fade/slide-up of cards (max total stagger 600 ms regardless of count), expand/collapse height animation, mascot idle animation, button press feedback.
24. `prefers-reduced-motion: reduce` disables all non-essential motion (no stagger, no bobbing, instant expand). Verified in a test.
25. Animations only use transform/opacity (plus height on expand) to stay smooth on low-end phones. No layout shift on first paint of the home screen.

## Mobile-first and accessibility
26. Designed at 375px first; no horizontal scroll from 320px to 1280px. Content max width ~640px, centered on desktop.
27. All tap targets >= 44x44 px. Text >= 16px for body copy.
28. Keyboard: full flow (upload, expand cards, retry) works without a mouse. Focus moves to the report summary (or the error) when it appears.
29. Screen reader: mascot hidden, status chip text is real text, loading messages announced, errors `role="alert"`.

## Unchanged behavior (regression guard)
30. Upload still posts `FormData` `file` to `/api/extract`, images still go through `compressImage`, response shape unchanged. No report content in logs or analytics; no new network calls other than `/api/extract`.
31. All existing `lib/` and route unit tests pass unmodified.

## Edge cases
- 0 values returned: show Eva `concerned` + "I couldn't find any values in this file" style message from the existing API error if it errors; if the API returns an empty `values` array with 200, show the summary/fallback and no group headings.
- 1 value; 40+ values (stagger capped, no jank).
- Very long test names and long range text: wrap, no overflow, no truncation of the flag or value.
- Non-numeric values ("Negative", "Reactive"): no range bar, chip shows flag if known.
- Value outside the displayed range far beyond ends: marker clamps and sits at the end.
- Upload a second file after a result: previous report and error are cleared first (as today).
- User double-drops/clicks while loading: ignored.
- JS slow to hydrate: home content is server-rendered; no flash of unstyled content.
