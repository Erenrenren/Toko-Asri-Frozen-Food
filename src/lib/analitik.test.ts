import { describe, expect, test } from 'vitest'
import {
  hitungAnalitik,
  selesaikanRentangAnalitik,
  type DatasetAnalitik,
} from './analitik'
import { buatFallbackRuleBased } from './analitik-ai'

function sampleDataset(): DatasetAnalitik {
  const rentang = selesaikanRentangAnalitik({ p: '7-hari' }, new Date('2026-12-15T05:00:00Z'))
  return {
    rentang,
    hariIniWib: '2026-12-15',
    produk: [
      {
        id: 'p1',
        sku: 'NGT-500',
        nama: 'Nugget Ayam 500 g',
        satuan: 'pack',
        harga_beli: 28000,
        harga_jual: 36000,
        min_stock: 20,
        reorder_qty: 40,
        aktif: true,
        supplier_nama: 'PT Boga Beku',
      },
      {
        id: 'p2',
        sku: 'DMP-250',
        nama: 'Dumpling Ayam 250 g',
        satuan: 'pack',
        harga_beli: 18000,
        harga_jual: 25000,
        min_stock: 15,
        reorder_qty: 30,
        aktif: true,
        supplier_nama: 'PT Boga Beku',
      },
      {
        id: 'p3',
        sku: 'SLM-300',
        nama: 'Salmon Fillet 300 g',
        satuan: 'pack',
        harga_beli: 85000,
        harga_jual: 110000,
        min_stock: 5,
        reorder_qty: 10,
        aktif: true,
        supplier_nama: 'CV Laut Segar',
      },
    ],
    batches: [
      // p1 stok sangat tipis (5 pack) -> kritis
      { id: 'b1', product_id: 'p1', qty: 5, tgl_kedaluwarsa: '2027-03-01', harga_beli: 28000 },
      // p2 stok 20 pack tetapi hampir kedaluwarsa (7 hari) & slow moving
      { id: 'b2', product_id: 'p2', qty: 20, tgl_kedaluwarsa: '2026-12-22', harga_beli: 18000 },
      // p3 stok aman (30 pack) dan expiry panjang
      { id: 'b3', product_id: 'p3', qty: 30, tgl_kedaluwarsa: '2027-05-01', harga_beli: 85000 },
      // batch kedaluwarsa tidak boleh dihitung stok layak
      { id: 'b4', product_id: 'p1', qty: 50, tgl_kedaluwarsa: '2026-12-14', harga_beli: 28000 },
    ],
    sales: [
      // Periode aktif (2026-12-09 .. 2026-12-15)
      { id: 's1', total: 360000, metode: 'qris', customer_id: 'c1', created_at: '2026-12-12T03:30:00Z' }, // Sabtu 10:30 WIB
      { id: 's2', total: 470000, metode: 'tunai', customer_id: 'c1', created_at: '2026-12-12T04:15:00Z' }, // Sabtu 11:15 WIB
      { id: 's3', total: 360000, metode: 'qris', customer_id: null, created_at: '2026-12-14T09:00:00Z' }, // Senin 16:00 WIB
      // Periode pembanding (2026-12-02 .. 2026-12-08)
      { id: 's0', total: 1800000, metode: 'tunai', customer_id: 'c1', created_at: '2026-12-05T03:00:00Z' },
    ],
    saleItems: [
      { sale_id: 's1', product_id: 'p1', qty: 10, harga_jual: 36000, hpp_satuan: 28000 },
      { sale_id: 's2', product_id: 'p1', qty: 10, harga_jual: 36000, hpp_satuan: 28000 },
      { sale_id: 's2', product_id: 'p3', qty: 1, harga_jual: 110000, hpp_satuan: 85000 },
      { sale_id: 's3', product_id: 'p1', qty: 10, harga_jual: 36000, hpp_satuan: 28000 },
      { sale_id: 's0', product_id: 'p1', qty: 50, harga_jual: 36000, hpp_satuan: 28000 },
    ],
    adjustments: [
      { product_id: 'p2', qty_sebelum: 22, qty_sesudah: 20, alasan: 'kedaluwarsa', nilai: 36000, created_at: '2026-12-13T05:00:00Z' },
    ],
    customers: [
      {
        id: 'c1',
        nama: 'Bu Sinta',
        tier: 'gold',
        aktif: true,
        total_belanja: 3500000,
        jumlah_transaksi: 12,
        terakhir_belanja: '2026-12-12T04:15:00Z',
      },
      {
        id: 'c2',
        nama: 'Pak Joko',
        tier: 'silver',
        aktif: true,
        total_belanja: 800000,
        jumlah_transaksi: 4,
        terakhir_belanja: '2026-10-20T04:00:00Z', // 56 hari lalu -> berisiko churn
      },
    ],
    onOrder: [{ product_id: 'p1', qty_sisa: 10 }],
  }
}

