import { ORDER_REVENUE_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/db/prisma";
import {
  getCustomerSegmentSummary,
  getCustomerStatsMap,
} from "@/lib/services/crm/customer.service";
import { computeCustomerSegment } from "@/lib/services/crm/segmentation";
import {
  ORDER_STATUSES,
  type CrmOverviewDTO,
  type CrmTopCustomerDTO,
  type CustomerType,
  type OrderStatus,
} from "@/types/domain";

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_CUSTOMER_LIMIT = 5;

/**
 * Ringkasan modul CRM untuk dashboard admin/staff.
 *
 * Semua angka berasal dari query agregat (groupBy/count) sehingga tetap ringan
 * walau jumlah pesanan bertambah. Definisi "pesanan sah" sama dengan statistik
 * pelanggan: status paid/processing/completed (ORDER_REVENUE_STATUSES).
 */
export async function getCrmOverview(now: Date = new Date()): Promise<CrmOverviewDTO> {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const last30Days = new Date(now.getTime() - 30 * DAY_MS);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const revenueStatuses = [...ORDER_REVENUE_STATUSES];

  const [
    segmentSummary,
    newLast30Days,
    statusGroups,
    revenueThisMonth,
    revenueAllTime,
    buyerGroups,
    interactionGroups,
    followUpDue,
    topGroups,
  ] = await Promise.all([
    getCustomerSegmentSummary(),
    prisma.user.count({ where: { role: "customer", createdAt: { gte: last30Days } } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.order.aggregate({
      where: { status: { in: revenueStatuses }, placedAt: { gte: monthStart } },
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: { status: { in: revenueStatuses } },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ["customerId"],
      where: { status: { in: revenueStatuses } },
      _count: { _all: true },
    }),
    prisma.customerInteraction.groupBy({
      by: ["status"],
      where: { status: { in: ["open", "in_progress"] } },
      _count: { _all: true },
    }),
    prisma.customerInteraction.count({
      where: {
        status: { in: ["open", "in_progress"] },
        followUpAt: { not: null, lte: endOfToday },
      },
    }),
    prisma.order.groupBy({
      by: ["customerId"],
      where: { status: { in: revenueStatuses } },
      _sum: { totalAmount: true },
      orderBy: { _sum: { totalAmount: "desc" } },
      take: TOP_CUSTOMER_LIMIT,
    }),
  ]);

  // Pesanan per status (status tanpa pesanan tetap muncul dengan nilai 0).
  const byStatus = Object.fromEntries(
    ORDER_STATUSES.map((status) => [status, 0]),
  ) as Record<OrderStatus, number>;
  for (const group of statusGroups) {
    if (group.status in byStatus) byStatus[group.status as OrderStatus] = group._count._all;
  }
  const totalOrders = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

  const buyers = buyerGroups.length;
  const repeatBuyers = buyerGroups.filter((group) => group._count._all >= 2).length;
  const validOrderCount = revenueAllTime._count._all;

  const interactionCount = (status: string) =>
    interactionGroups.find((group) => group.status === status)?._count._all ?? 0;

  return {
    customers: {
      ...segmentSummary,
      newLast30Days,
      buyers,
      repeatBuyers,
      repeatRate: buyers === 0 ? 0 : Math.round((repeatBuyers / buyers) * 100),
    },
    orders: {
      total: totalOrders,
      byStatus,
      revenueThisMonth: revenueThisMonth._sum.totalAmount ?? 0,
      averageOrderValue:
        validOrderCount === 0
          ? 0
          : Math.round((revenueAllTime._sum.totalAmount ?? 0) / validOrderCount),
    },
    interactions: {
      open: interactionCount("open"),
      inProgress: interactionCount("in_progress"),
      followUpDue,
    },
    topCustomers: await buildTopCustomers(topGroups.map((group) => group.customerId), now),
    generatedAt: now.toISOString(),
  };
}

async function buildTopCustomers(
  customerIds: string[],
  now: Date,
): Promise<CrmTopCustomerDTO[]> {
  if (customerIds.length === 0) return [];

  const [users, stats] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: customerIds } },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        customerProfile: { select: { customerType: true } },
      },
    }),
    getCustomerStatsMap(customerIds),
  ]);
  const userById = new Map(users.map((user) => [user.id, user]));

  // Pertahankan urutan dari groupBy (total belanja tertinggi lebih dulu).
  return customerIds.flatMap((id) => {
    const user = userById.get(id);
    const customerStats = stats.get(id);
    if (!user || !customerStats) return [];
    return [
      {
        id: user.id,
        name: user.name,
        email: user.email,
        customerType: (user.customerProfile?.customerType ?? "rumah_tangga") as CustomerType,
        segment: computeCustomerSegment(customerStats, user.createdAt, now),
        totalOrders: customerStats.totalOrders,
        totalSpent: customerStats.totalSpent,
        lastOrderAt: customerStats.lastOrderAt,
      },
    ];
  });
}
