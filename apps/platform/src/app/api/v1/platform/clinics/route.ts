import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@yarvo/validation";
import { PlatformAuthError } from "@/lib/guard";
import { requirePlatformOperator, supabaseRest } from "@/lib/supabaseAdmin";

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  specialty: string | null;
  status: string;
  created_at: string;
}

export async function GET(request: NextRequest) {
  try {
    await requirePlatformOperator(request);
    const clinics = await supabaseRest<TenantRow[]>(
      "tenants?select=id,name,slug,specialty,status,created_at&order=created_at.desc&limit=100",
    );
    return NextResponse.json(apiSuccess({ clinics }));
  } catch (err) {
    if (err instanceof PlatformAuthError) {
      return NextResponse.json(apiError(err.code, err.message), { status: err.statusCode });
    }
    return NextResponse.json(apiError("INTERNAL_ERROR", "Unable to load clinics."), { status: 500 });
  }
}
