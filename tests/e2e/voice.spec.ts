import { expect, test, type Page } from "@playwright/test";

const SOURCES = [{ title: "Anaemia", url: "https://medlineplus.gov/anemia.html" }];
const REPLY = `Iron helps your blood [1].\u001e${JSON.stringify(SOURCES)}`;
const SPOKEN = "Iron helps your blood.";
const report = {
  reportDate: null,
  summary: "I'm an AI, not a doctor. Good news.",
  explained: true,
  values: [{
    name: "Haemoglobin", value: "14", numericValue: 14, unit: "g/dL", range: { text: "12-16", low: 12, high: 16 },
    flag: "normal", flagSource: "report", urgent: false, aboutTest: "About.", generalContext: "Context.",
  }],
};

type Fakes = {
  spoken: { text: string; lang: string }[];
  cancels: number;
  recs: {
    onresult?: ((e: unknown) => void) | null;
    onerror?: ((e: unknown) => void) | null;
    onend?: (() => void) | null;
  }[];
};
declare global {
  interface Window { fakes: Fakes }
}

// Fake recognition and synthesis record calls; the test emits results and errors.
function fakeVoice() {
  const fakes: Fakes = (window.fakes = { spoken: [], cancels: 0, recs: [] });
  class Rec {
    onend: (() => void) | null = null;
    start() { fakes.recs.push(this); }
    stop() { this.onend?.(); }
    abort() {}
  }
  class Utterance {
    lang = "";
    constructor(public text: string) {}
  }
  Object.assign(window, { SpeechRecognition: Rec, webkitSpeechRecognition: Rec, SpeechSynthesisUtterance: Utterance });
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      speak: (u: Utterance) => u.text && fakes.spoken.push({ text: u.text, lang: u.lang }),
      cancel: () => fakes.cancels++,
    },
  });
}

function noVoice() {
  for (const k of ["SpeechRecognition", "webkitSpeechRecognition", "speechSynthesis"])
    delete (window as unknown as Record<string, unknown>)[k];
}

async function start(page: Page, replies: { status?: number; body: string }[] = [{ body: REPLY }], voice = fakeVoice) {
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")),
  );
  await page.addInitScript(voice);
  const sent: { messages: { content: string }[] }[] = [];
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  let hold = false;
  await page.route("**/api/extract", (r) => r.fulfill({ json: report }));
  await page.route("**/api/chat", async (r) => {
    sent.push(r.request().postDataJSON());
    const { status = 200, body } = replies[Math.min(sent.length - 1, replies.length - 1)];
    if (hold) await held;
    await r.fulfill({ status, body, contentType: status === 200 ? "text/plain; charset=utf-8" : "application/json" });
  });
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/sample-report.pdf");
  await page.getByRole("button", { name: "Ask Eva" }).click();
  return { sent, hold: () => { hold = true; }, release: () => release() };
}

const box = (page: Page) => page.getByLabel("Your question");
const mic = (page: Page) => page.getByRole("button", { name: "Speak your question" });
const send = (page: Page) => page.getByRole("button", { name: "Send" });
const replies = (page: Page) => page.locator('.bubble[data-role="assistant"]');
const listen = (page: Page) => page.getByRole("button", { name: "Listen", exact: true });
const stop = (page: Page) => page.getByRole("button", { name: "Stop", exact: true });
const spoken = (page: Page) => page.evaluate(() => window.fakes.spoken);
const cancels = (page: Page) => page.evaluate(() => window.fakes.cancels);
const hear = (page: Page, text: string) =>
  page.evaluate((t) => window.fakes.recs.at(-1)!.onresult!({ results: [[{ transcript: t }]] }), text);
const dictate = async (page: Page, text: string) => {
  await mic(page).click();
  await hear(page, text);
  await page.getByRole("button", { name: "Stop listening" }).click();
};

test("dictation fills the box after typed text and nothing is sent until Send", async ({ page }) => {
  const { sent } = await start(page);
  await box(page).fill("About iron:");
  await mic(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Listening…" })).toBeVisible();
  await expect(box(page)).toHaveAttribute("readonly", "");
  await hear(page, "is it low");
  await expect(box(page)).toHaveValue("About iron: is it low");
  await hear(page, "x".repeat(2100));
  expect((await box(page).inputValue()).length).toBe(2000);
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(mic(page)).toHaveAttribute("aria-pressed", "false");
  await expect(box(page)).not.toHaveAttribute("readonly", "");
  expect(sent).toHaveLength(0);
});

test("a dictated question is read aloud; typed questions and starters are not", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Explain my results simply" }).click();
  await expect(replies(page)).toHaveCount(1);
  await box(page).fill("Typed");
  await send(page).click();
  await expect(replies(page)).toHaveCount(2);
  await dictate(page, "heard then erased");
  await box(page).fill("");
  await box(page).fill("Typed again");
  await send(page).click();
  await expect(replies(page)).toHaveCount(3);
  expect(await spoken(page)).toEqual([]);

  await dictate(page, "what is iron");
  await box(page).fill("What is iron?");
  await send(page).click();
  await expect(replies(page)).toHaveCount(4);
  await expect(stop(page)).toHaveCount(1);
  expect(await spoken(page)).toEqual([{ text: SPOKEN, lang: "en-IN" }]);
});

