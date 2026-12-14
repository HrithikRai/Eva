import { expect, test, type Page } from "@playwright/test";

const base = { type: "X-ray", bodyPart: "chest", urgent: true };
const written = {
  reportDate: null, summary: "I'm an AI, not a doctor. Your report is here.", explained: true, values: [],
  scan: { source: "report", ...base, findings: [{ quote: "Opacity in the left lower lobe.", plain: "A hazy patch low on the left side." }] },
};
const image = {
  reportDate: null, summary: "", explained: true, values: [],
  scan: { source: "image", ...base, visible: ["ribs", "heart"], hasAreaToAsk: true, areaToAsk: "lower left chest" },
};
const mustRead = "A doctor or radiologist must read this scan.";

async function upload(page: Page, body: object) {
  // Next's dev-only badge sits over the bottom button; it is not in production.
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  await page.route("**/api/extract", (r) => r.fulfill({ json: body }));
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");
}

test("written scan report", async ({ page }) => {
  await upload(page, written);
  await expect(page.getByText("Your report says")).toBeVisible();
  await expect(page.getByText("Opacity in the left lower lobe.")).toBeVisible();
  await expect(page.getByText("In plain words")).toBeVisible();
  await expect(page.getByText("A hazy patch low on the left side.")).toBeVisible();
  await expect(page.getByText("Your written report mentions something that may need prompt attention.")).toBeVisible();
  await expect(page.getByTestId("summary")).toContainText("Your report is here");
  await expect(page.getByText("This is not medical advice.")).toHaveCount(2);
});

test("scan image", async ({ page }) => {
  await upload(page, image);
  await expect(page.getByText("AI observation, not a diagnosis. I can be wrong.")).toBeVisible();
  await expect(page.getByText("This appears to be an X-ray of the chest.")).toBeVisible();
  await expect(page.getByText("It appears to show: ribs, heart.")).toBeVisible();
  await expect(page.getByText("One area may be worth asking your doctor about: lower left chest.")).toBeVisible();
  await expect(page.getByText(mustRead)).toBeVisible();
  await expect(page.getByText("Something here may need prompt attention.")).toBeVisible();
  await expect(page.getByTestId("summary")).toHaveCount(0);
});

test("image with no area and not urgent", async ({ page }) => {
  await upload(page, { ...image, scan: { ...image.scan, urgent: false, hasAreaToAsk: false, areaToAsk: null } });
  await expect(page.getByText(mustRead)).toBeVisible();
  await expect(page.getByText("prompt attention")).toHaveCount(0);
  await expect(page.getByText("One area may be worth")).toHaveCount(0);
});

test("failed explanation keeps quotes and banner", async ({ page }) => {
  const findings = [{ quote: "Opacity in the left lower lobe.", plain: null }];
  await upload(page, { ...written, summary: "", explained: false, scan: { ...written.scan, findings } });
  await expect(page.getByText("Opacity in the left lower lobe.")).toBeVisible();
  await expect(page.getByText("I couldn't write the explanations this time.")).toBeVisible();
  await expect(page.getByText("In plain words")).toHaveCount(0);
  await expect(page.getByText("may need prompt attention")).toBeVisible();
});

test("Ask Eva works with only a scan and sends it", async ({ page }) => {
  await page.route("**/api/chat", (r) => r.fulfill({ body: "Ok.", contentType: "text/plain" }));
  await upload(page, image);
  await page.getByRole("button", { name: "Ask Eva" }).click();
  await page.getByLabel("Your question").fill("What is it?");
  const request = page.waitForRequest("**/api/chat");
  await page.keyboard.press("Enter");
  expect((await request).postDataJSON().reports[0].scan).toEqual(image.scan);
});

test("fits 320x640 without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await upload(page, { ...image, scan: { ...image.scan, areaToAsk: "x".repeat(200) } });
  await expect(page.getByText(mustRead)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
