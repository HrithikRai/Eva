import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReportResponse } from "./schema";
import { addReport, clearSession, EMPTY_SESSION, loadSession, saveSession } from "./session";

const report = (summary: string): ReportResponse => ({ reportDate: null, summary, explained: true, values: [] });
const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};
afterEach(() => vi.unstubAllGlobals());

describe("session", () => {
  it("appends, keeps earlier reports and stops at 5", () => {
    let s = EMPTY_SESSION;
    for (let i = 1; i <= 7; i++) s = addReport(s, report(`r${i}`));
    expect(s.reports.map((r) => r.summary)).toEqual(["r1", "r2", "r3", "r4", "r5"]);
  });

  it("saves, loads and clears", () => {
    vi.stubGlobal("sessionStorage", memory());
    const s = { reports: [report("a")], messages: [{ role: "user" as const, content: "hi" }] };
    saveSession(s);
    expect(loadSession()).toEqual(s);
    clearSession();
    expect(loadSession()).toEqual(EMPTY_SESSION);
  });

  it("round-trips a scan next to a report saved without one", () => {
    vi.stubGlobal("sessionStorage", memory());
    const scan = { source: "report" as const, type: null, bodyPart: null, urgent: false, findings: [{ quote: "q", plain: null }] };
    const s = { reports: [report("old"), { ...report("new"), scan }], messages: [] };
    saveSession(s);
    expect(loadSession()).toEqual(s);
  });

  it.each(["{not json", '{"reports":[{"old":true}],"messages":[]}', "null"])("discards %s", (raw) => {
    const store = memory();
    store.data.set("eva-session", raw);
    vi.stubGlobal("sessionStorage", store);
    expect(loadSession()).toEqual(EMPTY_SESSION);
  });

  it("works when storage is blocked or full", () => {
    const boom = () => { throw new Error("blocked"); };
    vi.stubGlobal("sessionStorage", { getItem: boom, setItem: boom, removeItem: boom });
    expect(loadSession()).toEqual(EMPTY_SESSION);
    expect(() => saveSession(EMPTY_SESSION)).not.toThrow();
    expect(() => clearSession()).not.toThrow();
  });
});

it("round-trips lang and translation", () => {
  vi.stubGlobal("sessionStorage", memory());
  const s = { reports: [{ ...report("a"), lang: "en" as const, translation: ["अ"] }], messages: [], lang: "hi" as const };
  saveSession(s);
  expect(loadSession()).toEqual(s);
});
