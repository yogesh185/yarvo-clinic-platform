import { describe, expect, it } from "vitest";
import type { AppointmentStatus } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { computeBookableSlots, istDateTimeToUtc } from "./availability";
import type { AppointmentRepository, BookedAppointmentResult } from "./repository";
import { AppointmentService } from "./service";
import { assertValidTransition } from "./stateMachine";

function createInMemoryAppointmentRepo(): AppointmentRepository & { countAppointments: () => number } {
  const appointments: Array<{
    id: string;
    tenant_id: string;
    branch_id: string;
    patient_id: string;
    doctor_id: string;
    service_id: string;
    starts_at: string;
    ends_at: string;
    status: AppointmentStatus;
    booking_reference: string;
  }> = [];
  const idempotency = new Map<string, BookedAppointmentResult>();

  return {
    countAppointments: () => appointments.length,

    async getServiceDuration() {
      return 20;
    },

    async getBookingSettings() {
      return { autoConfirm: true, bufferMinutes: 5 };
    },

    async bookTx(params) {
      const idemKey = `${params.tenantId}:${params.idempotencyKey}`;
      const existing = idempotency.get(idemKey);
      if (existing) {
        return existing;
      }

      const startMs = new Date(params.startsAt).getTime();
      const endMs = new Date(params.endsAt).getTime();

      const overlap = appointments.some(
        (a) =>
          a.tenant_id === params.tenantId &&
          a.doctor_id === params.doctorId &&
          ["requested", "confirmed", "checked_in", "in_consultation"].includes(a.status) &&
          new Date(a.starts_at).getTime() < endMs &&
          startMs < new Date(a.ends_at).getTime(),
      );

      if (overlap) {
        throw new AppError(
          "APPOINTMENT_SLOT_UNAVAILABLE",
          "This appointment slot is no longer available.",
          409,
        );
      }

      const id = crypto.randomUUID();
      appointments.push({
        id,
        tenant_id: params.tenantId,
        branch_id: params.branchId,
        patient_id: params.patientId,
        doctor_id: params.doctorId,
        service_id: params.serviceId,
        starts_at: params.startsAt,
        ends_at: params.endsAt,
        status: params.initialStatus,
        booking_reference: params.bookingReference,
      });

      const result: BookedAppointmentResult = {
        id,
        booking_reference: params.bookingReference,
        status: params.initialStatus,
        starts_at: params.startsAt,
        ends_at: params.endsAt,
        doctor_id: params.doctorId,
        patient_id: params.patientId,
      };
      idempotency.set(idemKey, result);
      return result;
    },

    async getAppointmentById(tenantId, appointmentId) {
      const found = appointments.find((a) => a.tenant_id === tenantId && a.id === appointmentId);
      return found ?? null;
    },

    async updateAppointmentStatus({ tenantId, appointmentId, fromStatus, toStatus }) {
      const found = appointments.find(
        (a) => a.tenant_id === tenantId && a.id === appointmentId && a.status === fromStatus,
      );
      if (!found) {
        throw new AppError("APPOINTMENT_UPDATE_CONFLICT", "Conflict", 409);
      }
      found.status = toStatus;
    },

    async checkInAndIssueToken({ tenantId, appointmentId, publicToken }) {
      const found = appointments.find((a) => a.tenant_id === tenantId && a.id === appointmentId);
      if (!found) throw new AppError("APPOINTMENT_NOT_FOUND", "Not found", 404);
      assertValidTransition(found.status, "checked_in");
      found.status = "checked_in";
      return {
        id: appointmentId,
        status: "checked_in",
        queueId: "q-today",
        tokenNumber: 1,
        publicToken,
      };
    },

    async rescheduleAppointmentTimes({ tenantId, appointmentId, startsAt, endsAt }) {
      const found = appointments.find((a) => a.tenant_id === tenantId && a.id === appointmentId);
      if (found) {
        found.starts_at = startsAt;
        found.ends_at = endsAt;
      }
    },

    async getAvailabilityInputs({ tenantId, doctorId }) {
      return {
        schedules: [{ startTime: "09:00", endTime: "11:00", slotDurationMinutes: 20 }],
        holidays: [],
        activeAppointments: appointments
          .filter(
            (a) =>
              a.tenant_id === tenantId &&
              a.doctor_id === doctorId &&
              ["requested", "confirmed", "checked_in", "in_consultation"].includes(a.status),
          )
          .map((a) => ({ startsAt: a.starts_at, endsAt: a.ends_at })),
        activeLocks: [],
      };
    },
  };
}

