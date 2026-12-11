import type { RawValue, ReportValue } from "./schema";

type FlagInput = Pick<RawValue, "numericValue" | "rangeLow" | "rangeHigh" | "printedFlag">;

export function deriveFlag(
  raw: FlagInput,
): Pick<ReportValue, "flag" | "flagSource"> {
  if (raw.printedFlag) return { flag: raw.printedFlag, flagSource: "report" };
  const { numericValue: v, rangeLow: lo, rangeHigh: hi } = raw;
  if (v === null || (lo === null && hi === null)) {
    return { flag: "unknown", flagSource: "none" };
  }
  const flag = lo !== null && v < lo ? "low" : hi !== null && v > hi ? "high" : "normal";
  return { flag, flagSource: "computed" };
}
