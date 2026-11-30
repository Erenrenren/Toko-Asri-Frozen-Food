import "server-only";

import type { PaymentTransaction } from "@prisma/client";

import { ApiError, badRequest, conflict, notFound, unauthorized } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { updateOrderStatus } from "@/lib/services/orders/order.service";
import { sandboxCallbackSchema } from "@/lib/validators/payment";
import type {
  PaymentCallbackPayload,
  PaymentCallbackResult,
  PaymentHook,
  PaymentIntent,
  PaymentIntentInput,
} from "@/lib/services/payments/payment.hook";
import { getPaymentSystemActor } from "@/lib/services/payments/payment.system";
import {
  buildPaymentInstructions,
  buildPaymentUrl,
  generateExternalId,
  getPaymentConfig,
  hashPayload,
  requirePaymentSecret,
  SANDBOX_PROVIDER_ID,
  signSandboxWebhook,
  verifySandboxWebhook,
} from "@/lib/services/payments/payment.utils";
import type {
  PaymentMethod,
  PaymentTransactionStatus,
} from "@/types/domain";

/**
 * Provider pembayaran sandbox.
 *
 * Meniru alur payment gateway sungguhan tanpa dependensi eksternal:
 * - membuat transaksi + instruksi (QRIS/VA/E-Wallet/Transfer),
 * - memverifikasi webhook HMAC-SHA256 (`timestamp.rawBody`),
 * - idempoten terhadap callback berulang,
 * - semua perubahan status pesanan lewat `updateOrderStatus()`.
 *
 * Mengganti ke provider nyata cukup membuat implementasi `PaymentHook` lain
 * lalu mendaftarkannya di `lib/services/payments/index.ts`.
 */

type CallbackEventOrigin = "simulate" | "reconcile" | "expire";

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
  if (value === "paid" || value === "failed" || value === "expired") {
    return value;
  }
  return "pending";
}

function toIntent(payment: PaymentTransaction): PaymentIntent {
  const method = asMethod(payment.method);
  const config = getPaymentConfig();
  return {
    provider: payment.provider,
    externalId: payment.externalId,
    orderNumber: payment.orderNumber,
    amount: payment.amount,
    status: "pending",
    method,
    paymentUrl: buildPaymentUrl(payment.externalId),
    expiresAt: payment.expiresAt.toISOString(),
    createdAt: payment.createdAt.toISOString(),
    instructions: buildPaymentInstructions(
      method,
      payment.externalId,
      payment.amount,
      config,
    ),
  };
}

async function logEvent(
  paymentId: string,
  data: {
    type: string;
    status: PaymentTransactionStatus;
    providerStatus?: string | null;
    signatureValid?: boolean | null;
    idempotent?: boolean;
    message?: string | null;
    payloadHash?: string | null;
  },
): Promise<void> {
  await prisma.paymentEvent.create({
    data: {
      paymentId,
      type: data.type,
      status: data.status,
      providerStatus: data.providerStatus ?? null,
      signatureValid: data.signatureValid ?? null,
      idempotent: data.idempotent ?? false,
      message: data.message ?? null,
      payloadHash: data.payloadHash ?? null,
    },
  });
}

async function markPaymentFinal(
  paymentId: string,
  status: "paid" | "failed" | "expired",
  when: Date,
  reason: string | null,
): Promise<void> {
  await prisma.paymentTransaction.update({
    where: { id: paymentId },
    data: {
      status,
      ...(status === "paid"
        ? { paidAt: when, failureReason: null }
        : status === "failed"
          ? { failedAt: when, failureReason: reason }
          : { expiredAt: when, failureReason: reason }),
    },
  });
}

