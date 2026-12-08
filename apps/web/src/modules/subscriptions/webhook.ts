import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export function verifyRazorpaySignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export interface WebhookRepository {
  recordEventIfNew(params: {
    provider: string;
    providerEventId: string;
    eventType: string;
    payload: Record<string, unknown>;
  }): Promise<boolean>; // true = new, false = replayed
  updateSubscriptionFromWebhook(params: {
    providerSubscriptionId: string;
    status: "active" | "past_due" | "suspended" | "cancelled";
  }): Promise<void>;
}

export function createSupabaseWebhookRepository(adminClient: SupabaseClient): WebhookRepository {
  return {
    async recordEventIfNew({ provider, providerEventId, eventType, payload }) {
      const { error } = await adminClient.from("webhook_events").insert({
        provider,
        provider_event_id: providerEventId,
        event_type: eventType,
        payload,
      });

      if (error) {
        if (error.code === "23505") {
          return false; // Already processed -> replay!
        }
        throw new AppError("WEBHOOK_PERSIST_FAILED", "Unable to record webhook event.", 500);
      }
      return true;
    },

    async updateSubscriptionFromWebhook({ providerSubscriptionId, status }) {
      const { data: sub } = await adminClient
        .from("tenant_subscriptions")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("provider_subscription_id", providerSubscriptionId)
        .select("tenant_id")
        .maybeSingle();

      if (sub) {
        await adminClient.from("subscription_events").insert({
          tenant_id: sub.tenant_id,
          event_type: `subscription.${status}`,
          metadata: { providerSubscriptionId },
        });
      }
    },
  };
}

export async function processRazorpayWebhook(params: {
  repo: WebhookRepository;
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): Promise<{ processed: boolean; deduplicated: boolean }> {
  if (!verifyRazorpaySignature(params.rawBody, params.signature, params.webhookSecret)) {
    throw new AppError("INVALID_WEBHOOK_SIGNATURE", "Invalid Razorpay webhook signature.", 401);
  }

  const parsed = JSON.parse(params.rawBody) as {
    event_id?: string;
    event?: string;
    payload?: { subscription?: { entity?: { id?: string } } };
  };

  const eventId = parsed.event_id ?? "";
  const eventType = parsed.event ?? "";
  if (!eventId || !eventType) {
    throw new AppError("INVALID_WEBHOOK_PAYLOAD", "Missing event_id or event.", 400);
  }

  const isNew = await params.repo.recordEventIfNew({
    provider: "razorpay",
    providerEventId: eventId,
    eventType,
    payload: parsed as unknown as Record<string, unknown>,
  });

  if (!isNew) {
    return { processed: false, deduplicated: true };
  }

  const subId = parsed.payload?.subscription?.entity?.id;
  if (subId) {
    if (eventType === "subscription.activated" || eventType === "subscription.charged") {
      await params.repo.updateSubscriptionFromWebhook({
        providerSubscriptionId: subId,
        status: "active",
      });
    } else if (eventType === "subscription.halted") {
      await params.repo.updateSubscriptionFromWebhook({
        providerSubscriptionId: subId,
        status: "suspended",
      });
    } else if (eventType === "subscription.cancelled") {
      await params.repo.updateSubscriptionFromWebhook({
        providerSubscriptionId: subId,
        status: "cancelled",
      });
    }
  }

  return { processed: true, deduplicated: false };
}
