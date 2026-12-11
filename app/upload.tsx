"use client";

import { useState } from "react";
import { compressImage } from "@/lib/compress-image";
import type { ReportValue } from "@/lib/schema";

const MAX_PDF = 4 * 1024 * 1024;

export default function Upload() {
  const [values, setValues] = useState<ReportValue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setValues(null);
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
      if (res.ok) setValues(body.values);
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
      {loading && <p>Reading your report…</p>}
      {error && <p role="alert">{error}</p>}
      {values && (
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              {["Test", "Value", "Unit", "Range", "Flag"].map((h) => (
                <th key={h} style={{ textAlign: "left", padding: 4 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {values.map((v, i) => (
              <tr key={i}>
                <td style={{ padding: 4 }}>{v.name}</td>
                <td style={{ padding: 4 }}>{v.value}</td>
                <td style={{ padding: 4 }}>{v.unit ?? ""}</td>
                <td style={{ padding: 4 }}>{v.range?.text ?? ""}</td>
                <td style={{ padding: 4 }}>{v.flag}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
