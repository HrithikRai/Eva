import { expect, test, type Page } from "@playwright/test";

const value = (name: string) => ({
  name, value: "14", numericValue: 14, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
  flag: "normal", flagSource: "report", urgent: false, aboutTest: "About.", generalContext: "Context.",
});
const report = (name: string, reportDate: string | null) => ({
  reportDate, summary: "I'm an AI, not a doctor. Good news.", explained: true, values: [value(name)],
});
const SOURCES = [{ title: "Anaemia", url: "https://medlineplus.gov/anemia.html" }];
const REPLY = `Iron helps <b>blood</b> [1] but not [9].\u001e${JSON.stringify(SOURCES)}`;

const file = "tests/fixtures/sample-report.pdf";
const pick = (page: Page) => page.locator("input[type=file]").setInputFiles(file);
const dialog = (page: Page) => page.locator("dialog.chat");
const ask = (page: Page) => page.getByRole("button", { name: "Ask Eva" });

// Uploads return First, Second, then Extra reports. Chat replies are taken in order; the last one repeats.
async function start(page: Page, replies: { status?: number; body: string }[] = [{ body: REPLY }]) {
  // Next's dev-only badge sits over the bottom button; it is not in production.
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  const sent: { messages: { role: string; content: string }[]; reports: { values: { name: string }[] }[] }[] = [];
  let uploads = 0;
  await page.route("**/api/extract", (r) => {
    const n = uploads++;
    return r.fulfill({ json: report(["First", "Second"][n] ?? "Extra", n ? "5 Mar 2026" : null) });
  });
  await page.route("**/api/chat", (r) => {
    sent.push(r.request().postDataJSON());
    const { status = 200, body } = replies[Math.min(sent.length - 1, replies.length - 1)];
    return r.fulfill({ status, body, contentType: status === 200 ? "text/plain; charset=utf-8" : "application/json" });
  });
  await page.goto("/");
  await pick(page);
  await expect(ask(page)).toBeVisible();
  return sent;
}

test("second upload keeps the first; reload keeps both and the chat; Start over clears", async ({ page }) => {
  const sent = await start(page);
  await pick(page);
  await expect(page.locator(".report-title")).toHaveText(["Report 2 · 5 Mar 2026", "Report 1"]);

  await ask(page).click();
  await page.getByLabel("Your question").fill("What changed?");
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("link", { name: "[1]" })).toBeVisible();
  expect(sent[0].reports.map((r) => r.values[0].name)).toEqual(["First", "Second"]);

  await page.reload();
  await expect(page.locator(".report-title")).toHaveCount(2);
  await ask(page).click();
  await expect(dialog(page).getByText("What changed?")).toBeVisible();
  await expect(dialog(page).getByRole("link", { name: "[1]" })).toBeVisible();
  await page.keyboard.press("Escape");

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(".report-title")).toHaveCount(0);
  await expect(ask(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Hi, I'm Eva.")).toBeVisible();
  await expect(page.locator(".report-title")).toHaveCount(0);
});

test("five reports at most", async ({ page }) => {
  await start(page);
  for (let i = 2; i <= 5; i++) {
    await pick(page);
    await expect(page.locator(".report-title")).toHaveCount(i);
  }
  await expect(page.locator("input[type=file]")).toBeDisabled();
  await expect(page.getByText("You've added 5 reports")).toBeVisible();
});

test("a failed upload leaves the session unchanged", async ({ page }) => {
  await start(page);
  await page.route("**/api/extract", (r) => r.fulfill({ status: 502, json: { error: "Nope." } }));
  await pick(page);
  await expect(page.locator(".error[role=alert]")).toContainText("Nope.");
  await expect(page.locator(".report-title")).toHaveCount(1);
});

test("open, Escape and close return focus to the button", async ({ page }) => {
  await start(page);
  await ask(page).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(ask(page)).toBeFocused();
  await ask(page).click();
  await page.getByRole("button", { name: "Close chat" }).click();
  await expect(ask(page)).toBeFocused();
});

