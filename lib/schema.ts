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

// Explanation fields fall back to null so a missing one never loses the printed values.
const text = z.string().nullable().catch(null);

export const RawExtractionSchema = z.object({
  isLabReport: z.boolean(),
  reportDate: z.string().max(40).nullable().catch(null),
  summary: text,
  values: z.array(
    RawValueSchema.extend({ urgent: z.boolean().nullable().catch(null), aboutTest: text, generalContext: text }),
  ),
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

export const ExplainedValueSchema = ReportValueSchema.extend({
  urgent: z.boolean(),
  aboutTest: z.string().nullable(),
  generalContext: z.string().nullable(),
});

export const ReportResponseSchema = z.object({
  reportDate: z.string().max(40).nullable(),
  summary: z.string(),
  explained: z.boolean(),
  values: z.array(ExplainedValueSchema),
});

export type ExplainedValue = z.infer<typeof ExplainedValueSchema>;
export type ReportResponse = z.infer<typeof ReportResponseSchema>;

export const MAX_REPORTS = 5;

export const SourceSchema = z.object({ title: z.string(), url: z.url({ protocol: /^https$/ }) });

export const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  sources: z.array(SourceSchema).optional(),
});

export const SessionSchema = z.object({
  reports: z.array(ReportResponseSchema).max(MAX_REPORTS),
  messages: z.array(ChatMessageSchema),
});

export const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(2000) }),
        z.object({ role: z.literal("assistant"), content: z.string().max(8000) }),
      ]),
    )
    .min(1)
    .max(20)
    .refine((m) => m.at(-1)?.role === "user"),
  reports: z
    .array(z.object({ reportDate: z.string().max(40).nullable(), values: z.array(ReportValueSchema).max(200) }))
    .max(MAX_REPORTS),
});

export type Source = z.infer<typeof SourceSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type Session = z.infer<typeof SessionSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
