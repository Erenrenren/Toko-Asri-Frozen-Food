import { requireApiUser } from "@/lib/api/auth";
import { readPagination, readString } from "@/lib/api/query";
import { handleApiError, ok } from "@/lib/api/response";
import { listCustomers } from "@/lib/services/crm/customer.service";
import { customerQuerySchema } from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

/**
 * GET /api/crm/customers — daftar pelanggan untuk admin/staff.
 *
 * Query: search, type (rumah_tangga|reseller|rutin), segment
 * (baru|aktif|repeat_buyer|dormant|vip), isActive (true|false), page, pageSize.
 */
export async function GET(request: Request) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip } = readPagination(searchParams);

    const filters = customerQuerySchema.parse({
      type: readString(searchParams, "type"),
      segment: readString(searchParams, "segment"),
      isActive: readString(searchParams, "isActive"),
    });

    const result = await listCustomers({
      search: readString(searchParams, "search"),
      type: filters.type,
      segment: filters.segment,
      isActive: filters.isActive === undefined ? undefined : filters.isActive === "true",
      page,
      pageSize,
      skip,
    });

    return ok(result.items, result.meta);
  } catch (error) {
    return handleApiError(error);
  }
}
