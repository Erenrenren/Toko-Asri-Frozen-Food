import "server-only";

import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { ApiError } from "@/lib/api/errors";
import type { PaymentInstructionDTO, PaymentMethod } from "@/types/domain";

/**
 * Utilitas pembayaran (server-only).
 *
 * Semua rahasia (PAYMENT_WEBHOOK_SECRET) hanya dibaca di server. Tidak ada
 * secret yang dikirim ke client; token halaman pembayaran adalah HMAC turunan
 * per-transaksi sehingga membocorkan satu URL tidak membocorkan secret.
 */

export const SANDBOX_PROVIDER_ID = "sandbox";

export interface PaymentConfig {
  provider: string;
  secret: string;
  expiryMinutes: number;
  toleranceSeconds: number;
  simulationEnabled: boolean;
  appUrl: string;
  vaBank: string;
  bankName: string;
  bankAccount: string;
  bankAccountName: string;
  ewalletCode: string;
  ewalletPhone: string;
}

function clampInt(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.floor(parsed), min), max);
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

export function getPaymentConfig(): PaymentConfig {
  const provider = (process.env.PAYMENT_PROVIDER ?? SANDBOX_PROVIDER_ID)
    .trim()
    .toLowerCase();

  return {
    provider,
    secret: (process.env.PAYMENT_WEBHOOK_SECRET ?? "").trim(),
    expiryMinutes: clampInt(process.env.PAYMENT_EXPIRY_MINUTES, 60, 5, 1440),
    toleranceSeconds: clampInt(
      process.env.PAYMENT_WEBHOOK_TOLERANCE_SECONDS,
      300,
      30,
      3600,
    ),
    simulationEnabled:
      (process.env.PAYMENT_SIMULATION_ENABLED ?? "true").trim().toLowerCase() ===
      "true",
    appUrl: trimTrailingSlash(
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    ),
    vaBank: (process.env.PAYMENT_VA_BANK ?? "BCA").trim().toUpperCase(),
    bankName: (process.env.PAYMENT_BANK_NAME ?? "Bank Central Asia").trim(),
    bankAccount: (process.env.PAYMENT_BANK_ACCOUNT ?? "1234567890").trim(),
    bankAccountName: (
      process.env.PAYMENT_BANK_ACCOUNT_NAME ?? "Toko Asri Frozen Food"
    ).trim(),
    ewalletCode: (process.env.PAYMENT_EWALLET_CODE ?? "OVO").trim().toUpperCase(),
    ewalletPhone: (process.env.PAYMENT_EWALLET_PHONE ?? "081234567890").trim(),
  };
}

/** Gateway aktif bila provider bukan "none" dan secret webhook tersedia. */
export function isPaymentGatewayEnabled(): boolean {
  const config = getPaymentConfig();
  return (
    config.provider === SANDBOX_PROVIDER_ID && config.secret.length >= 16
  );
}

export function requirePaymentSecret(): string {
  const secret = getPaymentConfig().secret;
  if (secret.length < 16) {
    throw new ApiError(
      500,
      "INTERNAL_ERROR",
      "PAYMENT_WEBHOOK_SECRET belum diatur (minimal 16 karakter). Pembayaran online dinonaktifkan.",
    );
  }
  return secret;
}

/** ID transaksi sandbox yang unik dan mudah dikenali di UI. */
export function generateExternalId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = randomBytes(4).toString("hex").toUpperCase();
  return `SBX-${stamp}-${random}`;
}

// ------------------------------------------------------------
// Token akses halaman pembayaran (bukan secret webhook)
// ------------------------------------------------------------

export function signPaymentAccessToken(externalId: string): string {
  const secret = requirePaymentSecret();
  return createHmac("sha256", `pay-access:${secret}`)
    .update(externalId)
    .digest("hex");
}

