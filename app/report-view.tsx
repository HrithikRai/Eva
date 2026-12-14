"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { COPY } from "@/lib/copy";
import { groupValues, moodFor, rangePosition } from "@/lib/report-layout";
import type { ExplainedValue, Lang, ReportResponse } from "@/lib/schema";
import Eva from "./eva";

function Card({ v, delay, reduce, lang }: { v: ExplainedValue; delay: number; reduce: boolean; lang: Lang }) {
  const t = COPY[lang];
  const [open, setOpen] = useState(v.urgent);
  const id = useId();
  const pos = rangePosition(v);
  const rangeText = v.range ? t.range(v.range.text) : t.noRange;
  return (
    <motion.article
      className="card"
      data-urgent={v.urgent}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
    >
      {v.urgent && <p className="urgent-banner"><span aria-hidden="true">⚠</span> {t.URGENT_TEXT}</p>}
      <h3>
        <button className="card-head" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span className="card-top">
            <span className="card-name">{v.name}</span>
            <span>
              {v.flag !== "unknown" && <span className="chip" data-flag={v.flag} data-urgent={v.urgent}>{t.flags[v.flag]}</span>}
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
                <h4>{t.saysFacts}</h4>
                <p>{t.factsLine(v)}</p>
              </div>
              {(v.aboutTest || v.generalContext) && (
                <div className="context">
                  <h4>{t.goodToKnow}</h4>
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

type Props = { report: ReportResponse; lang: Lang; number: number; takeFocus: boolean };

export default function ReportView({ report, lang, number, takeFocus }: Props) {
  const t = COPY[lang];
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
    <section aria-label={t.report(number)}>
      <h2 className="report-title">{t.report(number)}{report.reportDate && ` · ${report.reportDate}`}</h2>
      <p className="disclaimer">{t.DISCLAIMER}</p>
      {scan?.urgent && (
        <p className="urgent-banner scan-urgent">
          <span aria-hidden="true">⚠</span> {image ? t.SCAN_URGENT_IMAGE : t.SCAN_URGENT_REPORT}
        </p>
      )}
      <div className={report.explained ? "summary" : "callout"} ref={summaryRef} tabIndex={-1} data-testid={report.explained && !image ? "summary" : undefined}>
        <Eva mood={moodFor({ report })} size={72} />
        {image ? (
          <div>
            <h2>{t.SCAN_LABEL}</h2>
            <p>{t.scanLine(image.type, image.bodyPart)}</p>
            {image.visible.length > 0 && <p>{t.visibleLine(image.visible)}</p>}
            {image.hasAreaToAsk && <p>{t.areaLine(image.areaToAsk)}</p>}
            <p>{t.SCAN_MUST_READ}</p>
          </div>
        ) : report.explained ? (
          <div>
            <h2>{t.found}</h2>
            <p>{report.summary}</p>
            {anyUrgent && <p className="urgent-line">{t.URGENT_SUMMARY_LINE}</p>}
          </div>
        ) : (
          <p role="note">{scan ? t.SCAN_FALLBACK_NOTE : t.FALLBACK_NOTE}</p>
        )}
      </div>
      {scan?.source === "report" &&
        scan.findings.map((f, i) => (
          <article className="card" key={i}>
            <div className="card-body scan-body">
              <div className="facts">
                <h4>{t.reportSays}</h4>
                <p>“{f.quote}”</p>
              </div>
              {f.plain && (
                <div className="context">
                  <h4>{t.inPlainWords}</h4>
                  <p>{f.plain}</p>
                </div>
              )}
            </div>
          </article>
        ))}
      {groups.map((g) => (
        <div key={g.key}>
          <h2 className="group-title">{t.groups[g.key]}</h2>
          {g.items.map(({ v, index }) => (
            <Card key={index} v={v} lang={lang} delay={n++ * step} reduce={reduce} />
          ))}
        </div>
      ))}
      <p className="disclaimer">{t.DISCLAIMER}</p>
    </section>
  );
}
