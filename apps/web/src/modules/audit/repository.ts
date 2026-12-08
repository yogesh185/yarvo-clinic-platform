import type { SupabaseClient } from "@supabase/supabase-js";

export interface AuditLogInput {
  tenantId: string;
  actorUserId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export async function insertAuditLog(
  client: SupabaseClient,
  input: AuditLogInput,
): Promise<void> {
  const { error } = await client.from("audit_logs").insert({
    tenant_id: input.tenantId,
    actor_user_id: input.actorUserId,
    action: input.action,
    resource_type: input.resourceType,
    resource_id: input.resourceId ?? null,
    correlation_id: input.correlationId ?? null,
    metadata: input.metadata ?? {},
  });

  if (error) {
    throw new Error(`Audit log write failed: ${error.message}`);
  }
}
