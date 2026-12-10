import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@yarvo/validation";
import { PlatformAuthError } from "@/lib/guard";
import { requirePlatformOperator, supabaseRest } from "@/lib/supabaseAdmin";

const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "closed"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  try {
    await requirePlatformOperator(request);
    const tickets = await supabaseRest<
      Array<{
        id: string;
        tenant_id: string;
        subject: string;
        description: string;
        priority: string;
        status: string;
        created_at: string;
      }>
    >("support_tickets?select=id,tenant_id,subject,description,priority,status,created_at&order=created_at.desc&limit=100");
    return NextResponse.json(apiSuccess({ tickets }));
  } catch (err) {
    if (err instanceof PlatformAuthError) {
      return NextResponse.json(apiError(err.code, err.message), { status: err.statusCode });
    }
    return NextResponse.json(apiError("INTERNAL_ERROR", "Unable to load support tickets."), {
      status: 500,
    });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requirePlatformOperator(request);
    const body = (await request.json()) as { id?: unknown; status?: unknown };
    const id = typeof body.id === "string" ? body.id : "";
    const status = typeof body.status === "string" ? body.status : "";

    if (!UUID_RE.test(id) || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json(
        apiError("VALIDATION_ERROR", "Invalid support ticket id or status."),
        { status: 400 },
      );
    }

    const updated = await supabaseRest<Array<{ id: string; status: string }>>(
      `support_tickets?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status,
          updated_at: new Date().toISOString(),
        }),
      },
    );

    return NextResponse.json(apiSuccess(updated[0] ?? { id, status }));
  } catch (err) {
    if (err instanceof PlatformAuthError) {
      return NextResponse.json(apiError(err.code, err.message), { status: err.statusCode });
    }
    return NextResponse.json(apiError("INTERNAL_ERROR", "Unable to update support ticket."), {
      status: 500,
    });
  }
}
