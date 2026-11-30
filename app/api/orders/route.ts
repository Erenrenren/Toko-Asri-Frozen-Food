import { requireApiUser } from "@/lib/api/auth";
import { badRequest } from "@/lib/api/errors";
import { readDate, readPagination, readString } from "@/lib/api/query";
import { created, handleApiError, ok, readJson } from "@/lib/api/response";
import { checkoutOrder, listOrders } from "@/lib/services/orders/order.service";
import { orderCreateSchema } from "@/lib/validators/crm";
import { ORDER_STATUSES, type OrderStatus } from "@/types/domain";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders — daftar pesanan.
 *
 * - admin/staff: semua pesanan; filter opsional `customerId`.
 * - customer: SELALU dibatasi ke pesanan miliknya sendiri (`customerId` dari
 *   query diabaikan) sehingga tidak bisa melihat pesanan pelanggan lain.
 *
 * Query: search, status, customerId, from, to (ISO 8601), page, pageSize.
 */
export async function GET(request: Request) {
  try {
    const actor = await requireApiUser(["admin", "staff", "customer"]);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip } = readPagination(searchParams);

    const statusRaw = readString(searchParams, "status");
    if (statusRaw && !(ORDER_STATUSES as readonly string[]).includes(statusRaw)) {
      throw badRequest("Filter status pesanan tidak valid.");
    }

    const result = await listOrders({
      search: readString(searchParams, "search"),
      status: statusRaw as OrderStatus | undefined,
      customerId:
        actor.role === "customer" ? actor.id : readString(searchParams, "customerId"),
      from: readDate(searchParams, "from"),
      to: readDate(searchParams, "to"),
      page,
      pageSize,
      skip,
    });

    return ok(result.items, result.meta);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/orders — checkout (buat pesanan baru, status `pending_payment`).
 *
 * - customer: `customerId` otomatis = akun yang login; ongkir & diskon dihitung server.
 * - admin/staff: boleh membuat pesanan atas nama pelanggan (`customerId` wajib)
 *   dan menimpa ongkir/diskon.
 *
 * Stok divalidasi & dikurangi lewat service SCM di transaksi yang sama.
 * Body: { customerId?, addressId?, items: [{ productId, quantity }], notes?,
 *         shippingCost?, discountAmount? }
 */
export async function POST(request: Request) {
  try {
    const actor = await requireApiUser(["customer", "admin", "staff"]);
    const raw = await readJson(request);
    const payload = typeof raw === "object" && raw !== null ? raw : {};

    const body = orderCreateSchema.parse(
      actor.role === "customer" ? { ...payload, customerId: actor.id } : payload,
    );

    const order = await checkoutOrder(body, actor);
    return created(
      order,
      `Pesanan ${order.number} berhasil dibuat. Silakan lanjutkan pembayaran.`,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
