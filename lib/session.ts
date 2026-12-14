import { MAX_REPORTS, SessionSchema, type ReportResponse, type Session } from "./schema";

const KEY = "eva-session";
export const EMPTY_SESSION: Session = { reports: [], messages: [] };

export const addReport = (s: Session, report: ReportResponse): Session =>
  s.reports.length >= MAX_REPORTS ? s : { ...s, reports: [...s.reports, report] };

// Storage can be blocked, full or hold an old shape; the app then works from memory.
export function loadSession(): Session {
  try {
    return SessionSchema.parse(JSON.parse(sessionStorage.getItem(KEY) ?? ""));
  } catch {
    return EMPTY_SESSION;
  }
}

export function saveSession(session: Session): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {}
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
