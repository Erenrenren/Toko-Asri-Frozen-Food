import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok, readJson } from "@/lib/api/response";
import {
  getCustomerById,
  updateCustomerProfile,
} from "@/lib/services/crm/customer.service";
import { customerProfileUpdateSchema } from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** GET /api/crm/customers/:id — profil, alamat, statistik belanja & pesanan terakhir. */
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    const customer = await getCustomerById(id);
    return ok(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * PATCH /api/crm/customers/:id — ubah tipe pelanggan & catatan preferensi.
 * Data akun (nama, email, peran) tetap dikelola modul pengguna Tahap 1.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    const body = customerProfileUpdateSchema.parse(await readJson(request));
    const customer = await updateCustomerProfile(id, body);
    return ok(customer, undefined, `Profil ${customer.name} berhasil diperbarui.`);
  } catch (error) {
    return handleApiError(error);
  }
}
