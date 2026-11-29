import { ok } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({
    status: "ok",
    app: "Toko Asri Frozen Food",
    stage: 3,
    timestamp: new Date().toISOString(),
  });
}
