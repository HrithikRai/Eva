import { expect, test, type Page } from "@playwright/test";
import { COPY } from "../../lib/copy";

const lab = {
  reportDate: "5 Mar 2026", summary: "Summary.", explained: true,
  values: [{
    name: "Haemoglobin", value: "9", numericValue: 9, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
    flag: "low", flagSource: "report", urgent: true, aboutTest: "About.", generalContext: "Context.",
  }],
};
const scan = {
  reportDate: null, summary: "Summary.", explained: true, values: [],
  scan: { source: "report", type: "X-ray", bodyPart: "chest", urgent: true, findings: [{ quote: "Opacity.", plain: "A patch." }] },
};
const reply = `See [1].\u001e${JSON.stringify([{ title: "Anaemia", url: "https://medlineplus.gov/anemia.html" }])}`;
type Lang = "en" | "hi";

async function open(page: Page, lang: Lang, path = "/") {
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  await page.goto(path);
  if (path === "/" && lang === "hi") await page.getByRole("button", { name: "हिंदी" }).click();
}
const upload = (page: Page) => page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");

// No sideways scroll, and every control is big enough to tap.
async function check(page: Page, screen: string) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of [document.documentElement, ...document.querySelectorAll(".chat[open], .chat-log")])
      if (el.scrollWidth > el.clientWidth) out.push(`overflow ${el.className}: ${el.scrollWidth} > ${el.clientWidth}`);
    for (const el of document.querySelectorAll("button, .dropzone, .sources a, a.btn, .chat-form input")) {
      const { width, height } = el.getBoundingClientRect();
      // Next's dev overlay is not part of the app.
      if (!width || el.closest("nextjs-portal")) continue;
      if (width < 43.5 || height < 43.5) out.push(`small ${el.className || el.textContent}: ${width}x${height}`);
    }
    return out;
  });
  expect.soft(bad, screen).toEqual([]);
}

async function everyScreen(page: Page, lang: Lang) {
  const t = COPY[lang];
  await page.route("**/api/extract", () => {});
  await open(page, lang);
  await check(page, "home");
  await upload(page);
  await expect(page.locator(".status-msg")).toBeVisible();
  await check(page, "loading");

  await page.unroute("**/api/extract");
  await page.route("**/api/extract", (r) => r.fulfill({ status: 429, json: { error: t.errors.busyToday } }));
  await open(page, lang);
  await upload(page);
  await expect(page.locator(".error")).toBeVisible();
  await check(page, "upload error");

  for (const [name, body] of [["lab report", lab], ["scan report", scan]] as const) {
    await page.unroute("**/api/extract");
    await page.route("**/api/extract", (r) => r.fulfill({ json: body }));
    await page.evaluate(() => sessionStorage.clear());
    await open(page, lang);
    await upload(page);
    await expect(page.locator(".report-title")).toBeVisible();
    await check(page, name);
  }

  await page.route("**/api/chat", (r) => r.fulfill({ body: reply, contentType: "text/plain; charset=utf-8" }));
  await page.getByRole("button", { name: t.askEva }).click();
  await page.locator(".starter").first().click();
  await expect(page.locator(".sources a")).toBeVisible();
  await check(page, "chat");

  await page.unroute("**/api/chat");
  await page.route("**/api/chat", (r) => r.fulfill({ status: 429, json: { error: t.errors.busyToday } }));
  await page.getByLabel(t.yourQuestion).fill("x".repeat(300));
  await page.keyboard.press("Enter");
  await expect(page.locator(".chat-error")).toBeVisible();
  await check(page, "chat error");

  await open(page, lang, "/nope");
  await check(page, "not found");
}

for (const [width, height] of [[320, 568], [375, 800]]) {
  for (const lang of ["en", "hi"] as const) {
    test(`${width}x${height} ${lang}: no overflow, 44px controls`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await everyScreen(page, lang);
    });
  }
}

for (const lang of ["en", "hi"] as const) {
  const t = COPY[lang];

  test(`keyboard up (320x420) ${lang}: input, send and log stay usable`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 420 });
    await page.route("**/api/extract", (r) => r.fulfill({ json: lab }));
    await open(page, lang);
    await upload(page);
    await page.getByRole("button", { name: t.askEva }).click();
    await expect(page.getByLabel(t.yourQuestion)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: t.send })).toBeInViewport({ ratio: 1 });
    expect((await page.locator(".chat-log").boundingBox())!.height).toBeGreaterThanOrEqual(120);
    await page.locator(".chat-note").scrollIntoViewIfNeeded();
    await expect(page.locator(".chat-note")).toBeInViewport();
  });

  test(`200% text at 375x800 ${lang}: no overflow`, async ({ page }) => {
    await page.addInitScript(() =>
      addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>html{font-size:200%}</style>")),
    );
    await everyScreen(page, lang);
    await page.route("**/api/chat", (r) => r.fulfill({ body: reply, contentType: "text/plain" }));
    await open(page, lang);
    await page.getByRole("button", { name: t.askEva }).click();
    await expect(page.getByLabel(t.yourQuestion)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: t.send })).toBeInViewport({ ratio: 1 });
  });
}
