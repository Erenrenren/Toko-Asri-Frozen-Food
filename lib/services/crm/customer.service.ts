import { Prisma } from "@prisma/client";

import { conflict, notFound } from "@/lib/api/errors";
import { CUSTOMER_SEGMENTS, ORDER_REVENUE_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/db/prisma";
import { computeCustomerSegment } from "@/lib/services/crm/segmentation";
import { buildPagination } from "@/lib/services/scm/scm.utils";
import type {
  CustomerAddressCreateInput,
  CustomerAddressUpdateInput,
  CustomerProfileUpdateInput,
} from "@/lib/validators/crm";
import type {
  CustomerAddressDTO,
  CustomerDTO,
  CustomerDetailDTO,
  CustomerOrderSummaryDTO,
  CustomerSegment,
  CustomerSegmentSummaryDTO,
  CustomerStatsDTO,
  CustomerType,
  OrderStatus,
} from "@/types/domain";

const RECENT_ORDER_LIMIT = 5;

const customerInclude = {
  customerProfile: {
    include: {
      addresses: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  },
} satisfies Prisma.UserInclude;

type CustomerRecord = Prisma.UserGetPayload<{ include: typeof customerInclude }>;
type AddressRecord = Prisma.CustomerAddressGetPayload<object>;

// ============================================================
// Mapper
// ============================================================

export function mapCustomerAddress(address: AddressRecord): CustomerAddressDTO {
  return {
    id: address.id,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine: address.addressLine,
    district: address.district,
    city: address.city,
    postalCode: address.postalCode,
    notes: address.notes,
    isPrimary: address.isPrimary,
    createdAt: address.createdAt.toISOString(),
    updatedAt: address.updatedAt.toISOString(),
  };
}

export const EMPTY_CUSTOMER_STATS: CustomerStatsDTO = {
  totalOrders: 0,
  completedOrders: 0,
  totalSpent: 0,
  firstOrderAt: null,
  lastOrderAt: null,
  transactionCount: 0,
};

export function mapCustomer(
  user: CustomerRecord,
  stats: CustomerStatsDTO = EMPTY_CUSTOMER_STATS,
): CustomerDTO {
  const profile = user.customerProfile;
  const addresses = (profile?.addresses ?? []).map(mapCustomerAddress);
  const updatedAt = profile && profile.updatedAt > user.updatedAt ? profile.updatedAt : user.updatedAt;

  return {
    id: user.id,
    profileId: profile?.id ?? null,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isActive: user.isActive,
    customerType: (profile?.customerType ?? "rumah_tangga") as CustomerType,
    segment: computeCustomerSegment(stats, user.createdAt),
    preferenceNotes: profile?.preferenceNotes ?? null,
    primaryAddress: addresses.find((address) => address.isPrimary) ?? null,
    addresses,
    stats,
    createdAt: user.createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

// ============================================================
// Statistik belanja
// ============================================================

/**
 * Hitung statistik belanja untuk banyak pelanggan sekaligus (2 query agregat,
 * tanpa N+1). Hanya pesanan sah (paid/processing/completed) yang dihitung.
 */
export async function getCustomerStatsMap(
  customerIds: string[],
): Promise<Map<string, CustomerStatsDTO>> {
  const result = new Map<string, CustomerStatsDTO>();
  if (customerIds.length === 0) return result;

  const [orderGroups, transactionGroups] = await Promise.all([
    prisma.order.groupBy({
      by: ["customerId", "status"],
      where: {
        customerId: { in: customerIds },
        status: { in: [...ORDER_REVENUE_STATUSES] },
      },
      _count: { _all: true },
      _sum: { totalAmount: true },
      _min: { placedAt: true },
      _max: { placedAt: true },
    }),
    prisma.financialTransaction.groupBy({
      by: ["customerId"],
      where: {
        customerId: { in: customerIds },
        type: "income",
        status: "posted",
      },
      _count: { _all: true },
    }),
  ]);

  for (const group of orderGroups) {
    const current = result.get(group.customerId) ?? { ...EMPTY_CUSTOMER_STATS };
    current.totalOrders += group._count._all;
    current.totalSpent += group._sum.totalAmount ?? 0;
    if (group.status === "completed") current.completedOrders += group._count._all;

    const first = group._min.placedAt?.toISOString() ?? null;
    const last = group._max.placedAt?.toISOString() ?? null;
    if (first && (!current.firstOrderAt || first < current.firstOrderAt)) {
      current.firstOrderAt = first;
    }
    if (last && (!current.lastOrderAt || last > current.lastOrderAt)) {
      current.lastOrderAt = last;
    }
    result.set(group.customerId, current);
  }

  for (const group of transactionGroups) {
    if (!group.customerId) continue;
    const current = result.get(group.customerId) ?? { ...EMPTY_CUSTOMER_STATS };
    current.transactionCount = group._count._all;
    result.set(group.customerId, current);
  }

  return result;
}

// ============================================================
// Daftar & detail
// ============================================================

export interface ListCustomersParams {
  search?: string;
  type?: CustomerType;
  segment?: CustomerSegment;
  isActive?: boolean;
  page: number;
  pageSize: number;
  skip: number;
}

function buildCustomerWhere(
  params: Pick<ListCustomersParams, "search" | "type" | "isActive">,
): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [];

  if (params.search) {
    and.push({
      OR: [
        { name: { contains: params.search } },
        { email: { contains: params.search } },
        { phone: { contains: params.search } },
      ],
    });
  }

  if (params.type) {
    // Pelanggan tanpa profil CRM diperlakukan sebagai rumah tangga.
    and.push(
      params.type === "rumah_tangga"
        ? {
            OR: [
              { customerProfile: null },
              { customerProfile: { is: { customerType: params.type } } },
            ],
          }
        : { customerProfile: { is: { customerType: params.type } } },
    );
  }

  return {
    role: "customer",
    ...(params.isActive === undefined ? {} : { isActive: params.isActive }),
    ...(and.length > 0 ? { AND: and } : {}),
  };
}

export async function listCustomers(params: ListCustomersParams) {
  const where = buildCustomerWhere(params);

  // Segmen dihitung dari agregat pesanan sehingga tidak bisa difilter di SQL.
  // Untuk filter segmen, ambil semua pelanggan yang cocok lalu paginasi di memori
  // (jumlah pelanggan toko kecil-menengah); tanpa filter tetap paginasi di database.
  if (params.segment) {
    const users = await prisma.user.findMany({
      where,
      include: customerInclude,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
    const stats = await getCustomerStatsMap(users.map((user) => user.id));
    const matched = users
      .map((user) => mapCustomer(user, stats.get(user.id)))
      .filter((customer) => customer.segment === params.segment);

    return {
      items: matched.slice(params.skip, params.skip + params.pageSize),
      meta: buildPagination(params.page, params.pageSize, matched.length),
    };
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: customerInclude,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      skip: params.skip,
      take: params.pageSize,
    }),
  ]);

  const stats = await getCustomerStatsMap(users.map((user) => user.id));

  return {
    items: users.map((user) => mapCustomer(user, stats.get(user.id))),
    meta: buildPagination(params.page, params.pageSize, total),
  };
}

/** Jumlah pelanggan aktif (akun tidak dinonaktifkan) per segmen. */
export async function getCustomerSegmentSummary(): Promise<CustomerSegmentSummaryDTO> {
  const users = await prisma.user.findMany({
    where: { role: "customer", isActive: true },
    include: customerInclude,
  });
  const stats = await getCustomerStatsMap(users.map((user) => user.id));

  const segments = Object.fromEntries(
    CUSTOMER_SEGMENTS.map((segment) => [segment, 0]),
  ) as Record<CustomerSegment, number>;
  for (const user of users) {
    segments[mapCustomer(user, stats.get(user.id)).segment] += 1;
  }

  return { total: users.length, segments };
}

async function findCustomerRecord(id: string): Promise<CustomerRecord> {
  const user = await prisma.user.findFirst({
    where: { id, role: "customer" },
    include: customerInclude,
  });
  if (!user) throw notFound("Pelanggan tidak ditemukan.");
  return user;
}

async function getRecentOrders(customerId: string): Promise<CustomerOrderSummaryDTO[]> {
  const orders = await prisma.order.findMany({
    where: { customerId },
    orderBy: { placedAt: "desc" },
    take: RECENT_ORDER_LIMIT,
    select: {
      id: true,
      number: true,
      status: true,
      totalAmount: true,
      placedAt: true,
      _count: { select: { items: true } },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    number: order.number,
    status: order.status as OrderStatus,
    totalAmount: order.totalAmount,
    itemCount: order._count.items,
    placedAt: order.placedAt.toISOString(),
  }));
}

export async function getCustomerById(id: string): Promise<CustomerDetailDTO> {
  const user = await findCustomerRecord(id);
  const [stats, recentOrders] = await Promise.all([
    getCustomerStatsMap([user.id]),
    getRecentOrders(user.id),
  ]);

  return { ...mapCustomer(user, stats.get(user.id)), recentOrders };
}

// ============================================================
// Update profil
// ============================================================

export async function updateCustomerProfile(
  customerId: string,
  input: CustomerProfileUpdateInput,
): Promise<CustomerDetailDTO> {
  await findCustomerRecord(customerId);

  const data = {
    customerType: input.customerType,
    preferenceNotes: input.preferenceNotes ?? null,
  };
  await prisma.customerProfile.upsert({
    where: { userId: customerId },
    update: data,
    create: { userId: customerId, ...data },
  });

  return getCustomerById(customerId);
}

// ============================================================
// Alamat pengiriman
// ============================================================

/** Pastikan profil CRM ada; dibuat otomatis untuk pelanggan lama tanpa profil. */
async function ensureProfileId(
  tx: Prisma.TransactionClient,
  customerId: string,
): Promise<string> {
  const user = await tx.user.findFirst({
    where: { id: customerId, role: "customer" },
    select: { id: true },
  });
  if (!user) throw notFound("Pelanggan tidak ditemukan.");

  const profile = await tx.customerProfile.upsert({
    where: { userId: customerId },
    update: {},
    create: { userId: customerId },
    select: { id: true },
  });
  return profile.id;
}

async function findOwnedAddress(
  tx: Prisma.TransactionClient,
  customerId: string,
  addressId: string,
) {
  const address = await tx.customerAddress.findFirst({
    where: { id: addressId, customerProfile: { is: { userId: customerId } } },
  });
  if (!address) throw notFound("Alamat tidak ditemukan.");
  return address;
}

export async function createCustomerAddress(
  customerId: string,
  input: CustomerAddressCreateInput,
): Promise<CustomerAddressDTO> {
  const created = await prisma.$transaction(async (tx) => {
    const profileId = await ensureProfileId(tx, customerId);
    const existing = await tx.customerAddress.count({
      where: { customerProfileId: profileId },
    });
    // Alamat pertama otomatis menjadi alamat utama.
    const isPrimary = input.isPrimary || existing === 0;

    if (isPrimary) {
      await tx.customerAddress.updateMany({
        where: { customerProfileId: profileId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return tx.customerAddress.create({
      data: {
        customerProfileId: profileId,
        label: input.label,
        recipientName: input.recipientName,
        phone: input.phone,
        addressLine: input.addressLine,
        district: input.district ?? null,
        city: input.city,
        postalCode: input.postalCode ?? null,
        notes: input.notes ?? null,
        isPrimary,
      },
    });
  });

  return mapCustomerAddress(created);
}

export async function updateCustomerAddress(
  customerId: string,
  addressId: string,
  input: CustomerAddressUpdateInput,
): Promise<CustomerAddressDTO> {
  const updated = await prisma.$transaction(async (tx) => {
    const address = await findOwnedAddress(tx, customerId, addressId);

    if (input.isPrimary === false && address.isPrimary) {
      throw conflict(
        "Pilih alamat lain sebagai alamat utama untuk mengganti alamat utama.",
      );
    }
    if (input.isPrimary === true && !address.isPrimary) {
      await tx.customerAddress.updateMany({
        where: { customerProfileId: address.customerProfileId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return tx.customerAddress.update({
      where: { id: address.id },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.addressLine !== undefined ? { addressLine: input.addressLine } : {}),
        ...(input.district !== undefined ? { district: input.district ?? null } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.postalCode !== undefined ? { postalCode: input.postalCode ?? null } : {}),
        ...(input.notes !== undefined ? { notes: input.notes ?? null } : {}),
        ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
      },
    });
  });

  return mapCustomerAddress(updated);
}

/**
 * Hapus alamat. Pesanan lama tetap utuh karena menyimpan snapshot tujuan kirim
 * (Order.addressId menjadi null). Bila yang dihapus alamat utama, alamat
 * tertua yang tersisa dipromosikan menjadi alamat utama.
 */
export async function deleteCustomerAddress(
  customerId: string,
  addressId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const address = await findOwnedAddress(tx, customerId, addressId);
    await tx.customerAddress.delete({ where: { id: address.id } });

    if (address.isPrimary) {
      const next = await tx.customerAddress.findFirst({
        where: { customerProfileId: address.customerProfileId },
        orderBy: { createdAt: "asc" },
      });
      if (next) {
        await tx.customerAddress.update({
          where: { id: next.id },
          data: { isPrimary: true },
        });
      }
    }
  });
}
