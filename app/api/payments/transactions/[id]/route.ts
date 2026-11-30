import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok } from "@/lib/api/response";
import { getPaymentById } from "@/lib/services/payments";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** GET /api/payments/transactions/:id — admin/staff (detail + event audit). */
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    return ok(await getPaymentById(id));
  } catch (error) {
    return handleApiError(error);
  }
}
