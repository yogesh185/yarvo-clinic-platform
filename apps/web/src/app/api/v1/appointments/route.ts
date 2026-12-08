import { NextRequest } from "next/server";
import { bookAppointmentSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createAppointmentService } from "@/modules/appointments/service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("appointment.read");
    const url = new URL(request.url);
    const statusFilter = url.searchParams.get("status");

    let query = ctx.supabase
      .from("appointments")
      .select(
        "id, booking_reference, starts_at, ends_at, status, booking_source, patients(id, patient_number, full_name), doctors(id, full_name), clinic_services(id, name)",
      )
      .eq("tenant_id", ctx.user.tenantId)
      .order("starts_at", { ascending: true })
      .limit(100);

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError("APPOINTMENTS_LIST_FAILED", "Unable to load appointments.", 500);
    }
    return jsonOk({ appointments: data ?? [] }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("appointment.create");
    const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
    const body = await request.json();
    const parsed = bookAppointmentSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid booking payload.", 400);
    }

    const service = createAppointmentService(ctx.supabase);
    const booked = await service.book({
      tenantId: ctx.user.tenantId,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      idempotencyKey,
      input: parsed.data,
    });

    return jsonOk(booked, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
