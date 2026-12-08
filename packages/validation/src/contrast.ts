const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex: string): RgbColor | null {
  const match = HEX_COLOR_RE.exec(hex.trim());
  if (!match?.[1]) return null;
  const raw = match[1];
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

export function formatHexColor({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb: RgbColor): number {
  return (
    0.2126 * channelToLinear(rgb.r) +
    0.7152 * channelToLinear(rgb.g) +
    0.0722 * channelToLinear(rgb.b)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  if (!a || !b) return 0;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const WCAG_AA_TEXT_RATIO = 4.5;

export function isAccessibleOnWhite(hex: string): boolean {
  return contrastRatio(hex, "#FFFFFF") >= WCAG_AA_TEXT_RATIO;
}

/**
 * Darkens a hex color until it achieves at least 4.5:1 contrast against white (#FFFFFF).
 */
export function autoAdjustBrandColor(hex: string): string {
  const parsed = parseHexColor(hex);
  if (!parsed) {
    throw new Error("Invalid hex color format. Expected #RRGGBB.");
  }
  if (isAccessibleOnWhite(hex)) {
    return hex.toUpperCase();
  }

  let current: RgbColor = { ...parsed };
  for (let step = 0; step < 50; step++) {
    current = {
      r: Math.floor(current.r * 0.9),
      g: Math.floor(current.g * 0.9),
      b: Math.floor(current.b * 0.9),
    };
    const candidate = formatHexColor(current);
    if (isAccessibleOnWhite(candidate)) {
      return candidate;
    }
  }
  return "#172033";
}
