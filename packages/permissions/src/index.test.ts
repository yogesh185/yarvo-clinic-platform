import { describe, expect, it } from "vitest";
import { can, isClinicRole, resolvePermissionsForRoles } from "./index";

describe("@yarvo/permissions", () => {
  it("grants clinic owner all clinic permissions in their own tenant", () => {
    const owner = { userId: "u1", tenantId: "t1", roles: ["owner" as const] };
    expect(can(owner, "staff.invite", { tenantId: "t1" })).toBe(true);
    expect(can(owner, "clinic.settings.update", { tenantId: "t1" })).toBe(true);
  });

  it("denies cross-tenant access even for owner", () => {
    const owner = { userId: "u1", tenantId: "t1", roles: ["owner" as const] };
    expect(can(owner, "appointment.read", { tenantId: "t2" })).toBe(false);
  });

  it("restricts receptionist from clinical notes and prescriptions", () => {
    const receptionist = { userId: "u2", tenantId: "t1", roles: ["receptionist" as const] };
    expect(can(receptionist, "appointment.create", { tenantId: "t1" })).toBe(true);
    expect(can(receptionist, "consultation.read", { tenantId: "t1" })).toBe(false);
    expect(can(receptionist, "prescription.create", { tenantId: "t1" })).toBe(false);
  });

  it("rejects platform roles in clinic role guard", () => {
    expect(isClinicRole("owner")).toBe(true);
    expect(isClinicRole("platform_super_admin")).toBe(false);
    expect(isClinicRole("platform_support")).toBe(false);
  });

  it("deduplicates permissions when user holds multiple clinic roles", () => {
    const perms = resolvePermissionsForRoles(["doctor", "receptionist"]);
    expect(perms.filter((p) => p === "appointment.read")).toHaveLength(1);
    expect(perms).toContain("prescription.create");
    expect(perms).toContain("appointment.cancel");
  });
});
