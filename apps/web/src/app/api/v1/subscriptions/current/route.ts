import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const { data: subscription } = await ctx.supabase
      .from("tenant_subscriptions")
      .select("id, status, billing_cycle, current_period_ends_at, grace_period_ends_at, subscription_plans(key, name)")
      .eq("tenant_id", ctx.user.tenantId)
      .maybeSingle();

    return jsonOk({ subscription: subscription ?? null }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
