import "server-only";

import type { Prisma } from "@prisma/client";

import { conflict, notFound } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { dispatchSandboxCallback } from "@/lib/services/payments/providers/sandbox.provider";
import {
  buildPaymentUrl,
  getPaymentConfig,
  isPaymentGatewayEnabled,
} from "@/lib/services/payments/payment.utils";
import type {
  OrderStatus,
  PaymentEventDTO,
  PaymentMethod,
  PaymentSummaryDTO,
  PaymentTransactionDTO,
  PaymentTransactionDetailDTO,
  PaymentTransactionStatus,
} from "@/types/domain";

/**
 * Query & rekonsiliasi pembayaran untuk dashboard.
 * Semua mutasi status pesanan tetap lewat `updateOrderStatus` (via callback
 * provider), bukan ditulis langsung dari sini.
 */

export const paymentInclude = {
  order: {
    select: {
      id: true,
      number: true,
      status: true,
      totalAmount: true,
      paidAt: true,
      customer: { select: { id: true, name: true, email: true } },
    },
  },
} satisfies Prisma.PaymentTransactionInclude;

export type PaymentRecord = Prisma.PaymentTransactionGetPayload<{
  include: typeof paymentInclude;
}>;

type PaymentEventRecord = Prisma.PaymentEventGetPayload<{}>;

function asMethod(value: string): PaymentMethod {
  if (
    value === "qris" ||
    value === "virtual_account" ||
    value === "ewallet" ||
    value === "bank_transfer"
  ) {
    return value;
  }
  return "qris";
}

function asStatus(value: string): PaymentTransactionStatus {
  if (
    value === "paid" ||
    value === "failed" ||
    value === "expired" ||
    value === "pending"
  ) {
    return value;
  }
  return "pending";
}

export function mapPayment(payment: PaymentRecord): PaymentTransactionDTO {
  const status = asStatus(payment.status);
  const stillActive =
    status === "pending" &&
    payment.expiresAt.getTime() > Date.now() &&
    isPaymentGatewayEnabled();

  return {
    id: payment.id,
    externalId: payment.externalId,
    provider: payment.provider,
    orderId: payment.orderId,
    orderNumber: payment.orderNumber,
    customer: payment.order.customer
      ? {
          id: payment.order.customer.id,
          name: payment.order.customer.name,
          email: payment.order.customer.email,
        }
      : null,
    method: asMethod(payment.method),
    status,
    amount: payment.amount,
    description: payment.description,
    vaNumber: payment.vaNumber,
    bankCode: payment.bankCode,
    qrPayload: payment.qrPayload,
    walletCode: payment.walletCode,
    paymentUrl: stillActive ? buildPaymentUrl(payment.externalId) : null,
    expiresAt: payment.expiresAt.toISOString(),
    paidAt: payment.paidAt?.toISOString() ?? null,
    failedAt: payment.failedAt?.toISOString() ?? null,
    expiredAt: payment.expiredAt?.toISOString() ?? null,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt.toISOString(),
    updatedAt: payment.updatedAt.toISOString(),
  };
}

export function mapPaymentEvent(event: PaymentEventRecord): PaymentEventDTO {
  return {
    id: event.id,
    type: event.type,
    status: asStatus(event.status),
    providerStatus: event.providerStatus,
    signatureValid: event.signatureValid,
    idempotent: event.idempotent,
    message: event.message,
    createdAt: event.createdAt.toISOString(),
  };
}

// ------------------------------------------------------------
// Daftar & detail
// ------------------------------------------------------------

export interface ListPaymentsParams {
  status?: PaymentTransactionStatus;
  method?: PaymentMethod;
  provider?: string;
  search?: string;
  page: number;
  pageSize: number;
  skip: number;
}

