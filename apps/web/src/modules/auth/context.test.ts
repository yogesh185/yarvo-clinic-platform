import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authorizeWithClient } from "./context";

function createMockSupabase(options: {
  userId: string | null;
  memberships: Array<{
    id: string;
    tenant_id: string;
    status: string;
    membership_roles: Array<{ roles: { key: string; scope: string } }>;
  }>;
}): SupabaseClient {
  return {
    auth: {
      getUser: async () => ({
        data: { user: options.userId ? { id: options.userId } : null },
        error: null,
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: async () => ({
            data: options.memberships,
            error: null,
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

describe("authorizeWithClient()", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const supabase = createMockSupabase({ userId: null, memberships: [] });
    await expect(
      authorizeWithClient({ supabase, activeTenantCookie: undefined }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED", statusCode: 401 });
  });

  it("rejects when activeTenantCookie points to a tenant the user does not belong to", async () => {
    const supabase = createMockSupabase({
      userId: "u1",
      memberships: [
        {
          id: "m1",
          tenant_id: "tenant-1",
          status: "active",
          membership_roles: [{ roles: { key: "owner", scope: "clinic" } }],
        },
      ],
    });

    await expect(
      authorizeWithClient({
        supabase,
        activeTenantCookie: "tenant-2",
        requiredPermission: "appointment.read",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN_TENANT", statusCode: 403 });
  });

  it("rejects when role lacks required permission", async () => {
    const supabase = createMockSupabase({
      userId: "u2",
      memberships: [
        {
          id: "m2",
          tenant_id: "tenant-1",
          status: "active",
          membership_roles: [{ roles: { key: "receptionist", scope: "clinic" } }],
        },
      ],
    });

    await expect(
      authorizeWithClient({
        supabase,
        activeTenantCookie: "tenant-1",
        requiredPermission: "staff.invite",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
  });

  it("authorizes owner with matching tenant and permission", async () => {
    const supabase = createMockSupabase({
      userId: "u1",
      memberships: [
        {
          id: "m1",
          tenant_id: "tenant-1",
          status: "active",
          membership_roles: [{ roles: { key: "owner", scope: "clinic" } }],
        },
      ],
    });

    const ctx = await authorizeWithClient({
      supabase,
      activeTenantCookie: "tenant-1",
      requiredPermission: "staff.invite",
    });

    expect(ctx.user.tenantId).toBe("tenant-1");
    expect(ctx.user.roles).toEqual(["owner"]);
  });
});
