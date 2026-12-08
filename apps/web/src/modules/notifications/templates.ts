export type NotificationEventType =
  | "appointment.confirmed"
  | "appointment.cancelled"
  | "appointment.reminder"
  | "queue.token_called";

export interface NotificationRenderInput {
  eventType: NotificationEventType;
  clinicName: string;
  bookingReference?: string;
  appointmentTimeIst?: string;
  tokenNumber?: number;
}

/**
 * Renders zero-PHI notification messages.
 * Never includes patient name, diagnosis, clinical notes, or sensitive medical terms.
 */
export function renderSafeNotificationMessage(input: NotificationRenderInput): {
  subject: string;
  body: string;
} {
  switch (input.eventType) {
    case "appointment.confirmed":
      return {
        subject: `Appointment Confirmed — ${input.clinicName}`,
        body: `Your appointment (${input.bookingReference ?? ""}) at ${input.clinicName} is confirmed for ${input.appointmentTimeIst ?? "the scheduled time"}.`,
      };
    case "appointment.cancelled":
      return {
        subject: `Appointment Cancelled — ${input.clinicName}`,
        body: `Your appointment (${input.bookingReference ?? ""}) at ${input.clinicName} has been cancelled.`,
      };
    case "appointment.reminder":
      return {
        subject: `Appointment Reminder — ${input.clinicName}`,
        body: `Reminder: You have an upcoming appointment (${input.bookingReference ?? ""}) at ${input.clinicName} at ${input.appointmentTimeIst ?? "the scheduled time"}.`,
      };
    case "queue.token_called":
      return {
        subject: `Token #${input.tokenNumber ?? ""} Called — ${input.clinicName}`,
        body: `Token #${input.tokenNumber ?? ""} is now being called at ${input.clinicName}. Please proceed to the consultation room.`,
      };
  }
}
