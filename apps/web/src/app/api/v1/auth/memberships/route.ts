import { cookies } from "next/headers";
import { resolvePermissionsForRoles } from "@yarvo/permissions";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { ACTIVE_TENANT_COOKIE, extractClinicRoles } from "@/modules/auth/context";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonOk({ memberships: [], activeTenantId: null, permissions: [] });
    }

    const { data } = await supabase
      .from("tenant_memberships")
      .select("id, tenant_id, status, tenants(id, name, slug), membership_roles(roles(key, scope))")
      .eq("user_id", user.id)
      .eq("status", "active");

    const rows = (data ?? []) as unknown as Array<{
      id: string;
      tenant_id: string;
      status: string;
      tenants: { id: string; name: string; slug: string } | Array<{ id: string; name: string; slug: string }> | null;
      membership_roles: Array<{ roles: { key: string; scope: string } | Array<{ key: string; scope: string }> | null }>;
    }>;

    const cookieStore = await cookies();
    const cookieTenant = cookieStore.get(ACTIVE_TENANT_COOKIE)?.value;
    const activeRow = (cookieTenant ? rows.find((r) => r.tenant_id === cookieTenant) : rows[0]) ?? rows[0];

    const memberships = rows.map((r) => {
      const t = Array.isArray(r.tenants) ? r.tenants[0] : r.tenants;
      return {
        tenantId: r.tenant_id,
        name: t?.name ?? "Clinic",
        slug: t?.slug ?? "",
        roles: extractClinicRoles(r),
      };
    });

    const activeRoles = activeRow ? extractClinicRoles(activeRow) : [];
    const permissions = resolvePermissionsForRoles(activeRoles);

    return jsonOk({
      memberships,
      activeTenantId: activeRow?.tenant_id ?? null,
      permissions,
    });
  } catch (err) {
    return jsonError(err);
  }
}
