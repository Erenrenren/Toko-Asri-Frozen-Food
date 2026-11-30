import "server-only";

import { registerPaymentHook } from "@/lib/services/payments/payment.hook";
import { sandboxPaymentHook } from "@/lib/services/payments/providers/sandbox.provider";

/**
 * Titik registrasi provider pembayaran.
 *
 * Modul ini diimpor oleh route handler & service pembayaran sehingga provider
 * aktif terdaftar sekali per proses server. Untuk mengganti provider, buat
 * implementasi `PaymentHook` baru dan daftarkan di sini.
 */

let registered = false;

export function ensurePaymentProvidersRegistered(): void {
  if (registered) return;
  registerPaymentHook(sandboxPaymentHook);
  registered = true;
}

ensurePaymentProvidersRegistered();

export * from "@/lib/services/payments/payment.hook";
export * from "@/lib/services/payments/payment.service";
export * from "@/lib/services/payments/payment.utils";
