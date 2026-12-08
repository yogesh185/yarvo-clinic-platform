import { describe, expect, it } from "vitest";
import { designTokens } from "./tokens";

describe("YARVO design tokens", () => {
  it("matches blueprint color palette", () => {
    expect(designTokens.colors.primary).toBe("#315CFF");
    expect(designTokens.colors.background).toBe("#F7F8FA");
    expect(designTokens.colors.surface).toBe("#FFFFFF");
    expect(designTokens.colors.textPrimary).toBe("#172033");
    expect(designTokens.colors.textSecondary).toBe("#667085");
    expect(designTokens.colors.success).toBe("#15803D");
    expect(designTokens.colors.warning).toBe("#B45309");
    expect(designTokens.colors.error).toBe("#B42318");
    expect(designTokens.colors.border).toBe("#E4E7EC");
  });
});
