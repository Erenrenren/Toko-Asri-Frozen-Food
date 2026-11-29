import { CUSTOMER_SEGMENT_RULES } from "@/lib/constants";
import type { CustomerSegment, CustomerStatsDTO } from "@/types/domain";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from: string, now: Date): number {
  return Math.floor((now.getTime() - new Date(from).getTime()) / DAY_MS);
}

/**
 * Tentukan segmen pelanggan dari frekuensi & nilai belanja.
 *
 * Hanya pesanan sah (paid/processing/completed) yang dihitung (lihat
 * getCustomerStatsMap). Urutan aturan menentukan prioritas:
 *
 * 1. Belum pernah belanja: `baru` bila akun dibuat dalam 30 hari, selain itu `dormant`.
 * 2. Pesanan sah terakhir lebih dari 60 hari lalu → `dormant`.
 * 3. Total belanja ≥ Rp2.000.000 dan ≥ 3 pesanan → `vip`.
 * 4. ≥ 2 pesanan → `repeat_buyer`.
 * 5. Tepat 1 pesanan, pertama dalam 30 hari → `baru`.
 * 6. Selain itu (1 pesanan, 31–60 hari lalu) → `aktif`.
 */
export function computeCustomerSegment(
  stats: CustomerStatsDTO,
  accountCreatedAt: Date | string,
  now: Date = new Date(),
): CustomerSegment {
  const rules = CUSTOMER_SEGMENT_RULES;

  if (stats.totalOrders === 0 || !stats.lastOrderAt || !stats.firstOrderAt) {
    const accountAge = daysBetween(new Date(accountCreatedAt).toISOString(), now);
    return accountAge <= rules.newWithinDays ? "baru" : "dormant";
  }

  if (daysBetween(stats.lastOrderAt, now) > rules.dormantAfterDays) return "dormant";

  if (stats.totalSpent >= rules.vipMinSpent && stats.totalOrders >= rules.vipMinOrders) {
    return "vip";
  }

  if (stats.totalOrders >= rules.repeatMinOrders) return "repeat_buyer";

  if (daysBetween(stats.firstOrderAt, now) <= rules.newWithinDays) return "baru";

  return "aktif";
}
