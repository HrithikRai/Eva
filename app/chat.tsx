"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { CHAT_ERROR, CHAT_GREETING, CHAT_PRIVACY, CHAT_STARTERS } from "@/lib/copy";
import { SourceSchema, type ChatMessage, type ReportResponse, type Source } from "@/lib/schema";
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null); // non-null while a request runs
  // A question with no reply and nothing running means it failed, also after a reload.
  const failed = !busy && messages.at(-1)?.role === "user";

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [open, messages, partial, error]);

  async function ask(history: ChatMessage[]) {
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
          reports: reports.map((r) => ({ reportDate: r.reportDate, values: r.values.slice(0, 200) })),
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
        onClose={() => { setOpen(false); openRef.current?.focus({ preventScroll: true }); }}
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
                <div key={i} className="bubble" data-role={m.role}>
                  {m.role === "user" ? <p>{m.content}</p> : <Reply content={m.content} sources={m.sources} />}
                </div>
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
            <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={2000}
                placeholder="Type a health question"
                aria-label="Your question"
                enterKeyHint="send"
              />
              <button className="btn" type="submit" disabled={busy}>Send</button>
            </form>
            <p className="chat-note">{CHAT_PRIVACY}</p>
          </>
        )}
      </dialog>
    </>
  );
}
