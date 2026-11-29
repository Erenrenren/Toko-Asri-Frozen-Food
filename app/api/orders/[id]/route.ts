import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok } from "@/lib/api/response";
import { getOrderById } from "@/lib/services/orders/order.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders/:id — detail pesanan beserta item & riwayat status.
 * Customer hanya dapat membuka pesanan miliknya; pesanan pelanggan lain
 * dibalas 404 agar keberadaannya tidak bocor.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireApiUser(["admin", "staff", "customer"]);
    const { id } = await params;
    const order = await getOrderById(
      id,
      actor.role === "customer" ? { customerId: actor.id } : undefined,
    );
    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}
