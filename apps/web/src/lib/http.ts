import { NextResponse } from "next/server";
import { apiError, apiSuccess, type ApiMeta } from "@yarvo/validation";
import { toSafeErrorPayload } from "./errors";

export function jsonOk<T>(data: T, meta: ApiMeta = {}, status = 200) {
  return NextResponse.json(apiSuccess(data, meta), { status });
}

export function jsonError(err: unknown, meta: ApiMeta = {}) {
  const safe = toSafeErrorPayload(err);
  return NextResponse.json(apiError(safe.code, safe.message, meta), {
    status: safe.statusCode,
  });
}
