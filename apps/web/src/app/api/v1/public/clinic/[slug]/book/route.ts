import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";
import { createAppointmentService } from "@/modules/appointments/service";
import { checkRateLimit } from "@/modules/public-site/rateLimit";
import { resolvePublicTenantIdBySlug } from "@/modules/public-site/service";

const guestBookingSchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime({ offset: true }),
  patientName: z.string().trim().min(2).max(120),
  patientPhone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const correlationId = crypto.randomUUID();
  try {
    const { slug } = await context.params;
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rl = checkRateLimit(`guest-book:${slug}:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError("RATE_LIMITED", "Too many booking attempts. Please wait a minute.", 429);
    }

    const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
    const body = await request.json();
    const parsed = guestBookingSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid booking.", 400);
    }

    const { tenantId, branchId } = await resolvePublicTenantIdBySlug(slug);
    const admin = createSupabaseAdminClient();

    // Create guest patient record scoped to tenant
    const patientNumber = `P-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const { data: patient, error: patientErr } = await admin
      .from("patients")
      .insert({
        tenant_id: tenantId,
        patient_number: patientNumber,
        full_name: parsed.data.patientName,
      })
      .select("id")
      .single();

    if (patientErr || !patient) {
      throw new AppError("PATIENT_CREATE_FAILED", "Unable to register patient for booking.", 500);
    }

    const service = createAppointmentService(admin);
    const booked = await service.book({
      tenantId,
      actorUserId: patient.id as string,
      correlationId,
      idempotencyKey,
      input: {
        branchId,
        patientId: patient.id as string,
        doctorId: parsed.data.doctorId,
        serviceId: parsed.data.serviceId,
        startsAt: parsed.data.startsAt,
        bookingSource: "website",
        notes: "",
      },
    });

    return jsonOk(
      {
        bookingReference: booked.booking_reference,
        status: booked.status,
        startsAt: booked.starts_at,
        endsAt: booked.ends_at,
      },
      { requestId: correlationId },
      201,
    );
  } catch (err) {
    return jsonError(err, { requestId: correlationId });
  }
}
