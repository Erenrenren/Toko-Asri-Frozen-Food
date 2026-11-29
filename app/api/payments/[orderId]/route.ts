import { requireApiUser } from "@/lib/api/auth";
import { created, handleApiError, ok } from "@/lib/api/response";
import {
  getOrderPaymentStatus,
  startOrderPayment,
} from "@/lib/services/payments/payment-status.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderId: string }> };

/**
 * PLACEHOLDER Tahap 4 — status & inisiasi pembayaran pesanan.
 *
 * GET  /api/payments/:orderId → status pembayaran (unpaid|paid|cancelled),
 *      nominal, dan apakah gateway sudah dikonfigurasi.
 * POST /api/payments/:orderId → mulai pembayaran online. Di Tahap 3 selalu
 *      gagal dengan pesan "belum dikonfigurasi" karena payment hook belum
 *      didaftarkan; Tahap 4 cukup memanggil registerPaymentHook().
 *
 * Customer hanya dapat mengakses pesanan miliknya sendiri.
 */
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireApiUser(["admin", "staff", "customer"]);
    const { orderId } = await params;
    const status = await getOrderPaymentStatus(
      orderId,
      actor.role === "customer" ? { customerId: actor.id } : undefined,
    );
    return ok(status);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireApiUser(["customer", "admin", "staff"]);
    const { orderId } = await params;
    const intent = await startOrderPayment(
      orderId,
      actor.role === "customer" ? { customerId: actor.id } : undefined,
    );
    return created(intent, "Silakan lanjutkan pembayaran.");
  } catch (error) {
    return handleApiError(error);
  }
}
