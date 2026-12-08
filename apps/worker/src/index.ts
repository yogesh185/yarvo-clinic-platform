export interface BackgroundJobContext {
  tenantId: string;
  jobId: string;
  attempt: number;
}

export interface PendingNotificationJob {
  id: string;
  tenantId: string;
  channel: "email" | "whatsapp" | "sms";
  retryCount: number;
  maxRetries?: number;
}

export function computeNextRetryDelayMs(attempt: number): number {
  const baseMs = 30_000;
  return Math.min(baseMs * Math.pow(2, Math.max(0, attempt - 1)), 3_600_000);
}

export async function processNotificationDelivery(
  job: PendingNotificationJob,
  sendFn: (job: PendingNotificationJob) => Promise<void>,
): Promise<{ status: "sent" | "retry_scheduled" | "dead_letter"; nextDelayMs?: number }> {
  const maxRetries = job.maxRetries ?? 3;
  try {
    await sendFn(job);
    return { status: "sent" };
  } catch {
    const nextAttempt = job.retryCount + 1;
    if (nextAttempt >= maxRetries) {
      return { status: "dead_letter" };
    }
    return {
      status: "retry_scheduled",
      nextDelayMs: computeNextRetryDelayMs(nextAttempt),
    };
  }
}

export async function runWorkerHealthCheck(): Promise<{ ok: boolean }> {
  return { ok: true };
}
