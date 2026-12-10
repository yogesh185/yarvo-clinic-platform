import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("appointment.create");
    const [branchRes, doctorsRes, servicesRes, patientsRes] = await Promise.all([
      ctx.supabase
        .from("branches")
        .select("id, name")
        .eq("tenant_id", ctx.user.tenantId)
        .eq("is_primary", true)
        .maybeSingle(),
      ctx.supabase
        .from("doctors")
        .select("id, full_name, qualification")
        .eq("tenant_id", ctx.user.tenantId)
        .eq("is_active", true)
        .order("full_name"),
      ctx.supabase
        .from("clinic_services")
        .select("id, name, duration_minutes")
        .eq("tenant_id", ctx.user.tenantId)
        .eq("is_active", true)
        .order("name"),
      ctx.supabase
        .from("patients")
        .select("id, patient_number, full_name")
        .eq("tenant_id", ctx.user.tenantId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    return jsonOk(
      {
        primaryBranchId: branchRes.data?.id ?? null,
        doctors: doctorsRes.data ?? [],
        services: servicesRes.data ?? [],
        patients: patientsRes.data ?? [],
      },
      { requestId: ctx.correlationId },
    );
  } catch (err) {
    return jsonError(err);
  }
}