describe("Appointment Engine (M3)", () => {
  const baseIds = {
    tenantId: "11111111-1111-1111-1111-111111111111",
    branchId: "22222222-2222-2222-2222-222222222222",
    patientId: "33333333-3333-3333-3333-333333333333",
    doctorId: "44444444-4444-4444-4444-444444444444",
    serviceId: "55555555-5555-5555-5555-555555555555",
  };

  it("50 concurrent bookings of one slot yield exactly 1 success and 49 conflicts", async () => {
    const repo = createInMemoryAppointmentRepo();
    const service = new AppointmentService(repo);
    const startsAt = istDateTimeToUtc("2026-12-20", "09:00").toISOString();

    const results = await Promise.allSettled(
      Array.from({ length: 50 }, (_, idx) =>
        service.book({
          tenantId: baseIds.tenantId,
          actorUserId: "u1",
          correlationId: `corr-${idx}`,
          idempotencyKey: `idem-concurrent-${idx}`,
          input: {
            branchId: baseIds.branchId,
            patientId: baseIds.patientId,
            doctorId: baseIds.doctorId,
            serviceId: baseIds.serviceId,
            startsAt,
            bookingSource: "website",
            notes: "",
          },
        }),
      ),
    );

    const successes = results.filter((r) => r.status === "fulfilled");
    const failures = results.filter((r) => r.status === "rejected");

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(49);
    expect(repo.countAppointments()).toBe(1);
  });

  it("double-tap booking with same Idempotency-Key creates only 1 appointment", async () => {
    const repo = createInMemoryAppointmentRepo();
    const service = new AppointmentService(repo);
    const startsAt = istDateTimeToUtc("2026-12-20", "10:00").toISOString();

    const first = await service.book({
      tenantId: baseIds.tenantId,
      actorUserId: "u1",
      correlationId: "c1",
      idempotencyKey: "double-tap-key-001",
      input: {
        branchId: baseIds.branchId,
        patientId: baseIds.patientId,
        doctorId: baseIds.doctorId,
        serviceId: baseIds.serviceId,
        startsAt,
        bookingSource: "website",
        notes: "",
      },
    });

    const second = await service.book({
      tenantId: baseIds.tenantId,
      actorUserId: "u1",
      correlationId: "c2",
      idempotencyKey: "double-tap-key-001",
      input: {
        branchId: baseIds.branchId,
        patientId: baseIds.patientId,
        doctorId: baseIds.doctorId,
        serviceId: baseIds.serviceId,
        startsAt,
        bookingSource: "website",
        notes: "",
      },
    });

    expect(first.id).toBe(second.id);
    expect(repo.countAppointments()).toBe(1);
  });

  it("cancelled slot becomes bookable again", async () => {
    const repo = createInMemoryAppointmentRepo();
    const service = new AppointmentService(repo);
    const startsAt = istDateTimeToUtc("2026-12-20", "09:00").toISOString();

    const booked = await service.book({
      tenantId: baseIds.tenantId,
      actorUserId: "u1",
      correlationId: "c1",
      idempotencyKey: "cancel-test-001",
      input: {
        branchId: baseIds.branchId,
        patientId: baseIds.patientId,
        doctorId: baseIds.doctorId,
        serviceId: baseIds.serviceId,
        startsAt,
        bookingSource: "reception",
        notes: "",
      },
    });

    await service.cancel({
      tenantId: baseIds.tenantId,
      appointmentId: booked.id,
      actorUserId: "u1",
      correlationId: "c2",
    });

    const rebooked = await service.book({
      tenantId: baseIds.tenantId,
      actorUserId: "u1",
      correlationId: "c3",
      idempotencyKey: "cancel-test-002",
      input: {
        branchId: baseIds.branchId,
        patientId: baseIds.patientId,
        doctorId: baseIds.doctorId,
        serviceId: baseIds.serviceId,
        startsAt,
        bookingSource: "reception",
        notes: "",
      },
    });

    expect(rebooked.id).not.toBe(booked.id);
  });

  it("rejects invalid status transitions with INVALID_STATUS_TRANSITION", () => {
    expect(() => assertValidTransition("completed", "confirmed")).toThrow(/Cannot transition/);
    expect(() => assertValidTransition("cancelled", "checked_in")).toThrow(/Cannot transition/);
    expect(() => assertValidTransition("confirmed", "completed")).toThrow(/Cannot transition/);
  });

  it("handles DST-free IST slots, holidays, and buffer times", () => {
    // 09:00 IST = 03:30 UTC
    expect(istDateTimeToUtc("2026-12-20", "09:00").toISOString()).toBe("2026-12-20T03:30:00.000Z");

    const holidaySlots = computeBookableSlots({
      date: "2026-12-25",
      schedules: [{ startTime: "09:00", endTime: "12:00", slotDurationMinutes: 20 }],
      serviceDurationMinutes: 20,
      bufferMinutes: 5,
      holidays: ["2026-12-25"],
      activeAppointments: [],
      activeLocks: [],
      now: new Date("2026-12-20T00:00:00.000Z"),
    });
    expect(holidaySlots).toHaveLength(0);

    const openSlots = computeBookableSlots({
      date: "2026-12-20",
      schedules: [{ startTime: "09:00", endTime: "10:00", slotDurationMinutes: 20 }],
      serviceDurationMinutes: 20,
      bufferMinutes: 5,
      holidays: [],
      activeAppointments: [
        {
          startsAt: istDateTimeToUtc("2026-12-20", "09:00").toISOString(),
          endsAt: istDateTimeToUtc("2026-12-20", "09:20").toISOString(),
        },
      ],
      activeLocks: [],
      now: new Date("2026-12-19T00:00:00.000Z"),
    });

    // 09:00 is booked (+5m buffer), so next slot is 09:25 and 09:50 (09:50+20m > 10:00 so excluded)
    expect(openSlots.map((s) => s.labelIst)).toEqual(["09:25"]);
  });
});
