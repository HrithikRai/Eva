"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { CHAT_ERROR, CHAT_GREETING, CHAT_PRIVACY, CHAT_STARTERS, MIC_ERROR, MIC_ERRORS } from "@/lib/copy";
import { SourceSchema, type ChatMessage, type ReportResponse, type Source } from "@/lib/schema";
import { getRecognition, speak, stopSpeaking, unlockSpeech, type Recognition } from "@/lib/speech";
import Eva from "./eva";

function parseSources(json: string | undefined): Source[] {
  try {
    return z.array(SourceSchema).parse(JSON.parse(json ?? ""));
  } catch {
    return [];
  }
}

const link = (s: Source, label: string) => (
  <a href={s.url} target="_blank" rel="noreferrer">{label}</a>
);

// Model output is only ever rendered as React text; "[n]" with a known n becomes a link.
function Reply({ content, sources = [] }: { content: string; sources?: Source[] }) {
  return (
    <>
      <p>
        {content.split(/(\[\d+\])/).map((part, i) => {
          const s = sources[Number(/^\[(\d+)\]$/.exec(part)?.[1]) - 1];
          return <span key={i}>{s ? link(s, part) : part}</span>;
        })}
      </p>
      {sources.length > 0 && (
        <ol className="sources">
          {sources.map((s, i) => <li key={i}>{link(s, s.title)}</li>)}
        </ol>
      )}
    </>
  );
}

type Props = {
  reports: ReportResponse[];
  messages: ChatMessage[];
  onMessages: (messages: ChatMessage[]) => void;
};

