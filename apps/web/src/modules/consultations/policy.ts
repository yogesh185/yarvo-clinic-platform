import { can, type AuthUserContext } from "@yarvo/permissions";
import { AppError } from "@/lib/errors";

export function assertConsultationAccess(params: {
  user: AuthUserContext;
  consultationTenantId: string;
  assignedDoctorUserId: string | null;
}): void {
  if (params.user.tenantId !== params.consultationTenantId) {
    throw new AppError("FORBIDDEN", "Cross-tenant consultation access denied.", 403);
  }

  // Owners/admins with clinic.settings.read have clinic-wide oversight
  if (can(params.user, "clinic.settings.read", { tenantId: params.consultationTenantId })) {
    return;
  }

  // Otherwise, doctor must be the assigned treating doctor
  if (!params.assignedDoctorUserId || params.assignedDoctorUserId !== params.user.userId) {
    throw new AppError(
      "FORBIDDEN_TREATMENT_RELATIONSHIP",
      "You are only permitted to access consultations assigned to you.",
      403,
    );
  }
}
