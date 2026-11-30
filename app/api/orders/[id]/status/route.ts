import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok, readJson } from "@/lib/api/response";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { updateOrderStatus } from "@/lib/services/orders/order.service";
import { orderStatusUpdateSchema } from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/orders/:id/status — ubah status pemenuhan pesanan.
 * Body: { status, note? } (note wajib untuk `cancelled`).
 *
 * - admin/staff: semua transisi valid (pending_payment → paid → processing →
 *   completed, atau → cancelled). Pembatalan mengembalikan stok & me-void jurnal.
 * - customer: hanya boleh membatalkan pesanan miliknya yang masih
 *   `pending_payment` (ditegakkan di service).
 *
 * Catatan Tahap 4: perubahan ke `paid` dari payment gateway sebaiknya lewat
 * webhook + payment.hook.ts, bukan dari endpoint manual ini.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireApiUser(["admin", "staff", "customer"]);
    const { id } = await params;
    const body = orderStatusUpdateSchema.parse(await readJson(request));
    const order = await updateOrderStatus(id, body, actor);
    return ok(
      order,
      undefined,
      `Status pesanan ${order.number} menjadi "${ORDER_STATUS_LABELS[order.status]}".`,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
