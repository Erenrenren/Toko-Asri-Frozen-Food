// Validasi URL gambar produk untuk katalog (path aset lokal atau URL publik http/https).
export function pesanGambarUrl(url: string): string | null {
  if (!url) return null
  if (url.length > 500) return 'URL gambar maksimal 500 karakter'
  if (/\s/.test(url)) return 'URL gambar tidak boleh mengandung spasi'
  if (/^https?:\/\/\S+$/i.test(url)) return null
  if (url.startsWith('/') && !url.startsWith('//')) return null
  return 'URL gambar harus diawali "/" (mis. /produk/nugget-ayam.svg) atau http(s)://'
}

// Pilihan baku satuan dan kategori produk. Dipakai form (dropdown) dan dicek ulang di server serta
// oleh CHECK constraint di database, sehingga tidak ada lagi variasi tulisan seperti "Pcs", "PCS", "pc".
export const SATUAN_PRODUK = ['pcs', 'pack', 'kg', 'gram', 'box', 'liter'] as const
export type SatuanProduk = (typeof SATUAN_PRODUK)[number]

export const KATEGORI_PRODUK = [
  'Ayam & daging',
  'Seafood',
  'Olahan siap saji',
  'Es krim & dessert',
  'Sayur & kentang',
  'Roti & adonan',
] as const
export type KategoriProduk = (typeof KATEGORI_PRODUK)[number]

export function satuanValid(nilai: string): nilai is SatuanProduk {
  return (SATUAN_PRODUK as readonly string[]).includes(nilai)
}

export function kategoriValid(nilai: string): nilai is KategoriProduk {
  return (KATEGORI_PRODUK as readonly string[]).includes(nilai)
}
