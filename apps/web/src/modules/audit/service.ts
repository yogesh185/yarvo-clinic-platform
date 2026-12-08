import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "@/lib/logger";
import { insertAuditLog, type AuditLogInput } from "./repository";

export async function recordAuditEvent(
  client: SupabaseClient,
  input: AuditLogInput,
): Promise<void> {
  await insertAuditLog(client, input);
  logger.info("audit_event_recorded", {
    tenantId: input.tenantId,
    action: input.action,
    resourceType: input.resourceType,
    correlationId: input.correlationId,
  });
}