test("starter sends; citations link; privacy line; no disclaimer added; HTML stays text", async ({ page }) => {
  const sent = await start(page);
  await ask(page).click();
  await expect(dialog(page).getByText(/sent to Google's Gemini/)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Explain my results simply" }).click();
  const reply = dialog(page).locator('.bubble[data-role="assistant"]');
  await expect(reply.locator("p")).toHaveText("Iron helps <b>blood</b> [1] but not [9].");
  await expect(reply.locator("b")).toHaveCount(0);
  await expect(reply.getByRole("link", { name: "[1]" })).toHaveAttribute("href", SOURCES[0].url);
  await expect(reply.getByRole("link", { name: "[1]" })).toHaveAttribute("rel", "noreferrer");
  await expect(reply.getByRole("link", { name: "[9]" })).toHaveCount(0);
  await expect(reply.getByRole("link", { name: "Anaemia" })).toBeVisible();
  await expect(dialog(page).getByText(/not medical advice/i)).toHaveCount(0);
  expect(sent[0].messages).toEqual([{ role: "user", content: "Explain my results simply" }]);
});

test("429 then Try again succeeds", async ({ page }) => {
  const sent = await start(page, [{ status: 429, body: '{"error":"Eva is busy, try again in a minute."}' }, { body: "Here I am." }]);
  await ask(page).click();
  await page.getByLabel("Your question").fill("   ");
  await page.keyboard.press("Enter");
  expect(sent).toHaveLength(0);
  await page.getByLabel("Your question").fill("Hello");
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("alert")).toContainText("Eva is busy");
  await dialog(page).getByRole("button", { name: "Try again" }).click();
  await expect(dialog(page).locator('.bubble[data-role="assistant"]')).toHaveText("Here I am.");
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  expect(sent[1].messages).toEqual([{ role: "user", content: "Hello" }]);
});

test("320x640: no horizontal overflow, input in view, button clears the content", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.getByRole("button", { name: "Start over" }).boundingBox();
  const button = await ask(page).boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(button!.y);
  await ask(page).click();
  await expect(page.getByLabel("Your question")).toBeInViewport();
  expect(await dialog(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

const question = (page: Page) => page.getByLabel("Your question");

test("a second question is ignored while one is running", async ({ page }) => {
  const sent = await start(page);
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/chat", async (r) => {
    await held;
    await r.fallback();
  });
  await ask(page).click();
  await question(page).fill("One");
  await page.keyboard.press("Enter");
  await question(page).fill("Two");
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("button", { name: "Send" })).toBeDisabled();
  release();
  await expect(dialog(page).locator('.bubble[data-role="assistant"]')).toHaveCount(1);
  expect(sent).toHaveLength(1);
});

test("a report added after chatting keeps the history and joins the next message", async ({ page }) => {
  const sent = await start(page);
  await ask(page).click();
  await question(page).fill("First question");
  await page.keyboard.press("Enter");
  await expect(dialog(page).locator('.bubble[data-role="assistant"]')).toHaveCount(1);
  await page.keyboard.press("Escape");
  await pick(page);
  await expect(page.locator(".report-title")).toHaveCount(2);
  await ask(page).click();
  await question(page).fill("Second question");
  await page.keyboard.press("Enter");
  await expect(dialog(page).locator('.bubble[data-role="assistant"]')).toHaveCount(2);
  expect(sent[1].reports).toHaveLength(2);
  expect(sent[1].messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
});

test("Start over while a reply is pending drops it", async ({ page }) => {
  await start(page);
  await page.route("**/api/chat", () => {}); // never answers
  await ask(page).click();
  await question(page).fill("Old question");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const aborted = page.waitForEvent("requestfailed", (r) => r.url().includes("/api/chat"));
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await aborted;
  await pick(page);
  await ask(page).click();
  await expect(dialog(page).getByText("Old question")).toHaveCount(0);
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
});

test("Start over while uploading cancels the upload", async ({ page }) => {
  await start(page);
  await page.route("**/api/extract", () => {}); // never answers
  await pick(page);
  await expect(page.getByText("Reading your report or scan…")).toBeVisible();
  const aborted = page.waitForEvent("requestfailed", (r) => r.url().includes("/api/extract"));
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await aborted;
  await expect(page.getByText("Hi, I'm Eva.")).toBeVisible();
  await expect(page.locator(".error[role=alert]")).toHaveCount(0);
  await expect(page.locator("input[type=file]")).toBeEnabled();
});

test("an unreadable sources block renders the reply without links", async ({ page }) => {
  await start(page, [{ body: "See [1].\u001e{oops" }]);
  await ask(page).click();
  await question(page).fill("Hi");
  await page.keyboard.press("Enter");
  const reply = dialog(page).locator('.bubble[data-role="assistant"]');
  await expect(reply).toHaveText("See [1].");
  await expect(reply.getByRole("link")).toHaveCount(0);
});
