import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  can,
  isClinicRole,
  resolvePermissionsForRoles,
  type AuthUserContext,
  type ClinicRole,
  type PermissionKey,
} from "@yarvo/permissions";
import { AppError } from "@/lib/errors";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export const ACTIVE_TENANT_COOKIE = "yarvo_active_tenant";

export interface AuthorizedRequestContext {
  user: AuthUserContext;
  supabase: SupabaseClient;
  correlationId: string;
}

interface MembershipRow {
  id: string;
  tenant_id: string;
  status: string;
  membership_roles: Array<{
    roles: { key: string; scope: string } | Array<{ key: string; scope: string }> | null;
  }>;
}

export function extractClinicRoles(row: MembershipRow): ClinicRole[] {
  const roles: ClinicRole[] = [];
  for (const mr of row.membership_roles ?? []) {
    const roleObj = Array.isArray(mr.roles) ? mr.roles[0] : mr.roles;
    if (roleObj && roleObj.scope === "clinic" && isClinicRole(roleObj.key)) {
      roles.push(roleObj.key);
    }
  }
  return roles;
}

export async function authorizeWithClient(params: {
  supabase: SupabaseClient;
  activeTenantCookie: string | undefined;
  requiredPermission?: PermissionKey;
  correlationId?: string;
}): Promise<AuthorizedRequestContext> {
  const { supabase, activeTenantCookie, requiredPermission } = params;
  const correlationId = params.correlationId ?? crypto.randomUUID();

  // 1. Validate session
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
  }

  // 2. Resolve memberships for authenticated user
  const { data: memberships, error: memError } = await supabase
    .from("tenant_memberships")
    .select("id, tenant_id, status, membership_roles(roles(key, scope))")
    .eq("user_id", user.id)
    .eq("status", "active");

  if (memError) {
    throw new AppError("MEMBERSHIP_LOOKUP_FAILED", "Unable to verify clinic membership.", 500);
  }

  const activeMemberships = (memberships ?? []) as unknown as MembershipRow[];
  if (activeMemberships.length === 0) {
    throw new AppError("NO_ACTIVE_TENANT", "User has no active clinic membership.", 403);
  }

  // 3. Resolve active tenant from verified memberships (never trust arbitrary client input)
  const selectedMembership = activeTenantCookie
    ? activeMemberships.find((m) => m.tenant_id === activeTenantCookie)
    : activeMemberships[0];

  if (!selectedMembership) {
    throw new AppError("FORBIDDEN_TENANT", "You are not an active member of this clinic.", 403);
  }

  const roles = extractClinicRoles(selectedMembership);
  const authContext: AuthUserContext = {
    userId: user.id,
    tenantId: selectedMembership.tenant_id,
    roles,
    permissions: resolvePermissionsForRoles(roles),
  };

  // 4. Check permission if required
  if (requiredPermission && !can(authContext, requiredPermission, { tenantId: selectedMembership.tenant_id })) {
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.", 403);
  }

  return {
    user: authContext,
    supabase,
    correlationId,
  };
}

export async function requireAuthorizedContext(
  requiredPermission?: PermissionKey,
): Promise<AuthorizedRequestContext> {
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const activeTenantCookie = cookieStore.get(ACTIVE_TENANT_COOKIE)?.value;

  return authorizeWithClient({
    supabase,
    activeTenantCookie,
    ...(requiredPermission !== undefined ? { requiredPermission } : {}),
  });
}