/** Terapkan status ke pesanan lewat satu-satunya pintu resmi. */
async function applyOrderStatus(
  orderId: string,
  status: "paid" | "cancelled",
  note: string,
): Promise<void> {
  const actor = await getPaymentSystemActor();
  try {
    await updateOrderStatus(
      orderId,
      { status, note },
      actor,
      status === "paid" ? { source: "payment" } : undefined,
    );
  } catch (error) {
    // Balapan callback: transisi sudah dilakukan permintaan lain. Biarkan
    // pemanggil membaca ulang status terkini; bukan kegagalan fatal.
    if (error instanceof ApiError && error.status === 409) return;
    throw error;
  }
}

async function processCallback(
  payload: PaymentCallbackPayload,
): Promise<PaymentCallbackResult> {
  if (payload.provider !== SANDBOX_PROVIDER_ID) {
    throw notFound("Provider pembayaran tidak dikenal.");
  }

  const config = getPaymentConfig();
  const secret = requirePaymentSecret();
  const headers = Object.fromEntries(
    Object.entries(payload.headers).map(([key, value]) => [key.toLowerCase(), value]),
  );

  const verdict = verifySandboxWebhook({
    rawBody: payload.rawBody,
    timestamp: headers["x-sandbox-timestamp"],
    signature: headers["x-sandbox-signature"],
    toleranceSeconds: config.toleranceSeconds,
    secret,
  });
  if (!verdict.ok) {
    // Jangan sentuh database/status sebelum signature terbukti valid.
    throw unauthorized(`Webhook ditolak: ${verdict.reason}`);
  }

  let parsed: ReturnType<typeof sandboxCallbackSchema.parse>;
  try {
    parsed = sandboxCallbackSchema.parse(JSON.parse(payload.rawBody));
  } catch {
    throw badRequest("Payload webhook tidak valid.");
  }

  const payment = await prisma.paymentTransaction.findUnique({
    where: { externalId: parsed.externalId },
    include: { order: true },
  });
  if (!payment) throw notFound("Transaksi pembayaran tidak ditemukan.");

  const payloadHash = hashPayload(payload.rawBody);

  if (parsed.amount !== payment.amount) {
    await logEvent(payment.id, {
      type: "callback",
      status: asStatus(payment.status),
      providerStatus: parsed.status,
      signatureValid: true,
      message: `Nominal callback (${parsed.amount}) tidak cocok dengan transaksi (${payment.amount}).`,
      payloadHash,
    });
    throw badRequest("Nominal pembayaran tidak cocok dengan total pesanan.");
  }

  const currentStatus = asStatus(payment.status);
  const targetStatus = parsed.status;
  const occurredAt = parsed.occurredAt ? new Date(parsed.occurredAt) : new Date();

  if (targetStatus === "pending") {
    await logEvent(payment.id, {
      type: "callback",
      status: currentStatus,
      providerStatus: targetStatus,
      signatureValid: true,
      idempotent: true,
      message: "Callback pending diabaikan (belum ada perubahan status).",
      payloadHash,
    });
    return {
      orderNumber: payment.orderNumber,
      orderStatus: payment.order.status as PaymentCallbackResult["orderStatus"],
      handled: false,
    };
  }

  if (currentStatus === targetStatus) {
    // Normalnya duplikat diabaikan. Pengecualian: transaksi sudah final tetapi
    // pesanan masih tertinggal (mis. crash di tengah rekonsiliasi) — sinkronkan
    // pesanan sekali lagi agar stok/jurnal tidak tertinggal.
    const needsOrderSync = payment.order.status === "pending_payment";
    if (!needsOrderSync) {
      await logEvent(payment.id, {
        type: "callback",
        status: currentStatus,
        providerStatus: targetStatus,
        signatureValid: true,
        idempotent: true,
        message: "Callback duplikat diabaikan; tidak ada efek samping.",
        payloadHash,
      });
      return {
        orderNumber: payment.orderNumber,
        orderStatus: payment.order.status as PaymentCallbackResult["orderStatus"],
        handled: false,
      };
    }
  }

  if (currentStatus === "paid" && targetStatus !== "paid") {
    await logEvent(payment.id, {
      type: "callback",
      status: currentStatus,
      providerStatus: targetStatus,
      signatureValid: true,
      idempotent: true,
      message: "Transaksi sudah lunas; callback penurunan status diabaikan.",
      payloadHash,
    });
    return {
      orderNumber: payment.orderNumber,
      orderStatus: payment.order.status as PaymentCallbackResult["orderStatus"],
      handled: false,
    };
  }

  if (
    (currentStatus === "failed" || currentStatus === "expired") &&
    targetStatus === "paid"
  ) {
    await logEvent(payment.id, {
      type: "anomaly",
      status: currentStatus,
      providerStatus: targetStatus,
      signatureValid: true,
      message:
        "Pembayaran diterima setelah transaksi final (failed/expired). Perlu refund manual; status pesanan tidak diubah.",
      payloadHash,
    });
    return {
      orderNumber: payment.orderNumber,
      orderStatus: payment.order.status as PaymentCallbackResult["orderStatus"],
      handled: false,
    };
  }

  if (targetStatus === "paid") {
    if (payment.order.status === "cancelled") {
      await logEvent(payment.id, {
        type: "anomaly",
        status: currentStatus,
        providerStatus: targetStatus,
        signatureValid: true,
        message:
          "Pembayaran lunas untuk pesanan yang sudah dibatalkan. Perlu refund manual.",
        payloadHash,
      });
      return {
        orderNumber: payment.orderNumber,
        orderStatus: "cancelled",
        handled: false,
      };
    }

    if (payment.order.status === "pending_payment") {
      await applyOrderStatus(
        payment.orderId,
        "paid",
        `Pembayaran ${asMethod(payment.method)} diterima (${payment.externalId}).`,
      );
    }

    await markPaymentFinal(payment.id, "paid", occurredAt, null);
    await logEvent(payment.id, {
      type: "callback",
      status: "paid",
      providerStatus: targetStatus,
      signatureValid: true,
      message: "Pembayaran lunas; pesanan, stok, dan jurnal ERP disinkronkan.",
      payloadHash,
    });

    const fresh = await prisma.order.findUnique({
      where: { id: payment.orderId },
      select: { status: true },
    });
    return {
      orderNumber: payment.orderNumber,
      orderStatus: (fresh?.status ?? "paid") as PaymentCallbackResult["orderStatus"],
      handled: true,
    };
  }

  // failed / expired
  if (payment.order.status === "pending_payment") {
    await applyOrderStatus(
      payment.orderId,
      "cancelled",
      targetStatus === "expired"
        ? `Pembayaran kedaluwarsa (${payment.externalId}). Stok dikembalikan otomatis.`
        : `Pembayaran gagal (${parsed.reason ?? "ditolak provider"}). Stok dikembalikan otomatis.`,
    );
  }

  await markPaymentFinal(
    payment.id,
    targetStatus,
    occurredAt,
    parsed.reason ?? (targetStatus === "expired" ? "Melewati batas waktu." : "Pembayaran gagal."),
  );
  await logEvent(payment.id, {
    type: "callback",
    status: targetStatus,
    providerStatus: targetStatus,
    signatureValid: true,
    message:
      targetStatus === "expired"
        ? "Pembayaran kedaluwarsa; stok pesanan dikembalikan."
        : "Pembayaran gagal; stok pesanan dikembalikan.",
    payloadHash,
  });

  const fresh = await prisma.order.findUnique({
    where: { id: payment.orderId },
    select: { status: true },
  });
  return {
    orderNumber: payment.orderNumber,
    orderStatus: (fresh?.status ?? "cancelled") as PaymentCallbackResult["orderStatus"],
    handled: true,
  };
}

