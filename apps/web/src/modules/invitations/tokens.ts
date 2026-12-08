import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/lib/errors";

export const INVITATION_TTL_HOURS = 72;

export function generateInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInvitationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function computeInvitationExpiry(now = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_HOURS * 60 * 60 * 1000);
}

export interface InvitationState {
  expiresAt: string | Date;
  acceptedAt: string | Date | null;
  revokedAt: string | Date | null;
}

export function assertInvitationUsable(inv: InvitationState, now = new Date()): void {
  if (inv.revokedAt) {
    throw new AppError("INVITATION_REVOKED", "This invitation has been revoked.", 410);
  }
  if (inv.acceptedAt) {
    throw new AppError("INVITATION_ALREADY_USED", "This invitation has already been accepted.", 409);
  }
  const expiresAt = typeof inv.expiresAt === "string" ? new Date(inv.expiresAt) : inv.expiresAt;
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
    throw new AppError("INVITATION_EXPIRED", "This invitation has expired.", 410);
  }
}
