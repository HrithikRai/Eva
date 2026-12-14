"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  DISCLAIMER, FALLBACK_NOTE, SCAN_FALLBACK_NOTE, SCAN_LABEL, SCAN_MUST_READ, SCAN_URGENT_IMAGE, SCAN_URGENT_REPORT,
  URGENT_SUMMARY_LINE, URGENT_TEXT, areaLine, factsLine, scanLine,
} from "@/lib/copy";
import { groupValues, moodFor, rangePosition } from "@/lib/report-layout";
import type { ExplainedValue, ReportResponse } from "@/lib/schema";
import Eva from "./eva";

function Card({ v, delay, reduce }: { v: ExplainedValue; delay: number; reduce: boolean }) {
  const [open, setOpen] = useState(v.urgent);
  const id = useId();
  const pos = rangePosition(v);
  const rangeText = v.range ? `Range: ${v.range.text}` : "No range given in your report";
  return (
    <motion.article
      className="card"
      data-urgent={v.urgent}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
    >
      {v.urgent && <p className="urgent-banner"><span aria-hidden="true">⚠</span> {URGENT_TEXT}</p>}
      <h3>
        <button className="card-head" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span className="card-top">
            <span className="card-name">{v.name}</span>
            <span>
              {v.flag !== "unknown" && <span className="chip" data-flag={v.flag} data-urgent={v.urgent}>{v.flag}</span>}
              <span className="chevron" aria-hidden="true">▾</span>
            </span>
          </span>
          <span className="card-value" style={{ display: "block" }}>{v.unit ? `${v.value} ${v.unit}` : v.value}</span>
          {pos !== null && (
            <span className="bar" aria-hidden="true" style={{ display: "block" }}>
              <span className="bar-band" />
              <span className="bar-marker" style={{ left: `${pos * 100}%` }} />
            </span>
          )}
          <span className="range-text" style={{ display: "block" }}>{rangeText}</span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            style={{ overflow: "hidden" }}
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.25 }}
          >
            <div className="card-body">
              <div className="facts">
                <h4>What your report says</h4>
                <p>{factsLine(v)}</p>
              </div>
              {(v.aboutTest || v.generalContext) && (
                <div className="context">
                  <h4>Good to know (general information)</h4>
                  {v.aboutTest && <p>{v.aboutTest}</p>}
                  {v.generalContext && <p>{v.generalContext}</p>}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export default function ReportView({ report, number, takeFocus }: { report: ReportResponse; number: number; takeFocus: boolean }) {
  const reduce = useReducedMotion() ?? false;
  const summaryRef = useRef<HTMLDivElement>(null);
  const anyUrgent = report.values.some((v) => v.urgent);
  const groups = groupValues(report.values);
  const step = Math.min(0.08, 0.6 / Math.max(report.values.length, 1)); // total stagger <= 600 ms
  const { scan } = report;
  const image = scan?.source === "image" ? scan : null;
  useEffect(() => {
    if (takeFocus) summaryRef.current?.focus();
  }, [takeFocus]);
  let n = 0;
  return (
    <section aria-label={`Report ${number}`}>
      <h2 className="report-title">Report {number}{report.reportDate && ` · ${report.reportDate}`}</h2>
      <p className="disclaimer">{DISCLAIMER}</p>
      {scan?.urgent && (
        <p className="urgent-banner scan-urgent">
          <span aria-hidden="true">⚠</span> {image ? SCAN_URGENT_IMAGE : SCAN_URGENT_REPORT}
        </p>
      )}
      <div className={report.explained ? "summary" : "callout"} ref={summaryRef} tabIndex={-1} data-testid={report.explained && !image ? "summary" : undefined}>
        <Eva mood={moodFor({ report })} size={72} />
        {image ? (
          <div>
            <h2>{SCAN_LABEL}</h2>
            <p>{scanLine(image.type, image.bodyPart)}</p>
            {image.visible.length > 0 && <p>It appears to show: {image.visible.join(", ")}.</p>}
            {image.hasAreaToAsk && <p>{areaLine(image.areaToAsk)}</p>}
            <p>{SCAN_MUST_READ}</p>
          </div>
        ) : report.explained ? (
          <div>
            <h2>Here&apos;s what I found</h2>
            <p>{report.summary}</p>
            {anyUrgent && <p className="urgent-line">{URGENT_SUMMARY_LINE}</p>}
          </div>
        ) : (
          <p role="note">{scan ? SCAN_FALLBACK_NOTE : FALLBACK_NOTE}</p>
        )}
      </div>
      {scan?.source === "report" &&
        scan.findings.map((f, i) => (
          <article className="card" key={i}>
            <div className="card-body scan-body">
              <div className="facts">
                <h4>Your report says</h4>
                <p>“{f.quote}”</p>
              </div>
              {f.plain && (
                <div className="context">
                  <h4>In plain words</h4>
                  <p>{f.plain}</p>
                </div>
              )}
            </div>
          </article>
        ))}
      {groups.map((g) => (
        <div key={g.key}>
          <h2 className="group-title">{g.title}</h2>
          {g.items.map(({ v, index }) => (
            <Card key={index} v={v} delay={n++ * step} reduce={reduce} />
          ))}
        </div>
      ))}
      <p className="disclaimer">{DISCLAIMER}</p>
    </section>
  );
}