export const sandboxPaymentHook: PaymentHook = {
  async createPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntent> {
    const method = input.method ?? "qris";
    requirePaymentSecret();
    const config = getPaymentConfig();
    const now = new Date();

    const existing = await prisma.paymentTransaction.findFirst({
      where: { orderId: input.orderId, status: "pending" },
      orderBy: { createdAt: "desc" },
    });

    if (existing) {
      if (existing.expiresAt.getTime() <= now.getTime()) {
        await dispatchSandboxCallback(
          existing.externalId,
          "expired",
          "Melewati batas waktu.",
          "expire",
        );
        throw conflict(
          "Transaksi pembayaran sebelumnya sudah kedaluwarsa. Pesanan dibatalkan dan stok dikembalikan; silakan buat pesanan baru.",
        );
      }

      if (asMethod(existing.method) === method) {
        return toIntent(existing);
      }

      // Metode berganti: transaksi lama tidak boleh menahan pesanan.
      await prisma.paymentTransaction.update({
        where: { id: existing.id },
        data: {
          status: "failed",
          failedAt: now,
          failureReason: "Digantikan oleh transaksi pembayaran baru.",
        },
      });
      await logEvent(existing.id, {
        type: "reconcile",
        status: "failed",
        message: "Transaksi digantikan oleh metode pembayaran baru.",
      });
    }

    const expiresAt = input.expiresAt
      ? new Date(input.expiresAt)
      : new Date(now.getTime() + config.expiryMinutes * 60_000);

    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
      throw badRequest("Batas waktu pembayaran tidak valid.");
    }

    const externalId = generateExternalId();
    const instructions = buildPaymentInstructions(
      method,
      externalId,
      input.amount,
      config,
    );

    const payment = await prisma.paymentTransaction.create({
      data: {
        externalId,
        orderId: input.orderId,
        orderNumber: input.orderNumber,
        provider: SANDBOX_PROVIDER_ID,
        method,
        status: "pending",
        amount: input.amount,
        description: input.description,
        customerName: input.customer.name,
        customerEmail: input.customer.email,
        vaNumber: instructions.vaNumber ?? null,
        bankCode: instructions.bankCode ?? null,
        qrPayload: instructions.qrPayload ?? null,
        walletCode: instructions.walletCode ?? null,
        paymentUrl: buildPaymentUrl(externalId),
        expiresAt,
        metadata: JSON.stringify({ instructions }),
      },
    });

    await logEvent(payment.id, {
      type: "created",
      status: "pending",
      providerStatus: "pending",
      message: `Transaksi ${method} dibuat; berlaku sampai ${expiresAt.toISOString()}.`,
    });

    return toIntent(payment);
  },

  handlePaymentCallback: processCallback,
};

