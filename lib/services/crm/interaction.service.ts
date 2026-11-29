import { Prisma } from "@prisma/client";

import { badRequest, notFound } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { buildPagination } from "@/lib/services/scm/scm.utils";
import type {
  CustomerInteractionCreateInput,
  CustomerInteractionUpdateInput,
} from "@/lib/validators/crm";
import type {
  CustomerInteractionDTO,
  InteractionStatus,
  InteractionType,
} from "@/types/domain";

const interactionInclude = {
  customer: { select: { id: true, name: true } },
  staff: { select: { id: true, name: true } },
  order: { select: { id: true, number: true } },
} satisfies Prisma.CustomerInteractionInclude;

type InteractionRecord = Prisma.CustomerInteractionGetPayload<{
  include: typeof interactionInclude;
}>;

export function mapInteraction(record: InteractionRecord): CustomerInteractionDTO {
  return {
    id: record.id,
    type: record.type as InteractionType,
    status: record.status as InteractionStatus,
    subject: record.subject,
    notes: record.notes,
    followUpAt: record.followUpAt?.toISOString() ?? null,
    resolvedAt: record.resolvedAt?.toISOString() ?? null,
    customer: { id: record.customer.id, name: record.customer.name },
    order: record.order ? { id: record.order.id, number: record.order.number } : null,
    staff: { id: record.staff.id, name: record.staff.name },
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function parseFollowUp(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest("Tanggal tindak lanjut tidak valid.");
  return date;
}

// ============================================================
// Daftar
// ============================================================

export interface ListInteractionsParams {
  type?: InteractionType;
  status?: InteractionStatus;
  customerId?: string;
  page: number;
  pageSize: number;
  skip: number;
}

export async function listInteractions(params: ListInteractionsParams) {
  const where: Prisma.CustomerInteractionWhereInput = {
    ...(params.type ? { type: params.type } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.customerId ? { customerId: params.customerId } : {}),
  };

  const [total, records] = await Promise.all([
    prisma.customerInteraction.count({ where }),
    prisma.customerInteraction.findMany({
      where,
      include: interactionInclude,
      orderBy: { createdAt: "desc" },
      skip: params.skip,
      take: params.pageSize,
    }),
  ]);

  return {
    items: records.map(mapInteraction),
    meta: buildPagination(params.page, params.pageSize, total),
  };
}

export async function getInteractionById(id: string): Promise<CustomerInteractionDTO> {
  const record = await prisma.customerInteraction.findUnique({
    where: { id },
    include: interactionInclude,
  });
  if (!record) throw notFound("Catatan interaksi tidak ditemukan.");
  return mapInteraction(record);
}

// ============================================================
// Tambah & ubah
// ============================================================

export async function createInteraction(
  input: CustomerInteractionCreateInput,
  actor: { id: string },
): Promise<CustomerInteractionDTO> {
  const customer = await prisma.user.findFirst({
    where: { id: input.customerId, role: "customer" },
    select: { id: true },
  });
  if (!customer) throw notFound("Pelanggan tidak ditemukan.");

  if (input.orderId) {
    const order = await prisma.order.findFirst({
      where: { id: input.orderId, customerId: customer.id },
      select: { id: true },
    });
    if (!order) {
      throw badRequest("Pesanan tidak ditemukan atau bukan milik pelanggan ini.");
    }
  }

  const record = await prisma.customerInteraction.create({
    data: {
      customerId: customer.id,
      orderId: input.orderId ?? null,
      staffId: actor.id,
      type: input.type,
      status: "open",
      subject: input.subject,
      notes: input.notes ?? null,
      followUpAt: parseFollowUp(input.followUpAt) ?? null,
    },
    include: interactionInclude,
  });

  return mapInteraction(record);
}

/**
 * Ubah catatan atau tandai selesai. `resolvedAt` diisi otomatis saat status
 * menjadi `resolved` dan dikosongkan bila dibuka kembali.
 */
export async function updateInteraction(
  id: string,
  input: CustomerInteractionUpdateInput,
): Promise<CustomerInteractionDTO> {
  const existing = await prisma.customerInteraction.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) throw notFound("Catatan interaksi tidak ditemukan.");

  let resolvedAt: Date | null | undefined;
  if (input.status && input.status !== existing.status) {
    resolvedAt = input.status === "resolved" ? new Date() : null;
  }

  const record = await prisma.customerInteraction.update({
    where: { id },
    data: {
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.subject !== undefined ? { subject: input.subject } : {}),
      ...(input.notes !== undefined ? { notes: input.notes ?? null } : {}),
      ...(input.followUpAt !== undefined
        ? { followUpAt: parseFollowUp(input.followUpAt) }
        : {}),
      ...(resolvedAt !== undefined ? { resolvedAt } : {}),
    },
    include: interactionInclude,
  });

  return mapInteraction(record);
}
