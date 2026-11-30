import { conflict } from "@/lib/api/errors";
import { getOrderById } from "@/lib/services/orders/order.service";
import {
  createPaymentIntent,
  isPaymentHookConfigured,
  type PaymentIntent,
} from "@/lib/services/payments/payment.hook";
import type { OrderPaymentStatusDTO, OrderStatus, PaymentState } from "@/types/domain";

/** Pemetaan status pesanan → status pembayaran (dipakai portal & Tahap 4). */
export function toPaymentState(status: OrderStatus): PaymentState {
  if (status === "pending_payment") return "unpaid";
  if (status === "cancelled") return "cancelled";
  return "paid"; // paid, processing, completed
}

/**
 * Status pembayaran satu pesanan. `scope.customerId` membatasi customer ke
 * pesanannya sendiri (pesanan lain → 404).
 */
export async function getOrderPaymentStatus(
  orderId: string,
  scope?: { customerId: string },
): Promise<OrderPaymentStatusDTO> {
  const order = await getOrderById(orderId, scope);
  return {
    orderId: order.id,
    orderNumber: order.number,
    orderStatus: order.status,
    paymentState: toPaymentState(order.status),
    amount: order.totalAmount,
    paidAt: order.paidAt,
    gatewayConfigured: isPaymentHookConfigured(),
    paymentUrl: null,
  };
}

/**
 * Mulai pembayaran online untuk pesanan yang belum dibayar.
 * Di Tahap 3 hook belum terdaftar sehingga `createPaymentIntent` menolak dengan
 * pesan "belum dikonfigurasi". Tahap 4 cukup mendaftarkan hook; route tidak berubah.
 */
export async function startOrderPayment(
  orderId: string,
  scope?: { customerId: string },
): Promise<PaymentIntent> {
  const order = await getOrderById(orderId, scope);
  if (order.status !== "pending_payment") {
    throw conflict("Pesanan ini tidak sedang menunggu pembayaran.");
  }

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
  });
}