/**
 * Kirim callback internal bertanda tangan (dipakai simulasi, expiry, dan
 * rekonsiliasi). Menempuh jalur verifikasi & rekonsiliasi yang sama dengan
 * webhook eksternal sehingga QA menguji perilaku produksi.
 */
export async function dispatchSandboxCallback(
  externalId: string,
  status: "paid" | "failed" | "expired",
  reason?: string,
  origin: CallbackEventOrigin = "simulate",
): Promise<PaymentCallbackResult> {
  const payment = await prisma.paymentTransaction.findUnique({
    where: { externalId },
    select: { amount: true },
  });
  if (!payment) throw notFound("Transaksi pembayaran tidak ditemukan.");

  const rawBody = JSON.stringify({
    externalId,
    status,
    amount: payment.amount,
    occurredAt: new Date().toISOString(),
    ...(reason ? { reason } : {}),
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = signSandboxWebhook(rawBody, timestamp);

  const result = await processCallback({
    provider: SANDBOX_PROVIDER_ID,
    rawBody,
    headers: {
      "x-sandbox-signature": signature,
      "x-sandbox-timestamp": timestamp,
    },
  });

  await logEvent(
    (
      await prisma.paymentTransaction.findUniqueOrThrow({
        where: { externalId },
        select: { id: true },
      })
    ).id,
    {
      type: origin,
      status,
      providerStatus: status,
      signatureValid: true,
      idempotent: !result.handled,
      message:
        origin === "simulate"
          ? "Dipicu dari halaman pembayaran sandbox."
          : origin === "expire"
            ? "Kedaluwarsa diproses otomatis."
            : "Dipicu oleh rekonsiliasi.",
    },
  );

  return result;
}
