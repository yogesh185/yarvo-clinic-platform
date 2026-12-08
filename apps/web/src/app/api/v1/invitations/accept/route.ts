import { NextRequest } from "next/server";
import { acceptInvitationSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/infrastructure/supabase/server";
import { ACTIVE_TENANT_COOKIE } from "@/modules/auth/context";
import { acceptStaffInvitation } from "@/modules/invitations/service";

export async function POST(request: NextRequest) {
  const correlationId = crypto.randomUUID();
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new AppError("UNAUTHORIZED", "Please sign in to accept this invitation.", 401);
    }

    const body = await request.json();
    const parsed = acceptInvitationSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid token.", 400);
    }

    const adminClient = createSupabaseAdminClient();
    const result = await acceptStaffInvitation({
      adminClient,
      userId: user.id,
      userEmail: user.email,
      rawToken: parsed.data.token,
      correlationId,
    });

    const response = jsonOk(result, { requestId: correlationId });
    response.cookies.set(ACTIVE_TENANT_COOKIE, result.tenantId, {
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
