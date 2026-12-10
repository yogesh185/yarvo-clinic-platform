import { NextRequest } from "next/server";
import { inviteStaffSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { inviteStaffMember } from "@/modules/invitations/service";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("staff.read");
    const { data, error } = await ctx.supabase
      .from("tenant_invitations")
      .select("id, email, expires_at, accepted_at, revoked_at, created_at, roles(name)")
      .eq("tenant_id", ctx.user.tenantId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError("INVITATIONS_LIST_FAILED", "Unable to load pending invitations.", 500);
    }

    return jsonOk({ invitations: data ?? [] }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("staff.invite");
    const body = await request.json();
    const parsed = inviteStaffSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input.", 400);
    }

    const result = await inviteStaffMember({
      supabase: ctx.supabase,
      tenantId: ctx.user.tenantId,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });

    return jsonOk(
      {
        invitationId: result.invitationId,
        expiresAt: result.expiresAt,
        invitePath: `/invite/${result.rawToken}`,
      },
      { requestId: ctx.correlationId },
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
