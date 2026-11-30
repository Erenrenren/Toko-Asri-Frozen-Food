import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok } from "@/lib/api/response";
import { reconcilePayments } from "@/lib/services/payments";

export const dynamic = "force-dynamic";

/**
 * POST /api/payments/reconcile — admin/staff.
 *
 * Menjalankan rekonsiliasi deterministik transaksi pembayaran dengan pesanan,
 * stok SCM, dan jurnal ERP. Aman dipanggil berulang (idempoten).
 */
export async function POST() {
  try {
    await requireApiUser(["admin", "staff"]);
    const summary = await reconcilePayments();
    return ok(
      summary,
      undefined,
      summary.checked === 0
        ? "Tidak ada transaksi yang perlu direkonsiliasi."
        : `Rekonsiliasi selesai: ${summary.handled} transaksi diproses, ${summary.skipped} dilewati.`,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
