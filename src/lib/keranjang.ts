// Keranjang pembeli disimpan di localStorage agar tidak hilang saat pindah halaman
// (katalog → detail produk → checkout) atau saat halaman dimuat ulang.
export const KUNCI_KERANJANG = 'asri.keranjang.v1'
export type Keranjang = Record<string, number>

// Membersihkan isi yang dibaca dari penyimpanan: hanya qty bilangan bulat positif, maks 999 per produk.
export function bersihkanKeranjang(mentah: unknown): Keranjang {
  if (!mentah || typeof mentah !== 'object' || Array.isArray(mentah)) return {}
  const out: Keranjang = {}
  for (const [id, qty] of Object.entries(mentah as Record<string, unknown>)) {
    if (typeof qty !== 'number' || !Number.isFinite(qty)) continue
    const n = Math.min(999, Math.floor(qty))
    if (id && n > 0) out[id] = n
  }
  return out
}

export function urai(teks: string | null): Keranjang {
  if (!teks) return {}
  try {
    return bersihkanKeranjang(JSON.parse(teks))
  } catch {
    return {}
  }
}

// Menyesuaikan keranjang dengan stok terbaru: produk yang hilang dibuang, qty dipotong ke stok.
export function sesuaikanStok(keranjang: Keranjang, stok: Record<string, number>): Keranjang {
  const out: Keranjang = {}
  for (const [id, qty] of Object.entries(keranjang)) {
    const tersedia = stok[id] ?? 0
    const n = Math.min(qty, tersedia)
    if (n > 0) out[id] = n
  }
  return out
}

export function ubahJumlah(keranjang: Keranjang, id: string, delta: number, stok: number): Keranjang {
  const baru = Math.max(0, Math.min(stok, (keranjang[id] ?? 0) + delta))
  const next = { ...keranjang }
  if (baru === 0) delete next[id]
  else next[id] = baru
  return next
}

export function bacaKeranjang(): Keranjang {
  try {
    return urai(window.localStorage.getItem(KUNCI_KERANJANG))
  } catch {
    return {}
  }
}

export function simpanKeranjang(k: Keranjang): void {
  try {
    if (Object.keys(k).length === 0) window.localStorage.removeItem(KUNCI_KERANJANG)
    else window.localStorage.setItem(KUNCI_KERANJANG, JSON.stringify(k))
    window.dispatchEvent(new Event('asri-keranjang'))
  } catch {
    // Penyimpanan bisa ditolak (mode privat); keranjang tetap jalan di memori.
  }
}
