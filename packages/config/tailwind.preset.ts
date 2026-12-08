import type { Config } from "tailwindcss";

export const yarvoTailwindPreset = {
  theme: {
    extend: {
      colors: {
        yarvo: {
          primary: "#315CFF",
          "primary-hover": "#2449D8",
          "primary-soft": "#EEF2FF",
          bg: "#F7F8FA",
          surface: "#FFFFFF",
          text: "#172033",
          "text-secondary": "#667085",
          success: "#15803D",
          "success-bg": "#DCFCE7",
          warning: "#B45309",
          "warning-bg": "#FEF3C7",
          error: "#B42318",
          "error-bg": "#FEE4E2",
          border: "#E4E7EC"
        }
      },
      borderRadius: {
        yarvo: "8px",
        "yarvo-lg": "12px"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"]
      },
      spacing: {
        "yarvo-1": "4px",
        "yarvo-2": "8px",
        "yarvo-3": "12px",
        "yarvo-4": "16px",
        "yarvo-6": "24px",
        "yarvo-8": "32px"
      }
    }
  }
} satisfies Partial<Config>;

export default yarvoTailwindPreset;
