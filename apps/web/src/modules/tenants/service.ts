import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreateTenantInput } from "@yarvo/validation";
import { recordAuditEvent } from "@/modules/audit/service";
import { createTenantWithOwner, getTenantById, listTenantMembers } from "./repository";

export async function registerClinicTenant(params: {
  adminClient: SupabaseClient;
  userId: string;
  correlationId: string;
  input: CreateTenantInput;
}) {
  const result = await createTenantWithOwner(params.adminClient, params.userId, params.input);

  await recordAuditEvent(params.adminClient, {
    tenantId: result.tenantId,
    actorUserId: params.userId,
    action: "tenant.created",
    resourceType: "tenant",
    resourceId: result.tenantId,
    correlationId: params.correlationId,
    metadata: { specialty: params.input.specialty },
  });

  return result;
}

export async function fetchCurrentTenant(client: SupabaseClient, tenantId: string) {
  return getTenantById(client, tenantId);
}

export async function fetchTenantMembers(client: SupabaseClient, tenantId: string) {
  return listTenantMembers(client, tenantId);
}
