import { requireApiUser } from "@/lib/api/auth";
import { handleApiError, ok, readJson } from "@/lib/api/response";
import { updateInteraction } from "@/lib/services/crm/interaction.service";
import { customerInteractionUpdateSchema } from "@/lib/validators/crm";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/crm/interactions/:id — ubah catatan interaksi atau statusnya
 * (open → in_progress → resolved, atau dibuka kembali). Admin/staff.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireApiUser(["admin", "staff"]);
    const { id } = await params;
    const body = customerInteractionUpdateSchema.parse(await readJson(request));
    const interaction = await updateInteraction(id, body);
    return ok(interaction, undefined, "Catatan interaksi diperbarui.");
  } catch (error) {
    return handleApiError(error);
  }
}
