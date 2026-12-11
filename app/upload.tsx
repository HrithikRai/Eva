"use client";

import { useState } from "react";
import { compressImage } from "@/lib/compress-image";
import type { ReportResponse } from "@/lib/schema";
import ReportView from "./report-view";

const MAX_PDF = 4 * 1024 * 1024;

export default function Upload() {
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setReport(null);
    setError(null);
    if (file.type === "application/pdf" && file.size > MAX_PDF) {
      setError("This PDF is over 4 MB. Please upload a smaller file or a photo.");
      return;
    }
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

  return (
    <>
      <input
        type="file"
        accept="application/pdf,image/*"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <p style={{ fontSize: 14 }}>
        Your upload is sent to Google&apos;s Gemini to read it. Not medical advice.
      </p>
      {loading && <p>Reading your report carefully…</p>}
      {error && <p role="alert">{error}</p>}
      {report && <ReportView report={report} />}
    </>
  );
}