export default function Chat({ reports, messages, onMessages }: Props) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [speaking, setSpeaking] = useState<number | null>(null); // index of the reply being read
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null); // non-null while listening
  const dictated = useRef(false); // the text in the box used the mic
  const aloud = useRef(false); // read the reply to the last question, also after "Try again"
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null); // non-null while a request runs
  // A question with no reply and nothing running means it failed, also after a reload.
  const failed = !busy && messages.at(-1)?.role === "user";
  // Chat contents render only while open, so only in the browser.
  const Mic = open ? getRecognition() : null;
  const canSpeak = open && "speechSynthesis" in window;

  useEffect(() => {
    // Chrome can keep talking after a reload.
    const hushOnLeave = () => { stopSpeaking(); setSpeaking(null); };
    window.addEventListener("pagehide", hushOnLeave);
    return () => {
      window.removeEventListener("pagehide", hushOnLeave);
      abortRef.current?.abort();
      recRef.current?.abort();
      stopSpeaking();
    };
  }, []);
  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [open, messages, partial, error]);

  function hush() {
    stopSpeaking();
    setSpeaking(null);
  }

  // Detach first: late results must not refill the box.
  function stopMic() {
    const rec = recRef.current;
    if (!rec) return;
    recRef.current = null;
    rec.onresult = rec.onerror = rec.onend = null;
    rec.abort();
    setListening(false);
  }

  function toggleMic() {
    if (recRef.current) return recRef.current.stop(); // keeps what was heard
    if (!Mic) return;
    hush();
    setMicError(null);
    const rec = new Mic();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    const before = input.trimEnd();
    rec.onresult = (e) => {
      const heard = Array.from(e.results, (r) => r[0].transcript).join("").trim();
      if (!heard) return;
      dictated.current = true;
      setInput([before, heard].filter(Boolean).join(" ").slice(0, 2000));
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted") setMicError(MIC_ERRORS[e.error] ?? MIC_ERROR);
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };
    try {
      rec.start();
    } catch {
      return setMicError(MIC_ERROR);
    }
    recRef.current = rec;
    setListening(true);
  }

  function read(i: number, content: string) {
    stopMic();
    setSpeaking(i);
    speak(content, () => setSpeaking(null));
  }

  async function ask(history: ChatMessage[]) {
    stopMic();
    hush();
    setMicError(null);
    if (aloud.current) unlockSpeech(); // still inside the tap
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setPartial("");
    setError(null);
    setAnnounce("");
    try {
      const recent = history.slice(-10);
      while (recent[0]?.role === "assistant") recent.shift();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          messages: recent.map(({ role, content }) => ({ role, content: content.slice(0, role === "user" ? 2000 : 8000) })),
          reports: reports.map((r) => ({ reportDate: r.reportDate, values: r.values.slice(0, 200), scan: r.scan })),
        }),
      });
      if (!res.ok || !res.body) {
        setError((await res.json()).error ?? CHAT_ERROR);
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let all = "";
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        all += chunk.value;
        setPartial(all.split("\u001e")[0]);
      }
      const [content, json] = all.split("\u001e");
      if (!content.trim()) return setError(CHAT_ERROR);
      onMessages([...history, { role: "assistant", content, sources: parseSources(json) }]);
      setAnnounce(content);
      if (aloud.current && canSpeak) read(history.length, content);
    } catch {
      if (!ctrl.signal.aborted) setError(CHAT_ERROR);
    } finally {
      abortRef.current = null;
      setBusy(false);
      setPartial("");
    }
  }

  function send(text: string) {
    const content = text.trim();
    if (!content || abortRef.current) return;
    const history: ChatMessage[] = [...messages, { role: "user", content }];
    onMessages(history);
    setInput("");
    aloud.current = dictated.current;
    dictated.current = false;
    ask(history);
  }

  return (
    <>
      <button
        className="btn ask"
        type="button"
        ref={openRef}
        onClick={() => { setOpen(true); dialogRef.current?.showModal(); }}
      >
        Ask Eva
      </button>
      <dialog
        className="chat"
        ref={dialogRef}
        aria-label="Ask Eva"
        onClose={() => {
          stopMic();
          hush();
          if (abortRef.current) aloud.current = false; // a reply that arrives now stays silent
          setOpen(false);
          openRef.current?.focus({ preventScroll: true });
        }}
      >
        {open && (
          <>
            <header className="chat-head">
              <Eva mood={busy ? "reading" : "idle"} size={44} />
              <h2>Ask Eva</h2>
              <button className="chat-close" type="button" aria-label="Close chat" onClick={() => dialogRef.current?.close()}>✕</button>
            </header>
            <div className="chat-log" ref={logRef}>
              {messages.length === 0 && (
                <>
                  <p className="bubble">{CHAT_GREETING}</p>
                  {CHAT_STARTERS.map((q) => (
                    <button key={q} className="starter" type="button" onClick={() => send(q)}>{q}</button>
                  ))}
                </>
              )}
              {messages.map((m, i) => (
                <Fragment key={i}>
                  <div className="bubble" data-role={m.role}>
                    {m.role === "user" ? <p>{m.content}</p> : <Reply content={m.content} sources={m.sources} />}
                  </div>
                  {canSpeak && m.role === "assistant" && (
                    <button className="listen" type="button" onClick={() => (speaking === i ? hush() : read(i, m.content))}>
                      {speaking === i ? "Stop" : "Listen"}
                    </button>
                  )}
                </Fragment>
              ))}
              {busy && <div className="bubble"><p>{partial || "Thinking…"}</p></div>}
              {failed && (
                <div className="chat-error" role="alert">
                  <p>{error ?? CHAT_ERROR}</p>
                  <button className="btn" type="button" onClick={() => !abortRef.current && ask(messages)}>Try again</button>
                </div>
              )}
            </div>
            <p className="sr-only" aria-live="polite">{announce}</p>
            <p className="mic-status" role="status">{listening ? "Listening…" : micError}</p>
            <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
              <input
                value={input}
                onChange={(e) => {
                  if (!e.target.value) dictated.current = false;
                  setInput(e.target.value);
                }}
                readOnly={listening}
                maxLength={2000}
                placeholder="Type a health question"
                aria-label="Your question"
                enterKeyHint="send"
              />
              {Mic && (
                <button
                  className="mic"
                  type="button"
                  aria-pressed={listening}
                  disabled={busy}
                  onClick={toggleMic}
                >
                  <span aria-hidden="true">🎤</span>
                  {/* Not aria-label: "Speak your question" would also match the box's label "Your question". */}
                  <span className="sr-only">{listening ? "Stop listening" : "Speak your question"}</span>
                </button>
              )}
              <button className="btn" type="submit" disabled={busy}>Send</button>
            </form>
            <p className="chat-note">{CHAT_PRIVACY}</p>
          </>
        )}
      </dialog>
    </>
  );
}
