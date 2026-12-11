import type { Mood } from "@/lib/report-layout";

// Decorative mascot: inline SVG only, no text. Animation lives in globals.css (.eva-*).
export default function Eva({ mood = "idle", size = 112 }: { mood?: Mood; size?: number }) {
  return (
    <svg className={`eva eva-${mood}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#231942" opacity=".12" className="eva-shadow" />
      <g className="eva-body">
        <path d="M60 10c28 0 48 20 48 48 0 28-16 50-48 50S12 86 12 58C12 30 32 10 60 10Z" fill="#5b2fd6" />
        <path d="M30 34c8-10 20-14 30-14" stroke="#fff" strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="26" cy="72" r="7" fill="#ff8fab" opacity=".7" />
        <circle cx="94" cy="72" r="7" fill="#ff8fab" opacity=".7" />
        <g className="eva-eyes">
          <g className="eva-eye">
            <ellipse cx="44" cy="56" rx="9" ry="11" fill="#fff" />
            <circle cx="44" cy="58" r="5" fill="#231942" className="eva-pupil" />
          </g>
          <g className="eva-eye">
            <ellipse cx="76" cy="56" rx="9" ry="11" fill="#fff" />
            <circle cx="76" cy="58" r="5" fill="#231942" className="eva-pupil" />
          </g>
        </g>
        {mood === "concerned" && (
          <g stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none">
            <path d="M34 38l16 -4" />
            <path d="M86 38l-16 -4" />
          </g>
        )}
        {mood === "happy" && <path d="M46 78c8 12 20 12 28 0Z" fill="#231942" stroke="#231942" strokeWidth="3" strokeLinejoin="round" />}
        {mood === "concerned" && <path d="M48 84c8-6 16-6 24 0" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />}
        {(mood === "idle" || mood === "reading") && (
          <path d="M48 80c8 7 16 7 24 0" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
}
