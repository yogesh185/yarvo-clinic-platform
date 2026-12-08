import { z } from "zod";

export const startConsultationSchema = z.object({
  appointmentId: z.string().uuid(),
});

export const appendClinicalNoteSchema = z.object({
  chiefComplaint: z.string().trim().max(2000).default(""),
  examination: z.string().trim().max(4000).default(""),
  assessment: z.string().trim().max(2000).default(""),
  plan: z.string().trim().max(4000).default(""),
});

export const addDiagnosisSchema = z.object({
  icd10Code: z.string().trim().max(20).default(""),
  label: z.string().trim().min(2).max(200),
  isPrimary: z.boolean().default(false),
});

export type AppendClinicalNoteInput = z.infer<typeof appendClinicalNoteSchema>;
export type AddDiagnosisInput = z.infer<typeof addDiagnosisSchema>;
