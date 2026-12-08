import { z } from "zod";

export const APPOINTMENT_STATUSES = [
  "requested",
  "confirmed",
  "checked_in",
  "in_consultation",
  "completed",
  "cancelled",
  "no_show",
  "rejected",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const bookAppointmentSchema = z.object({
  branchId: z.string().uuid(),
  patientId: z.string().uuid(),
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime({ offset: true }),
  bookingSource: z.enum(["website", "reception", "patient_portal"]).default("reception"),
  notes: z.string().trim().max(500).default(""),
});

export const rescheduleAppointmentSchema = z.object({
  startsAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(300).default(""),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(300).default(""),
});

export const availabilityQuerySchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  branchId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
});

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
export type AvailabilityQueryInput = z.infer<typeof availabilityQuerySchema>;
