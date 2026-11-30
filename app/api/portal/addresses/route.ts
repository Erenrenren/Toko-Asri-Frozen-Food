import { requireApiUser } from "@/lib/api/auth";
import { created, handleApiError, ok, readJson } from "@/lib/api/response";
import {
  createCustomerAddress,
  getCustomerById,
} from "@/lib/services/crm/customer.service";
import { customerAddressCreateSchema } from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

/**
 * GET  /api/portal/addresses — alamat pengiriman milik customer yang login.
 * POST /api/portal/addresses — tambah alamat (alamat pertama otomatis utama).
 * Pemilik selalu diambil dari sesi; customer tidak bisa menyentuh alamat orang lain.
 */
export async function GET() {
  try {
    const actor = await requireApiUser(["customer"]);
    const customer = await getCustomerById(actor.id);
    return ok(customer.addresses);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiUser(["customer"]);
    const body = customerAddressCreateSchema.parse(await readJson(request));
    const address = await createCustomerAddress(actor.id, body);
    return created(address, `Alamat "${address.label}" berhasil disimpan.`);
  } catch (error) {
    return handleApiError(error);
  }
}
