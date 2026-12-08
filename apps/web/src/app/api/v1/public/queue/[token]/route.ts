import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";
import { createQueueService } from "@/modules/queue/service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const service = createQueueService(createSupabaseAdminClient());
    const status = await service.getPublicStatus(token);
    return jsonOk(status);
  } catch (err) {
    return jsonError(err);
  }
}
