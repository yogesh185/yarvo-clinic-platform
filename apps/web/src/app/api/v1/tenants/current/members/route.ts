import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { fetchTenantMembers } from "@/modules/tenants/service";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("staff.read");
    const members = await fetchTenantMembers(ctx.supabase, ctx.user.tenantId);
    return jsonOk({ members }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
