// Browser speech: text-to-speech and speech-to-text. Client only.

export type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

// TypeScript's DOM lib has no types for these.
export function getRecognition(): (new () => Recognition) | null {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechChunks(text: string): string[] {
  let rest = text.replace(/\s*\[\d+\]/g, "").replace(/\s+/g, " ").trim();
  const chunks: string[] = [];
  while (rest.length > 200) {
    const head = rest.slice(0, 201);
    const sentence = head.match(/^.*[.!?।](?= )/)?.[0].length;
    const space = head.lastIndexOf(" ");
    const cut = sentence ?? (space > 0 ? space : 200);
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

let run = 0; // callbacks from an older run do nothing
let queued: SpeechSynthesisUtterance[] = []; // Chrome drops events of garbage-collected utterances

export function stopSpeaking() {
  run++;
  queued = [];
  globalThis.speechSynthesis?.cancel();
}

const hasDevanagari = (text: string) => /[\u0900-\u097F]/.test(text);

// False only when the device lists voices and none is Hindi: the list can be empty while it loads.
export function hasHindiVoice() {
  const voices = globalThis.speechSynthesis?.getVoices?.() ?? [];
  return voices.length === 0 || voices.some((v) => v.lang.toLowerCase().startsWith("hi"));
}

export const canRead = (text: string) => !hasDevanagari(text) || hasHindiVoice();

export function speak(text: string, onDone: () => void) {
  stopSpeaking();
  const mine = run;
  const finish = () => {
    if (mine !== run) return false;
    run++;
    onDone();
    return true;
  };
  queued = speechChunks(text).map((chunk) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = hasDevanagari(text) ? "hi-IN" : "en-IN";
    u.onerror = () => {
      if (finish()) speechSynthesis.cancel();
    };
    return u;
  });
  const last = queued.at(-1);
  if (!last) return onDone();
  last.onend = finish;
  queued.forEach((u) => speechSynthesis.speak(u));
}

// iOS allows speech only after a tap: call this inside one, before speaking later.
export function unlockSpeech() {
  globalThis.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
}
