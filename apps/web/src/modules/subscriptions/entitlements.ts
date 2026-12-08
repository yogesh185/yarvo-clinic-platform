import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export type FeatureKey =
  | "website_enabled"
  | "appointment_booking_enabled"
  | "custom_domain_enabled"
  | "whatsapp_notifications_enabled"
  | "multiple_doctors_enabled"
  | "multiple_branches_enabled"
  | "advanced_reports_enabled";

export async function assertFeatureEntitled(
  client: SupabaseClient,
  tenantId: string,
  featureKey: FeatureKey,
): Promise<void> {
  const { data, error } = await client.rpc("has_feature", {
    p_tenant_id: tenantId,
    p_feature_key: featureKey,
  });

  if (error || data !== true) {
    throw new AppError(
      "FEATURE_NOT_ENTITLED",
      `Your current subscription plan does not include '${featureKey}'.`,
      403,
    );
  }
}

export function assertTenantAllowsMutation(tenantStatus: string): void {
  if (tenantStatus === "suspended" || tenantStatus === "archived") {
    throw new AppError(
      "TENANT_SUSPENDED",
      "Clinic account is suspended (read-only mode). Data export remains available.",
      403,
    );
  }
}
