import { forbidden } from "@/lib/api/errors";
import { handleApiError, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getPaymentByExternalId,
  simulateSandboxPayment,
} from "@/lib/services/payments";
import {
  getPaymentConfig,
  verifyPaymentAccessToken,
} from "@/lib/services/payments/payment.utils";
import { sandboxSimulateSchema } from "@/lib/validators/payment";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ externalId: string }> };

/**
 * POST /api/payments/sandbox/:externalId/simulate
 * Body: { action: "pay" | "fail" | "expire", token?: string }
 *
 * Hanya tersedia bila PAYMENT_SIMULATION_ENABLED=true. Otorisasi:
 * - token HMAC dari paymentUrl (halaman sandbox), ATAU
 * - sesi admin/staff (tombol rekonsiliasi dashboard).
 *
 * Simulasi menempuh jalur webhook bertanda tangan yang sama dengan produksi,
 * sehingga status pesanan, stok, dan jurnal ERP tetap konsisten.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    if (!getPaymentConfig().simulationEnabled) {
      throw forbidden("Simulasi pembayaran dinonaktifkan pada environment ini.");
    }

    const { externalId } = await params;
    const body = await request.json().catch(() => ({}));
    const input = sandboxSimulateSchema.parse(body);

    // Pastikan transaksi ada sebelum memeriksa otorisasi (404 yang jelas).
    await getPaymentByExternalId(externalId);

    const tokenValid = verifyPaymentAccessToken(externalId, input.token);
    if (!tokenValid) {
      const user = await getCurrentUser();
      if (!user || (user.role !== "admin" && user.role !== "staff")) {
        throw forbidden(
          "Token pembayaran tidak valid. Buka halaman pembayaran dari pesanan Anda.",
        );
      }
    }

    const result = await simulateSandboxPayment(externalId, input.action);
    return ok(result, undefined, "Simulasi pembayaran diproses.");
  } catch (error) {
    return handleApiError(error);
  }
}
