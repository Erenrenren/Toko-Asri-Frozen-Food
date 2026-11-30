import { ApiError } from "@/lib/api/errors";
import type {
  OrderStatus,
  PaymentInstructionDTO,
  PaymentMethod,
} from "@/types/domain";

/**
 * Hook pembayaran — PLACEHOLDER untuk Tahap 4 (Orang 4).
 *
 * Tahap 3 hanya menyediakan kontrak (interface) dan titik sambung. Belum ada
 * integrasi payment gateway di sini. Orang 4 mengimplementasikan `PaymentHook`
 * untuk provider yang dipilih lalu mendaftarkannya sekali saat aplikasi mulai:
 *
 *   registerPaymentHook(midtransHook);
 *
 * Kode pemanggil (route checkout, webhook) cukup memakai `createPaymentIntent`
 * dan `handlePaymentCallback` di file ini tanpa tahu provider-nya.
 *
 * ## Alur yang diharapkan
 *
 * 1. Setelah `checkoutOrder` (status `pending_payment`), pemanggil memanggil
 *    `createPaymentIntent` dengan nomor & total pesanan lalu mengarahkan pelanggan
 *    ke `paymentUrl`.
 * 2. Provider memanggil webhook. Route webhook meneruskan body mentah + header ke
 *    `handlePaymentCallback`.
 * 3. Implementasi WAJIB (urut):
 *    a. Verifikasi tanda tangan/secret provider SEBELUM mempercayai isi payload.
 *       Hook bawaan di bawah sengaja menolak semua callback agar webhook tak
 *       terautentikasi tidak bisa menandai pesanan lunas.
 *    b. Cari pesanan lewat `orderNumber`, cocokkan `amount` dengan `totalAmount`.
 *    c. Idempoten: provider mengirim ulang callback; bila status sudah sesuai,
 *       kembalikan `handled: false` tanpa efek samping.
 *    d. `paid`     → `updateOrderStatus(order.id, { status: "paid" }, systemActor)`
 *                    (jurnal ERP dibuat otomatis; JANGAN membuat jurnal sendiri).
 *       `failed`/`expired` → bila masih `pending_payment`:
 *                    `updateOrderStatus(order.id, { status: "cancelled", note }, systemActor)`
 *                    agar stok yang dikunci kembali (lihat docs/STAGE-3-ORDER-FLOW.md).
 * 4. `systemActor` harus berupa `User` nyata (ID dipakai di riwayat status, jurnal,
 *    dan mutasi stok). Tentukan di Tahap 4, mis. akun admin/sistem khusus.
 *
 * Nominal: integer Rupiah. Tanggal: ISO 8601 (kontrak API).
 */

export type PaymentProviderId = string;

export const PAYMENT_CALLBACK_STATUSES = ["paid", "failed", "expired"] as const;
export type PaymentCallbackStatus = (typeof PAYMENT_CALLBACK_STATUSES)[number];

export interface PaymentIntentInput {
  orderId: string;
  orderNumber: string;
  /** Total yang harus dibayar (Rupiah, integer) = Order.totalAmount. */
  amount: number;
  description: string;
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  /** Batas waktu bayar (ISO 8601). Kosong = ikut default provider. */
  expiresAt?: string | null;
  /** URL tujuan setelah pelanggan selesai di halaman pembayaran. */
  returnUrl?: string | null;
  /** Metode pembayaran pilihan pelanggan (Tahap 4). Default: qris. */
  method?: PaymentMethod;
}

export interface PaymentIntent {
  provider: PaymentProviderId;
  /** ID transaksi/invoice di sisi provider. */
  externalId: string;
  orderNumber: string;
  amount: number;
  status: "pending";
  /** Halaman pembayaran untuk pelanggan; null untuk metode tanpa redirect. */
  paymentUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  /** Tahap 4: metode & instruksi pembayaran yang aman ditampilkan. */
  method: PaymentMethod;
  instructions: PaymentInstructionDTO;
}

export interface PaymentCallbackPayload {
  provider: PaymentProviderId;
  /** Body mentah (string) agar tanda tangan dapat diverifikasi apa adanya. */
  rawBody: string;
  /** Header request dengan nama huruf kecil. */
  headers: Record<string, string>;
}

export interface PaymentCallbackResult {
  orderNumber: string;
  orderStatus: OrderStatus;
  /** false bila callback duplikat/diabaikan dan tidak mengubah apa pun. */
  handled: boolean;
}

export interface PaymentHook {
  createPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntent>;
  handlePaymentCallback(payload: PaymentCallbackPayload): Promise<PaymentCallbackResult>;
}

function notConfigured(): ApiError {
  return new ApiError(
    500,
    "INTERNAL_ERROR",
    "Pembayaran online belum dikonfigurasi. Integrasi tersedia di Tahap 4.",
  );
}

/** Bawaan Tahap 3: gagal tertutup, tidak pernah mengubah status pesanan. */
const unconfiguredHook: PaymentHook = {
  async createPaymentIntent() {
    throw notConfigured();
  },
  async handlePaymentCallback() {
    throw notConfigured();
  },
};

let activeHook: PaymentHook = unconfiguredHook;

/** Didaftarkan Tahap 4 untuk menyambungkan provider pembayaran. */
export function registerPaymentHook(hook: PaymentHook): void {
  activeHook = hook;
}

export function isPaymentHookConfigured(): boolean {
  return activeHook !== unconfiguredHook;
}

export function createPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntent> {
  return activeHook.createPaymentIntent(input);
}

export function handlePaymentCallback(
  payload: PaymentCallbackPayload,
): Promise<PaymentCallbackResult> {
  return activeHook.handlePaymentCallback(payload);
}
