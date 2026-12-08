import { NextRequest } from "next/server";
import { createPatientSchema, searchPatientsQuerySchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { listPatients, registerPatient } from "@/modules/patients/service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("patient.read");
    const url = new URL(request.url);
    const parsed = searchPatientsQuerySchema.safeParse({
      q: url.searchParams.get("q") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ?? 20,
    });

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.", 400);
    }

    const result = await listPatients({
      client: ctx.supabase,
      user: ctx.user,
      q: parsed.data.q,
      cursor: parsed.data.cursor,
      limit: parsed.data.limit,
    });

    return jsonOk(
      { patients: result.items },
      {
        requestId: ctx.correlationId,
        pagination: {
          nextCursor: result.nextCursor,
          limit: parsed.data.limit,
          hasMore: Boolean(result.nextCursor),
        },
      },
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("patient.create");
    const body = await request.json();
    const parsed = createPatientSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid patient input.", 400);
    }

    const created = await registerPatient({
      client: ctx.supabase,
      user: ctx.user,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });

    return jsonOk(created, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
