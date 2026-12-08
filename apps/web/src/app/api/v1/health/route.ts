import { jsonOk } from "@/lib/http";

export async function GET() {
  return jsonOk(
    {
      status: "ok",
      service: "yarvo-web",
      timezone: "Asia/Kolkata",
    },
    { requestId: crypto.randomUUID() },
  );
}
