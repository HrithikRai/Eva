import { DISCLAIMER, FALLBACK_NOTE, URGENT_SUMMARY_LINE, URGENT_TEXT, factsLine } from "@/lib/copy";
import type { ReportResponse } from "@/lib/schema";

const FLAG_COLOR = { high: "#b45309", low: "#b45309", normal: "#15803d", unknown: "#6b7280" };
const card = { border: "1px solid #ddd", borderRadius: 8, padding: 12, margin: "12px 0" };

export default function ReportView({ report }: { report: ReportResponse }) {
  const anyUrgent = report.values.some((v) => v.urgent);
  return (
    <section>
      <p style={{ fontWeight: 600 }}>{DISCLAIMER}</p>
      {report.explained ? (
        <div style={card} data-testid="summary">
          <p style={{ margin: 0 }}>{report.summary}</p>
          {anyUrgent && <p style={{ color: "#b91c1c", fontWeight: 600 }}>{URGENT_SUMMARY_LINE}</p>}
        </div>
      ) : (
        <p role="note">{FALLBACK_NOTE}</p>
      )}
      {report.values.map((v, i) => (
        <article key={i} style={{ ...card, borderColor: v.urgent ? "#b91c1c" : "#ddd" }}>
          {v.urgent && (
            <p style={{ background: "#fee2e2", color: "#7f1d1d", fontWeight: 600, padding: 8, borderRadius: 4, margin: "0 0 8px" }}>
              {URGENT_TEXT}
            </p>
          )}
          <h3 style={{ margin: 0 }}>{v.name}</h3>
          <p style={{ margin: "4px 0" }}>
            {v.value} {v.unit}
            {v.flag !== "unknown" && (
              <span style={{ marginLeft: 8, color: FLAG_COLOR[v.flag], fontWeight: 600 }}>{v.flag}</span>
            )}
          </p>
          <p style={{ margin: "4px 0", fontSize: 14 }}>
            {v.range ? `Range: ${v.range.text}` : "No range given in your report"}
          </p>
          <h4 style={{ margin: "8px 0 2px" }}>What your report says</h4>
          <p style={{ margin: 0 }}>{factsLine(v)}</p>
          {(v.aboutTest || v.generalContext) && (
            <>
              <h4 style={{ margin: "8px 0 2px" }}>Good to know (general information)</h4>
              {v.aboutTest && <p style={{ margin: 0 }}>{v.aboutTest}</p>}
              {v.generalContext && <p style={{ margin: "4px 0 0" }}>{v.generalContext}</p>}
            </>
          )}
        </article>
      ))}
      <p style={{ fontWeight: 600 }}>{DISCLAIMER}</p>
    </section>
  );
}
