import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@yarvo/validation";
import { PlatformAuthError } from "@/lib/guard";
import { requirePlatformOperator, supabaseRest } from "@/lib/supabaseAdmin";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const operator = await requirePlatformOperator(request, { requireSuperAdmin: true });
    const { id } = await context.params;
    const body = (await request.json()) as { status?: unknown; reason?: unknown };
    const status = body.status;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (status !== "active" && status !== "suspended") {
      return NextResponse.json(apiError("VALIDATION_ERROR", "Invalid clinic status."), {
        status: 400,
      });
    }
    if (reason.length < 5 || reason.length > 500) {
      return NextResponse.json(
        apiError("VALIDATION_ERROR", "Provide a reason between 5 and 500 characters."),
        { status: 400 },
      );
    }

    const updated = await supabaseRest<Array<{ id: string; status: string }>>(
      `tenants?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status,
          updated_at: new Date().toISOString(),
        }),
      },
    );

    if (!updated[0]) {
      return NextResponse.json(apiError("TENANT_NOT_FOUND", "Clinic tenant not found."), {
        status: 404,
      });
    }

    await supabaseRest("audit_logs", {
      method: "POST",
      body: JSON.stringify({
        tenant_id: id,
        actor_user_id: operator.userId,
        action: status === "suspended" ? "tenant.suspended" : "tenant.restored",
        resource_type: "tenant",
        resource_id: id,
        metadata: { reason },
      }),
    });

    return NextResponse.json(apiSuccess(updated[0]));
  } catch (err) {
    if (err instanceof PlatformAuthError) {
      return NextResponse.json(apiError(err.code, err.message), { status: err.statusCode });
    }
    return NextResponse.json(apiError("INTERNAL_ERROR", "Unable to update tenant status."), {
      status: 500,
    });
  }
}
