import "server-only";

import { conflict } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { getOrderById } from "@/lib/services/orders/order.service";
import {
  buildPaymentUrl,
  createPaymentIntent,
  getPaymentConfig,
  isPaymentGatewayEnabled,
  type PaymentIntent,
} from "@/lib/services/payments";
import {
  PAYMENT_METHODS,
  type OrderPaymentStatusDTO,
  type OrderStatus,
  type PaymentMethod,
  type PaymentState,
  type PaymentTransactionStatus,
} from "@/types/domain";

/** Pemetaan status pesanan → status pembayaran (dipakai portal & dashboard). */
export function toPaymentState(status: OrderStatus): PaymentState {
  if (status === "pending_payment") return "unpaid";
  if (status === "cancelled") return "cancelled";
  return "paid"; // paid, processing, completed
}

function asMethod(value: string | undefined): PaymentMethod | null {
  if (
    value === "qris" ||
    value === "virtual_account" ||
    value === "ewallet" ||
    value === "bank_transfer"
  ) {
    return value;
  }
  return null;
}

function asStatus(value: string | undefined): PaymentTransactionStatus | null {
  if (
    value === "pending" ||
    value === "paid" ||
    value === "failed" ||
    value === "expired"
  ) {
    return value;
  }
  return null;
}

/**
 * Status pembayaran satu pesanan. `scope.customerId` membatasi customer ke
 * pesanannya sendiri (pesanan lain → 404).
 *
 * `paymentUrl` hanya diberikan untuk transaksi pending yang belum kedaluwarsa
 * dan gateway aktif, sehingga tautan mati tidak pernah ditampilkan.
 */
export async function getOrderPaymentStatus(
  orderId: string,
  scope?: { customerId: string },
): Promise<OrderPaymentStatusDTO> {
  const order = await getOrderById(orderId, scope);
  const latest = await prisma.paymentTransaction.findFirst({
    where: { orderId: order.id },
    orderBy: { createdAt: "desc" },
  });

  const gatewayConfigured = isPaymentGatewayEnabled();
  const isActive =
    latest?.status === "pending" &&
    latest.expiresAt.getTime() > Date.now() &&
    gatewayConfigured;

  return {
    orderId: order.id,
    orderNumber: order.number,
    orderStatus: order.status,
    paymentState: toPaymentState(order.status),
    amount: order.totalAmount,
    paidAt: order.paidAt,
    gatewayConfigured,
    paymentUrl: isActive ? buildPaymentUrl(latest.externalId) : null,
    provider: latest?.provider ?? null,
    method: asMethod(latest?.method),
    transactionStatus: asStatus(latest?.status),
    externalId: latest?.externalId ?? null,
    expiresAt: latest?.expiresAt.toISOString() ?? null,
    availableMethods: PAYMENT_METHODS,
  };
}

export interface StartOrderPaymentOptions {
  method?: PaymentMethod;
  returnUrl?: string | null;
}

/**
 * Mulai pembayaran online untuk pesanan yang belum dibayar.
 *
 * - Transaksi pending dengan metode sama dan belum kedaluwarsa dikembalikan
 *   ulang (idempoten) sehingga klik ganda tidak membuat transaksi baru.
 * - Transaksi pending yang sudah kedaluwarsa akan ditutup dan pesanan
 *   dibatalkan (stok kembali); pelanggan harus checkout ulang.
 */
export async function startOrderPayment(
  orderId: string,
  scope?: { customerId: string },
  options?: StartOrderPaymentOptions,
): Promise<PaymentIntent> {
  const order = await getOrderById(orderId, scope);
  if (order.status !== "pending_payment") {
    throw conflict("Pesanan ini tidak sedang menunggu pembayaran.");
  }

  const config = getPaymentConfig();

  return createPaymentIntent({
    orderId: order.id,
    orderNumber: order.number,
    amount: order.totalAmount,
    description: `Pembayaran pesanan ${order.number} - Toko Asri Frozen Food`,
    customer: {
      id: order.customer.id,
      name: order.customer.name,
      email: order.customer.email,
      phone: order.customer.phone,
    },
    method: options?.method ?? "qris",
    returnUrl:
      options?.returnUrl ??
      `${config.appUrl}/portal/orders/${order.id}`,
  });
}
