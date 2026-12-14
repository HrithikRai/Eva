"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/compress-image";
import { REPORT_LIMIT_NOTE, START_OVER_CONFIRM } from "@/lib/copy";
import { moodFor } from "@/lib/report-layout";
import { MAX_REPORTS, type Session } from "@/lib/schema";
import { addReport, clearSession, EMPTY_SESSION, loadSession, saveSession } from "@/lib/session";
import Chat from "./chat";
import Eva from "./eva";
import ReportView from "./report-view";

const MAX_PDF = 4 * 1024 * 1024;
const STAGES = ["Reading your report or scan…", "Looking at the details…", "Writing it in plain words…"];

export default function Upload() {
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [loaded, setLoaded] = useState(false);
  const [fresh, setFresh] = useState(-1); // index of the report just uploaded, which takes focus
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [over, setOver] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { reports, messages } = session;
  const full = reports.length >= MAX_REPORTS;
  const report = reports.at(-1);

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
    if (!loading) return;
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3000);
    return () => clearInterval(t);
  }, [loading]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function onFile(file: File | undefined) {
    if (!file || loading || full) return;
    setError(null);
    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) {
      setError("Eva can read PDFs and photos of your report or scan. Please choose one of those.");
      return;
    }
    if (file.type === "application/pdf" && file.size > MAX_PDF) {
      setError("This PDF is over 4 MB. Please upload a smaller file or a photo.");
      return;
    }
    setStage(0);
    setLoading(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const upload = file.type.startsWith("image/") ? await compressImage(file) : file;
      const fd = new FormData();
      fd.set("file", upload);
      const res = await fetch("/api/extract", { method: "POST", body: fd, signal: ctrl.signal });
      const body = await res.json();
      if (ctrl.signal.aborted) return;
      if (res.ok) {
        setFresh(reports.length);
        setSession((s) => addReport(s, body));
      } else setError(body.error ?? "Something went wrong.");
    } catch {
      if (!ctrl.signal.aborted) setError("Couldn't upload this file. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function startOver() {
    if (!window.confirm(START_OVER_CONFIRM)) return;
    abortRef.current?.abort();
    clearSession();
    setSession(EMPTY_SESSION);
    setFresh(-1);
    setError(null);
    setLoading(false);
  }

  const mood = moodFor(loading ? "loading" : error ? "error" : report ? { report } : null);
  const home = !loading && !error && !report;

  return (
    <>
      {home && (
        <div className="hero">
          <Eva mood={mood} />
          <p className="hero-line">Hi, I&apos;m Eva. Show me your report or scan and I&apos;ll explain it in plain words.</p>
        </div>
      )}
      {reports
        .map((r, i) => <ReportView key={i} report={r} number={i + 1} takeFocus={i === fresh} />)
        .reverse()}
      {loading && (
        <div className="status">
          <Eva mood={mood} size={96} />
          <p className="status-msg" aria-live="polite">{STAGES[stage]}</p>
        </div>
      )}
      {error && !loading && (
        <div className="status error" role="alert" tabIndex={-1} ref={errorRef}>
          <Eva mood={mood} size={80} />
          <p>{error}</p>
          <button className="btn" type="button" onClick={() => setError(null)}>Try again</button>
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
          <strong>{report ? "Add another report or scan" : "Choose a report or scan"}</strong>
          <span>{full ? REPORT_LIMIT_NOTE : "PDF or photo. Drop it here, or tap to use camera or gallery."}</span>
        </label>
      )}
      {!report && (
        <>
          <p className="notice">Your upload is sent to Google&apos;s Gemini to read it. Not medical advice.</p>
          <p className="notice">Eva explains, your doctor decides.</p>
        </>
      )}
      {home && (
        <ol className="steps">
          <li><span className="step-n">1</span>Upload your report or scan</li>
          <li><span className="step-n">2</span>Eva explains it</li>
          <li><span className="step-n">3</span>Ask your doctor</li>
        </ol>
      )}
      {report && (
        <>
          <p className="notice">Your upload was sent to Google&apos;s Gemini to read it.</p>
          <button className="link-btn" type="button" onClick={startOver}>Start over</button>
          <Chat reports={reports} messages={messages} onMessages={(m) => setSession((s) => ({ ...s, messages: m }))} />
        </>
      )}
    </>
  );
}
