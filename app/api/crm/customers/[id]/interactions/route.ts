import { requireApiUser } from "@/lib/api/auth";
import { readPagination, readString } from "@/lib/api/query";
import { created, handleApiError, ok, readJson } from "@/lib/api/response";
import { getCustomerById } from "@/lib/services/crm/customer.service";
import {
  createInteraction,
  listInteractions,
} from "@/lib/services/crm/interaction.service";
import {
  customerInteractionCreateSchema,
  customerInteractionQuerySchema,
} from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/crm/customers/:id/interactions — riwayat keluhan, follow-up, dan
 * catatan layanan untuk satu pelanggan. Query: type, status, page, pageSize.
 */
export async function GET(request: Request, { params }: RouteContext) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip } = readPagination(searchParams);

    const filters = customerInteractionQuerySchema.parse({
      type: readString(searchParams, "type"),
      status: readString(searchParams, "status"),
    });

    // Pastikan pelanggan ada agar ID salah menghasilkan 404, bukan daftar kosong.
    await getCustomerById(id);

    const result = await listInteractions({
      customerId: id,
      type: filters.type,
      status: filters.status,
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
 * POST /api/crm/customers/:id/interactions — catat keluhan/follow-up baru.
 * `customerId` selalu diambil dari URL; staff pencatat diambil dari sesi.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const actor = await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    const raw = await readJson(request);
    const body = customerInteractionCreateSchema.parse({
      ...(typeof raw === "object" && raw !== null ? raw : {}),
      customerId: id,
    });

    const interaction = await createInteraction(body, actor);
    return created(interaction, "Catatan interaksi pelanggan berhasil disimpan.");
  } catch (error) {
    return handleApiError(error);
  }
}
