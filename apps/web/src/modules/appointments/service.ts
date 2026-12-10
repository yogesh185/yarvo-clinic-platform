import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AppointmentStatus,
  AvailabilityQueryInput,
  BookAppointmentInput,
} from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  computeBookableSlots,
  getIstDayOfWeek,
  istDateTimeToUtc,
} from "./availability";
import {
  createSupabaseAppointmentRepository,
  type AppointmentRepository,
} from "./repository";
import { assertValidTransition } from "./stateMachine";

export class AppointmentService {
  constructor(
    private readonly repo: AppointmentRepository,
    private readonly auditClient?: SupabaseClient,
  ) {}

  async getAvailability(tenantId: string, query: AvailabilityQueryInput, now = new Date()) {
    const [serviceDurationMinutes, settings] = await Promise.all([
      this.repo.getServiceDuration(tenantId, query.serviceId),
      this.repo.getBookingSettings(tenantId),
    ]);

    const dayOfWeek = getIstDayOfWeek(query.date);
    const dayStartUtc = istDateTimeToUtc(query.date, "00:00").toISOString();
    const dayEndUtc = istDateTimeToUtc(query.date, "23:59").toISOString();

    const inputs = await this.repo.getAvailabilityInputs({
      tenantId,
      doctorId: query.doctorId,
      branchId: query.branchId,
      dayOfWeek,
      date: query.date,
      dayStartUtc,
      dayEndUtc,
    });

    return computeBookableSlots({
      date: query.date,
      schedules: inputs.schedules,
      serviceDurationMinutes,
      bufferMinutes: settings.bufferMinutes,
      holidays: inputs.holidays,
      activeAppointments: inputs.activeAppointments,
      activeLocks: inputs.activeLocks,
      now,
    });
  }

  async book(params: {
    tenantId: string;
    actorUserId: string;
    correlationId: string;
    idempotencyKey: string;
    input: BookAppointmentInput;
  }) {
    if (!params.idempotencyKey || params.idempotencyKey.trim().length < 8) {
      throw new AppError(
        "MISSING_IDEMPOTENCY_KEY",
        "Idempotency-Key header (min 8 chars) is required for booking.",
        400,
      );
    }

    const [durationMinutes, settings] = await Promise.all([
      this.repo.getServiceDuration(params.tenantId, params.input.serviceId),
      this.repo.getBookingSettings(params.tenantId),
    ]);

    const startDate = new Date(params.input.startsAt);
    const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
    const bookingReference = `APT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const booked = await this.repo.bookTx({
      tenantId: params.tenantId,
      branchId: params.input.branchId,
      patientId: params.input.patientId,
      doctorId: params.input.doctorId,
      serviceId: params.input.serviceId,
      startsAt: startDate.toISOString(),
      endsAt: endDate.toISOString(),
      initialStatus: settings.autoConfirm ? "confirmed" : "requested",
      bookingReference,
      bookingSource: params.input.bookingSource,
      notes: params.input.notes,
      actorUserId: params.actorUserId,
      idempotencyKey: params.idempotencyKey,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "appointment.created",
        resourceType: "appointment",
        resourceId: booked.id,
        correlationId: params.correlationId,
      });
    }

    return booked;
  }

  private async transition(params: {
    tenantId: string;
    appointmentId: string;
    toStatus: AppointmentStatus;
    actorUserId: string;
    correlationId: string;
    reason: string;
    auditAction: string;
  }) {
    const appt = await this.repo.getAppointmentById(params.tenantId, params.appointmentId);
    if (!appt) {
      throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
    }
    assertValidTransition(appt.status, params.toStatus);

    await this.repo.updateAppointmentStatus({
      tenantId: params.tenantId,
      appointmentId: params.appointmentId,
      fromStatus: appt.status,
      toStatus: params.toStatus,
      actorUserId: params.actorUserId,
      reason: params.reason,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: params.auditAction,
        resourceType: "appointment",
        resourceId: params.appointmentId,
        correlationId: params.correlationId,
      });
    }

    return { id: params.appointmentId, status: params.toStatus };
  }

  cancel(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
    correlationId: string;
    reason?: string;
  }) {
    return this.transition({
      ...params,
      toStatus: "cancelled",
      reason: params.reason ?? "Cancelled",
      auditAction: "appointment.cancelled",
    });
  }

  async checkIn(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
    correlationId: string;
  }) {
    const publicToken = `${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
    const result = await this.repo.checkInAndIssueToken({
      tenantId: params.tenantId,
      appointmentId: params.appointmentId,
      actorUserId: params.actorUserId,
      publicToken,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "appointment.checked_in",
        resourceType: "appointment",
        resourceId: params.appointmentId,
        correlationId: params.correlationId,
        metadata: { tokenNumber: result.tokenNumber },
      });
    }

    return result;
  }

  complete(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
    correlationId: string;
  }) {
    return this.transition({
      ...params,
      toStatus: "completed",
      reason: "Consultation completed",
      auditAction: "appointment.completed",
    });
  }

  markNoShow(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
    correlationId: string;
  }) {
    return this.transition({
      ...params,
      toStatus: "no_show",
      reason: "Marked as no-show",
      auditAction: "appointment.no_show",
    });
  }

  async reschedule(params: {
    tenantId: string;
    appointmentId: string;
    startsAt: string;
    actorUserId: string;
    correlationId: string;
    reason?: string;
  }) {
    const appt = await this.repo.getAppointmentById(params.tenantId, params.appointmentId);
    if (!appt) {
      throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
    }
    if (appt.status !== "requested" && appt.status !== "confirmed") {
      throw new AppError(
        "INVALID_STATUS_TRANSITION",
        `Cannot reschedule an appointment in '${appt.status}' status.`,
        409,
      );
    }

    const durationMinutes = await this.repo.getServiceDuration(params.tenantId, appt.service_id);
    const start = new Date(params.startsAt);
    const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

    await this.repo.rescheduleAppointmentTimes({
      tenantId: params.tenantId,
      appointmentId: params.appointmentId,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      actorUserId: params.actorUserId,
      reason: params.reason ?? "Rescheduled",
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "appointment.rescheduled",
        resourceType: "appointment",
        resourceId: params.appointmentId,
        correlationId: params.correlationId,
      });
    }

    return {
      id: params.appointmentId,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
    };
  }
}

export function createAppointmentService(client: SupabaseClient) {
  return new AppointmentService(createSupabaseAppointmentRepository(client), client);
}
