import { NextRequest } from "next/server";
import { switchTenantSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { ACTIVE_TENANT_COOKIE } from "@/modules/auth/context";

export async function POST(request: NextRequest) {
  const correlationId = crypto.randomUUID();
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
    }

    const body = await request.json();
    const parsed = switchTenantSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid tenantId.", 400);
    }

    const { data: membership, error: memError } = await supabase
      .from("tenant_memberships")
      .select("tenant_id")
      .eq("user_id", user.id)
      .eq("tenant_id", parsed.data.tenantId)
      .eq("status", "active")
      .maybeSingle();

    if (memError || !membership) {
      throw new AppError("FORBIDDEN_TENANT", "You are not an active member of this clinic.", 403);
    }

    const response = jsonOk({ activeTenantId: parsed.data.tenantId }, { requestId: correlationId });
    response.cookies.set(ACTIVE_TENANT_COOKIE, parsed.data.tenantId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (err) {
    return jsonError(err, { requestId: correlationId });
  }
}
