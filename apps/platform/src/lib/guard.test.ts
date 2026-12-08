import { describe, expect, it } from "vitest";
import {
  assertPlatformOperatorAuthorized,
  isIpAllowed,
  validateBreakGlassReason,
} from "./guard";

describe("Platform Admin Security Guard (M9)", () => {
  it("enforces IP allowlist when configured", () => {
    expect(isIpAllowed("10.0.0.1", "10.0.0.1, 10.0.0.2")).toBe(true);
    expect(isIpAllowed("192.168.1.5", "10.0.0.1, 10.0.0.2")).toBe(false);
    expect(isIpAllowed(null, "10.0.0.1")).toBe(false);
  });

  it("requires MFA (aal2) for all platform operators", () => {
    expect(() =>
      assertPlatformOperatorAuthorized({
        session: { userId: "p1", role: "platform_support", aal: "aal1" },
        clientIp: "10.0.0.1",
      }),
    ).toThrow(/Multi-factor authentication/);
  });

  it("blocks platform_support from super-admin actions", () => {
    expect(() =>
      assertPlatformOperatorAuthorized({
        session: { userId: "p1", role: "platform_support", aal: "aal2" },
        clientIp: "10.0.0.1",
        requireSuperAdmin: true,
      }),
    ).toThrow(/Super admin role required/);
  });

  it("requires detailed reason for break-glass access", () => {
    expect(() => validateBreakGlassReason("debug")).toThrow(/min 10 characters/);
    expect(() => validateBreakGlassReason("Investigating ticket #412 with clinic consent")).not.toThrow();
  });
});
