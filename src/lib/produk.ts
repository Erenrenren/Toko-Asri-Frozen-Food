// Validasi URL gambar produk untuk katalog (path aset lokal atau URL publik http/https).
export function pesanGambarUrl(url: string): string | null {
  if (!url) return null
  if (url.length > 500) return 'URL gambar maksimal 500 karakter'
  if (/\s/.test(url)) return 'URL gambar tidak boleh mengandung spasi'
  if (/^https?:\/\/\S+$/i.test(url)) return null
  if (url.startsWith('/') && !url.startsWith('//')) return null
  return 'URL gambar harus diawali "/" (mis. /produk/nugget-ayam.svg) atau http(s)://'
}
