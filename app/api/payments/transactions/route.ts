import { requireApiUser } from "@/lib/api/auth";
import { readPagination, readString } from "@/lib/api/query";
import { handleApiError, ok } from "@/lib/api/response";
import { listPayments } from "@/lib/services/payments";
import { paymentQuerySchema } from "@/lib/validators/payment";

export const dynamic = "force-dynamic";

/**
 * GET /api/payments/transactions — admin/staff.
 * Query: status, method, provider, search, page, pageSize.
 */
export async function GET(request: Request) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { searchParams } = new URL(request.url);
    const query = paymentQuerySchema.parse({
      status: readString(searchParams, "status"),
      method: readString(searchParams, "method"),
      provider: readString(searchParams, "provider"),
      search: readString(searchParams, "search"),
    });
    const { page, pageSize, skip } = readPagination(searchParams);

    const result = await listPayments({
      ...query,
      page,
      pageSize,
      skip,
    });

    return ok({ items: result.items, summary: result.summary }, result.meta);
  } catch (error) {
    return handleApiError(error);
  }
}
