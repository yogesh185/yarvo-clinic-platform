import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { ACTIVE_TENANT_COOKIE } from "@/modules/auth/context";

export async function POST() {
  const correlationId = crypto.randomUUID();
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    const response = jsonOk({ loggedOut: true }, { requestId: correlationId });
    response.cookies.delete(ACTIVE_TENANT_COOKIE);
    return response;
  } catch (err) {
    return jsonError(err, { requestId: correlationId });
  }
}
