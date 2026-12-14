# Mission

Eva is an AI voice assistant and chatbot that helps people understand their own medical reports and scans, and prepare questions for their doctor.

Core principle: **Report says → Eva explains → Doctor decides.**

## Problem
- Patients get reports full of jargon and numbers they can't interpret.
- They end up searching, asking a generic chatbot, or relying on others.
- Eva starts from the patient's actual report, so they don't need to know what to ask.

## Users
- Indian patients and family caregivers, including seniors, who just received a lab report or scan.
- Used right after getting the report, before the doctor visit, a few times a month.

## Success outcome
- Within ~2 minutes of uploading a blood report (PDF or phone photo), the user sees each value in plain language, with its normal range and a high/low/normal flag.
- They can ask follow-up questions by typing or speaking.
- Eva ends with 3–5 questions to ask their doctor.

## Scope (v1)
- Input: lab report as PDF or photo; scan images (X-ray, CT, MRI), with or without a written report.
- Output: plain-language explanation, context, chat, voice, doctor questions.
- Scan images: Eva says what the scan type is and what the image *appears* to show, in hedged wording, labelled as an AI observation, never as a report fact or diagnosis. It always says a doctor/radiologist must read the scan.
- English first; Hindi later.

## Non-goals
- Eva is not a doctor. Chat may discuss diagnosis and dosing as general information, cited when sources are found; the report explanation does not.
- No definitive findings from image-only input.
- No video (sonography etc.): not in the DPR beyond "multimodal expansion", and free-tier limits rule it out.
- No accounts, no saved Health Vault, no server-side storage of reports.
- No multi-report comparison beyond the current browser session, no family profiles, payments, ABHA/ABDM integration (DPR later phases).
- Not a medical device; the UI says so.

## Hard constraints
- Budget: ₹0. Vercel Hobby plus free-tier model API.
- One Vercel project, one URL.
- Every explanation carries a "not medical advice" disclaimer; report facts are kept separate from general educational context.
- Critically high/low values trigger "see a doctor promptly" wording.
- No report content in logs or analytics. Tell the user their upload goes to the model provider (Google).
- Deadline: none set.

## Source documents
- `EVA - DPR REPORT.pdf`, `EVA kregi aapki SEVA.pptx` (repo root). Inspiration: github.com/HrithikRai/healthvault.ai.
