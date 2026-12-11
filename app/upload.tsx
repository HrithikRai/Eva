"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/compress-image";
import { moodFor } from "@/lib/report-layout";
import type { ReportResponse } from "@/lib/schema";
import Eva from "./eva";
import ReportView from "./report-view";

const MAX_PDF = 4 * 1024 * 1024;
const STAGES = ["Reading your report…", "Checking each value…", "Writing it in plain words…"];

export default function Upload() {
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [over, setOver] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3000);
    return () => clearInterval(t);
  }, [loading]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function onFile(file: File | undefined) {
    if (!file || loading) return;
    setReport(null);
    setError(null);
    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) {
      setError("Eva can read PDFs and photos of your report. Please choose one of those.");
      return;
    }
    if (file.type === "application/pdf" && file.size > MAX_PDF) {
      setError("This PDF is over 4 MB. Please upload a smaller file or a photo.");
      return;
    }
    setStage(0);
    setLoading(true);
    try {
      const upload = file.type.startsWith("image/") ? await compressImage(file) : file;
      const fd = new FormData();
      fd.set("file", upload);
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const body = await res.json();
      if (res.ok) setReport(body);
      else setError(body.error ?? "Something went wrong.");
    } catch {
      setError("Couldn't upload this file. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const mood = moodFor(loading ? "loading" : error ? "error" : report ? { report } : null);
  const home = !loading && !error && !report;

  return (
    <>
      {home && (
        <div className="hero">
          <Eva mood={mood} />
          <p className="hero-line">Hi, I&apos;m Eva. Show me your report and I&apos;ll explain it in plain words.</p>
        </div>
      )}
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
      {report && !loading && <ReportView report={report} />}

      {(home || loading) && (
        <label
          className="dropzone"
          data-over={over}
          aria-disabled={loading}
          onDragOver={(e) => { e.preventDefault(); if (!loading) setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}
        >
          <input
            type="file"
            accept="application/pdf,image/*"
            disabled={loading}
            onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }}
          />
          <strong>Choose a report</strong>
          <span>PDF or photo. Drop it here, or tap to use camera or gallery.</span>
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
          <li><span className="step-n">1</span>Upload your report</li>
          <li><span className="step-n">2</span>Eva explains it</li>
          <li><span className="step-n">3</span>Ask your doctor</li>
        </ol>
      )}
      {report && <p className="notice">Your upload was sent to Google&apos;s Gemini to read it.</p>}
    </>
  );
}
