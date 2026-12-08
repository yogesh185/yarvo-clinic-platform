import type { AppointmentStatus } from "@yarvo/validation";
import { AppError } from "@/lib/errors";

export const ALLOWED_TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  requested: ["confirmed", "cancelled", "rejected"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["in_consultation", "cancelled", "no_show"],
  in_consultation: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
  rejected: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidTransition(from: AppointmentStatus, to: AppointmentStatus): void {
  if (!canTransition(from, to)) {
    throw new AppError(
      "INVALID_STATUS_TRANSITION",
      `Cannot transition appointment from '${from}' to '${to}'.`,
      409,
    );
  }
}
