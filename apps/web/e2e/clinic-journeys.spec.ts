import { expect, test } from "@playwright/test";

test.describe("YARVO Critical Journeys (M10)", () => {
  test("health endpoint returns { data, meta, error: null } and security headers", async ({ request }) => {
    const res = await request.get("/api/v1/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data.status).toBe("ok");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
  });

  test("UI design system showcase renders at /dev/ui", async ({ page }) => {
    await page.goto("/dev/ui");
    await expect(page.getByRole("heading", { name: "Component Kit Showcase" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Primary Action" })).toBeVisible();
  });

  test("unauthenticated access to protected clinic APIs returns 401", async ({ request }) => {
    const res = await request.get("/api/v1/patients");
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.data).toBeNull();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  test("auth pages render accessible forms", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign in to your clinic/i })).toBeVisible();
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /Create your clinic account/i })).toBeVisible();
  });
});
