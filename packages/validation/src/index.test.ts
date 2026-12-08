import { describe, expect, it } from "vitest";
import { apiError, apiSuccess, validatePublicEnv, validateServerEnv } from "./index";

describe("API envelope helpers", () => {
  it("wraps success payloads in { data, meta, error: null }", () => {
    const res = apiSuccess({ status: "ok" }, { requestId: "req-1" });
    expect(res).toEqual({
      data: { status: "ok" },
      meta: { requestId: "req-1" },
      error: null,
    });
  });

  it("wraps error payloads in { data: null, meta, error }", () => {
    const res = apiError("FORBIDDEN", "Access denied", { requestId: "req-2" });
    expect(res).toEqual({
      data: null,
      meta: { requestId: "req-2" },
      error: { code: "FORBIDDEN", message: "Access denied" },
    });
  });
});

describe("Environment validation", () => {
  it("validates valid public env", () => {
    const parsed = validatePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    });
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });

  it("rejects missing server secrets", () => {
    expect(() =>
      validateServerEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      }),
    ).toThrow(/Invalid server environment configuration/);
  });
});
