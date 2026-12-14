# 07-scan-explanation: requirements

## Upload and classification
1. The existing upload box accepts a lab report, a written scan report (X-ray, CT, MRI, ultrasound) or a scan image, as PDF or photo, with the current type and size limits.
2. Lab reports behave exactly as before.
3. A file with a radiologist's written findings is a written scan report, even if it also contains pictures.
4. A scan film or screenshot with no written findings is a scan image, even if it carries printed labels.
5. Anything else returns 422 "This doesn't look like a lab report or a scan." A lab report with no values, or a written scan report with no findings, also returns 422 ("I couldn't find any results in this report.").
6. One model call per upload (one retry on invalid output, as today).
7. No patient identity (name, age, sex, ID, phone, hospital, doctor) is output in any field, including quotes and text burned into images.

## Written scan report
8. Each finding or impression is shown as a verbatim quote under "Your report says", with the plain-language explanation separately under "In plain words".
9. The explanation only restates the report: it adds no new finding, cause, treatment or reassurance. It may name a condition only if the quoted text does.
10. A summary and the disclaimer are shown, as for lab reports.
11. If the summary or any explanation is missing or fails `findUnsafe`, all explanations and the summary are dropped, the quotes stay, and `FALLBACK_NOTE` wording adapted to scans is shown.

## Scan image
12. The screen shows, labelled "AI observation, not a diagnosis. I can be wrong.": "This appears to be a {type} of the {body part}" and, if any, the structures it appears to show.
13. At most one area line: "One area may be worth asking your doctor about: {location}." The app writes the sentence; without a location it reads "One area may be worth asking your doctor about."
14. It always shows: "A doctor or radiologist must read this scan. I cannot tell whether anything is wrong, or that nothing is."
15. No model-written sentence or summary is shown for an image.
16. The prompt forbids disease and injury names and verdicts such as "normal" in the type, body part, structures and location. The app does not filter this text.
17. No app-written text or styling on an image result says or implies the scan is normal, including Eva's mood (never "happy").

## Urgency
18. Written report judged serious or urgent: banner "Your written report mentions something that may need prompt attention. Please see a doctor promptly."
19. Image judged possibly urgent: banner "Something here may need prompt attention. I could be wrong, so please have a doctor look at this scan promptly." It shows even without an area location, and even when explanations failed for a written report (req 11).
20. An urgent scan sets Eva's mood to "concerned".

## Session and chat
21. Scans count toward the 5-report limit, survive reload, and are cleared by Start over. Sessions saved before this change still load.
22. Chat receives, for written reports, the type, body part and quotes; for images, the type, body part, structures, area and urgent flag, marked "unconfirmed AI observation". The image file is never sent to chat.
23. The chat prompt requires: image observations are never stated as fact; no condition is inferred from them; if asked, Eva says it cannot see the picture in chat and a radiologist must read it; it never says the scan is normal.
24. A session with only scans can use chat, and a chat request with any stored scan passes validation (findings capped at 50, structures at 20, each string at 1000 characters).
25. The chat privacy sentence mentions scan report text and scan observations.

## General
26. No report or scan content is logged.
27. Home and upload copy mention scans. No horizontal overflow at 320 px.

## Edge cases
- Selfie, meal photo, prescription, unrelated PDF: `other` (req 5).
- Blurry or rotated scan image: type and body part may be null; show "This appears to be a medical scan." plus reqs 12 and 14.
- Image where every text field is null or empty: still a valid result with the fixed lines.
- Model sets `kind` to a scan but `scan` is null: treated as invalid output (retry, then 502).
- Multi-page scan report: findings from all pages, in order.
- Sonography still image: treated as a scan image. Video stays out of scope.
