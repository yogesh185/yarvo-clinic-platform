import { z } from "zod";
import { isAccessibleOnWhite } from "./contrast";
import { clinicSpecialtySchema } from "./tenancy";

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code (e.g. #315CFF)")
  .refine((val) => isAccessibleOnWhite(val), {
    message: "Brand color must have at least a 4.5:1 WCAG contrast ratio with white text.",
  });

export const clinicProfileStepSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).default(""),
  about: z.string().trim().max(2000).default(""),
  phone: z.string().trim().min(10).max(20),
  whatsappNumber: z.string().trim().max(20).default(""),
  email: z.string().trim().email(),
  addressLine1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit Indian pincode"),
});

export const clinicBrandingStepSchema = z.object({
  primaryColor: hexColorSchema,
  autoAdjustColor: z.boolean().default(false),
  websitePublished: z.boolean().default(false),
});

export const serviceItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(""),
  durationMinutes: z.coerce.number().int().min(5).max(240),
  amountPaise: z.coerce.number().int().min(0),
});

export const clinicServicesStepSchema = z.object({
  services: z.array(serviceItemSchema).min(1, "Add at least one clinic service"),
});

export const workingHourItemSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  isClosed: z.boolean(),
});

export const workingHoursStepSchema = z.object({
  hours: z.array(workingHourItemSchema).length(7),
});

export const doctorItemSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  qualification: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(2).max(120),
  registrationNumber: z.string().trim().max(60).default(""),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).default(20),
});

export const doctorsStepSchema = z.object({
  doctors: z.array(doctorItemSchema).min(1, "Add at least one doctor"),
});

export interface SpecialtyPresetService {
  name: string;
  description: string;
  durationMinutes: number;
  amountPaise: number;
}

export const SPECIALTY_PRESETS: Record<
  z.infer<typeof clinicSpecialtySchema>,
  readonly SpecialtyPresetService[]
> = {
  dental: [
    {
      name: "Dental Consultation & Check-up",
      description: "Comprehensive oral examination and treatment plan.",
      durationMinutes: 20,
      amountPaise: 50000,
    },
    {
      name: "Scaling & Polishing",
      description: "Ultrasonic teeth cleaning and stain removal.",
      durationMinutes: 30,
      amountPaise: 120000,
    },
    {
      name: "Root Canal Consultation",
      description: "Endodontic evaluation and digital X-ray review.",
      durationMinutes: 45,
      amountPaise: 80000,
    },
  ],
  general_physician: [
    {
      name: "General Consultation",
      description: "Primary care evaluation, vitals check, and prescription.",
      durationMinutes: 15,
      amountPaise: 50000,
    },
    {
      name: "Follow-up Visit",
      description: "Review of lab reports and ongoing medication.",
      durationMinutes: 10,
      amountPaise: 30000,
    },
    {
      name: "Preventive Health Check",
      description: "Comprehensive lifestyle and metabolic screening.",
      durationMinutes: 30,
      amountPaise: 150000,
    },
  ],
  physiotherapy: [
    {
      name: "Physiotherapy Assessment",
      description: "Posture, mobility, and pain evaluation.",
      durationMinutes: 40,
      amountPaise: 70000,
    },
    {
      name: "Rehabilitation Session",
      description: "Guided manual therapy and exercise session.",
      durationMinutes: 45,
      amountPaise: 80000,
    },
    {
      name: "Electrotherapy / Pain Relief",
      description: "Targeted modality session for acute pain.",
      durationMinutes: 30,
      amountPaise: 60000,
    },
  ],
};
