import { NextResponse } from "next/server";
import { apiSuccess } from "@yarvo/validation";

export async function GET() {
  return NextResponse.json(
    apiSuccess({
      status: "ok",
      service: "yarvo-platform-admin",
      mfaRequired: true,
    }),
  );
}
