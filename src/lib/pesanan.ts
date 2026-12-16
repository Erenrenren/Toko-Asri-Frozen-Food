// Aturan status & validasi pesanan pembeli (Single-Store: Toko Asri Frozen Food)
// Pure TypeScript — Edge-safe dan diuji unit bersama Vitest.

export type StatusPesanan = 'menunggu' | 'diproses' | 'siap_diambil' | 'selesai' | 'dibatalkan'
export type MetodeBayar = 'tunai' | 'qris' | 'transfer'
export type MetodeAmbil = 'ambil_toko' | 'antar_lokal'

export const LABEL_STATUS_PESANAN: Record<StatusPesanan, string> = {
  menunggu: 'Menunggu konfirmasi',
  diproses: 'Sedang disiapkan',
  siap_diambil: 'Siap diambil / diantar',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
}

export const NADA_STATUS_PESANAN: Record<StatusPesanan, 'peringatan' | 'info' | 'sukses' | 'bahaya'> = {
  menunggu: 'peringatan',
  diproses: 'info',
  siap_diambil: 'info',
  selesai: 'sukses',
  dibatalkan: 'bahaya',
}

export const LABEL_METODE_AMBIL: Record<MetodeAmbil, string> = {
  ambil_toko: 'Ambil di Toko',
  antar_lokal: 'Antar Lokal',
}

export const TRANSISI_PESANAN: Record<StatusPesanan, StatusPesanan[]> = {
  menunggu: ['diproses', 'dibatalkan'],
  diproses: ['siap_diambil', 'selesai', 'dibatalkan'],
  siap_diambil: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
}

export function bolehTransisiPesanan(dari: StatusPesanan, ke: StatusPesanan): boolean {
  return TRANSISI_PESANAN[dari].includes(ke)
}

export type ItemKeranjangPembeli = {
  product_id: string
  nama: string
  satuan: string
  harga_jual: number
  stok_tersedia: number
  qty: number
}

export function hitungTotalKeranjang(items: Pick<ItemKeranjangPembeli, 'harga_jual' | 'qty'>[]): number {
  return items.reduce((sum, x) => sum + Math.max(0, x.harga_jual) * Math.max(0, x.qty), 0)
}

export function validasiPesananPembeli(input: {
  items: { product_id: string; qty: number; stok_tersedia?: number; nama?: string }[]
  metodeBayar: string
  metodeAmbil: string
  alamatKirim?: string
}): string | null {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return 'Keranjang belanja masih kosong.'
  }
  if (!['tunai', 'qris', 'transfer'].includes(input.metodeBayar)) {
    return 'Metode pembayaran tidak valid.'
  }
  if (!['ambil_toko', 'antar_lokal'].includes(input.metodeAmbil)) {
    return 'Metode pengambilan tidak valid.'
  }
  if (input.metodeAmbil === 'antar_lokal' && !input.alamatKirim?.trim()) {
    return 'Alamat pengiriman wajib diisi untuk layanan antar lokal.'
  }
  for (const it of input.items) {
    if (!Number.isInteger(it.qty) || it.qty <= 0) {
      return `Jumlah untuk ${it.nama ?? 'produk'} harus bilangan bulat lebih dari 0.`
    }
    if (it.stok_tersedia !== undefined && it.qty > it.stok_tersedia) {
      return `Stok ${it.nama ?? 'produk'} tidak cukup (tersedia ${it.stok_tersedia}).`
    }
  }
  return null
}