export function verifyPaymentAccessToken(
  externalId: string,
  token: string | undefined | null,
): boolean {
  if (!token) return false;
  try {
    const expected = signPaymentAccessToken(externalId);
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(token, "utf8");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function buildPaymentUrl(externalId: string): string {
  const config = getPaymentConfig();
  const token = signPaymentAccessToken(externalId);
  return `${config.appUrl}/pay/${encodeURIComponent(externalId)}?token=${token}`;
}

// ------------------------------------------------------------
// Tanda tangan webhook
// ------------------------------------------------------------

export function signSandboxWebhook(
  rawBody: string,
  timestamp: string,
  secret = requirePaymentSecret(),
): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
}

export type WebhookVerdict =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Verifikasi tanda tangan + jendela replay.
 * Dipanggil SEBELUM payload dipercaya; kegagalan tidak boleh mengubah data.
 */
export function verifySandboxWebhook(input: {
  rawBody: string;
  timestamp: string | undefined;
  signature: string | undefined;
  toleranceSeconds: number;
  secret: string;
}): WebhookVerdict {
  const { rawBody, timestamp, signature, toleranceSeconds, secret } = input;
  if (!timestamp || !signature) {
    return { ok: false, reason: "Header signature/timestamp tidak lengkap." };
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) {
    return { ok: false, reason: "Timestamp tidak valid." };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
    return { ok: false, reason: "Timestamp di luar jendela replay." };
  }

  const expected = signSandboxWebhook(rawBody, timestamp, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "Signature tidak cocok." };
  }
  return { ok: true };
}

export function hashPayload(rawBody: string): string {
  return createHash("sha256").update(rawBody).digest("hex");
}

// ------------------------------------------------------------
// Instruksi pembayaran (non-rahasia, aman ditampilkan)
// ------------------------------------------------------------

function deriveDigits(input: string, length: number): string {
  const digest = createHash("sha256").update(input).digest("hex");
  let digits = "";
  for (const char of digest) {
    if (digits.length >= length) break;
    digits += (Number.parseInt(char, 16) % 10).toString();
  }
  return digits.padEnd(length, "0");
}

export function buildPaymentInstructions(
  method: PaymentMethod,
  externalId: string,
  amount: number,
  config: PaymentConfig = getPaymentConfig(),
): PaymentInstructionDTO {
  if (method === "qris") {
    return {
      method,
      title: "QRIS — pindai kode",
      steps: [
        "Buka aplikasi bank atau e-wallet yang mendukung QRIS.",
        "Pilih menu bayar/scan QR lalu pindai kode pada halaman ini.",
        `Pastikan nominal ${amount.toLocaleString("id-ID")} Rupiah dan nama toko benar.`,
        "Setelah berhasil, status pesanan diperbarui otomatis.",
      ],
      qrPayload: `SANDBOX-QRIS|${externalId}|${amount}|IDR`,
    };
  }

  if (method === "virtual_account") {
    const vaNumber = `8808${deriveDigits(externalId, 10)}`;
    return {
      method,
      title: `Virtual Account ${config.vaBank}`,
      steps: [
        "Buka mobile banking / ATM / internet banking.",
        "Pilih menu Virtual Account dan masukkan nomor di bawah.",
        "Periksa nominal dan nama penerima sebelum konfirmasi.",
        "Simpan bukti bayar; status diperbarui otomatis setelah callback.",
      ],
      vaNumber,
      bankCode: config.vaBank,
      bankName: config.bankName,
      accountName: config.bankAccountName,
    };
  }

  if (method === "ewallet") {
    return {
      method,
      title: `E-Wallet ${config.ewalletCode}`,
      steps: [
        `Buka aplikasi ${config.ewalletCode} pada ponsel Anda.`,
        "Pilih bayar/transfer ke nomor tujuan di bawah.",
        "Masukkan nominal sesuai total pesanan.",
        "Status pesanan diperbarui otomatis setelah pembayaran diterima.",
      ],
      walletCode: config.ewalletCode,
      walletPhone: config.ewalletPhone,
      accountName: config.bankAccountName,
    };
  }

  return {
    method,
    title: `Transfer Bank ${config.bankName}`,
    steps: [
      "Transfer ke rekening toko di bawah ini.",
      "Gunakan berita transfer: nomor pesanan atau ID transaksi.",
      "Simpan bukti transfer.",
      "Sistem mencocokkan pembayaran secara otomatis (mode sandbox).",
    ],
    vaNumber: config.bankAccount,
    bankCode: config.vaBank,
    bankName: config.bankName,
    accountName: config.bankAccountName,
  };
}
