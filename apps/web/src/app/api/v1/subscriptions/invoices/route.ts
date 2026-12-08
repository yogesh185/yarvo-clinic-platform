import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const { data: invoices } = await ctx.supabase
      .from("platform_invoices")
      .select("id, invoice_number, amount_paise, currency, status, issued_at")
      .eq("tenant_id", ctx.user.tenantId)
      .order("issued_at", { ascending: false });

    return jsonOk({ invoices: invoices ?? [] }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
