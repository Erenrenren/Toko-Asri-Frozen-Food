import "server-only";

import { prisma } from "@/lib/db/prisma";
import type { Role } from "@/types/domain";

/**
 * Akun sistem untuk aksi otomatis pembayaran (webhook, rekonsiliasi, expiry).
 *
 * Harus berupa User nyata karena `OrderStatusHistory.changedById`,
 * `FinancialTransaction.createdById`, dan `StockMovement.createdById` memakai
 * relasi foreign key. Akun sengaja `isActive = false` agar tidak bisa login.
 */

export const SYSTEM_PAYMENT_EMAIL = "system-payment@tokosasri.id";

let cachedActor: { id: string; role: Role } | null = null;

export async function getPaymentSystemActor(): Promise<{
  id: string;
  role: Role;
}> {
  if (cachedActor) return cachedActor;

  const user = await prisma.user.upsert({
    where: { email: SYSTEM_PAYMENT_EMAIL },
    update: {},
    create: {
      name: "Sistem Pembayaran",
      email: SYSTEM_PAYMENT_EMAIL,
      phone: null,
      // Hash tidak dapat dipakai login; akun juga dinonaktifkan.
      passwordHash: "system-payment-account-no-login",
      role: "admin",
      isActive: false,
    },
    select: { id: true, role: true },
  });

  cachedActor = { id: user.id, role: user.role as Role };
  return cachedActor;
}