test("Send while listening sends the box; a late result does not refill it", async ({ page }) => {
  const { sent } = await start(page);
  await mic(page).click();
  await hear(page, "first words");
  await send(page).click();
  await expect(replies(page)).toHaveCount(1);
  expect(sent[0].messages.at(-1)!.content).toBe("first words");
  // A browser delivers a late result to the handler set now, which must be none.
  await page.evaluate(() => window.fakes.recs.at(-1)!.onresult?.({ results: [[{ transcript: "late" }]] }));
  await expect(box(page)).toHaveValue("");
});

test("the mic is disabled while a reply is pending", async ({ page }) => {
  const chat = await start(page);
  chat.hold();
  await box(page).fill("Hi");
  await send(page).click();
  await expect(mic(page)).toBeDisabled();
  chat.release();
  await expect(mic(page)).toBeEnabled();
});

test("mic errors show one line and typing still works", async ({ page }) => {
  await start(page);
  const fail = (error: string) =>
    page.evaluate((e) => {
      const rec = window.fakes.recs.at(-1)!;
      rec.onerror!({ error: e });
      rec.onend!();
    }, error);
  const line = page.locator(".mic-status");
  await mic(page).click();
  await fail("not-allowed");
  await expect(line).toHaveText("The microphone is blocked. Allow it in your browser, or type your question.");
  await mic(page).click();
  await expect(line).toHaveText("Listening…");
  await fail("no-speech");
  await expect(line).toHaveText("I didn't hear anything. Tap the mic to try again.");
  await mic(page).click();
  await fail("network");
  await expect(line).toHaveText("Voice input isn't working right now. You can type your question.");
  await mic(page).click();
  await fail("aborted");
  await expect(line).toHaveText("");
  await mic(page).click();
  await fail("no-speech");
  await box(page).fill("Typed instead");
  await send(page).click();
  await expect(line).toHaveText("");
  await expect(replies(page)).toHaveCount(1);
});

test("Listen becomes Stop, one reply plays at a time, closing cancels", async ({ page }) => {
  await start(page);
  for (const q of ["One", "Two"]) {
    await box(page).fill(q);
    await send(page).click();
  }
  await expect(listen(page)).toHaveCount(2);
  await listen(page).first().click();
  await expect(stop(page)).toHaveCount(1);
  await listen(page).click(); // the other reply
  await expect(stop(page)).toHaveCount(1);
  await expect(listen(page)).toHaveCount(1);
  expect(await spoken(page)).toHaveLength(2);
  const before = await cancels(page);
  await stop(page).click();
  await expect(listen(page)).toHaveCount(2);
  expect(await cancels(page)).toBeGreaterThan(before);
  await listen(page).first().click();
  const playing = await cancels(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => cancels(page)).toBeGreaterThan(playing);
  await page.getByRole("button", { name: "Ask Eva" }).click();
  await expect(listen(page)).toHaveCount(2);
});

test("a reply that arrives after the dialog was closed is never read", async ({ page }) => {
  const chat = await start(page);
  chat.hold();
  await dictate(page, "what is iron");
  await send(page).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.chat")).toBeHidden();
  await page.getByRole("button", { name: "Ask Eva" }).click();
  chat.release();
  await expect(replies(page)).toHaveCount(1);
  expect(await spoken(page)).toEqual([]);
});

test("Try again keeps the spoken setting of the failed question", async ({ page }) => {
  await start(page, [{ status: 500, body: '{"error":"Nope."}' }, { body: REPLY }]);
  await dictate(page, "what is iron");
  await send(page).click();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(replies(page)).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual([{ text: SPOKEN, lang: "en-IN" }]);
});

test("without browser voice support there is no mic or Listen and chat works", async ({ page }) => {
  await start(page, undefined, noVoice);
  await box(page).fill("Hi");
  await send(page).click();
  await expect(replies(page)).toHaveCount(1);
  await expect(mic(page)).toHaveCount(0);
  await expect(listen(page)).toHaveCount(0);
});

test("privacy sentence; 320x640 fits with all form controls in view", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await expect(page.getByText(/your browser's speech service/)).toBeVisible();
  for (const control of [box(page), mic(page), send(page)]) await expect(control).toBeInViewport({ ratio: 1 });
  const size = (await mic(page).boundingBox())!;
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  expect(await page.locator("dialog.chat").evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
