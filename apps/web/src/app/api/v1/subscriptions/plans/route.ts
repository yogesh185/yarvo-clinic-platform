import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: plans } = await supabase
      .from("subscription_plans")
      .select("id, key, name, monthly_price_paise, annual_price_paise, trial_days, plan_features(feature_key, enabled)")
      .eq("is_active", true)
      .order("monthly_price_paise", { ascending: true });

    return jsonOk({ plans: plans ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}
