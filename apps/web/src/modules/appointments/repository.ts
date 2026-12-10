import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppointmentStatus } from "@yarvo/validation";
import { AppError } from "@/lib/errors";

export interface BookedAppointmentResult {
  id: string;
  booking_reference: string;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  doctor_id: string;
  patient_id: string;
}

export interface CheckInTokenResult {
  id: string;
  status: "checked_in";
  queueId: string;
  tokenNumber: number;
  publicToken: string;
}

export interface AppointmentRepository {
  getServiceDuration(tenantId: string, serviceId: string): Promise<number>;
  getBookingSettings(tenantId: string): Promise<{ autoConfirm: boolean; bufferMinutes: number }>;
  bookTx(params: {
    tenantId: string;
    branchId: string;
    patientId: string;
    doctorId: string;
    serviceId: string;
    startsAt: string;
    endsAt: string;
    initialStatus: "requested" | "confirmed";
    bookingReference: string;
    bookingSource: string;
    notes: string;
    actorUserId: string;
    idempotencyKey: string;
  }): Promise<BookedAppointmentResult>;
  getAppointmentById(
    tenantId: string,
    appointmentId: string,
  ): Promise<{ id: string; status: AppointmentStatus; doctor_id: string; branch_id: string; service_id: string; patient_id: string; starts_at: string; ends_at: string } | null>;
  updateAppointmentStatus(params: {
    tenantId: string;
    appointmentId: string;
    fromStatus: AppointmentStatus;
    toStatus: AppointmentStatus;
    actorUserId: string;
    reason: string;
  }): Promise<void>;
  checkInAndIssueToken(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
    publicToken: string;
  }): Promise<CheckInTokenResult>;
  rescheduleAppointmentTimes(params: {
    tenantId: string;
    appointmentId: string;
    startsAt: string;
    endsAt: string;
    actorUserId: string;
    reason: string;
  }): Promise<void>;
  getAvailabilityInputs(params: {
    tenantId: string;
    doctorId: string;
    branchId: string;
    dayOfWeek: number;
    date: string;
    dayStartUtc: string;
    dayEndUtc: string;
  }): Promise<{
    schedules: Array<{ startTime: string; endTime: string; slotDurationMinutes: number }>;
    holidays: string[];
    activeAppointments: Array<{ startsAt: string; endsAt: string }>;
    activeLocks: Array<{ startsAt: string; endsAt: string; expiresAt: string }>;
  }>;
}

