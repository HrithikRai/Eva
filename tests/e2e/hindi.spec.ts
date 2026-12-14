import { expect, test, type Page } from "@playwright/test";

const report = {
  reportDate: null, summary: "English summary.", explained: true,
  values: [{
    name: "Haemoglobin", value: "9", numericValue: 9, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
    flag: "low", flagSource: "report", urgent: false, aboutTest: "About.", generalContext: "Context.",
  }],
};
const HINDI = ["हिंदी सारांश।", "जाँच के बारे में।", "सामान्य जानकारी।"];

const hindi = (page: Page) => page.getByRole("button", { name: "हिंदी" });
const english = (page: Page) => page.getByRole("button", { name: "English" });
const upload = (page: Page) => page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");

async function start(page: Page, translations: number[] = [200]) {
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  const sent = { extract: [] as string[], translate: 0, chat: [] as { lang: string }[] };
  await page.route("**/api/extract", (r) => {
    sent.extract.push(r.request().postDataBuffer()!.toString());
    return r.fulfill({ json: report });
  });
  await page.route("**/api/translate", (r) => {
    const status = translations[Math.min(sent.translate++, translations.length - 1)];
    return r.fulfill({ status, json: status === 200 ? { texts: HINDI } : { error: "no" } });
  });
  await page.route("**/api/chat", (r) => {
    sent.chat.push(r.request().postDataJSON());
    return r.fulfill({ body: "ठीक है।", contentType: "text/plain; charset=utf-8" });
  });
  await page.goto("/");
  return sent;
}

test("home screen flips to Hindi and a reload keeps it", async ({ page }) => {
  await start(page);
  await expect(english(page)).toHaveAttribute("aria-pressed", "true");
  await hindi(page).click();
  await expect(page.getByText("नमस्ते, मैं Eva हूँ।")).toBeVisible();
  await expect(page.getByText("रिपोर्ट या scan चुनें")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await page.reload();
  await expect(hindi(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("नमस्ते, मैं Eva हूँ।")).toBeVisible();
});

test("a Hindi upload sends lang and shows Hindi app text; Start over keeps Hindi", async ({ page }) => {
  const sent = await start(page);
  await hindi(page).click();
  await upload(page);
  await expect(page.getByText("Eva समझाती है, फ़ैसला आपके डॉक्टर करते हैं।").first()).toBeVisible();
  expect(sent.extract[0]).toMatch(/name="lang"\r\n\r\nhi\r\n/);
  await expect(page.getByRole("heading", { name: "ध्यान देने की ज़रूरत" })).toBeVisible();
  await expect(page.locator(".chip")).toHaveText("कम");
  await page.locator(".card-head").click();
  await expect(page.locator(".facts p")).toContainText("आपका नतीजा 9 g/dL है");
  expect(sent.translate).toBe(0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "फिर से शुरू करें" }).click();
  await expect(hindi(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("नमस्ते, मैं Eva हूँ।")).toBeVisible();
});

test("an English report is translated once, then switching is free", async ({ page }) => {
  const sent = await start(page);
  await upload(page);
  await expect(page.getByText("English summary.")).toBeVisible();
  await hindi(page).click();
  await expect(page.getByText(HINDI[0])).toBeVisible();
  await english(page).click();
  await expect(page.getByText("English summary.")).toBeVisible();
  await hindi(page).click();
  await expect(page.getByText(HINDI[0])).toBeVisible();
  await page.reload();
  await expect(page.getByText(HINDI[0])).toBeVisible();
  expect(sent.translate).toBe(1);
});

test("a failed translation keeps the original and Try again works", async ({ page }) => {
  const sent = await start(page, [502, 200]);
  await upload(page);
  await hindi(page).click();
  await expect(page.getByText("अनुवाद नहीं हो पाया।")).toBeVisible();
  await expect(page.getByText("English summary.")).toBeVisible();
  expect(sent.translate).toBe(1);
  await page.getByRole("button", { name: "दोबारा कोशिश करें" }).click();
  await expect(page.getByText(HINDI[0])).toBeVisible();
  expect(sent.translate).toBe(2);
});

test("chat sends lang=hi, the mic listens in hi-IN, and a missing Hindi voice is said", async ({ page }) => {
  await page.addInitScript(() => {
    class Rec {
      start() { (window as unknown as { recLang: string }).recLang = (this as unknown as { lang: string }).lang; }
      onend: (() => void) | null = null;
      stop() { this.onend?.(); }
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: Rec, webkitSpeechRecognition: Rec });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { speak() {}, cancel() {}, getVoices: () => [{ lang: "en-IN" }] },
    });
  });
  const sent = await start(page);
  await hindi(page).click();
  await upload(page);
  await page.getByRole("button", { name: "Eva से पूछें" }).click();
  await page.getByRole("button", { name: "अपना सवाल बोलें" }).click();
  expect(await page.evaluate(() => (window as unknown as { recLang: string }).recLang)).toBe("hi-IN");
  await page.getByRole("button", { name: "सुनना बंद करें" }).click();
  await page.getByLabel("आपका सवाल").fill("नमस्ते");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "सुनें", exact: true }).click();
  await expect(page.locator(".mic-status")).toContainText("हिंदी आवाज़");
  expect(sent.chat[0].lang).toBe("hi");
});

test("320x640 in Hindi: no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await hindi(page).click();
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBeLessThanOrEqual(320);
  await upload(page);
  await expect(page.locator(".report-title")).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(320);
});
