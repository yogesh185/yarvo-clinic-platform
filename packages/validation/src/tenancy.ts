import { z } from "zod";
import { CLINIC_ROLES } from "@yarvo/permissions";

export const clinicSpecialtySchema = z.enum([
  "dental",
  "general_physician",
  "physiotherapy",
]);

export const clinicRoleSchema = z.enum(CLINIC_ROLES);

export const createTenantSchema = z.object({
  name: z.string().trim().min(2, "Clinic name must be at least 2 characters").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  specialty: clinicSpecialtySchema,
  primaryBranchName: z.string().trim().min(2).max(80).default("Main Branch"),
});

export const inviteStaffSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: clinicRoleSchema,
  branchId: z.string().uuid().optional(),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(32, "Invalid invitation token"),
});

export const switchTenantSchema = z.object({
  tenantId: z.string().uuid("Invalid tenant identifier"),
});

export const updateMemberSchema = z.object({
  role: clinicRoleSchema.optional(),
  status: z.enum(["active", "suspended", "revoked"]).optional(),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type SwitchTenantInput = z.infer<typeof switchTenantSchema>;
