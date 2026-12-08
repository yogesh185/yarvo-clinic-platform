const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "authorization",
  "phone",
  "email",
  "full_name",
  "date_of_birth",
  "patient_name",
]);

function scrubMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      cleaned[key] = "[REDACTED]";
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ level: "info", message, meta: scrubMeta(meta) }));
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(JSON.stringify({ level: "warn", message, meta: scrubMeta(meta) }));
  },
  error(message: string, meta?: Record<string, unknown>): void {
    console.error(JSON.stringify({ level: "error", message, meta: scrubMeta(meta) }));
  },
};
