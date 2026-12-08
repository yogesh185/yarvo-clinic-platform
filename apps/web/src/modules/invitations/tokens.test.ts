import { describe, expect, it } from "vitest";
import {
  assertInvitationUsable,
  computeInvitationExpiry,
  generateInvitationToken,
  hashInvitationToken,
  INVITATION_TTL_HOURS,
} from "./tokens";

describe("Invitation tokens", () => {
  it("generates unique tokens and deterministic SHA-256 hashes", () => {
    const t1 = generateInvitationToken();
    const t2 = generateInvitationToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);
    expect(hashInvitationToken(t1)).toBe(hashInvitationToken(t1));
    expect(hashInvitationToken(t1)).toHaveLength(64);
    expect(hashInvitationToken(t1)).not.toBe(t1);
  });

  it("computes 72h expiry", () => {
    const base = new Date("2026-12-08T10:00:00.000Z");
    const expiry = computeInvitationExpiry(base);
    expect(expiry.getTime() - base.getTime()).toBe(INVITATION_TTL_HOURS * 3600 * 1000);
  });

  it("rejects expired invitations", () => {
    const now = new Date("2026-12-12T10:00:00.000Z");
    expect(() =>
      assertInvitationUsable(
        {
          expiresAt: "2026-12-11T10:00:00.000Z",
          acceptedAt: null,
          revokedAt: null,
        },
        now,
      ),
    ).toThrow(/expired/i);
  });

  it("rejects replayed (already accepted) invitations", () => {
    const now = new Date("2026-12-09T10:00:00.000Z");
    expect(() =>
      assertInvitationUsable(
        {
          expiresAt: "2026-12-11T10:00:00.000Z",
          acceptedAt: "2026-12-08T12:00:00.000Z",
          revokedAt: null,
        },
        now,
      ),
    ).toThrow(/already been accepted/i);
  });

  it("rejects revoked invitations", () => {
    const now = new Date("2026-12-09T10:00:00.000Z");
    expect(() =>
      assertInvitationUsable(
        {
          expiresAt: "2026-12-11T10:00:00.000Z",
          acceptedAt: null,
          revokedAt: "2026-12-08T12:00:00.000Z",
        },
        now,
      ),
    ).toThrow(/revoked/i);
  });
});
