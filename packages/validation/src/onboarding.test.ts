import { describe, expect, it } from "vitest";
import {
  autoAdjustBrandColor,
  contrastRatio,
  isAccessibleOnWhite,
  SPECIALTY_PRESETS,
} from "./index";

describe("WCAG 4.5:1 brand color validator", () => {
  it("accepts blueprint primary #315CFF on white", () => {
    expect(contrastRatio("#315CFF", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(isAccessibleOnWhite("#315CFF")).toBe(true);
  });

  it("rejects low-contrast colors like yellow and light gray", () => {
    expect(isAccessibleOnWhite("#FFFF00")).toBe(false);
    expect(isAccessibleOnWhite("#D1D5DB")).toBe(false);
  });

  it("auto-adjusts low-contrast brand colors to meet >= 4.5:1 on white", () => {
    const adjusted = autoAdjustBrandColor("#60A5FA");
    expect(isAccessibleOnWhite(adjusted)).toBe(true);
  });
});

describe("Specialty presets", () => {
  it("provides default services and durations for all 3 specialties", () => {
    expect(SPECIALTY_PRESETS.dental.length).toBeGreaterThan(0);
    expect(SPECIALTY_PRESETS.general_physician.length).toBeGreaterThan(0);
    expect(SPECIALTY_PRESETS.physiotherapy.length).toBeGreaterThan(0);
  });
});
