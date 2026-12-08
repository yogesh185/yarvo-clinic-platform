import { describe, expect, it } from "vitest";
import { toPublicClinicDto } from "./allowlist";
import {
  extractSubdomainSlug,
  getPublicClinicCacheTag,
  isPrimaryAppHost,
  normalizeHostname,
} from "./hostResolver";
import { checkRateLimit } from "./rateLimit";

describe("Public clinic host resolver & cache isolation (M4)", () => {
  it("resolves clinic subdomains and rejects unknown hosts", () => {
    expect(normalizeHostname("SharmaDental.YarvoHealth.in:443")).toBe("sharmadental.yarvohealth.in");
    expect(extractSubdomainSlug("sharmadental.yarvohealth.in")).toBe("sharmadental");
    expect(extractSubdomainSlug("unknown-domain.example.com")).toBeNull();
    expect(extractSubdomainSlug("app.yarvohealth.in")).toBeNull();
    expect(isPrimaryAppHost("localhost")).toBe(true);
    expect(isPrimaryAppHost("unknown-domain.example.com")).toBe(false);
  });

  it("isolates cache tags per tenant slug", () => {
    expect(getPublicClinicCacheTag("sharma-dental")).not.toBe(
      getPublicClinicCacheTag("patel-physio"),
    );
  });

  it("strips unapproved fields in public clinic allowlist DTO", () => {
    const dto = toPublicClinicDto({
      slug: "sharma-dental",
      name: "Sharma Dental",
      specialty: "dental",
      profile: {
        display_name: "Sharma Dental Clinic",
        phone: "+91 9876543210",
        city: "Mumbai",
        // @ts-expect-error testing extra private property stripping
        internal_notes: "SECRET",
      },
      branding: { primary_color: "#315CFF" },
      bookingSettings: { auto_confirm: true },
      primaryBranchId: "b1",
      services: [],
      doctors: [],
      workingHours: [],
    });

    expect(dto.name).toBe("Sharma Dental Clinic");
    expect((dto as unknown as Record<string, unknown>).internal_notes).toBeUndefined();
  });

  it("rate limits repeated guest booking attempts", () => {
    const key = `test-rl-${crypto.randomUUID()}`;
    expect(checkRateLimit(key, 2, 60_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000, 1001).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000, 1002).allowed).toBe(false);
  });
});
