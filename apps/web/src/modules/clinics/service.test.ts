import { describe, expect, it } from "vitest";
import { isAccessibleOnWhite } from "@yarvo/validation";
import { resolveAccessibleBrandColor } from "./service";

describe("resolveAccessibleBrandColor()", () => {
  it("accepts #315CFF without modification", () => {
    expect(resolveAccessibleBrandColor("#315cff", false)).toBe("#315CFF");
  });

  it("rejects low-contrast color when autoAdjust is false", () => {
    expect(() => resolveAccessibleBrandColor("#FFFF00", false)).toThrow(
      /WCAG 4.5:1 contrast ratio/,
    );
  });

  it("auto-adjusts low-contrast color when autoAdjust is true", () => {
    const adjusted = resolveAccessibleBrandColor("#93C5FD", true);
    expect(isAccessibleOnWhite(adjusted)).toBe(true);
  });
});