export function createSupabaseAppointmentRepository(client: SupabaseClient): AppointmentRepository {
  return {
    async getServiceDuration(tenantId, serviceId) {
      const { data, error } = await client
        .from("clinic_services")
        .select("duration_minutes")
        .eq("tenant_id", tenantId)
        .eq("id", serviceId)
        .eq("is_active", true)
        .single();
      if (error || !data) {
        throw new AppError("SERVICE_NOT_FOUND", "Clinic service not found.", 404);
      }
      return data.duration_minutes as number;
    },

    async getBookingSettings(tenantId) {
      const { data } = await client
        .from("clinic_booking_settings")
        .select("auto_confirm, buffer_minutes")
        .eq("tenant_id", tenantId)
        .maybeSingle();
      return {
        autoConfirm: (data?.auto_confirm as boolean | undefined) ?? true,
        bufferMinutes: (data?.buffer_minutes as number | undefined) ?? 5,
      };
    },

    async bookTx(params) {
      const { data, error } = await client.rpc("book_appointment_tx", {
        p_tenant_id: params.tenantId,
        p_branch_id: params.branchId,
        p_patient_id: params.patientId,
        p_doctor_id: params.doctorId,
        p_service_id: params.serviceId,
        p_starts_at: params.startsAt,
        p_ends_at: params.endsAt,
        p_initial_status: params.initialStatus,
        p_booking_reference: params.bookingReference,
        p_booking_source: params.bookingSource,
        p_notes: params.notes,
        p_actor_user_id: params.actorUserId,
        p_idempotency_key: params.idempotencyKey,
      });

      if (error) {
        if (error.code === "23P01") {
          throw new AppError(
            "APPOINTMENT_SLOT_UNAVAILABLE",
            "This appointment slot is no longer available.",
            409,
          );
        }
        throw new AppError("APPOINTMENT_BOOK_FAILED", "Unable to book appointment.", 500);
      }
      return data as BookedAppointmentResult;
    },

    async getAppointmentById(tenantId, appointmentId) {
      const { data, error } = await client
        .from("appointments")
        .select("id, status, doctor_id, branch_id, service_id, patient_id, starts_at, ends_at")
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId)
        .maybeSingle();
      if (error) {
        throw new AppError("APPOINTMENT_LOOKUP_FAILED", "Unable to load appointment.", 500);
      }
      return (data as AppointmentRepository["getAppointmentById"] extends (...args: never[]) => Promise<infer R> ? R : never) ?? null;
    },

    async updateAppointmentStatus({ tenantId, appointmentId, fromStatus, toStatus, actorUserId, reason }) {
      const { data, error } = await client
        .from("appointments")
        .update({ status: toStatus, updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId)
        .eq("status", fromStatus)
        .select("id")
        .maybeSingle();

      if (error || !data) {
        throw new AppError("APPOINTMENT_UPDATE_CONFLICT", "Appointment status changed concurrently.", 409);
      }

      await client.from("appointment_status_history").insert({
        tenant_id: tenantId,
        appointment_id: appointmentId,
        from_status: fromStatus,
        to_status: toStatus,
        changed_by: actorUserId,
        reason,
      });
    },

    async checkInAndIssueToken({ tenantId, appointmentId, actorUserId, publicToken }) {
      const { data, error } = await client.rpc("check_in_and_issue_token_tx", {
        p_tenant_id: tenantId,
        p_appointment_id: appointmentId,
        p_actor_user_id: actorUserId,
        p_public_token: publicToken,
      });

      if (error) {
        if (error.message.includes("APPOINTMENT_NOT_FOUND")) {
          throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
        }
        if (error.message.includes("INVALID_STATUS_TRANSITION")) {
          throw new AppError(
            "INVALID_STATUS_TRANSITION",
            "Only confirmed appointments can be checked in.",
            409,
          );
        }
        throw new AppError("CHECKIN_FAILED", "Unable to check in patient.", 500);
      }

      return data as CheckInTokenResult;
    },

    async rescheduleAppointmentTimes({ tenantId, appointmentId, startsAt, endsAt, actorUserId, reason }) {
      const { error } = await client
        .from("appointments")
        .update({ starts_at: startsAt, ends_at: endsAt, updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId);

      if (error) {
        if (error.code === "23P01") {
          throw new AppError(
            "APPOINTMENT_SLOT_UNAVAILABLE",
            "The requested reschedule slot is unavailable.",
            409,
          );
        }
        throw new AppError("RESCHEDULE_FAILED", "Unable to reschedule appointment.", 500);
      }

      await client.from("appointment_status_history").insert({
        tenant_id: tenantId,
        appointment_id: appointmentId,
        from_status: null,
        to_status: "rescheduled",
        changed_by: actorUserId,
        reason: reason || "Rescheduled",
      });
    },

    async getAvailabilityInputs({ tenantId, doctorId, branchId, dayOfWeek, date, dayStartUtc, dayEndUtc }) {
      const [schedRes, holidayRes, apptRes, lockRes] = await Promise.all([
        client
          .from("doctor_schedules")
          .select("start_time, end_time, slot_duration_minutes")
          .eq("tenant_id", tenantId)
          .eq("doctor_id", doctorId)
          .eq("branch_id", branchId)
          .eq("day_of_week", dayOfWeek)
          .eq("is_active", true),
        client
          .from("clinic_holidays")
          .select("holiday_date")
          .eq("tenant_id", tenantId)
          .eq("holiday_date", date),
        client
          .from("appointments")
          .select("starts_at, ends_at")
          .eq("tenant_id", tenantId)
          .eq("doctor_id", doctorId)
          .in("status", ["requested", "confirmed", "checked_in", "in_consultation"])
          .gte("ends_at", dayStartUtc)
          .lte("starts_at", dayEndUtc),
        client
          .from("appointment_slot_locks")
          .select("starts_at, ends_at, expires_at")
          .eq("tenant_id", tenantId)
          .eq("doctor_id", doctorId)
          .gt("expires_at", new Date().toISOString())
          .gte("ends_at", dayStartUtc)
          .lte("starts_at", dayEndUtc),
      ]);

      return {
        schedules: (schedRes.data ?? []).map((s) => ({
          startTime: String(s.start_time).slice(0, 5),
          endTime: String(s.end_time).slice(0, 5),
          slotDurationMinutes: s.slot_duration_minutes as number,
        })),
        holidays: (holidayRes.data ?? []).map((h) => String(h.holiday_date)),
        activeAppointments: (apptRes.data ?? []).map((a) => ({
          startsAt: a.starts_at as string,
          endsAt: a.ends_at as string,
        })),
        activeLocks: (lockRes.data ?? []).map((l) => ({
          startsAt: l.starts_at as string,
          endsAt: l.ends_at as string,
          expiresAt: l.expires_at as string,
        })),
      };
    },
  };
}
