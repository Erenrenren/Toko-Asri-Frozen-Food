// Mesin Business Intelligence 4 Pilar (Descriptive, Diagnostic, Predictive, Prescriptive)
// Pure TypeScript — 100% kompatibel dengan Cloudflare Workers / Edge Runtime (tanpa API Node native).

export type KodeRentangAnalitik = '7-hari' | '30-hari' | '90-hari' | 'custom'

export type RentangAnalitik = {
  kode: KodeRentangAnalitik
  dari: string
  sampai: string
  jumlahHari: number
  bandingDari: string
  bandingSampai: string
  label: string
}

export type RawProduk = {
  id: string
  sku: string
  nama: string
  satuan: string
  harga_beli: number
  harga_jual: number
  min_stock: number
  reorder_qty: number
  aktif: boolean
  supplier_nama?: string | null
}

export type RawBatch = {
  id: string
  product_id: string
  qty: number
  tgl_kedaluwarsa: string
  tgl_masuk?: string
  harga_beli?: number | null
}

export type RawSale = {
  id: string
  total: number
  metode: string
  customer_id: string | null
  created_at: string
}

export type RawSaleItem = {
  sale_id: string
  product_id: string
  qty: number
  harga_jual: number
  hpp_satuan: number
}

export type RawAdjustment = {
  product_id: string
  qty_sebelum: number
  qty_sesudah: number
  alasan: string
  nilai: number
  created_at: string
}

export type RawCustomer = {
  id: string
  nama: string
  tier: 'reguler' | 'silver' | 'gold'
  aktif: boolean
  total_belanja: number
  jumlah_transaksi: number
  terakhir_belanja: string | null
}

export type RawOnOrder = {
  product_id: string
  qty_sisa: number
}

export type DatasetAnalitik = {
  rentang: RentangAnalitik
  hariIniWib: string
  produk: RawProduk[]
  batches: RawBatch[]
  sales: RawSale[]
  saleItems: RawSaleItem[]
  adjustments: RawAdjustment[]
  customers: RawCustomer[]
  onOrder: RawOnOrder[]
}

export type PerformaProduk = {
  productId: string
  sku: string
  nama: string
  satuan: string
  supplierNama: string | null
  qtyTerjual: number
  qtySebelumnya: number
  penjualan: number
  hpp: number
  labaKotor: number
  marginPct: number
  porsiOmzetPct: number
  hargaJualKatalog: number
  rataHargaJual: number
  hargaBeli: number
  stokLayak: number
  stokDipesan: number
  minStock: number
  nilaiStokMengendap: number
  hariKeExpiryTerdekat: number | null
  qtyHampirExpiry: number
}

export type TitikTrenHarian = {
  tanggal: string
  hariIndex: number // 0 = Sen .. 6 = Min
  penjualan: number
  labaKotor: number
  transaksi: number
  unit: number
}

export type RingkasanHari = {
  hariIndex: number
  label: string
  singkat: string
  transaksi: number
  penjualan: number
  rataPenjualan: number
}

export type RingkasanSlotJam = {
  slotIndex: number
  label: string
  rentang: string
  transaksi: number
  penjualan: number
}

export type SelHeatmap = {
  hariIndex: number
  slotIndex: number
  transaksi: number
  penjualan: number
}

export type FaktorDiagnostik = {
  id: string
  kategori: 'stockout' | 'harga_margin' | 'kerugian_stok' | 'konsentrasi' | 'pelanggan' | 'pola_waktu'
  judul: string
  dampak: 'positif' | 'negatif' | 'netral'
  tingkat: 'tinggi' | 'sedang' | 'rendah'
  ringkasan: string
  buktiAngka: string
}

export type KorelasiStockout = {
  productId: string
  sku: string
  nama: string
  stokLayak: number
  minStock: number
  terjualPeriode: number
  rataHarian: number
  estimasiKehilanganOmzet: number
}

export type AnomaliMargin = {
  productId: string
  nama: string
  hargaKatalog: number
  rataHargaJual: number
  marginPct: number
  selisihHargaPct: number
}

export type TitikProyeksi = {
  tanggal: string
  hariIndex: number
  prediksi: number
  batasBawah: number
  batasAtas: number
}

export type StatusStokPrediksi = 'kritis' | 'waspada' | 'aman' | 'overstock'

export type PrediksiStokProduk = {
  productId: string
  sku: string
  nama: string
  satuan: string
  supplierNama: string | null
  stokLayak: number
  stokDipesan: number
  minStock: number
  reorderQty: number
  rataHarian: number
  daysOfCover: number | null
  reorderPoint: number
  kebutuhan14Hari: number
  kebutuhan30Hari: number
  saranRestockQty: number
  estimasiBiayaRestock: number
  status: StatusStokPrediksi
  hariKeExpiryTerdekat: number | null
  qtyHampirExpiry: number
}

export type RekomendasiTindakan = {
  id: string
  prioritas: 'tinggi' | 'sedang' | 'rendah'
  kategori: 'restock' | 'harga_promo' | 'kedaluwarsa' | 'operasional' | 'pelanggan'
  judul: string
  alasan: string
  langkah: string[]
  estimasiDampak: string
  tautan?: string
  labelTautan?: string
}

export type SaranPromoSlowMoving = {
  productId: string
  sku: string
  nama: string
  stokLayak: number
  terjual: number
  hargaJual: number
  hargaBeli: number
  hariKeExpiryTerdekat: number | null
  saranDiskonPct: number
  strategi: string
}

export type HasilAnalitik = {
  rentang: RentangAnalitik
  ringkasan: {
    penjualan: number
    hpp: number
    labaKotor: number
    marginPct: number
    transaksi: number
    rataTransaksi: number
    totalUnitTerjual: number
    kerugianStok: number
    penjualanSebelumnya: number
    labaSebelumnya: number
    transaksiSebelumnya: number
    rataTransaksiSebelumnya: number
    perubahanPenjualanPct: number | null
    perubahanLabaPct: number | null
    perubahanTransaksiPct: number | null
    perubahanMarginPp: number | null
    porsiMemberPct: number
    jumlahProdukAktif: number
    produkStokKritis: number
    nilaiStokMengendap: number
  }
  deskriptif: {
    produkTerlaris: PerformaProduk[]
    produkTerlarisQty: PerformaProduk[]
    produkLambat: PerformaProduk[]
    semuaProduk: PerformaProduk[]
    harian: TitikTrenHarian[]
    perHari: RingkasanHari[]
    perSlotJam: RingkasanSlotJam[]
    heatmap: SelHeatmap[]
    hariTersibuk: RingkasanHari | null
    slotTersibuk: RingkasanSlotJam | null
    perMetodeBayar: { metode: string; transaksi: number; penjualan: number; porsiPct: number }[]
  }
  diagnostik: {
    statusTren: 'naik' | 'turun' | 'stabil'
    ringkasanUtama: string
    faktor: FaktorDiagnostik[]
    korelasiStockout: KorelasiStockout[]
    anomaliMargin: AnomaliMargin[]
  }
  prediktif: {
    proyeksiPenjualan: TitikProyeksi[]
    ringkasanProyeksi: {
      total7Hari: number
      total14Hari: number
      total30Hari: number
      trenHarianRp: number
      arahTren: 'naik' | 'turun' | 'stabil'
      metode: string
    }
    prediksiStok: PrediksiStokProduk[]
  }
  preskriptif: {
    rekomendasi: RekomendasiTindakan[]
    daftarRestockSegera: PrediksiStokProduk[]
    daftarPromoSlowMoving: SaranPromoSlowMoving[]
    jadwalOperasional: { hariPuncak: string; jamPuncak: string; saranPersiapan: string }[]
  }
}

