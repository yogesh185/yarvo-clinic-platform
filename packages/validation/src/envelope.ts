import { z } from "zod";

export const apiErrorDetailSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.unknown()).optional(),
});

export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;

export interface ApiMeta {
  requestId?: string;
  pagination?: {
    nextCursor: string | null;
    limit: number;
    hasMore: boolean;
  };
  [key: string]: unknown;
}

export interface ApiEnvelope<T> {
  data: T | null;
  meta: ApiMeta;
  error: ApiErrorDetail | null;
}

export function apiSuccess<T>(data: T, meta: ApiMeta = {}): ApiEnvelope<T> {
  return {
    data,
    meta,
    error: null,
  };
}

export function apiError(
  code: string,
  message: string,
  meta: ApiMeta = {},
  details?: Record<string, unknown>,
): ApiEnvelope<never> {
  return {
    data: null,
    meta,
    error: details ? { code, message, details } : { code, message },
  };
}

export const uuidSchema = z.string().uuid();
export const cursorPaginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
