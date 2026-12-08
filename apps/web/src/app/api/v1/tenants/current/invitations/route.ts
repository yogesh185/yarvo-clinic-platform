import { NextRequest } from "next/server";
import { inviteStaffSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { inviteStaffMember } from "@/modules/invitations/service";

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

    // Email delivery is wired in M8; in M1 we return invitationId and expiresAt without leaking token hashes.
    return jsonOk(
      {
        invitationId: result.invitationId,
        expiresAt: result.expiresAt,
      },
      { requestId: ctx.correlationId },
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
