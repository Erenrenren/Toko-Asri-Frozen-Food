export type Peran = 'pemilik' | 'kasir' | 'staf_gudang' | 'pembeli'

export type MenuItem = { href: string; label: string }

const GUDANG: MenuItem[] = [
  { href: '/gudang/inventori', label: 'Inventori' },
  { href: '/gudang/saran', label: 'Saran Pembelian' },
  { href: '/gudang/pembelian', label: 'Pesanan Pembelian' },
  { href: '/gudang/produk', label: 'Produk' },
  { href: '/gudang/pemasok', label: 'Pemasok' },
  { href: '/gudang/lokasi', label: 'Lokasi Simpan' },
]

const PENYESUAIAN: MenuItem = { href: '/gudang/penyesuaian', label: 'Penyesuaian Stok' }
const BERANDA: MenuItem = { href: '/', label: 'Beranda' }
const KASIR: MenuItem[] = [
  { href: '/kasir', label: 'Kasir' },
  { href: '/pesanan', label: 'Pesanan Pembeli' },
  { href: '/kasir/riwayat', label: 'Riwayat Penjualan' },
]
const LAPORAN: MenuItem = { href: '/laporan', label: 'Laporan Keuangan' }
const ANALITIK: MenuItem = { href: '/analitik', label: 'Analitik & AI' }
const KETERBATASAN: MenuItem = { href: '/keterbatasan', label: 'Batasan & Rencana' }
const PELANGGAN: MenuItem = { href: '/pelanggan', label: 'Pelanggan' }
const SEGMENTASI: MenuItem = { href: '/pelanggan/segmen', label: 'Segmentasi Pelanggan' }
const TOKO: MenuItem = { href: '/toko', label: 'Katalog Toko' }
const TOKO_PESANAN: MenuItem = { href: '/toko/pesanan', label: 'Pesanan Saya' }

const MENU: Record<Peran, MenuItem[]> = {
  pemilik: [BERANDA, ...KASIR, PELANGGAN, SEGMENTASI, ...GUDANG, PENYESUAIAN, LAPORAN, ANALITIK, KETERBATASAN],
  staf_gudang: [BERANDA, ...GUDANG, PENYESUAIAN],
  kasir: [BERANDA, ...KASIR, PELANGGAN],
  pembeli: [TOKO, TOKO_PESANAN],
}

// Awalan rute yang boleh dibuka selain beranda ('/'), per peran.
const PREFIX: Record<Peran, string[] | 'semua'> = {
  pemilik: 'semua',
  staf_gudang: ['/gudang', '/toko', '/keterbatasan'],
  kasir: ['/kasir', '/pesanan', '/pelanggan', '/toko', '/keterbatasan'],
  pembeli: ['/toko'],
}

// Rute yang ditolak walau awalannya diizinkan (diperiksa lebih dulu).
const TOLAK: Record<Peran, string[]> = {
  pemilik: [],
  staf_gudang: ['/toko/pesanan'],
  kasir: ['/pelanggan/segmen', '/toko/pesanan'],
  pembeli: [],
}

export function defaultPathFor(peran: Peran): string {
  return peran === 'pembeli' ? '/toko' : '/'
}

export function canAccess(peran: Peran, path: string): boolean {
  if (path === '/') return peran !== 'pembeli'
  if (TOLAK[peran].some((p) => path === p || path.startsWith(p + '/'))) return false
  const rule = PREFIX[peran]
  if (rule === 'semua') return true
  return rule.some((p) => path === p || path.startsWith(p + '/'))
}

export function menuFor(peran: Peran): MenuItem[] {
  return MENU[peran]
}

// Halaman yang boleh dibuka tanpa masuk: halaman masuk/daftar, katalog, detail produk, dan keranjang
// (keranjang menampilkan ajakan masuk/daftar saat checkout). Pesanan dan akun tetap wajib masuk.
export function halamanPublik(path: string): boolean {
  if (path === '/login' || path === '/daftar' || path === '/toko' || path === '/toko/keranjang') return true
  return path.startsWith('/toko/produk/')
}
