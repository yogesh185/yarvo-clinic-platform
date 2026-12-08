import type { SupabaseClient } from "@supabase/supabase-js";
import { isClinicRole } from "@yarvo/permissions";
import type { InviteStaffInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  assertInvitationUsable,
  computeInvitationExpiry,
  generateInvitationToken,
  hashInvitationToken,
} from "./tokens";
import {
  createInvitationRecord,
  findClinicRoleIdByKey,
  findInvitationByTokenHash,
  markInvitationAcceptedAtomic,
} from "./repository";

export async function inviteStaffMember(params: {
  supabase: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  input: InviteStaffInput;
}): Promise<{ invitationId: string; expiresAt: string; rawToken: string }> {
  const { supabase, tenantId, actorUserId, correlationId, input } = params;

  if (!isClinicRole(input.role)) {
    throw new AppError("FORBIDDEN_ROLE_SCOPE", "Cannot assign platform-scoped roles.", 403);
  }

  const roleId = await findClinicRoleIdByKey(supabase, input.role);
  const rawToken = generateInvitationToken();
  const tokenHash = hashInvitationToken(rawToken);
  const expiresAt = computeInvitationExpiry().toISOString();

  const created = await createInvitationRecord(supabase, {
    tenantId,
    branchId: input.branchId,
    email: input.email,
    roleId,
    tokenHash,
    invitedBy: actorUserId,
    expiresAt,
  });

  await recordAuditEvent(supabase, {
    tenantId,
    actorUserId,
    action: "staff.invited",
    resourceType: "tenant_invitation",
    resourceId: created.id,
    correlationId,
    metadata: { role: input.role },
  });

  return {
    invitationId: created.id,
    expiresAt: created.expires_at,
    rawToken,
  };
}

export async function acceptStaffInvitation(params: {
  adminClient: SupabaseClient;
  userId: string;
  userEmail: string | undefined;
  rawToken: string;
  correlationId: string;
}): Promise<{ tenantId: string; membershipId: string }> {
  const { adminClient, userId, userEmail, rawToken, correlationId } = params;
  const tokenHash = hashInvitationToken(rawToken);

  const invitation = await findInvitationByTokenHash(adminClient, tokenHash);
  if (!invitation) {
    throw new AppError("INVITATION_NOT_FOUND", "Invitation token is invalid.", 404);
  }

  assertInvitationUsable({
    expiresAt: invitation.expires_at,
    acceptedAt: invitation.accepted_at,
    revokedAt: invitation.revoked_at,
  });

  if (userEmail && invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new AppError(
      "INVITATION_EMAIL_MISMATCH",
      "This invitation was issued for a different email address.",
      403,
    );
  }

  const claimed = await markInvitationAcceptedAtomic(adminClient, invitation.id, userId);
  if (!claimed) {
    throw new AppError("INVITATION_ALREADY_USED", "This invitation has already been accepted.", 409);
  }

  const { data: membership, error: memError } = await adminClient
    .from("tenant_memberships")
    .upsert(
      {
        tenant_id: invitation.tenant_id,
        user_id: userId,
        status: "active",
      },
      { onConflict: "tenant_id,user_id" },
    )
    .select("id")
    .single();

  if (memError || !membership) {
    throw new AppError("MEMBERSHIP_CREATE_FAILED", "Unable to activate clinic membership.", 500);
  }

  const { error: roleError } = await adminClient
    .from("membership_roles")
    .upsert(
      {
        tenant_id: invitation.tenant_id,
        membership_id: membership.id,
        role_id: invitation.role_id,
      },
      { onConflict: "tenant_id,membership_id,role_id" },
    );

  if (roleError) {
    throw new AppError("MEMBERSHIP_ROLE_FAILED", "Unable to assign invited role.", 500);
  }

  await recordAuditEvent(adminClient, {
    tenantId: invitation.tenant_id,
    actorUserId: userId,
    action: "staff.invitation_accepted",
    resourceType: "tenant_membership",
    resourceId: membership.id as string,
    correlationId,
  });

  return {
    tenantId: invitation.tenant_id,
    membershipId: membership.id as string,
  };
}