describe('selesaikanRentangAnalitik', () => {
  const now = new Date('2026-12-15T05:00:00Z') // 12:00 WIB

  test('preset 7, 30, 90 hari menghasilkan durasi & periode pembanding tepat', () => {
    const r7 = selesaikanRentangAnalitik({ p: '7-hari' }, now)
    expect(r7.dari).toBe('2026-12-09')
    expect(r7.sampai).toBe('2026-12-15')
    expect(r7.jumlahHari).toBe(7)
    expect(r7.bandingDari).toBe('2026-12-02')
    expect(r7.bandingSampai).toBe('2026-12-08')

    const r90 = selesaikanRentangAnalitik({ p: '90-hari' }, now)
    expect(r90.jumlahHari).toBe(90)
  })

  test('rentang kustom valid dipakai; rentang terbalik fallback ke 30 hari', () => {
    const ok = selesaikanRentangAnalitik({ p: 'custom', dari: '2026-11-01', sampai: '2026-11-10' }, now)
    expect(ok.kode).toBe('custom')
    expect(ok.jumlahHari).toBe(10)
    expect(ok.bandingDari).toBe('2026-10-22')
    expect(ok.bandingSampai).toBe('2026-10-31')

    const invalid = selesaikanRentangAnalitik({ p: 'custom', dari: '2026-11-10', sampai: '2026-11-01' }, now)
    expect(invalid.kode).toBe('30-hari')
  })
})

describe('hitungAnalitik 4 pilar', () => {
  test('menghitung descriptive, diagnostic, predictive, dan prescriptive secara konsisten', () => {
    const hasil = hitungAnalitik(sampleDataset())

    // Descriptive
    expect(hasil.ringkasan.penjualan).toBe(1190000)
    expect(hasil.ringkasan.transaksi).toBe(3)
    expect(hasil.ringkasan.kerugianStok).toBe(36000)
    expect(hasil.deskriptif.produkTerlaris[0]?.sku).toBe('NGT-500')
    expect(hasil.deskriptif.produkTerlaris[0]?.qtyTerjual).toBe(30)
    expect(hasil.deskriptif.produkLambat.some((p) => p.sku === 'DMP-250')).toBe(true)
    expect(hasil.deskriptif.hariTersibuk?.label).toBe('Sabtu')
    expect(hasil.deskriptif.slotTersibuk?.rentang).toBe('09–12')
    expect(hasil.deskriptif.heatmap).toHaveLength(42)

    // Diagnostic: penjualan turun dari 1.800.000 ke 1.190.000 & stockout p1 terdeteksi
    expect(hasil.diagnostik.statusTren).toBe('turun')
    expect(hasil.diagnostik.korelasiStockout.some((k) => k.sku === 'NGT-500')).toBe(true)
    expect(hasil.diagnostik.faktor.some((f) => f.kategori === 'stockout')).toBe(true)
    expect(hasil.diagnostik.faktor.some((f) => f.kategori === 'kerugian_stok')).toBe(true)

    // Predictive: p1 status kritis (stok layak 5, batch b4 kedaluwarsa diabaikan), PO 10 diperhitungkan
    const predP1 = hasil.prediktif.prediksiStok.find((p) => p.sku === 'NGT-500')
    expect(predP1?.stokLayak).toBe(5)
    expect(predP1?.stokDipesan).toBe(10)
    expect(predP1?.status).toBe('kritis')
    expect(predP1!.saranRestockQty).toBeGreaterThan(0)
    expect(hasil.prediktif.proyeksiPenjualan).toHaveLength(30)
    expect(hasil.prediktif.proyeksiPenjualan.every((t) => t.prediksi >= 0 && t.batasBawah >= 0)).toBe(true)

    // Prescriptive: ada rekomendasi restock + clearance expiry p2
    expect(hasil.preskriptif.rekomendasi.some((r) => r.kategori === 'restock')).toBe(true)
    expect(hasil.preskriptif.rekomendasi.some((r) => r.kategori === 'kedaluwarsa')).toBe(true)
    expect(hasil.preskriptif.daftarPromoSlowMoving.some((p) => p.sku === 'DMP-250')).toBe(true)
  })

  test('aman menghadapi dataset kosong tanpa NaN', () => {
    const rentang = selesaikanRentangAnalitik({ p: '30-hari' }, new Date('2026-12-15T05:00:00Z'))
    const hasil = hitungAnalitik({
      rentang,
      hariIniWib: '2026-12-15',
      produk: [],
      batches: [],
      sales: [],
      saleItems: [],
      adjustments: [],
      customers: [],
      onOrder: [],
    })
    expect(hasil.ringkasan.penjualan).toBe(0)
    expect(hasil.ringkasan.marginPct).toBe(0)
    expect(hasil.prediktif.ringkasanProyeksi.total30Hari).toBe(0)
    expect(Number.isNaN(hasil.ringkasan.rataTransaksi)).toBe(false)
  })

  test('fallback rule-based AI menjawab ringkasan & Q&A kontekstual', () => {
    const hasil = hitungAnalitik(sampleDataset())
    const ringkas = buatFallbackRuleBased(hasil, 'ringkasan')
    expect(ringkas.sumber).toBe('rule-based')
    expect(ringkas.ringkasanEksekutif).toContain('Nugget Ayam 500 g')
    expect(ringkas.rekomendasiUtama.length).toBeGreaterThan(0)

    const tanyaStok = buatFallbackRuleBased(hasil, 'tanya', 'Produk apa yang harus di-restock?')
    expect(tanyaStok.jawaban).toContain('Nugget Ayam 500 g')

    const tanyaPromo = buatFallbackRuleBased(hasil, 'tanya', 'Bagaimana strategi promo produk kedaluwarsa?')
    expect(tanyaPromo.jawaban).toContain('Dumpling Ayam 250 g')
  })
})
