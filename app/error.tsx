"use client";

import { COPY } from "@/lib/copy";
import { clearSession, loadSession } from "@/lib/session";
import Eva from "./eva";

// The error itself is never shown: it can carry report content.
export default function CrashScreen({ retry }: { retry: () => void }) {
  const lang = loadSession().lang ?? "en";
  const t = COPY[lang];

  function startOver() {
    if (!window.confirm(t.START_OVER_CONFIRM)) return;
    clearSession();
    window.location.reload();
  }

  return (
    <main className="page" lang={lang}>
      <div className="status" role="alert">
        <Eva mood="concerned" size={96} />
        <h1 className="status-msg">{t.crashTitle}</h1>
        <p>{t.crashText}</p>
        <button className="btn" type="button" onClick={() => retry()}>{t.tryAgain}</button>
        <button className="link-btn" type="button" onClick={startOver}>{t.startOver}</button>
      </div>
    </main>
  );
}
