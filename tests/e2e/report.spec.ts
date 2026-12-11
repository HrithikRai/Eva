import { expect, test, type Page } from "@playwright/test";

const base = { numericValue: 1, unit: "g/dL", flagSource: "report" };
const values = [
  { ...base, name: "Normal Test", value: "14", range: { text: "12-16", low: 12, high: 16 }, flag: "normal", urgent: false, aboutTest: "About normal.", generalContext: "Context normal." },
  { ...base, name: "High Test", value: "20", range: { text: "12-16", low: 12, high: 16 }, flag: "high", urgent: false, aboutTest: "About high.", generalContext: "Context high." },
  { ...base, name: "Urgent Test", value: "7.2", range: { text: "3.5-5", low: 3.5, high: 5 }, flag: "high", urgent: true, aboutTest: "About urgent.", generalContext: "Context urgent." },
];

async function upload(page: Page, body: object) {
  await page.route("**/api/extract", (r) => r.fulfill({ json: body }));
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");
}

test("explained report", async ({ page }) => {
  await upload(page, { summary: "I'm an AI, not a doctor. Good news overall.", explained: true, values });
  await expect(page.getByTestId("summary")).toContainText("Good news overall");
  await expect(page.locator("article")).toHaveCount(3);
  await expect(page.getByText("see a doctor promptly")).toHaveCount(2); // summary line + urgent card
  await expect(page.locator("article").nth(2)).toContainText("see a doctor promptly");
  await expect(page.getByText("What your report says")).toHaveCount(3);
  await expect(page.getByText("Good to know (general information)")).toHaveCount(3);
  await expect(page.getByText("Eva explains, your doctor decides. This is not medical advice.")).toHaveCount(2);
  await expect(page.getByText(/sent to Google/)).toBeVisible();
});

test("all normal and unknown range: no urgent UI, no range claim", async ({ page }) => {
  const unknown = { ...base, name: "Unk Test", value: "Negative", range: null, flag: "unknown", flagSource: "none", urgent: false, aboutTest: "About.", generalContext: "No range was given." };
  await upload(page, { summary: "I'm an AI. All good.", explained: true, values: [values[0], unknown] });
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.getByText("see a doctor promptly")).toHaveCount(0);
  await expect(page.getByText("No range given in your report")).toHaveCount(2); // header line + facts line
});

test("explanation failed still shows values", async ({ page }) => {
  const plain = values.map((v) => ({ ...v, urgent: false, aboutTest: null, generalContext: null }));
  await upload(page, { summary: "", explained: false, values: plain });
  await expect(page.getByText("I couldn't write the explanations this time")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(3);
  await expect(page.getByText("Good to know")).toHaveCount(0);
});
