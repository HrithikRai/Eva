export const EXTRACT_PROMPT = `You read a medical lab report (PDF or photo) and copy out its test results exactly as printed.

Rules:
- Set isLabReport=false and values=[] if the file is not a lab report (a scan or X-ray image, a photo of a person, an unrelated document), or has no test results.
- Extract only what is printed. Never infer, guess or calculate a missing value, range, unit or flag. Omit anything unreadable.
- Do not interpret or explain anything.
- Ignore and never output patient name, age, sex, phone, address, doctor, lab name or any ID.
- Keep tests in report order, across all pages. Keep duplicate test names.
- value: exactly as printed (e.g. "<0.5", "Negative"). numericValue: the number if the value is numeric, else null.
- rangeText: the reference range as printed, else null. rangeLow/rangeHigh: numeric bounds. "<200" -> rangeHigh 200, rangeLow null. ">40" -> rangeLow 40. If the range has age/sex variants, keep the text and set bounds null unless one set clearly applies.
- printedFlag: "high" or "low" only if the report itself marks the result (H, L, High, Low, arrows, asterisk); "normal" only if it explicitly prints a normal marker; otherwise null.`;
