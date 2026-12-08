import js from "@eslint/js";
import tseslint from "typescript-eslint";

export const baseEslintConfig = tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "no-console": ["warn", { allow: ["warn", "error"] }]
    }
  },
  {
    ignores: ["dist/**", ".next/**", "node_modules/**", "coverage/**"]
  }
);

export default baseEslintConfig;