export const HARI_LABEL: { label: string; singkat: string }[] = [
  { label: 'Senin', singkat: 'Sen' },
  { label: 'Selasa', singkat: 'Sel' },
  { label: 'Rabu', singkat: 'Rab' },
  { label: 'Kamis', singkat: 'Kam' },
  { label: 'Jumat', singkat: 'Jum' },
  { label: 'Sabtu', singkat: 'Sab' },
  { label: 'Minggu', singkat: 'Min' },
]

export const SLOT_JAM: { label: string; rentang: string; dariJam: number; sampaiJam: number }[] = [
  { label: 'Pagi Awal', rentang: '06–09', dariJam: 6, sampaiJam: 9 },
  { label: 'Pagi', rentang: '09–12', dariJam: 9, sampaiJam: 12 },
  { label: 'Siang', rentang: '12–15', dariJam: 12, sampaiJam: 15 },
  { label: 'Sore', rentang: '15–18', dariJam: 15, sampaiJam: 18 },
  { label: 'Malam Awal', rentang: '18–21', dariJam: 18, sampaiJam: 21 },
  { label: 'Malam', rentang: '21–06', dariJam: 21, sampaiJam: 24 },
]

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const tglWibFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })
const waktuWibFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hour12: false,
})

function parseIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function formatIsoUtc(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function geserHariIso(iso: string, deltaHari: number): string {
  const dt = parseIsoUtc(iso)
  dt.setUTCDate(dt.getUTCDate() + deltaHari)
  return formatIsoUtc(dt)
}

export function selisihHariIso(dariIso: string, sampaiIso: string): number {
  const ms = parseIsoUtc(sampaiIso).getTime() - parseIsoUtc(dariIso).getTime()
  return Math.round(ms / 86_400_000)
}

/** 0 = Senin .. 6 = Minggu */
export function hariIndexDariIso(iso: string): number {
  const dow = parseIsoUtc(iso).getUTCDay() // 0 = Sun, 1 = Mon .. 6 = Sat
  return (dow + 6) % 7
}

export function hariIniWib(now: Date = new Date()): string {
  return tglWibFmt.format(now)
}

/** Konversi timestamp ISO ke tanggal (YYYY-MM-DD) & jam (0..23) dalam zona waktu WIB. */
export function parseWaktuWib(isoTimestamp: string): { tanggal: string; jam: number } {
  const parts = waktuWibFmt.formatToParts(new Date(isoTimestamp))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const tanggal = `${get('year')}-${get('month')}-${get('day')}`
  const jamRaw = Number(get('hour'))
  const jam = Number.isFinite(jamRaw) ? jamRaw % 24 : 0
  return { tanggal, jam }
}

function slotDariJam(jam: number): number {
  if (jam >= 6 && jam < 9) return 0
  if (jam >= 9 && jam < 12) return 1
  if (jam >= 12 && jam < 15) return 2
  if (jam >= 15 && jam < 18) return 3
  if (jam >= 18 && jam < 21) return 4
  return 5
}

export function selesaikanRentangAnalitik(
  params: { p?: string; dari?: string; sampai?: string },
  now: Date = new Date(),
): RentangAnalitik {
  const today = hariIniWib(now)

  if (
    params.p === 'custom' &&
    params.dari &&
    params.sampai &&
    ISO_RE.test(params.dari) &&
    ISO_RE.test(params.sampai) &&
    params.dari <= params.sampai
  ) {
    const durasi = Math.min(365, Math.max(0, selisihHariIso(params.dari, params.sampai)))
    const sampai = geserHariIso(params.dari, durasi)
    const jumlahHari = durasi + 1
    return {
      kode: 'custom',
      dari: params.dari,
      sampai,
      jumlahHari,
      bandingSampai: geserHariIso(params.dari, -1),
      bandingDari: geserHariIso(params.dari, -jumlahHari),
      label: `Kustom (${jumlahHari} hari)`,
    }
  }

  const kode: KodeRentangAnalitik =
    params.p === '7-hari' || params.p === '30-hari' || params.p === '90-hari' ? params.p : '30-hari'
  const jumlahHari = kode === '7-hari' ? 7 : kode === '90-hari' ? 90 : 30
  const dari = geserHariIso(today, -(jumlahHari - 1))

  return {
    kode,
    dari,
    sampai: today,
    jumlahHari,
    bandingSampai: geserHariIso(dari, -1),
    bandingDari: geserHariIso(dari, -jumlahHari),
    label: `${jumlahHari} hari terakhir`,
  }
}

function pctChange(sekarang: number, sebelumnya: number): number | null {
  if (sebelumnya === 0) return sekarang > 0 ? 100 : null
  return Math.round(((sekarang - sebelumnya) / sebelumnya) * 1000) / 10
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function hitungAnalitik(dataset: DatasetAnalitik): HasilAnalitik {
  const { rentang, hariIniWib: today, produk, batches, sales, saleItems, adjustments, customers, onOrder } = dataset

  // Peta indeks penjualan berdasarkan ID
  const saleMap = new Map<string, { sale: RawSale; tanggal: string; jam: number; periode: 'aktif' | 'banding' | 'luar' }>()
  for (const s of sales) {
    const { tanggal, jam } = parseWaktuWib(s.created_at)
    let periode: 'aktif' | 'banding' | 'luar' = 'luar'
    if (tanggal >= rentang.dari && tanggal <= rentang.sampai) periode = 'aktif'
    else if (tanggal >= rentang.bandingDari && tanggal <= rentang.bandingSampai) periode = 'banding'
    saleMap.set(s.id, { sale: s, tanggal, jam, periode })
  }

  // Agregasi stok layak & expiry per produk
  const stokLayakMap = new Map<string, number>()
  const expiryTerdekatMap = new Map<string, number>()
  const qtyHampirExpiryMap = new Map<string, number>()
  for (const b of batches) {
    if (b.qty <= 0) continue
    const sisaHari = selisihHariIso(today, b.tgl_kedaluwarsa)
    if (sisaHari > 0) {
      stokLayakMap.set(b.product_id, (stokLayakMap.get(b.product_id) ?? 0) + b.qty)
      const prevMin = expiryTerdekatMap.get(b.product_id)
      if (prevMin === undefined || sisaHari < prevMin) expiryTerdekatMap.set(b.product_id, sisaHari)
      if (sisaHari <= 14) {
        qtyHampirExpiryMap.set(b.product_id, (qtyHampirExpiryMap.get(b.product_id) ?? 0) + b.qty)
      }
    }
  }

  // Stok sedang dipesan (PO dipesan)
  const onOrderMap = new Map<string, number>()
  for (const o of onOrder) {
    if (o.qty_sisa > 0) onOrderMap.set(o.product_id, (onOrderMap.get(o.product_id) ?? 0) + o.qty_sisa)
  }

  // Inisialisasi deret harian pada periode aktif
  const harianMap = new Map<string, TitikTrenHarian>()
  for (let i = 0; i < rentang.jumlahHari; i++) {
    const tanggal = geserHariIso(rentang.dari, i)
    harianMap.set(tanggal, {
      tanggal,
      hariIndex: hariIndexDariIso(tanggal),
      penjualan: 0,
      labaKotor: 0,
      transaksi: 0,
      unit: 0,
    })
  }

  // Agregasi penjualan tingkat transaksi
  let penjualan = 0
  let transaksi = 0
  let transaksiMember = 0
  let penjualanSebelumnya = 0
  let transaksiSebelumnya = 0

  const metodeMap = new Map<string, { transaksi: number; penjualan: number }>()
  const hariAgg = HARI_LABEL.map((h, idx) => ({
    hariIndex: idx,
    label: h.label,
    singkat: h.singkat,
    transaksi: 0,
    penjualan: 0,
    hariUnik: new Set<string>(),
  }))
  const slotAgg = SLOT_JAM.map((s, idx) => ({
    slotIndex: idx,
    label: s.label,
    rentang: s.rentang,
    transaksi: 0,
    penjualan: 0,
  }))
  const heatmapGrid: SelHeatmap[] = []
  for (let h = 0; h < 7; h++) {
    for (let sl = 0; sl < SLOT_JAM.length; sl++) {
      heatmapGrid.push({ hariIndex: h, slotIndex: sl, transaksi: 0, penjualan: 0 })
    }
  }

  for (const { sale, tanggal, jam, periode } of saleMap.values()) {
    const total = Number(sale.total) || 0
    if (periode === 'aktif') {
      penjualan += total
      transaksi += 1
      if (sale.customer_id) transaksiMember += 1

      const titik = harianMap.get(tanggal)
      if (titik) {
        titik.penjualan += total
        titik.transaksi += 1
      }

      const hIdx = hariIndexDariIso(tanggal)
      const sIdx = slotDariJam(jam)
      hariAgg[hIdx].transaksi += 1
      hariAgg[hIdx].penjualan += total
      hariAgg[hIdx].hariUnik.add(tanggal)

      slotAgg[sIdx].transaksi += 1
      slotAgg[sIdx].penjualan += total

      const cell = heatmapGrid[hIdx * SLOT_JAM.length + sIdx]
      if (cell) {
        cell.transaksi += 1
        cell.penjualan += total
      }

      const m = metodeMap.get(sale.metode) ?? { transaksi: 0, penjualan: 0 }
      m.transaksi += 1
      m.penjualan += total
      metodeMap.set(sale.metode, m)
    } else if (periode === 'banding') {
      penjualanSebelumnya += total
      transaksiSebelumnya += 1
    }
  }

  // Agregasi per item (HPP, unit, performa produk, permintaan 14 hari terakhir)
  let hpp = 0
  let hppSebelumnya = 0
  let totalUnitTerjual = 0
  const recentCutoff = geserHariIso(rentang.sampai, -Math.min(13, Math.max(0, rentang.jumlahHari - 1)))
  const recentDaysCount = Math.min(14, rentang.jumlahHari)

  const prodStats = new Map<
    string,
    { qty: number; qtySebelumnya: number; qtyRecent: number; penjualan: number; hpp: number; laba: number }
  >()

  for (const item of saleItems) {
    const info = saleMap.get(item.sale_id)
    if (!info) continue
    const qty = Number(item.qty) || 0
    const hj = Number(item.harga_jual) || 0
    const hs = Number(item.hpp_satuan) || 0
    const rev = qty * hj
    const cost = qty * hs
    const profit = rev - cost

    const st = prodStats.get(item.product_id) ?? {
      qty: 0,
      qtySebelumnya: 0,
      qtyRecent: 0,
      penjualan: 0,
      hpp: 0,
      laba: 0,
    }

    if (info.periode === 'aktif') {
      hpp += cost
      totalUnitTerjual += qty
      st.qty += qty
      st.penjualan += rev
      st.hpp += cost
      st.laba += profit
      if (info.tanggal >= recentCutoff) st.qtyRecent += qty

      const titik = harianMap.get(info.tanggal)
      if (titik) {
        titik.labaKotor += profit
        titik.unit += qty
      }
    } else if (info.periode === 'banding') {
      hppSebelumnya += cost
      st.qtySebelumnya += qty
    }
    prodStats.set(item.product_id, st)
  }

  // Kerugian stok periode aktif
  let kerugianStok = 0
  const kerugianPerAlasan = new Map<string, number>()
  for (const adj of adjustments) {
    const { tanggal } = parseWaktuWib(adj.created_at)
    if (tanggal >= rentang.dari && tanggal <= rentang.sampai && adj.nilai > 0) {
      kerugianStok += Number(adj.nilai)
      kerugianPerAlasan.set(adj.alasan, (kerugianPerAlasan.get(adj.alasan) ?? 0) + Number(adj.nilai))
    }
  }

  const labaKotor = penjualan - hpp
  const labaSebelumnya = penjualanSebelumnya - hppSebelumnya
  const marginPct = penjualan > 0 ? round1((labaKotor / penjualan) * 100) : 0
  const marginSebelumnyaPct = penjualanSebelumnya > 0 ? round1((labaSebelumnya / penjualanSebelumnya) * 100) : 0
  const rataTransaksi = transaksi > 0 ? Math.round(penjualan / transaksi) : 0
  const rataTransaksiSebelumnya = transaksiSebelumnya > 0 ? Math.round(penjualanSebelumnya / transaksiSebelumnya) : 0
  const porsiMemberPct = transaksi > 0 ? round1((transaksiMember / transaksi) * 100) : 0

  // Performa seluruh produk aktif
  const produkAktif = produk.filter((p) => p.aktif)
  const semuaProduk: PerformaProduk[] = produkAktif.map((p) => {
    const st = prodStats.get(p.id) ?? { qty: 0, qtySebelumnya: 0, qtyRecent: 0, penjualan: 0, hpp: 0, laba: 0 }
    const stokLayak = stokLayakMap.get(p.id) ?? 0
    const stokDipesan = onOrderMap.get(p.id) ?? 0
    const rataHargaJual = st.qty > 0 ? Math.round(st.penjualan / st.qty) : p.harga_jual
    return {
      productId: p.id,
      sku: p.sku,
      nama: p.nama,
      satuan: p.satuan,
      supplierNama: p.supplier_nama ?? null,
      qtyTerjual: st.qty,
      qtySebelumnya: st.qtySebelumnya,
      penjualan: st.penjualan,
      hpp: st.hpp,
      labaKotor: st.laba,
      marginPct: st.penjualan > 0 ? round1((st.laba / st.penjualan) * 100) : p.harga_jual > 0 ? round1(((p.harga_jual - p.harga_beli) / p.harga_jual) * 100) : 0,
      porsiOmzetPct: penjualan > 0 ? round1((st.penjualan / penjualan) * 100) : 0,
      hargaJualKatalog: p.harga_jual,
      rataHargaJual,
      hargaBeli: p.harga_beli,
      stokLayak,
      stokDipesan,
      minStock: p.min_stock,
      nilaiStokMengendap: stokLayak * p.harga_beli,
      hariKeExpiryTerdekat: expiryTerdekatMap.get(p.id) ?? null,
      qtyHampirExpiry: qtyHampirExpiryMap.get(p.id) ?? 0,
    }
  })

  const produkTerlaris = [...semuaProduk]
    .filter((p) => p.qtyTerjual > 0)
    .sort((a, b) => b.penjualan - a.penjualan || b.qtyTerjual - a.qtyTerjual)
    .slice(0, 8)

  const produkTerlarisQty = [...semuaProduk]
    .filter((p) => p.qtyTerjual > 0)
    .sort((a, b) => b.qtyTerjual - a.qtyTerjual || b.penjualan - a.penjualan)
    .slice(0, 8)

  const ambangSlow = Math.max(2, Math.floor((totalUnitTerjual / Math.max(1, produkAktif.length)) * 0.4))
  const produkLambat = [...semuaProduk]
    .filter((p) => p.qtyTerjual <= ambangSlow)
    .sort((a, b) => a.qtyTerjual - b.qtyTerjual || b.nilaiStokMengendap - a.nilaiStokMengendap)
    .slice(0, 8)

  const nilaiStokMengendap = produkLambat.reduce((sum, p) => sum + p.nilaiStokMengendap, 0)

  const harian = Array.from(harianMap.values())

  const perHari: RingkasanHari[] = hariAgg.map((h) => ({
    hariIndex: h.hariIndex,
    label: h.label,
    singkat: h.singkat,
    transaksi: h.transaksi,
    penjualan: h.penjualan,
    rataPenjualan: h.hariUnik.size > 0 ? Math.round(h.penjualan / h.hariUnik.size) : 0,
  }))
  const perSlotJam: RingkasanSlotJam[] = slotAgg
  const hariTersibuk = [...perHari].sort((a, b) => b.transaksi - a.transaksi || b.penjualan - a.penjualan)[0] ?? null
  const slotTersibuk = [...perSlotJam].sort((a, b) => b.transaksi - a.transaksi || b.penjualan - a.penjualan)[0] ?? null

  const perMetodeBayar = Array.from(metodeMap.entries())
    .map(([metode, v]) => ({
      metode,
      transaksi: v.transaksi,
      penjualan: v.penjualan,
      porsiPct: penjualan > 0 ? round1((v.penjualan / penjualan) * 100) : 0,
    }))
    .sort((a, b) => b.penjualan - a.penjualan)

  // ==========================================================
  // PILAR C — PREDICTIVE ANALYTICS (Stok + Proyeksi Penjualan)
  // ==========================================================
  const LEAD_TIME_HARI = 3
  const prediksiStok: PrediksiStokProduk[] = produkAktif
    .map((p) => {
      const st = prodStats.get(p.id) ?? { qty: 0, qtySebelumnya: 0, qtyRecent: 0, penjualan: 0, hpp: 0, laba: 0 }
      const ratePeriode = st.qty / Math.max(1, rentang.jumlahHari)
      const rateRecent = st.qtyRecent / Math.max(1, recentDaysCount)
      const rataHarian = round2(rateRecent * 0.6 + ratePeriode * 0.4)

      const stokLayak = stokLayakMap.get(p.id) ?? 0
      const stokDipesan = onOrderMap.get(p.id) ?? 0
      const daysOfCover = rataHarian > 0 ? round1(stokLayak / rataHarian) : null
      const safetyStock = Math.max(p.min_stock, Math.ceil(rataHarian * 4))
      const reorderPoint = Math.max(p.min_stock, Math.ceil(rataHarian * LEAD_TIME_HARI + safetyStock))
      const kebutuhan14Hari = Math.ceil(rataHarian * 14)
      const kebutuhan30Hari = Math.ceil(rataHarian * 30)

      const targetStok = Math.max(reorderPoint, kebutuhan14Hari + Math.ceil(rataHarian * 3))
      const defisit = Math.max(0, targetStok - (stokLayak + stokDipesan))
      const saranRestockQty = defisit > 0 ? Math.max(defisit, stokLayak <= p.min_stock ? p.reorder_qty : defisit) : 0

      let status: StatusStokPrediksi = 'aman'
      if (stokLayak === 0 || (daysOfCover !== null && daysOfCover <= 3)) {
        status = 'kritis'
      } else if (stokLayak <= reorderPoint || (daysOfCover !== null && daysOfCover <= 7)) {
        status = 'waspada'
      } else if ((daysOfCover === null && stokLayak > p.min_stock * 2) || (daysOfCover !== null && daysOfCover > 45 && stokLayak > p.min_stock * 1.5)) {
        status = 'overstock'
      }

      return {
        productId: p.id,
        sku: p.sku,
        nama: p.nama,
        satuan: p.satuan,
        supplierNama: p.supplier_nama ?? null,
        stokLayak,
        stokDipesan,
        minStock: p.min_stock,
        reorderQty: p.reorder_qty,
        rataHarian,
        daysOfCover,
        reorderPoint,
        kebutuhan14Hari,
        kebutuhan30Hari,
        saranRestockQty,
        estimasiBiayaRestock: saranRestockQty * p.harga_beli,
        status,
        hariKeExpiryTerdekat: expiryTerdekatMap.get(p.id) ?? null,
        qtyHampirExpiry: qtyHampirExpiryMap.get(p.id) ?? 0,
      }
    })
    .sort((a, b) => {
      const rank: Record<StatusStokPrediksi, number> = { kritis: 0, waspada: 1, overstock: 2, aman: 3 }
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
      const docA = a.daysOfCover ?? 9999
      const docB = b.daysOfCover ?? 9999
      return docA - docB || b.saranRestockQty - a.saranRestockQty
    })

  // Proyeksi penjualan 30 hari ke depan: OLS Linear Trend + Day-of-Week Seasonality Index (dampened)
  const n = harian.length
  const ys = harian.map((h) => h.penjualan)
  const meanY = n > 0 ? ys.reduce((a, b) => a + b, 0) / n : 0
  const meanX = (n - 1) / 2
  let numSlope = 0
  let denSlope = 0
  for (let i = 0; i < n; i++) {
    const dx = i - meanX
    numSlope += dx * (ys[i] - meanY)
    denSlope += dx * dx
  }
  const rawSlope = denSlope > 0 ? numSlope / denSlope : 0
  // Redam slope agar proyeksi 30 hari tidak meledak/jatuh ekstrem
  const maxSlope = meanY * 0.04
  const slope = Math.max(-maxSlope, Math.min(maxSlope, rawSlope * 0.5))
  const intercept = meanY - slope * meanX

  // Hitung simpangan baku residual untuk pita kepercayaan
  let sumSqErr = 0
  for (let i = 0; i < n; i++) {
    const fitted = Math.max(0, intercept + slope * i)
    const err = ys[i] - fitted
    sumSqErr += err * err
  }
  const stdErr = n > 2 ? Math.sqrt(sumSqErr / (n - 2)) : meanY * 0.15

  // Indeks musiman per hari-dalam-seminggu (diratakan dengan prior 1.0)
  const faktorHari = perHari.map((h) => {
    if (meanY <= 0 || h.rataPenjualan <= 0) return 1
    const ratio = h.rataPenjualan / meanY
    // Dampening 40% supaya stabil meski sampel minggu sedikit
    return Math.max(0.75, Math.min(1.3, 1 + (ratio - 1) * 0.4))
  })

  const proyeksiPenjualan: TitikProyeksi[] = []
  for (let d = 1; d <= 30; d++) {
    const tanggal = geserHariIso(rentang.sampai, d)
    const hariIdx = hariIndexDariIso(tanggal)
    const base = Math.max(0, intercept + slope * (n - 1 + d))
    const prediksi = Math.round(base * (faktorHari[hariIdx] ?? 1))
    const marginKetidakpastian = Math.round(Math.min(prediksi * 0.45, stdErr * (0.65 + d * 0.015)))
    proyeksiPenjualan.push({
      tanggal,
      hariIndex: hariIdx,
      prediksi,
      batasBawah: Math.max(0, prediksi - marginKetidakpastian),
      batasAtas: prediksi + marginKetidakpastian,
    })
  }

  const total7Hari = proyeksiPenjualan.slice(0, 7).reduce((a, x) => a + x.prediksi, 0)
  const total14Hari = proyeksiPenjualan.slice(0, 14).reduce((a, x) => a + x.prediksi, 0)
  const total30Hari = proyeksiPenjualan.reduce((a, x) => a + x.prediksi, 0)
  const arahTren: 'naik' | 'turun' | 'stabil' =
    meanY > 0 && slope / meanY > 0.008 ? 'naik' : meanY > 0 && slope / meanY < -0.008 ? 'turun' : 'stabil'

  // ==========================================================
  // PILAR B — DIAGNOSTIC ANALYTICS (Mengapa Itu Terjadi?)
  // ==========================================================
  const perubahanPenjualanPct = pctChange(penjualan, penjualanSebelumnya)
  const perubahanLabaPct = pctChange(labaKotor, labaSebelumnya)
  const perubahanTransaksiPct = pctChange(transaksi, transaksiSebelumnya)
  const perubahanMarginPp = penjualan > 0 && penjualanSebelumnya > 0 ? round1(marginPct - marginSebelumnyaPct) : null

  const statusTren: 'naik' | 'turun' | 'stabil' =
    perubahanPenjualanPct === null
      ? 'stabil'
      : perubahanPenjualanPct >= 5
        ? 'naik'
        : perubahanPenjualanPct <= -5
          ? 'turun'
          : 'stabil'

  // 1. Korelasi Stockout / Stok Tipis
  const korelasiStockout: KorelasiStockout[] = prediksiStok
    .filter((p) => (p.stokLayak === 0 || p.stokLayak <= p.minStock) && p.rataHarian > 0)
    .map((p) => {
      const prod = semuaProduk.find((x) => x.productId === p.productId)
      const harga = prod?.rataHargaJual ?? prod?.hargaJualKatalog ?? 0
      const hariRisiko = p.stokLayak === 0 ? 7 : Math.max(1, 7 - Math.floor(p.daysOfCover ?? 0))
      return {
        productId: p.productId,
        sku: p.sku,
        nama: p.nama,
        stokLayak: p.stokLayak,
        minStock: p.minStock,
        terjualPeriode: prod?.qtyTerjual ?? 0,
        rataHarian: p.rataHarian,
        estimasiKehilanganOmzet: Math.round(p.rataHarian * hariRisiko * harga),
      }
    })
    .sort((a, b) => b.estimasiKehilanganOmzet - a.estimasiKehilanganOmzet)
    .slice(0, 6)

  // 2. Anomali Harga / Margin
  const anomaliMargin: AnomaliMargin[] = semuaProduk
    .filter((p) => p.qtyTerjual > 0)
    .map((p) => ({
      productId: p.productId,
      nama: p.nama,
      hargaKatalog: p.hargaJualKatalog,
      rataHargaJual: p.rataHargaJual,
      marginPct: p.marginPct,
      selisihHargaPct: p.hargaJualKatalog > 0 ? round1(((p.rataHargaJual - p.hargaJualKatalog) / p.hargaJualKatalog) * 100) : 0,
    }))
    .filter((x) => x.marginPct < 20 || Math.abs(x.selisihHargaPct) >= 3)
    .sort((a, b) => a.marginPct - b.marginPct)
    .slice(0, 6)

  const faktor: FaktorDiagnostik[] = []

  if (korelasiStockout.length > 0) {
    const totalRisikoOmzet = korelasiStockout.reduce((a, x) => a + x.estimasiKehilanganOmzet, 0)
    const contoh = korelasiStockout
      .slice(0, 3)
      .map((x) => `${x.nama} (sisa ${x.stokLayak})`)
      .join(', ')
    faktor.push({
      id: 'diag-stockout',
      kategori: 'stockout',
      judul: `${korelasiStockout.length} SKU berpermintaan aktif berada di bawah batas aman / habis`,
      dampak: 'negatif',
      tingkat: korelasiStockout.some((x) => x.stokLayak === 0) ? 'tinggi' : 'sedang',
      ringkasan: `Ketersediaan stok yang menipis pada ${contoh} berisiko menahan volume penjualan jika restock terlambat.`,
      buktiAngka: `Potensi kehilangan omzet 7 hari ke depan ≈ Rp${totalRisikoOmzet.toLocaleString('id-ID')}`,
    })
  }

  if (perubahanMarginPp !== null || anomaliMargin.length > 0) {
    const marginTurun = perubahanMarginPp !== null && perubahanMarginPp <= -1.5
    faktor.push({
      id: 'diag-margin',
      kategori: 'harga_margin',
      judul: marginTurun
        ? `Margin kotor menyusut ${Math.abs(perubahanMarginPp)} poin persentase`
        : anomaliMargin.length > 0
          ? `${anomaliMargin.length} produk memiliki margin tipis (<20%) atau deviasi harga jual`
          : `Margin kotor terjaga sehat di ${marginPct}%`,
      dampak: marginTurun ? 'negatif' : perubahanMarginPp !== null && perubahanMarginPp >= 1.5 ? 'positif' : 'netral',
      tingkat: marginTurun ? 'tinggi' : 'sedang',
      ringkasan:
        anomaliMargin.length > 0
          ? `Perlu evaluasi harga jual/HPP pada ${anomaliMargin
              .slice(0, 2)
              .map((x) => `${x.nama} (margin ${x.marginPct}%)`)
              .join(' dan ')} agar kenaikan volume tidak menggerus profitabilitas.`
          : `Komposisi penjualan dan HPP per batch tetap stabil dengan margin kotor ${marginPct}% (${perubahanMarginPp !== null ? `${perubahanMarginPp >= 0 ? '+' : ''}${perubahanMarginPp} pp vs periode sebelumnya` : 'baseline awal'}).`,
      buktiAngka: `Margin aktual ${marginPct}% · AOV Rp${rataTransaksi.toLocaleString('id-ID')}`,
    })
  }

  if (kerugianStok > 0) {
    const alasanUtama = Array.from(kerugianPerAlasan.entries()).sort((a, b) => b[1] - a[1])[0]
    faktor.push({
      id: 'diag-kerugian',
      kategori: 'kerugian_stok',
      judul: `Tercatat kerugian penyesuaian stok sebesar Rp${kerugianStok.toLocaleString('id-ID')}`,
      dampak: 'negatif',
      tingkat: labaKotor > 0 && kerugianStok / labaKotor > 0.1 ? 'tinggi' : 'sedang',
      ringkasan: `Penyebab terbesar berasal dari alasan "${alasanUtama?.[0] ?? 'lainnya'}" yang langsung memotong laba bersih operasional toko.`,
      buktiAngka:
        labaKotor > 0
          ? `${round1((kerugianStok / labaKotor) * 100)}% dari laba kotor periode ini`
          : `Rp${kerugianStok.toLocaleString('id-ID')} kerugian tercatat`,
    })
  }

  const porsiTop3 = round1(produkTerlaris.slice(0, 3).reduce((a, p) => a + p.porsiOmzetPct, 0))
  if (produkTerlaris.length > 0) {
    faktor.push({
      id: 'diag-konsentrasi',
      kategori: 'konsentrasi',
      judul:
        porsiTop3 >= 50
          ? `Ketergantungan tinggi: Top 3 SKU menyumbang ${porsiTop3}% total omzet`
          : `Distribusi omzet cukup merata (Top 3 SKU = ${porsiTop3}%)`,
      dampak: porsiTop3 >= 60 ? 'negatif' : 'positif',
      tingkat: porsiTop3 >= 60 ? 'sedang' : 'rendah',
      ringkasan: `Kontributor utama adalah ${produkTerlaris
        .slice(0, 3)
        .map((p) => p.nama)
        .join(', ')}. Gangguan pasokan pada SKU inti ini akan langsung berdampak besar pada pendapatan harian.`,
      buktiAngka: `Top 1: ${produkTerlaris[0].nama} (${produkTerlaris[0].porsiOmzetPct}% omzet)`,
    })
  }

  // Analisis Pelanggan & Retensi
  const pelangganAktif = customers.filter((c) => c.aktif)
  const pelangganBerisiko = pelangganAktif.filter((c) => {
    if (!c.terakhir_belanja) return false
    const { tanggal } = parseWaktuWib(c.terakhir_belanja)
    const hari = selisihHariIso(tanggal, today)
    return hari > 30 && hari <= 90
  })
  faktor.push({
    id: 'diag-pelanggan',
    kategori: 'pelanggan',
    judul:
      porsiMemberPct >= 50
        ? `Loyalitas kuat: ${porsiMemberPct}% transaksi berasal dari member terdaftar`
        : `Peluang CRM: baru ${porsiMemberPct}% transaksi tercatat atas nama member`,
    dampak: porsiMemberPct >= 50 ? 'positif' : 'netral',
    tingkat: pelangganBerisiko.length >= 3 ? 'sedang' : 'rendah',
    ringkasan:
      pelangganBerisiko.length > 0
        ? `Terdapat ${pelangganBerisiko.length} pelanggan aktif sebelumnya yang belum berbelanja 31–90 hari terakhir (berisiko churn).`
        : `Pencatatan member membantu mengulang pembelian (repeat order) dan menjaga rata-rata nilai transaksi.`,
    buktiAngka: `${transaksiMember}/${transaksi} transaksi member · ${pelangganBerisiko.length} berisiko churn`,
  })

  // Pola akhir pekan vs hari kerja
  const rataKerja = perHari.slice(0, 5).reduce((a, x) => a + x.rataPenjualan, 0) / 5
  const rataAkhirPekan = perHari.slice(5, 7).reduce((a, x) => a + x.rataPenjualan, 0) / 2
  if (hariTersibuk && hariTersibuk.transaksi > 0) {
    const bedaAkhirPekanPct = rataKerja > 0 ? round1(((rataAkhirPekan - rataKerja) / rataKerja) * 100) : 0
    faktor.push({
      id: 'diag-waktu',
      kategori: 'pola_waktu',
      judul: `Puncak keramaian terjadi pada hari ${hariTersibuk.label} (${slotTersibuk ? slotTersibuk.rentang + ' WIB' : '-'})`,
      dampak: 'netral',
      tingkat: 'rendah',
      ringkasan:
        bedaAkhirPekanPct >= 15
          ? `Rata-rata omzet akhir pekan ${bedaAkhirPekanPct}% lebih tinggi dibanding hari kerja — stok freezer display harus penuh sebelum Sabtu pagi.`
          : bedaAkhirPekanPct <= -15
            ? `Permintaan lebih kuat di hari kerja (${Math.abs(bedaAkhirPekanPct)}% di atas akhir pekan), menandakan dominasi belanja rutin/reseller weekday.`
            : `Pola transaksi relatif seimbang antara hari kerja dan akhir pekan dengan puncak pada hari ${hariTersibuk.label}.`,
      buktiAngka: `${hariTersibuk.label}: ${hariTersibuk.transaksi} trx · ${slotTersibuk?.label ?? '-'} (${slotTersibuk?.rentang ?? '-'} WIB)`,
    })
  }

  const ringkasanUtama =
    transaksi === 0
      ? `Belum ada transaksi pada periode ${rentang.dari} s/d ${rentang.sampai}. Tambahkan penjualan atau perluas rentang waktu untuk melihat analisis diagnostik.`
      : statusTren === 'naik'
        ? `Penjualan tumbuh ${perubahanPenjualanPct}% dibanding periode sebelumnya (${transaksi} transaksi, margin ${marginPct}%), didorong oleh performa ${produkTerlaris[0]?.nama ?? 'produk utama'}.`
        : statusTren === 'turun'
          ? `Penjualan turun ${Math.abs(perubahanPenjualanPct ?? 0)}% dibanding periode sebelumnya; faktor utama yang perlu ditangani mencakup ketersediaan stok (${korelasiStockout.length} SKU kritis/tipis) dan optimalisasi pergerakan produk lambat.`
          : `Penjualan berada pada tren stabil (${perubahanPenjualanPct !== null ? `${perubahanPenjualanPct >= 0 ? '+' : ''}${perubahanPenjualanPct}%` : 'baseline'}) dengan margin kotor ${marginPct}% dan rata-rata keranjang Rp${rataTransaksi.toLocaleString('id-ID')}.`

  // ==========================================================
  // PILAR D — PRESCRIPTIVE ANALYTICS (Rekomendasi Terprioritas)
  // ==========================================================
  const daftarRestockSegera = prediksiStok.filter((p) => p.status === 'kritis' || (p.status === 'waspada' && p.saranRestockQty > 0)).slice(0, 8)

  const daftarPromoSlowMoving: SaranPromoSlowMoving[] = semuaProduk
    .filter((p) => p.stokLayak > 0 && (p.qtyTerjual <= ambangSlow || (p.hariKeExpiryTerdekat !== null && p.hariKeExpiryTerdekat <= 14)))
    .map((p) => {
      const marginUnitPct = p.hargaJualKatalog > 0 ? ((p.hargaJualKatalog - p.hargaBeli) / p.hargaJualKatalog) * 100 : 0
      const dekatExpiry = p.hariKeExpiryTerdekat !== null && p.hariKeExpiryTerdekat <= 14
      const maksDiskonSehat = Math.max(5, Math.floor(marginUnitPct - 5))
      const saranDiskonPct = dekatExpiry ? Math.min(25, Math.max(10, maksDiskonSehat + 5)) : Math.min(15, maksDiskonSehat)
      const strategi = dekatExpiry
        ? `Flash promo / bundling cepat (sisa masa simpan ${p.hariKeExpiryTerdekat} hari) agar terhindar dari kerugian kedaluwarsa.`
        : `Bundling bersama produk laris (${produkTerlaris[0]?.nama ?? 'SKU unggulan'}) atau promo diskon ${saranDiskonPct}% untuk mencairkan modal stok mengendap.`
      return {
        productId: p.productId,
        sku: p.sku,
        nama: p.nama,
        stokLayak: p.stokLayak,
        terjual: p.qtyTerjual,
        hargaJual: p.hargaJualKatalog,
        hargaBeli: p.hargaBeli,
        hariKeExpiryTerdekat: p.hariKeExpiryTerdekat,
        saranDiskonPct,
        strategi,
      }
    })
    .sort((a, b) => (a.hariKeExpiryTerdekat ?? 999) - (b.hariKeExpiryTerdekat ?? 999) || a.terjual - b.terjual)
    .slice(0, 6)

  const rekomendasi: RekomendasiTindakan[] = []

  if (daftarRestockSegera.length > 0) {
    const totalBiaya = daftarRestockSegera.reduce((a, x) => a + x.estimasiBiayaRestock, 0)
    rekomendasi.push({
      id: 'rec-restock',
      prioritas: 'tinggi',
      kategori: 'restock',
      judul: `Segera buat PO restock untuk ${daftarRestockSegera.length} SKU prioritas`,
      alasan: `Stok layak berada di bawah reorder point (lead time 3 hari + safety stock) sehingga rawan stockout pada jam sibuk.`,
      langkah: daftarRestockSegera.slice(0, 4).map(
        (p) =>
          `Pesan ${p.saranRestockQty} ${p.satuan} ${p.nama} (stok ${p.stokLayak}${p.stokDipesan > 0 ? ` + ${p.stokDipesan} on-order` : ''}, estimasi habis ${p.daysOfCover !== null ? `${p.daysOfCover} hari` : 'segera'}).`,
      ),
      estimasiDampak: `Estimasi modal restock Rp${totalBiaya.toLocaleString('id-ID')} untuk menjaga kelancaran penjualan 14 hari ke depan.`,
      tautan: '/gudang/saran',
      labelTautan: 'Buka Saran Pembelian',
    })
  }

  const skuDekatExpiry = daftarPromoSlowMoving.filter((x) => x.hariKeExpiryTerdekat !== null && x.hariKeExpiryTerdekat <= 14)
  if (skuDekatExpiry.length > 0) {
    const nilaiTerancam = skuDekatExpiry.reduce((a, x) => a + x.stokLayak * x.hargaBeli, 0)
    rekomendasi.push({
      id: 'rec-expiry',
      prioritas: 'tinggi',
      kategori: 'kedaluwarsa',
      judul: `Prioritaskan clearance FEFO untuk ${skuDekatExpiry.length} SKU mendekati kedaluwarsa (≤14 hari)`,
      alasan: `Batch frozen food mendekati tanggal kedaluwarsa berisiko menjadi kerugian stok penuh bila tidak segera dipindahkan di rak depan.`,
      langkah: skuDekatExpiry.slice(0, 3).map(
        (p) => `${p.nama}: tawarkan diskon ${p.saranDiskonPct}% / paket hemat (sisa ${p.hariKeExpiryTerdekat} hari, ${p.stokLayak} unit).`,
      ),
      estimasiDampak: `Menyelamatkan potensi kerugian modal hingga Rp${nilaiTerancam.toLocaleString('id-ID')}.`,
      tautan: '/gudang/inventori',
      labelTautan: 'Cek Batch Inventori',
    })
  }

  const skuSlowNonExpiry = daftarPromoSlowMoving.filter((x) => x.hariKeExpiryTerdekat === null || x.hariKeExpiryTerdekat > 14)
  if (skuSlowNonExpiry.length > 0) {
    rekomendasi.push({
      id: 'rec-slow',
      kategori: 'harga_promo',
      prioritas: 'sedang',
      judul: `Bundling & aktivasi promo untuk ${skuSlowNonExpiry.length} produk slow-moving`,
      alasan: `Modal tertahan pada SKU lambat sebesar Rp${nilaiStokMengendap.toLocaleString('id-ID')} memperlambat perputaran kas toko.`,
      langkah: [
        `Buat paket bundling "${produkTerlaris[0]?.nama ?? 'Produk Laris'} + ${skuSlowNonExpiry[0].nama}" dengan potongan ${skuSlowNonExpiry[0].saranDiskonPct}% pada item pendamping.`,
        `Tampilkan di area freezer paling mudah dijangkau kasir menjelang hari ${hariTersibuk?.label ?? 'akhir pekan'}.`,
      ],
      estimasiDampak: `Mempercepat perputaran stok mengendap tanpa mengorbankan margin inti di bawah HPP.`,
      tautan: '/gudang/produk',
      labelTautan: 'Kelola Harga Produk',
    })
  }

  if (hariTersibuk && slotTersibuk && hariTersibuk.transaksi > 0) {
    rekomendasi.push({
      id: 'rec-ops',
      kategori: 'operasional',
      prioritas: 'sedang',
      judul: `Optimalkan kesiapan stok & kasir menjelang ${hariTersibuk.label} (${slotTersibuk.rentang} WIB)`,
      alasan: `Periode puncak menyerap ${slotTersibuk.transaksi} transaksi dengan konsentrasi keramaian tertinggi di hari ${hariTersibuk.label}.`,
      langkah: [
        `Lakukan pengisian ulang (refill) freezer display dari gudang minimal 1 hari sebelum ${hariTersibuk.label}.`,
        `Pastikan 5 SKU terlaris tersedia penuh dan QRIS/kembalian tunai siap sebelum jam ${slotTersibuk.rentang.split('–')[0]}:00 WIB.`,
      ],
      estimasiDampak: `Mengurangi antrean kasir dan mencegah kehilangan penjualan pada jam transaksi tertinggi.`,
      tautan: '/kasir',
      labelTautan: 'Buka Kasir',
    })
  }

  if (pelangganBerisiko.length > 0) {
    rekomendasi.push({
      id: 'rec-crm',
      kategori: 'pelanggan',
      prioritas: 'rendah',
      judul: `Hubungi ulang ${pelangganBerisiko.length} pelanggan berisiko churn via WhatsApp`,
      alasan: `Pelanggan yang sudah 31–90 hari tidak berbelanja lebih mudah diaktifkan kembali dibanding mencari pelanggan baru.`,
      langkah: [
        `Kirim pesan pengingat stok produk favorit atau bonus poin belanja lewat halaman Segmentasi Pelanggan.`,
        `Prioritaskan pelanggan tier Gold dan Silver terlebih dahulu.`,
      ],
      estimasiDampak: `Meningkatkan rasio repeat order dan porsi transaksi member (saat ini ${porsiMemberPct}%).`,
      tautan: '/pelanggan/segmen',
      labelTautan: 'Buka Segmentasi CRM',
    })
  }

  const jadwalOperasional = [
    {
      hariPuncak: hariTersibuk && hariTersibuk.transaksi > 0 ? hariTersibuk.label : 'Sabtu–Minggu',
      jamPuncak: slotTersibuk && slotTersibuk.transaksi > 0 ? `${slotTersibuk.label} (${slotTersibuk.rentang} WIB)` : '09–12 WIB',
      saranPersiapan: `Jadwalkan penerimaan PO pemasok 1–2 hari sebelum ${hariTersibuk && hariTersibuk.transaksi > 0 ? hariTersibuk.label : 'akhir pekan'} dan cek suhu freezer sebelum jam sibuk.`,
    },
  ]

  return {
    rentang,
    ringkasan: {
      penjualan,
      hpp,
      labaKotor,
      marginPct,
      transaksi,
      rataTransaksi,
      totalUnitTerjual,
      kerugianStok,
      penjualanSebelumnya,
      labaSebelumnya,
      transaksiSebelumnya,
      rataTransaksiSebelumnya,
      perubahanPenjualanPct,
      perubahanLabaPct,
      perubahanTransaksiPct,
      perubahanMarginPp,
      porsiMemberPct,
      jumlahProdukAktif: produkAktif.length,
      produkStokKritis: prediksiStok.filter((p) => p.status === 'kritis').length,
      nilaiStokMengendap,
    },
    deskriptif: {
      produkTerlaris,
      produkTerlarisQty,
      produkLambat,
      semuaProduk,
      harian,
      perHari,
      perSlotJam,
      heatmap: heatmapGrid,
      hariTersibuk: hariTersibuk && hariTersibuk.transaksi > 0 ? hariTersibuk : null,
      slotTersibuk: slotTersibuk && slotTersibuk.transaksi > 0 ? slotTersibuk : null,
      perMetodeBayar,
    },
    diagnostik: {
      statusTren,
      ringkasanUtama,
      faktor,
      korelasiStockout,
      anomaliMargin,
    },
    prediktif: {
      proyeksiPenjualan,
      ringkasanProyeksi: {
        total7Hari,
        total14Hari,
        total30Hari,
        trenHarianRp: Math.round(slope),
        arahTren,
        metode: 'Regresi tren harian (OLS teredam) + indeks musiman hari-dalam-seminggu (WIB)',
      },
      prediksiStok,
    },
    preskriptif: {
      rekomendasi,
      daftarRestockSegera,
      daftarPromoSlowMoving,
      jadwalOperasional,
    },
  }
}
