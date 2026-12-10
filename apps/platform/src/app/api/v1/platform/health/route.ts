import { NextResponse } from "next/server";
import { apiSuccess } from "@yarvo/validation";
import { supabaseRest } from "@/lib/supabaseAdmin";

export async function GET() {
  let databaseConnected = false;
  try {
    await supabaseRest("tenants?select=id&limit=1");
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }

  return NextResponse.json(
    apiSuccess({
      status: databaseConnected ? "ok" : "degraded",
      service: "yarvo-platform-admin",
      region: "ap-south-1",
      databaseConnected,
      mfaRequired: true,
    }),
  );
}
