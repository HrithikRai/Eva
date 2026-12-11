import { z } from "zod";

// What the model returns: printed facts only. No patient-identity fields by design.
export const RawValueSchema = z.object({
  name: z.string().min(1),
  value: z.string(),
  numericValue: z.number().nullable(),
  unit: z.string().nullable(),
  rangeText: z.string().nullable(),
  rangeLow: z.number().nullable(),
  rangeHigh: z.number().nullable(),
  printedFlag: z.enum(["high", "low", "normal"]).nullable(),
});

export const RawExtractionSchema = z.object({
  isLabReport: z.boolean(),
  values: z.array(RawValueSchema),
});

export const ReportValueSchema = z.object({
  name: z.string().min(1),
  value: z.string(),
  numericValue: z.number().nullable(),
  unit: z.string().nullable(),
  range: z
    .object({
      text: z.string(),
      low: z.number().nullable(),
      high: z.number().nullable(),
    })
    .nullable(),
  flag: z.enum(["high", "low", "normal", "unknown"]),
  flagSource: z.enum(["report", "computed", "none"]),
});

export type RawValue = z.infer<typeof RawValueSchema>;
export type RawExtraction = z.infer<typeof RawExtractionSchema>;
export type ReportValue = z.infer<typeof ReportValueSchema>;
