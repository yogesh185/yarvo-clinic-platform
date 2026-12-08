import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreateTenantInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";

export async function createTenantWithOwner(
  adminClient: SupabaseClient,
  userId: string,
  input: CreateTenantInput,
): Promise<{ tenantId: string; branchId: string; slug: string }> {
  const { data: tenant, error: tenantError } = await adminClient
    .from("tenants")
    .insert({
      name: input.name,
      slug: input.slug,
      specialty: input.specialty,
      status: "active",
      timezone: "Asia/Kolkata",
    })
    .select("id, slug")
    .single();

  if (tenantError || !tenant) {
    if (tenantError?.code === "23505") {
      throw new AppError("TENANT_SLUG_TAKEN", "This clinic URL slug is already in use.", 409);
    }
    throw new AppError("TENANT_CREATE_FAILED", "Unable to create clinic.", 500);
  }

  const tenantId = tenant.id as string;

  const { data: branch, error: branchError } = await adminClient
    .from("branches")
    .insert({
      tenant_id: tenantId,
      name: input.primaryBranchName,
      is_primary: true,
    })
    .select("id")
    .single();

  if (branchError || !branch) {
    throw new AppError("BRANCH_CREATE_FAILED", "Unable to create primary clinic branch.", 500);
  }

  const { data: membership, error: memError } = await adminClient
    .from("tenant_memberships")
    .insert({
      tenant_id: tenantId,
      user_id: userId,
      status: "active",
    })
    .select("id")
    .single();

  if (memError || !membership) {
    throw new AppError("MEMBERSHIP_CREATE_FAILED", "Unable to create owner membership.", 500);
  }

  const { data: ownerRole, error: roleError } = await adminClient
    .from("roles")
    .select("id")
    .eq("key", "owner")
    .single();

  if (roleError || !ownerRole) {
    throw new AppError("ROLE_NOT_FOUND", "Owner role seed missing.", 500);
  }

  const { error: mrError } = await adminClient.from("membership_roles").insert({
    tenant_id: tenantId,
    membership_id: membership.id,
    role_id: ownerRole.id,
  });

  if (mrError) {
    throw new AppError("ROLE_ASSIGN_FAILED", "Unable to assign owner role.", 500);
  }

  return {
    tenantId,
    branchId: branch.id as string,
    slug: tenant.slug as string,
  };
}

export async function getTenantById(client: SupabaseClient, tenantId: string) {
  const { data, error } = await client
    .from("tenants")
    .select("id, name, slug, specialty, status, timezone, created_at")
    .eq("id", tenantId)
    .single();

  if (error || !data) {
    throw new AppError("TENANT_NOT_FOUND", "Clinic not found.", 404);
  }
  return data;
}

export async function listTenantMembers(client: SupabaseClient, tenantId: string) {
  const { data, error } = await client
    .from("tenant_memberships")
    .select("id, user_id, status, created_at, membership_roles(roles(key, name))")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("MEMBERS_LIST_FAILED", "Unable to load clinic staff.", 500);
  }
  return data ?? [];
}
