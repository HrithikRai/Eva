import { expect, test, type Page, type Route } from "@playwright/test";

const report = {
  reportDate: null, summary: "English summary.", explained: true,
  values: [{
    name: "Haemoglobin", value: "9", numericValue: 9, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
    flag: "low", flagSource: "report", urgent: false, aboutTest: "About.", generalContext: "Context.",
  }],
};
const BUSY = "Eva is busy, try again in a minute.";
const TIMED_OUT = "This took too long. Please try again.";
const OFFLINE = "You seem to be offline. Check your internet and try again.";

const upload = (page: Page) => page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");
const alert = (page: Page) => page.locator(".error[role=alert]");
const tryAgain = (page: Page) => page.getByRole("button", { name: "Try again" });
const ok = (r: Route) => r.fulfill({ json: report });
const hang = () => {};

async function open(page: Page) {
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  await page.goto("/");
}

// Each call to the API takes the next handler; the last one repeats.
async function api(page: Page, path: string, ...handlers: ((r: Route) => unknown)[]) {
  const bodies: string[] = [];
  await page.route(`**/api/${path}`, (r) => {
    bodies.push(r.request().postDataBuffer()!.toString());
    return handlers[Math.min(bodies.length - 1, handlers.length - 1)](r);
  });
  return bodies;
}

test("429 then Try again resends the file without the picker", async ({ page }) => {
  const sent = await api(page, "extract", (r) => r.fulfill({ status: 429, json: { error: BUSY } }), ok);
  await open(page);
  await upload(page);
  await expect(alert(page)).toContainText(BUSY);
  expect(await page.evaluate(() => Object.entries(sessionStorage))).toEqual([["eva-session", '{"reports":[],"messages":[]}']]);
  let pickers = 0;
  page.on("filechooser", () => pickers++);
  await tryAgain(page).dblclick();
  await expect(page.getByText("English summary.")).toBeVisible();
  expect(sent).toHaveLength(2);
  expect(sent[1]).toContain('filename="sample-report.pdf"');
  expect(pickers).toBe(0);
});

test("not a report: Try again only closes the message", async ({ page }) => {
  const sent = await api(page, "extract", (r) => r.fulfill({ status: 422, json: { error: "Not a report." } }));
  await open(page);
  await upload(page);
  await expect(alert(page)).toContainText("Not a report.");
  await tryAgain(page).click();
  await expect(page.locator(".dropzone")).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  expect(sent).toHaveLength(1);
});

test("a 413 page from the platform is not resent", async ({ page }) => {
  const sent = await api(page, "extract", (r) => r.fulfill({ status: 413, body: "<html>too large</html>" }));
  await open(page);
  await upload(page);
  await tryAgain(page).click();
  await expect(page.locator(".dropzone")).toBeVisible();
  expect(sent).toHaveLength(1);
});

test("offline upload and chat say so", async ({ page, context }) => {
  await api(page, "extract", ok, (r) => r.abort("internetdisconnected"));
  await api(page, "chat", (r) => r.abort("internetdisconnected"));
  await open(page);
  await upload(page);
  await expect(page.getByText("English summary.")).toBeVisible();
  await context.setOffline(true);
  await upload(page);
  await expect(alert(page)).toContainText(OFFLINE);
  await page.getByRole("button", { name: "Ask Eva" }).click();
  await page.getByLabel("Your question").fill("Hi");
  await page.keyboard.press("Enter");
  await expect(page.locator(".chat-error")).toContainText(OFFLINE);
});

test("65 s without an answer: upload times out and can be resent", async ({ page }) => {
  await page.clock.install();
  const sent = await api(page, "extract", hang, ok);
  await open(page);
  await upload(page);
  await expect.poll(() => sent.length).toBe(1);
  await page.clock.fastForward(65_000);
  await expect(alert(page)).toContainText(TIMED_OUT);
  await tryAgain(page).click();
  await expect(page.getByText("English summary.")).toBeVisible();
});

test("65 s without an answer: chat times out", async ({ page }) => {
  await page.clock.install();
  await api(page, "extract", ok);
  const sent = await api(page, "chat", hang);
  await open(page);
  await upload(page);
  await page.getByRole("button", { name: "Ask Eva" }).click();
  await page.getByLabel("Your question").fill("Hi");
  await page.keyboard.press("Enter");
  await expect.poll(() => sent.length).toBe(1);
  await page.clock.fastForward(65_000);
  await expect(page.locator(".chat-error")).toContainText(TIMED_OUT);
});

test("65 s without an answer: translation times out, and the next one runs", async ({ page }) => {
  await page.clock.install();
  await api(page, "extract", ok);
  const sent = await api(page, "translate", hang, (r) => r.fulfill({ json: { texts: ["सारांश।", "बारे में।", "जानकारी।"] } }));
  await open(page);
  await upload(page);
  await page.getByRole("button", { name: "हिंदी" }).click();
  await expect.poll(() => sent.length).toBe(1);
  await page.clock.fastForward(65_000);
  await expect(page.locator(".translate-note")).toContainText("इसमें बहुत समय लग गया।");
  await page.getByRole("button", { name: "दोबारा कोशिश करें" }).click();
  await expect(page.getByText("सारांश।")).toBeVisible();
});

test("a translate 429 shows the server's text", async ({ page }) => {
  await api(page, "extract", ok);
  await api(page, "translate", (r) => r.fulfill({ status: 429, json: { error: "सीमा पूरी।" } }));
  await open(page);
  await upload(page);
  await page.getByRole("button", { name: "हिंदी" }).click();
  await expect(page.locator(".translate-note")).toContainText("सीमा पूरी।");
});

test("a 504 HTML page reads as a timeout", async ({ page }) => {
  const gateway = (r: Route) => r.fulfill({ status: 504, contentType: "text/html", body: "<html>gateway</html>" });
  await api(page, "extract", gateway, ok);
  await api(page, "chat", gateway);
  await open(page);
  await upload(page);
  await expect(alert(page)).toContainText(TIMED_OUT);
  await tryAgain(page).click();
  await page.getByRole("button", { name: "Ask Eva" }).click();
  await page.getByLabel("Your question").fill("Hi");
  await page.keyboard.press("Enter");
  await expect(page.locator(".chat-error")).toContainText(TIMED_OUT);
});

test("Start over during a hanging upload stays silent", async ({ page }) => {
  await page.clock.install();
  const sent = await api(page, "extract", ok, hang);
  await open(page);
  await upload(page);
  await expect(page.getByText("English summary.")).toBeVisible();
  await upload(page);
  await expect.poll(() => sent.length).toBe(2);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await page.clock.fastForward(65_000);
  await expect(page.getByText("Hi, I'm Eva.")).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
});

test("an unknown URL has both languages and a way home", async ({ page }) => {
  await page.goto("/nope");
  await expect(page.getByText("I couldn't find that page.")).toBeVisible();
  await expect(page.getByText("मुझे वह पेज नहीं मिला।")).toHaveAttribute("lang", "hi");
  await page.getByRole("link", { name: /Go to Eva/ }).click();
  await expect(page.getByText("Hi, I'm Eva.")).toBeVisible();
});
