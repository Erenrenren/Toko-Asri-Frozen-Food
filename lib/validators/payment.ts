import { z } from "zod";

import { PAYMENT_METHODS, PAYMENT_TRANSACTION_STATUSES } from "@/types/domain";

/**
 * Validasi input modul pembayaran (Tahap 4).
 *
 * Nominal selalu integer Rupiah. Semua schema dipakai di route handler sehingga
 * payload yang tidak valid ditolak sebelum menyentuh database/status pesanan.
 */

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

export const paymentStartSchema = z.object({
  method: z.preprocess(emptyToUndefined, paymentMethodSchema.optional()),
});

export const sandboxCallbackSchema = z.object({
  externalId: z.string().trim().min(3).max(120),
  status: z.enum(PAYMENT_TRANSACTION_STATUSES),
  amount: z
    .number({ invalid_type_error: "Nominal harus berupa angka." })
    .int("Nominal harus bilangan bulat.")
    .min(0, "Nominal tidak boleh negatif.")
    .max(1_000_000_000_000, "Nominal terlalu besar."),
  occurredAt: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => value == null || !Number.isNaN(new Date(value).getTime()),
      "Waktu transaksi tidak valid.",
    ),
  reason: z.string().trim().max(500).optional(),
});

export type SandboxCallbackInput = z.infer<typeof sandboxCallbackSchema>;

export const sandboxSimulateSchema = z.object({
  action: z.enum(["pay", "fail", "expire"]),
  token: z.string().trim().optional(),
});

export const paymentQuerySchema = z.object({
  status: z.enum(PAYMENT_TRANSACTION_STATUSES).optional(),
  method: paymentMethodSchema.optional(),
  provider: z.string().trim().min(1).max(40).optional(),
  search: z.string().trim().max(120).optional(),
});

export type PaymentQueryInput = z.infer<typeof paymentQuerySchema>;
export type PaymentStartInput = z.infer<typeof paymentStartSchema>;
