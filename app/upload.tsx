"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/compress-image";
import { COPY } from "@/lib/copy";
import { netError, TIMEOUT_MS } from "@/lib/limit";
import { moodFor } from "@/lib/report-layout";
import { MAX_REPORTS, type Lang, type ReportResponse, type Session } from "@/lib/schema";
import { addReport, clearSession, EMPTY_SESSION, loadSession, saveSession } from "@/lib/session";
import { collectTexts, withTexts } from "@/lib/translate";
import Chat from "./chat";
import Eva from "./eva";
import ReportView from "./report-view";

const MAX_PDF = 4 * 1024 * 1024;
const LANGS: [Lang, string][] = [["en", "English"], ["hi", "हिंदी"]];

export default function Upload() {
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [loaded, setLoaded] = useState(false);
  const [fresh, setFresh] = useState(-1); // index of the report just uploaded, which takes focus
  const [error, setError] = useState<{ text: string; file?: File } | null>(null); // file: what "Try again" resends
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [over, setOver] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { reports, messages } = session;
  const full = reports.length >= MAX_REPORTS;
  const report = reports.at(-1);
  const lang = session.lang ?? "en";
  const t = COPY[lang];
  const [failed, setFailed] = useState(new Map<ReportResponse, string>()); // failed translations and why, until "Try again"
  const translating = useRef<AbortController | null>(null); // non-null while a translation runs
  // Has model text, but none in the selected language yet.
  const untranslated = (r: ReportResponse) => (r.lang ?? "en") !== lang && !r.translation && collectTexts(r).length > 0;
  const pending = reports.find((r) => untranslated(r) && !failed.has(r));

  // Storage is read after mount so the server and first client render match.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(loadSession());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveSession(session);
  }, [loaded, session]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // One report at a time. No abort on a language switch: a finished translation is kept.
  useEffect(() => {
    if (!pending || translating.current) return;
    const ctrl = new AbortController();
    translating.current = ctrl;
    (async () => {
      const sent = collectTexts(pending);
      let texts: unknown;
      let why: string = COPY[lang].translateFailed;
      const timer = setTimeout(() => ctrl.abort("timeout"), TIMEOUT_MS);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({ texts: sent, lang }),
        });
        if (res.ok) texts = (await res.json()).texts;
        else if (res.status === 504) why = COPY[lang].timedOut;
        else if (res.status === 429) why = (await res.json()).error ?? why;
      } catch {
        why = netError(ctrl.signal, COPY[lang], why) ?? why;
      }
      clearTimeout(timer);
      if (ctrl.signal.aborted && ctrl.signal.reason !== "timeout") return;
      translating.current = null;
      if (Array.isArray(texts) && texts.length === sent.length) {
        const translation = texts as string[];
        setSession((s) => ({ ...s, reports: s.reports.map((r) => (r === pending ? { ...r, translation } : r)) }));
      } else setFailed((f) => new Map(f).set(pending, why));
    })();
  }, [pending, lang, session, failed]);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setStage((s) => Math.min(s + 1, 2)), 3000);
    return () => clearInterval(t);
  }, [loading]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  function onFile(file: File | undefined) {
    if (!file || loading || full) return;
    setError(null);
    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) {
      setError({ text: t.badFile });
      return;
    }
    if (file.type === "application/pdf" && file.size > MAX_PDF) {
      setError({ text: t.pdfTooBig });
      return;
    }
    send(file);
  }

  // ready: the file was already compressed by the attempt that failed.
  async function send(file: File, ready = false) {
    if (loading) return;
    setError(null);
    setStage(0);
    setLoading(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let resend: File | undefined; // set only while a failure is worth retrying
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const upload = !ready && file.type.startsWith("image/") ? await compressImage(file) : file;
      if (ctrl.signal.aborted) return;
      resend = upload;
      const fd = new FormData();
      fd.set("file", upload);
      fd.set("lang", lang);
      timer = setTimeout(() => ctrl.abort("timeout"), TIMEOUT_MS);
      const res = await fetch("/api/extract", { method: "POST", body: fd, signal: ctrl.signal });
      if (!res.ok && res.status !== 429 && res.status < 500) resend = undefined;
      if (res.status === 504) return setError({ text: t.timedOut, file: resend }); // the body is not JSON
      const body = await res.json();
      if (ctrl.signal.aborted && ctrl.signal.reason !== "timeout") return;
      if (res.ok) {
        setFresh(reports.length);
        setSession((s) => addReport(s, { ...body, lang }));
      } else setError({ text: body.error ?? t.somethingWrong, file: resend });
    } catch {
      // Without a file to resend it was not the network: compression or a refusal.
      const text = netError(ctrl.signal, resend ? t : { ...t, offline: t.uploadFailed }, t.uploadFailed);
      if (text) setError({ text, file: resend });
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }

  function retry() {
    const file = error?.file;
    setError(null);
    if (file) send(file, true);
  }

  function startOver() {
    if (!window.confirm(t.START_OVER_CONFIRM)) return;
    translating.current?.abort();
    translating.current = null;
    setFailed(new Map());
    abortRef.current?.abort();
    clearSession();
    setSession({ ...EMPTY_SESSION, lang: session.lang });
    setFresh(-1);
    setError(null);
    setLoading(false);
  }

  const mood = moodFor(loading ? "loading" : error ? "error" : report ? { report } : null);
  const home = !loading && !error && !report;

  return (
    <>
      <div className="lang-switch" role="group" aria-label="Language / भाषा">
        {LANGS.map(([code, label]) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={lang === code}
            onClick={() => {
              setError(null); // its text is in the old language
              setSession((s) => ({ ...s, lang: code }));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {home && (
        <div className="hero">
          <Eva mood={mood} />
          <p className="hero-line">{t.hero}</p>
        </div>
      )}
      {reports
        .map((r, i) => (
          <Fragment key={i}>
            {untranslated(r) &&
              (failed.has(r) ? (
                <div className="translate-note" role="status">
                  <p>{failed.get(r)}</p>
                  <button className="btn" type="button" onClick={() => setFailed((f) => new Map([...f].filter(([x]) => x !== r)))}>{t.tryAgain}</button>
                </div>
              ) : (
                <p className="translate-note" role="status">{t.translating}</p>
              ))}
            <ReportView
              report={(r.lang ?? "en") !== lang && r.translation ? withTexts(r, r.translation) : r}
              lang={lang}
              number={i + 1}
              takeFocus={i === fresh}
            />
          </Fragment>
        ))
        .reverse()}
      {loading && (
        <div className="status">
          <Eva mood={mood} size={96} />
          <p className="status-msg" aria-live="polite">{t.stages[stage]}</p>
        </div>
      )}
      {error && !loading && (
        <div className="status error" role="alert" tabIndex={-1} ref={errorRef}>
          <Eva mood={mood} size={80} />
          <p>{error.text}</p>
          <button className="btn" type="button" onClick={retry}>{t.tryAgain}</button>
        </div>
      )}
      {(home || loading || report) && (
        <label
          className="dropzone"
          data-over={over}
          aria-disabled={loading || full}
          onDragOver={(e) => { e.preventDefault(); if (!loading && !full) setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}
        >
          <input
            type="file"
            accept="application/pdf,image/*"
            disabled={loading || full}
            onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }}
          />
          <strong>{report ? t.addAnother : t.choose}</strong>
          <span>{full ? t.REPORT_LIMIT_NOTE : t.dropHint}</span>
        </label>
      )}
      {!report && (
        <>
          <p className="notice">{t.uploadNotice}</p>
          <p className="notice">{t.decides}</p>
        </>
      )}
      {home && (
        <ol className="steps">
          {t.steps.map((s, i) => <li key={s}><span className="step-n">{i + 1}</span>{s}</li>)}
        </ol>
      )}
      {report && (
        <>
          <p className="notice">{t.sentNotice}</p>
          <button className="link-btn" type="button" onClick={startOver}>{t.startOver}</button>
          <Chat lang={lang} reports={reports} messages={messages} onMessages={(m) => setSession((s) => ({ ...s, messages: m }))} />
        </>
      )}
    </>
  );
}
