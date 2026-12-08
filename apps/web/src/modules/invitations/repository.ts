import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export interface InvitationRecord {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  email: string;
  role_id: string;
  token_hash: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
}

export async function findClinicRoleIdByKey(
  client: SupabaseClient,
  roleKey: string,
): Promise<string> {
  const { data, error } = await client
    .from("roles")
    .select("id, scope")
    .eq("key", roleKey)
    .single();

  if (error || !data) {
    throw new AppError("ROLE_NOT_FOUND", "Specified role does not exist.", 400);
  }
  if (data.scope !== "clinic") {
    throw new AppError("FORBIDDEN_ROLE_SCOPE", "Cannot assign platform-scoped roles.", 403);
  }
  return data.id as string;
}

export async function createInvitationRecord(
  client: SupabaseClient,
  params: {
    tenantId: string;
    branchId?: string | undefined;
    email: string;
    roleId: string;
    tokenHash: string;
    invitedBy: string;
    expiresAt: string;
  },
): Promise<{ id: string; expires_at: string }> {
  const { data, error } = await client
    .from("tenant_invitations")
    .insert({
      tenant_id: params.tenantId,
      branch_id: params.branchId ?? null,
      email: params.email,
      role_id: params.roleId,
      token_hash: params.tokenHash,
      invited_by: params.invitedBy,
      expires_at: params.expiresAt,
    })
    .select("id, expires_at")
    .single();

  if (error || !data) {
    throw new AppError("INVITATION_CREATE_FAILED", "Unable to create staff invitation.", 500);
  }
  return data as { id: string; expires_at: string };
}

export async function findInvitationByTokenHash(
  adminClient: SupabaseClient,
  tokenHash: string,
): Promise<InvitationRecord | null> {
  const { data, error } = await adminClient
    .from("tenant_invitations")
    .select("id, tenant_id, branch_id, email, role_id, token_hash, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error) {
    throw new AppError("INVITATION_LOOKUP_FAILED", "Unable to verify invitation.", 500);
  }
  return (data as InvitationRecord | null) ?? null;
}

export async function markInvitationAcceptedAtomic(
  adminClient: SupabaseClient,
  invitationId: string,
  acceptedBy: string,
): Promise<boolean> {
  const { data, error } = await adminClient
    .from("tenant_invitations")
    .update({
      accepted_at: new Date().toISOString(),
      accepted_by: acceptedBy,
    })
    .eq("id", invitationId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppError("INVITATION_ACCEPT_FAILED", "Unable to accept invitation.", 500);
  }
  return Boolean(data);
}
