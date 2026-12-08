import type { PlatformRole } from "@yarvo/permissions";

export interface PlatformOperatorSession {
  userId: string;
  role: PlatformRole;
  aal: "aal1" | "aal2";
}

export class PlatformAuthError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

export function isIpAllowed(clientIp: string | null, allowlistEnv: string | undefined): boolean {
  if (!allowlistEnv || allowlistEnv.trim() === "") return true;
  if (!clientIp) return false;
  const allowed = allowlistEnv
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  return allowed.includes(clientIp.trim());
}

export function assertPlatformOperatorAuthorized(params: {
  session: PlatformOperatorSession | null;
  clientIp: string | null;
  allowlistEnv?: string | undefined;
  requireSuperAdmin?: boolean;
}): PlatformOperatorSession {
  if (!isIpAllowed(params.clientIp, params.allowlistEnv)) {
    throw new PlatformAuthError("IP_NOT_ALLOWED", "Access denied from this IP address.", 403);
  }
  if (!params.session) {
    throw new PlatformAuthError("UNAUTHORIZED", "Platform authentication required.", 401);
  }
  if (params.session.aal !== "aal2") {
    throw new PlatformAuthError("MFA_REQUIRED", "Multi-factor authentication (aal2) is required.", 403);
  }
  if (params.requireSuperAdmin && params.session.role !== "platform_super_admin") {
    throw new PlatformAuthError("FORBIDDEN", "Super admin role required for this action.", 403);
  }
  return params.session;
}

export function validateBreakGlassReason(reason: string): void {
  if (reason.trim().length < 10) {
    throw new PlatformAuthError(
      "INVALID_BREAK_GLASS_REASON",
      "A detailed reason (min 10 characters) is required for break-glass access.",
      400,
    );
  }
}
