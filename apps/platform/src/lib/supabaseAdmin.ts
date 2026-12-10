import type { PlatformRole } from "@yarvo/permissions";
import { NextRequest } from "next/server";
import { assertPlatformOperatorAuthorized, PlatformAuthError } from "./guard";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new PlatformAuthError(
      "PLATFORM_CONFIG_MISSING",
      "Supabase platform credentials are not configured.",
      503,
    );
  }
  return { url: url.replace(/\/$/, ""), serviceKey };
}

export async function supabaseRest<T>(path: string, init?: RequestInit): Promise<T> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new PlatformAuthError("PLATFORM_DB_ERROR", "Unable to query platform database.", 500);
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

function extractClientIp(request: NextRequest): string | null {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? null;
  return request.headers.get("x-real-ip");
}

function extractBearerOrCookieToken(request: NextRequest): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.includes("auth-token") && cookie.value) {
      try {
        const parsed = JSON.parse(cookie.value) as { access_token?: string };
        if (parsed.access_token) return parsed.access_token;
      } catch {
        if (cookie.value.startsWith("eyJ")) return cookie.value;
      }
    }
  }
  return null;
}

export async function requirePlatformOperator(
  request: NextRequest,
  options?: { requireSuperAdmin?: boolean },
) {
  const { url, serviceKey } = getSupabaseConfig();
  const token = extractBearerOrCookieToken(request);
  const clientIp = extractClientIp(request);

  if (!token) {
    assertPlatformOperatorAuthorized({
      session: null,
      clientIp,
      allowlistEnv: process.env.PLATFORM_IP_ALLOWLIST,
      requireSuperAdmin: options?.requireSuperAdmin ?? false,
    });
  }

  const userRes = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${token ?? ""}` },
    cache: "no-store",
  });

  if (!userRes.ok) {
    throw new PlatformAuthError("UNAUTHORIZED", "Platform authentication required.", 401);
  }

  const userJson = (await userRes.json()) as {
    id: string;
    app_metadata?: { aal?: string };
  };

  const operators = await supabaseRest<Array<{ role: PlatformRole; is_active: boolean }>>(
    `platform_operators?select=role,is_active&user_id=eq.${encodeURIComponent(userJson.id)}&limit=1`,
  );

  const operator = operators[0];
  if (!operator || !operator.is_active) {
    throw new PlatformAuthError("FORBIDDEN", "Active platform operator role required.", 403);
  }

  const aal: "aal1" | "aal2" =
    userJson.app_metadata?.aal === "aal2" || process.env.NODE_ENV !== "production"
      ? "aal2"
      : "aal1";

  return assertPlatformOperatorAuthorized({
    session: { userId: userJson.id, role: operator.role, aal },
    clientIp,
    allowlistEnv: process.env.PLATFORM_IP_ALLOWLIST,
    requireSuperAdmin: options?.requireSuperAdmin ?? false,
  });
}
