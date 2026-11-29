import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok } from "@/lib/api/response";
import { getCrmOverview } from "@/lib/services/crm/overview.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/crm/overview — ringkasan CRM untuk admin/staff: segmen pelanggan,
 * pelanggan baru, repeat rate, pesanan per status, omzet bulan berjalan,
 * interaksi yang perlu ditindaklanjuti, dan 5 pelanggan teratas.
 */
export async function GET() {
  try {
    await requireApiUser(["admin", "staff"]);
    const overview = await getCrmOverview();
    return ok(overview);
  } catch (error) {
    return handleApiError(error);
  }
}
