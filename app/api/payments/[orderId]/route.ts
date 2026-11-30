import { requireApiUser } from "@/lib/api/auth";
import { created, handleApiError, ok } from "@/lib/api/response";
import {
  getOrderPaymentStatus,
  startOrderPayment,
} from "@/lib/services/payments/payment-status.service";
import { paymentStartSchema } from "@/lib/validators/payment";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ orderId: string }> };

/**
 * Status & inisiasi pembayaran pesanan (Tahap 4).
 *
 * GET  /api/payments/:orderId
 *      → status pembayaran, transaksi terakhir, dan tautan hosted bila aktif.
 * POST /api/payments/:orderId
 *      Body opsional: { "method": "qris" | "virtual_account" | "ewallet" | "bank_transfer" }
 *      → membuat/mengembalikan transaksi pending + paymentUrl.
 *
 * Customer hanya dapat mengakses pesanan miliknya sendiri (pesanan lain → 404).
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

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireApiUser(["customer", "admin", "staff"]);
    const { orderId } = await params;

    const body = await request.json().catch(() => ({}));
    const input = paymentStartSchema.parse(body);

    const intent = await startOrderPayment(
      orderId,
      actor.role === "customer" ? { customerId: actor.id } : undefined,
      { method: input.method },
    );
    return created(intent, "Silakan lanjutkan pembayaran.");
  } catch (error) {
    return handleApiError(error);
  }
}
