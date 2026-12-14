import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { hasHindiVoice, speak, speechChunks, stopSpeaking } from "./speech";

class Utterance {
  lang = "";
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
let queue: Utterance[] = [];
const cancel = vi.fn();
const long = "This sentence is here to fill space. ".repeat(12);

beforeEach(() => {
  queue = [];
  cancel.mockClear();
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  vi.stubGlobal("speechSynthesis", { speak: (u: Utterance) => queue.push(u), cancel });
});
afterEach(() => vi.unstubAllGlobals());

test("citation markers are removed and decimals stay whole", () => {
  expect(speechChunks("Your level is 12.5 g/dL [1][2], which is fine [3].")).toEqual([
    "Your level is 12.5 g/dL, which is fine.",
  ]);
  const chunks = speechChunks(`${"a ".repeat(96)}is 12.5 g/dL today.`);
  expect(chunks.some((c) => c.includes("12.5"))).toBe(true);
});

test("pieces are at most 200 characters, split at sentence ends, and no words are lost", () => {
  for (const text of [long, "word ".repeat(100)]) {
    const chunks = speechChunks(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 200)).toBe(true);
    expect(chunks.join(" ")).toBe(text.trim());
  }
  expect(speechChunks(long).every((c) => c.endsWith("."))).toBe(true);
  expect(speechChunks("x".repeat(450)).map((c) => c.length)).toEqual([200, 200, 50]);
});

test("empty input gives no pieces", () => {
  expect(speechChunks("")).toEqual([]);
  expect(speechChunks("  [1] ")).toEqual([]);
});

test("speak queues en-IN pieces and reports done once, after the last", () => {
  const done = vi.fn();
  speak(long, done);
  expect(queue.length).toBeGreaterThan(1);
  expect(queue.every((u) => u.lang === "en-IN")).toBe(true);
  queue[0].onend?.();
  expect(done).not.toHaveBeenCalled();
  queue.at(-1)!.onend!();
  queue.at(-1)!.onend!();
  expect(done).toHaveBeenCalledTimes(1);
});

test("an error reports done once and drops the rest", () => {
  const done = vi.fn();
  speak(long, done);
  cancel.mockClear();
  queue[0].onerror!();
  queue[1].onerror!();
  expect(done).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledTimes(1);
});

test("callbacks from a stopped or replaced run do nothing", () => {
  const first = vi.fn();
  const second = vi.fn();
  speak("One.", first);
  speak("Two.", second);
  queue[0].onend!();
  queue[0].onerror!();
  stopSpeaking();
  queue[1].onend!();
  expect(first).not.toHaveBeenCalled();
  expect(second).not.toHaveBeenCalled();
});

test("Devanagari is read with hi-IN", () => {
  speak("आपका Hemoglobin कम है।", vi.fn());
  expect(queue[0].lang).toBe("hi-IN");
});

test("long Hindi replies split at the danda", () => {
  const chunks = speechChunks("यह वाक्य जगह भरने के लिए है। ".repeat(15));
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.every((c) => c.endsWith("।"))).toBe(true);
});

test("a Hindi voice is missing only when voices are listed and none is Hindi", () => {
  const voices = (list: string[]) =>
    vi.stubGlobal("speechSynthesis", { getVoices: () => list.map((lang) => ({ lang })) });
  voices([]);
  expect(hasHindiVoice()).toBe(true);
  voices(["en-IN"]);
  expect(hasHindiVoice()).toBe(false);
  voices(["en-IN", "hi_IN"]);
  expect(hasHindiVoice()).toBe(true);
});
