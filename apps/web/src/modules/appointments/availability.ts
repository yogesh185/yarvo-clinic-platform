export interface TimeInterval {
  startsAt: string; // ISO UTC
  endsAt: string;   // ISO UTC
}

export interface SlotLockInterval extends TimeInterval {
  expiresAt: string;
}

export interface DoctorScheduleWindow {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  slotDurationMinutes: number;
}

export interface BookableSlot {
  startsAt: string; // ISO UTC
  endsAt: string;   // ISO UTC
  labelIst: string; // e.g. "09:00"
}

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/**
 * Converts a clinic-local IST date ("YYYY-MM-DD") + time ("HH:mm") to UTC Date.
 * India Standard Time (Asia/Kolkata) has no Daylight Saving Time.
 */
export function istDateTimeToUtc(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d || hh === undefined || mm === undefined) {
    throw new Error(`Invalid IST date/time: ${dateStr} ${timeStr}`);
  }
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

export function getIstDayOfWeek(dateStr: string): number {
  const utc = istDateTimeToUtc(dateStr, "12:00");
  // Shift back to IST wall-clock to read day of week safely
  return new Date(utc.getTime() + IST_OFFSET_MS).getUTCDay();
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function computeBookableSlots(params: {
  date: string;
  schedules: readonly DoctorScheduleWindow[];
  serviceDurationMinutes: number;
  bufferMinutes: number;
  holidays: readonly string[];
  activeAppointments: readonly TimeInterval[];
  activeLocks: readonly SlotLockInterval[];
  now?: Date;
}): BookableSlot[] {
  const {
    date,
    schedules,
    serviceDurationMinutes,
    bufferMinutes,
    holidays,
    activeAppointments,
    activeLocks,
    now = new Date(),
  } = params;

  if (holidays.includes(date) || schedules.length === 0) {
    return [];
  }

  const nowMs = now.getTime();
  const bufferMs = bufferMinutes * 60 * 1000;
  const durationMs = serviceDurationMinutes * 60 * 1000;

  const blockedIntervals = [
    ...activeAppointments.map((a) => ({
      start: new Date(a.startsAt).getTime() - bufferMs,
      end: new Date(a.endsAt).getTime() + bufferMs,
    })),
    ...activeLocks
      .filter((l) => new Date(l.expiresAt).getTime() > nowMs)
      .map((l) => ({
        start: new Date(l.startsAt).getTime(),
        end: new Date(l.endsAt).getTime(),
      })),
  ];

  const slots: BookableSlot[] = [];

  for (const sched of schedules) {
    const windowStart = istDateTimeToUtc(date, sched.startTime).getTime();
    const windowEnd = istDateTimeToUtc(date, sched.endTime).getTime();
    const stepMs = (sched.slotDurationMinutes + bufferMinutes) * 60 * 1000;

    for (let cursor = windowStart; cursor + durationMs <= windowEnd; cursor += stepMs) {
      const slotEnd = cursor + durationMs;
      if (cursor <= nowMs) continue;

      const isBlocked = blockedIntervals.some((b) =>
        intervalsOverlap(cursor, slotEnd, b.start, b.end),
      );

      if (!isBlocked) {
        const istWall = new Date(cursor + IST_OFFSET_MS);
        const hh = String(istWall.getUTCHours()).padStart(2, "0");
        const mm = String(istWall.getUTCMinutes()).padStart(2, "0");
        slots.push({
          startsAt: new Date(cursor).toISOString(),
          endsAt: new Date(slotEnd).toISOString(),
          labelIst: `${hh}:${mm}`,
        });
      }
    }
  }

  return slots;
}
