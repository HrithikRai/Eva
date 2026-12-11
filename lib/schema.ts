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

// What the explain call returns: one item per extracted value, matched by index.
export const RawExplanationSchema = z.object({
  summary: z.string().min(1),
  items: z.array(
    z.object({
      urgent: z.boolean(),
      aboutTest: z.string().min(1),
      generalContext: z.string().min(1),
    }),
  ),
});

export const ExplainedValueSchema = ReportValueSchema.extend({
  urgent: z.boolean(),
  aboutTest: z.string().nullable(),
  generalContext: z.string().nullable(),
});

export const ReportResponseSchema = z.object({
  summary: z.string(),
  explained: z.boolean(),
  values: z.array(ExplainedValueSchema),
});

export type RawExplanation = z.infer<typeof RawExplanationSchema>;
export type ExplainedValue = z.infer<typeof ExplainedValueSchema>;
export type ReportResponse = z.infer<typeof ReportResponseSchema>;
