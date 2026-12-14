import { expect, test, type Page } from "@playwright/test";

const base = { numericValue: 1, unit: "g/dL", flagSource: "report" };
const values = [
  { ...base, name: "Normal Test", value: "14", numericValue: 14, range: { text: "12-16", low: 12, high: 16 }, flag: "normal", urgent: false, aboutTest: "About normal.", generalContext: "Context normal." },
  { ...base, name: "High Test", value: "20", numericValue: 20, range: { text: "12-16", low: 12, high: 16 }, flag: "high", urgent: false, aboutTest: "About high.", generalContext: "Context high." },
  { ...base, name: "Urgent Test", value: "7.2", numericValue: 7.2, range: { text: "3.5-5", low: 3.5, high: 5 }, flag: "high", urgent: true, aboutTest: "About urgent.", generalContext: "Context urgent." },
];

async function upload(page: Page, body: object, status = 200, delay = 0) {
  await page.route("**/api/extract", async (r) => {
    if (delay) await new Promise((res) => setTimeout(res, delay));
    await r.fulfill({ status, json: body });
  });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");
}

const summary = { reportDate: null, summary: "I'm an AI, not a doctor. Good news overall.", explained: true, values };

test("explained report", async ({ page }) => {
  await upload(page, summary);
  await expect(page.getByTestId("summary")).toContainText("Good news overall");
  await expect(page.locator("article")).toHaveCount(3);
  await expect(page.getByText("see a doctor promptly")).toHaveCount(2); // summary line + urgent banner
  // urgent card (first, in "Needs attention") starts expanded; the others start collapsed
  const heads = page.locator("article button[aria-expanded]");
  await expect(heads.nth(0)).toHaveAttribute("aria-expanded", "true");
  await expect(heads.nth(1)).toHaveAttribute("aria-expanded", "false");
  await expect(heads.nth(2)).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("What your report says")).toHaveCount(1);
  await heads.nth(1).click();
  await expect(heads.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("What your report says")).toHaveCount(2);
  await expect(page.getByText("Good to know (general information)")).toHaveCount(2);
  await expect(page.getByText("Eva explains, your doctor decides. This is not medical advice.")).toHaveCount(2);
  await expect(page.getByText(/sent to Google/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Looking good" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No range to compare" })).toHaveCount(0);
});

test("keyboard expands a card", async ({ page }) => {
  await upload(page, summary);
  const head = page.locator("article button[aria-expanded]").nth(2);
  await head.focus();
  await page.keyboard.press("Enter");
  await expect(head).toHaveAttribute("aria-expanded", "true");
});

test("all normal and unknown range: no urgent UI, no range bar", async ({ page }) => {
  const unknown = { ...base, name: "Unk Test", value: "Negative", numericValue: null, range: null, flag: "unknown", flagSource: "none", urgent: false, aboutTest: "About.", generalContext: "No range was given." };
  await upload(page, { reportDate: null, summary: "I'm an AI. All good.", explained: true, values: [values[0], unknown] });
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.getByText("see a doctor promptly")).toHaveCount(0);
  await expect(page.getByText("No range given in your report")).toHaveCount(1); // header only; facts are collapsed
  await expect(page.locator(".bar")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "No range to compare" })).toBeVisible();
});

test("explanation failed still shows values", async ({ page }) => {
  const plain = values.map((v) => ({ ...v, urgent: false, aboutTest: null, generalContext: null }));
  await upload(page, { reportDate: null, summary: "", explained: false, values: plain });
  await expect(page.getByText("I couldn't write the explanations this time")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(3);
  await expect(page.getByText("Good to know")).toHaveCount(0);
});

test("error shows alert and Try again returns home", async ({ page }) => {
  await upload(page, { error: "Eva is busy, try again in a minute." }, 429);
  await expect(page.locator(".error[role=alert]")).toContainText("Eva is busy");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("input[type=file]")).toBeVisible();
  await expect(page.locator(".error[role=alert]")).toHaveCount(0);
});

test("wrong file type shows friendly error", async ({ page }) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.locator(".error[role=alert]")).toContainText("PDFs and photos");
});

test("loading state disables input and shows a message", async ({ page }) => {
  await upload(page, summary, 200, 1500);
  await expect(page.getByText("Reading your report or scan…")).toBeVisible();
  await expect(page.locator("input[type=file]")).toBeDisabled();
  await expect(page.getByTestId("summary")).toBeVisible();
});

test("home fits 375x667 without scroll or horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await expect(page.getByText(/sent to Google/)).toBeInViewport();
  await expect(page.locator(".dropzone")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("reduced motion: cards visible immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await upload(page, summary);
  await expect(page.locator("article").first()).toHaveCSS("opacity", "1");
  await expect(page.locator("article").last()).toHaveCSS("opacity", "1");
});
