// Aturan loyalitas. Sumber tunggal ada di SQL (poin_dari, tier_dari di migration 20261217000100);
// berkas ini mencerminkannya untuk tampilan dan diuji dengan angka yang sama.
//
// Poin HANYA terkumpul dari transaksi dan HANYA dipakai untuk menentukan tier.
// Belum ada penukaran/redeem poin menjadi diskon, jadi total belanja tidak pernah dikurangi poin.
export type Tier = 'reguler' | 'silver' | 'gold'
export type Aktivitas = 'baru' | 'aktif' | 'berisiko' | 'tidak_aktif'

export const RUPIAH_PER_POIN = 10_000
export const POIN_SILVER = 50
export const POIN_GOLD = 200

export function poinDari(total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0
  return Math.floor(total / RUPIAH_PER_POIN)
}

export function tierDari(poin: number): Tier {
  const p = Number.isFinite(poin) && poin > 0 ? Math.floor(poin) : 0
  if (p >= POIN_GOLD) return 'gold'
  if (p >= POIN_SILVER) return 'silver'
  return 'reguler'
}

// Kemajuan menuju tier berikutnya; persen dalam rentang tier saat ini (0-100).
// `kurang` selalu dalam satuan poin, bukan rupiah.
export function kemajuanTier(poin: number): { tier: Tier; berikutnya: Tier | null; kurang: number; persen: number } {
  const p = Number.isFinite(poin) && poin > 0 ? Math.floor(poin) : 0
  const tier = tierDari(p)
  if (tier === 'gold') return { tier, berikutnya: null, kurang: 0, persen: 100 }
  const [awal, akhir, berikutnya] = tier === 'reguler' ? [0, POIN_SILVER, 'silver' as Tier] : [POIN_SILVER, POIN_GOLD, 'gold' as Tier]
  return { tier, berikutnya, kurang: akhir - p, persen: Math.floor(((p - awal) / (akhir - awal)) * 100) }
}

export function labelTier(t: Tier): string {
  return { reguler: 'Reguler', silver: 'Silver', gold: 'Gold' }[t]
}

export function labelAktivitas(a: Aktivitas): string {
  return { baru: 'Baru', aktif: 'Aktif', berisiko: 'Berisiko', tidak_aktif: 'Tidak aktif' }[a]
}

export function linkWhatsapp(telepon: string | null, pesan?: string): string | null {
  const digit = (telepon ?? '').replace(/\D/g, '')
  if (!digit) return null
  return `https://wa.me/${digit}${pesan ? `?text=${encodeURIComponent(pesan)}` : ''}`
}
