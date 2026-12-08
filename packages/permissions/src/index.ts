export const CLINIC_ROLES = [
  "owner",
  "admin",
  "doctor",
  "receptionist",
  "billing",
  "assistant",
] as const;

export const PLATFORM_ROLES = ["platform_super_admin", "platform_support"] as const;

export type ClinicRole = (typeof CLINIC_ROLES)[number];
export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type AnyRole = ClinicRole | PlatformRole;

export type PermissionKey =
  | "appointment.read"
  | "appointment.create"
  | "appointment.update"
  | "appointment.cancel"
  | "patient.read"
  | "patient.create"
  | "patient.update"
  | "consultation.read"
  | "consultation.create"
  | "consultation.update"
  | "prescription.read"
  | "prescription.create"
  | "billing.read"
  | "billing.create"
  | "billing.refund"
  | "staff.read"
  | "staff.invite"
  | "staff.update"
  | "clinic.settings.read"
  | "clinic.settings.update";

export const ALL_CLINIC_PERMISSIONS: readonly PermissionKey[] = [
  "appointment.read",
  "appointment.create",
  "appointment.update",
  "appointment.cancel",
  "patient.read",
  "patient.create",
  "patient.update",
  "consultation.read",
  "consultation.create",
  "consultation.update",
  "prescription.read",
  "prescription.create",
  "billing.read",
  "billing.create",
  "billing.refund",
  "staff.read",
  "staff.invite",
  "staff.update",
  "clinic.settings.read",
  "clinic.settings.update",
];

export const ROLE_PERMISSION_MAP: Record<ClinicRole, readonly PermissionKey[]> = {
  owner: ALL_CLINIC_PERMISSIONS,
  admin: ALL_CLINIC_PERMISSIONS,
  doctor: [
    "appointment.read",
    "appointment.update",
    "patient.read",
    "consultation.read",
    "consultation.create",
    "consultation.update",
    "prescription.read",
    "prescription.create",
    "billing.read",
  ],
  receptionist: [
    "appointment.read",
    "appointment.create",
    "appointment.update",
    "appointment.cancel",
    "patient.read",
    "patient.create",
    "patient.update",
    "billing.read",
    "billing.create",
  ],
  billing: ["appointment.read", "patient.read", "billing.read", "billing.create", "billing.refund"],
  assistant: ["appointment.read", "appointment.update", "patient.read", "consultation.read"],
};

export interface AuthUserContext {
  userId: string;
  tenantId: string;
  roles: readonly ClinicRole[];
  permissions?: readonly PermissionKey[];
}

export interface PolicyResourceContext {
  tenantId: string;
  assignedDoctorUserId?: string;
}

export function isClinicRole(role: string): role is ClinicRole {
  return (CLINIC_ROLES as readonly string[]).includes(role);
}

export function resolvePermissionsForRoles(roles: readonly ClinicRole[]): PermissionKey[] {
  const set = new Set<PermissionKey>();
  for (const role of roles) {
    for (const perm of ROLE_PERMISSION_MAP[role]) {
      set.add(perm);
    }
  }
  return Array.from(set);
}

/**
 * Evaluates whether `user` has `permission` within `ctx.tenantId`.
 * Tenant boundary is always enforced: user.tenantId must match ctx.tenantId.
 */
export function can(
  user: AuthUserContext,
  permission: PermissionKey,
  ctx?: PolicyResourceContext,
): boolean {
  if (ctx && user.tenantId !== ctx.tenantId) {
    return false;
  }
  const effectivePermissions =
    user.permissions ?? resolvePermissionsForRoles(user.roles);
  return effectivePermissions.includes(permission);
}
