import { NextRequest } from "next/server";
import { createTenantSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/infrastructure/supabase/server";
import { ACTIVE_TENANT_COOKIE } from "@/modules/auth/context";
import { registerClinicTenant } from "@/modules/tenants/service";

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
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input.", 400);
    }

    const adminClient = createSupabaseAdminClient();
    const created = await registerClinicTenant({
      adminClient,
      userId: user.id,
      correlationId,
      input: parsed.data,
    });

    const response = jsonOk(created, { requestId: correlationId }, 201);
    response.cookies.set(ACTIVE_TENANT_COOKIE, created.tenantId, {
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
