import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { fetchCurrentTenant } from "@/modules/tenants/service";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext();
    const tenant = await fetchCurrentTenant(ctx.supabase, ctx.user.tenantId);
    return jsonOk(
      { tenant, roles: ctx.user.roles },
      { requestId: ctx.correlationId },
    );
  } catch (err) {
    return jsonError(err);
  }
}
