import { z } from "zod";

export const createPatientSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email().optional().or(z.literal("")),
  addressLine1: z.string().trim().max(200).default(""),
  city: z.string().trim().max(80).default(""),
  pincode: z.string().trim().max(10).default(""),
  consentTreatment: z.boolean().refine((v) => v === true, {
    message: "Patient consent for treatment and booking is required.",
  }),
  consentReminders: z.boolean().default(true),
});

export const updatePatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/).optional(),
  email: z.string().trim().email().optional(),
  addressLine1: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(10).optional(),
});

export const searchPatientsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  cursor: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