export async function listPayments(params: ListPaymentsParams): Promise<{
  items: PaymentTransactionDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  summary: PaymentSummaryDTO;
}> {
  const where: Prisma.PaymentTransactionWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.method ? { method: params.method } : {}),
    ...(params.provider ? { provider: params.provider } : {}),
    ...(params.search
      ? {
          OR: [
            { externalId: { contains: params.search } },
            { orderNumber: { contains: params.search } },
            { customerName: { contains: params.search } },
            {
              order: {
                is: {
                  customer: { is: { name: { contains: params.search } } },
                },
              },
            },
          ],
        }
      : {}),
  };

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [total, payments, grouped, paidThisMonth, needsAttention, anomalies] =
    await Promise.all([
      prisma.paymentTransaction.count({ where }),
      prisma.paymentTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.pageSize,
        include: paymentInclude,
      }),
      prisma.paymentTransaction.groupBy({
        by: ["status"],
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.paymentTransaction.aggregate({
        where: { status: "paid", paidAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.paymentTransaction.count({
        where: {
          OR: [
            { status: "pending", expiresAt: { lte: now } },
            {
              status: "paid",
              order: { is: { status: "pending_payment" } },
            },
          ],
        },
      }),
      prisma.paymentTransaction.count({
        where: {
          status: "paid",
          order: { is: { status: "cancelled" } },
        },
      }),
    ]);

  const byStatus = new Map(
    grouped.map((row) => [
      row.status,
      { count: row._count._all, amount: row._sum.amount ?? 0 },
    ]),
  );

  const summary: PaymentSummaryDTO = {
    total: grouped.reduce((sum, row) => sum + row._count._all, 0),
    pending: byStatus.get("pending")?.count ?? 0,
    paid: byStatus.get("paid")?.count ?? 0,
    failed: byStatus.get("failed")?.count ?? 0,
    expired: byStatus.get("expired")?.count ?? 0,
    pendingAmount: byStatus.get("pending")?.amount ?? 0,
    paidAmount: byStatus.get("paid")?.amount ?? 0,
    paidAmountThisMonth: paidThisMonth._sum.amount ?? 0,
    needsAttention: needsAttention + anomalies,
  };

  return {
    items: payments.map(mapPayment),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
    summary,
  };
}

export async function getPaymentById(
  id: string,
): Promise<PaymentTransactionDetailDTO> {
  const payment = await prisma.paymentTransaction.findUnique({
    where: { id },
    include: {
      ...paymentInclude,
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!payment) throw notFound("Transaksi pembayaran tidak ditemukan.");

  return {
    ...mapPayment(payment),
    order: {
      id: payment.order.id,
      number: payment.order.number,
      status: payment.order.status as OrderStatus,
      totalAmount: payment.order.totalAmount,
      paidAt: payment.order.paidAt?.toISOString() ?? null,
    },
    events: payment.events.map(mapPaymentEvent),
  };
}

export async function getPaymentByExternalId(
  externalId: string,
): Promise<PaymentTransactionDetailDTO> {
  const payment = await prisma.paymentTransaction.findUnique({
    where: { externalId },
    include: {
      ...paymentInclude,
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!payment) throw notFound("Transaksi pembayaran tidak ditemukan.");

  return {
    ...mapPayment(payment),
    order: {
      id: payment.order.id,
      number: payment.order.number,
      status: payment.order.status as OrderStatus,
      totalAmount: payment.order.totalAmount,
      paidAt: payment.order.paidAt?.toISOString() ?? null,
    },
    events: payment.events.map(mapPaymentEvent),
  };
}

// ------------------------------------------------------------
// Simulasi & rekonsiliasi
// ------------------------------------------------------------

export async function simulateSandboxPayment(
  externalId: string,
  action: "pay" | "fail" | "expire",
): Promise<{
  handled: boolean;
  orderStatus: OrderStatus;
  payment: PaymentTransactionDetailDTO;
}> {
  const config = getPaymentConfig();
  if (!config.simulationEnabled) {
    throw conflict("Simulasi pembayaran dinonaktifkan pada environment ini.");
  }

  const payment = await getPaymentByExternalId(externalId);
  if (payment.status !== "pending") {
    throw conflict("Transaksi pembayaran ini sudah final.");
  }
  if (
    action !== "expire" &&
    new Date(payment.expiresAt).getTime() <= Date.now()
  ) {
    throw conflict(
      "Transaksi sudah melewati batas waktu. Jalankan rekonsiliasi untuk mengembalikan stok.",
    );
  }

  const status =
    action === "pay" ? "paid" : action === "fail" ? "failed" : "expired";
  const result = await dispatchSandboxCallback(
    externalId,
    status,
    action === "pay"
      ? "Simulasi pembayaran berhasil."
      : action === "fail"
        ? "Simulasi pembayaran ditolak."
        : "Simulasi batas waktu habis.",
  );

  return {
    handled: result.handled,
    orderStatus: result.orderStatus,
    payment: await getPaymentByExternalId(externalId),
  };
}

export interface ReconcileSummary {
  checked: number;
  handled: number;
  skipped: number;
  expired: number;
  markedPaid: number;
  cancelled: number;
  anomalies: number;
  gatewayEnabled: boolean;
}

/**
 * Rekonsiliasi deterministik:
 * - pending lewat expiry          → expired  (batalkan pesanan, stok kembali)
 * - paid tetapi pesanan belum lunas → paid    (sinkronkan jurnal & status)
 * - failed/expired tetapi pesanan masih pending → expired (stok kembali)
 * - pending tetapi pesanan sudah lunas → paid (sinkronkan transaksi)
 * - pending tetapi pesanan sudah batal → expired
 * - paid untuk pesanan batal → anomaly (refund manual)
 */
export async function reconcilePayments(): Promise<ReconcileSummary> {
  const now = new Date();
  const desired = new Map<
    string,
    { status: "paid" | "expired"; reason: string }
  >();

  const add = (
    rows: Array<{ externalId: string }>,
    status: "paid" | "expired",
    reason: string,
  ) => {
    for (const row of rows) {
      if (!desired.has(row.externalId)) {
        desired.set(row.externalId, { status, reason });
      }
    }
  };

  const [
    expiredPending,
    paidButUnpaid,
    failedButPending,
    pendingButPaidOrder,
    pendingButCancelled,
    paidButCancelled,
  ] = await Promise.all([
    prisma.paymentTransaction.findMany({
      where: { status: "pending", expiresAt: { lte: now } },
      select: { externalId: true },
    }),
    prisma.paymentTransaction.findMany({
      where: {
        status: "paid",
        order: { is: { status: "pending_payment" } },
      },
      select: { externalId: true },
    }),
    prisma.paymentTransaction.findMany({
      where: {
        status: { in: ["failed", "expired"] },
        order: { is: { status: "pending_payment" } },
      },
      select: { externalId: true },
    }),
    prisma.paymentTransaction.findMany({
      where: {
        status: "pending",
        order: { is: { status: { in: ["paid", "processing", "completed"] } } },
      },
      select: { externalId: true },
    }),
    prisma.paymentTransaction.findMany({
      where: {
        status: "pending",
        order: { is: { status: "cancelled" } },
      },
      select: { externalId: true },
    }),
    prisma.paymentTransaction.count({
      where: {
        status: "paid",
        order: { is: { status: "cancelled" } },
      },
    }),
  ]);

  add(paidButUnpaid, "paid", "Rekonsiliasi: transaksi lunas, pesanan disinkronkan.");
  add(failedButPending, "expired", "Rekonsiliasi: transaksi gagal/kedaluwarsa, stok dikembalikan.");
  add(expiredPending, "expired", "Rekonsiliasi: batas waktu habis.");
  add(pendingButPaidOrder, "paid", "Rekonsiliasi: pesanan sudah lunas, transaksi disinkronkan.");
  add(pendingButCancelled, "expired", "Rekonsiliasi: pesanan batal, transaksi ditutup.");

  let handled = 0;
  let skipped = 0;
  let expired = 0;
  let markedPaid = 0;
  let cancelled = 0;

  for (const [externalId, target] of desired) {
    const result = await dispatchSandboxCallback(
      externalId,
      target.status,
      target.reason,
      "reconcile",
    );
    if (result.handled) {
      handled += 1;
      if (target.status === "paid") markedPaid += 1;
      else expired += 1;
      if (result.orderStatus === "cancelled") cancelled += 1;
    } else {
      skipped += 1;
    }
  }

  return {
    checked: desired.size,
    handled,
    skipped,
    expired,
    markedPaid,
    cancelled,
    anomalies: paidButCancelled,
    gatewayEnabled: isPaymentGatewayEnabled(),
  };
}
