import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { renderSafeNotificationMessage } from "@/modules/notifications/templates";
import { assertFeatureEntitled, assertTenantAllowsMutation } from "./entitlements";
import { processRazorpayWebhook, type WebhookRepository } from "./webhook";

function createInMemoryWebhookRepo(): WebhookRepository & { updateCount: () => number } {
  const seen = new Set<string>();
  let updates = 0;

  return {
    updateCount: () => updates,
    async recordEventIfNew({ provider, providerEventId }) {
      const key = `${provider}:${providerEventId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    async updateSubscriptionFromWebhook() {
      updates += 1;
    },
  };
}

describe("Subscriptions, Entitlements & Notifications (M8)", () => {
  const secret = "razorpay_test_secret";

  it("verifies Razorpay HMAC signature and deduplicates replayed webhooks", async () => {
    const repo = createInMemoryWebhookRepo();
    const rawBody = JSON.stringify({
      event_id: "evt_001",
      event: "subscription.activated",
      payload: { subscription: { entity: { id: "sub_123" } } },
    });
    const sig = createHmac("sha256", secret).update(rawBody).digest("hex");

    const first = await processRazorpayWebhook({ repo, rawBody, signature: sig, webhookSecret: secret });
    expect(first).toEqual({ processed: true, deduplicated: false });
    expect(repo.updateCount()).toBe(1);

    // Replay same event_id -> zero side effects
    const replay = await processRazorpayWebhook({ repo, rawBody, signature: sig, webhookSecret: secret });
    expect(replay).toEqual({ processed: false, deduplicated: true });
    expect(repo.updateCount()).toBe(1);
  });

  it("rejects invalid webhook signatures with 401", async () => {
    const repo = createInMemoryWebhookRepo();
    await expect(
      processRazorpayWebhook({
        repo,
        rawBody: JSON.stringify({ event_id: "evt_002", event: "subscription.halted" }),
        signature: "bad_signature",
        webhookSecret: secret,
      }),
    ).rejects.toMatchObject({ code: "INVALID_WEBHOOK_SIGNATURE", statusCode: 401 });
  });

  it("returns typed 403 when feature is not entitled or tenant is suspended", async () => {
    const mockClient = {
      rpc: async () => ({ data: false, error: null }),
    } as unknown as SupabaseClient;

    await expect(
      assertFeatureEntitled(mockClient, "t1", "custom_domain_enabled"),
    ).rejects.toMatchObject({ code: "FEATURE_NOT_ENTITLED", statusCode: 403 });

    expect(() => assertTenantAllowsMutation("suspended")).toThrow(/read-only mode/i);
  });

  it("renders zero-PHI notification templates", () => {
    const msg = renderSafeNotificationMessage({
      eventType: "queue.token_called",
      clinicName: "Sharma Dental",
      tokenNumber: 12,
    });
    expect(msg.body).toContain("Token #12");
    expect(msg.body).not.toContain("diagnosis");
  });
});
