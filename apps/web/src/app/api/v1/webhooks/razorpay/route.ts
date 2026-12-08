import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";
import {
  createSupabaseWebhookRepository,
  processRazorpayWebhook,
} from "@/modules/subscriptions/webhook";

export async function POST(request: NextRequest) {
  const correlationId = crypto.randomUUID();
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

    const adminClient = createSupabaseAdminClient();
    const repo = createSupabaseWebhookRepository(adminClient);
    const result = await processRazorpayWebhook({
      repo,
      rawBody,
      signature,
      webhookSecret,
    });

    return jsonOk(result, { requestId: correlationId });
  } catch (err) {
    return jsonError(err, { requestId: correlationId });
  }
}
