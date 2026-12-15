import { createClient } from '@/lib/supabase/server'
import {
  hariIniWib,
  hitungAnalitik,
  selesaikanRentangAnalitik,
  type HasilAnalitik,
  type RawAdjustment,
  type RawBatch,
  type RawCustomer,
  type RawOnOrder,
  type RawProduk,
  type RawSale,
  type RawSaleItem,
} from '@/lib/analitik'

const num = (v: unknown) => Number(v ?? 0)

export async function muatAnalitikDariSupabase(params: {
  p?: string
  dari?: string
  sampai?: string
}): Promise<{ hasil: HasilAnalitik; galat?: string }> {
  const rentang = selesaikanRentangAnalitik(params)
  const supabase = await createClient()

  // Batas timestamp WIB (UTC+7) mencakup periode pembanding + periode aktif
  const mulaiIso = `${rentang.bandingDari}T00:00:00+07:00`
  const akhirIso = `${rentang.sampai}T23:59:59.999+07:00`

  const [prodRes, batchRes, salesRes, adjRes, custRes, poRes] = await Promise.all([
    supabase
      .from('products')
      .select('id, sku, nama, satuan, harga_beli, harga_jual, min_stock, reorder_qty, aktif, suppliers(nama)')
      .order('nama'),
    supabase
      .from('batches')
      .select('id, product_id, qty, tgl_kedaluwarsa, tgl_masuk, harga_beli')
      .gt('qty', 0),
    supabase
      .from('sales')
      .select('id, total, metode, customer_id, created_at')
      .gte('created_at', mulaiIso)
      .lte('created_at', akhirIso)
      .order('created_at', { ascending: true })
      .limit(10000),
    supabase
      .from('stock_adjustments')
      .select('product_id, qty_sebelum, qty_sesudah, alasan, nilai, created_at')
      .gte('created_at', `${rentang.dari}T00:00:00+07:00`)
      .lte('created_at', akhirIso)
      .limit(5000),
    supabase
      .from('customers')
      .select('id, nama, tier, aktif, total_belanja, jumlah_transaksi, terakhir_belanja')
      .limit(5000),
    supabase
      .from('purchase_orders')
      .select('id, status, purchase_order_items(product_id, qty_pesan, qty_diterima)')
      .eq('status', 'dipesan'),
  ])

  const salesRows = (salesRes.data ?? []) as Array<{
    id: string
    total: number | string
    metode: string
    customer_id: string | null
    created_at: string
  }>

  // Ambil sale_items secara bertahap agar aman untuk jumlah transaksi besar di URL query Supabase
  const saleIds = salesRows.map((s) => s.id)
  const saleItems: RawSaleItem[] = []
  let saleItemsError: string | undefined

  const CHUNK = 200
  for (let i = 0; i < saleIds.length; i += CHUNK) {
    const slice = saleIds.slice(i, i + CHUNK)
    const { data, error } = await supabase
      .from('sale_items')
      .select('sale_id, product_id, qty, harga_jual, hpp_satuan')
      .in('sale_id', slice)
    if (error) {
      saleItemsError = error.message
      break
    }
    for (const row of data ?? []) {
      saleItems.push({
        sale_id: String(row.sale_id),
        product_id: String(row.product_id),
        qty: num(row.qty),
        harga_jual: num(row.harga_jual),
        hpp_satuan: num(row.hpp_satuan),
      })
    }
  }

  const galat =
    prodRes.error?.message ??
    batchRes.error?.message ??
    salesRes.error?.message ??
    adjRes.error?.message ??
    custRes.error?.message ??
    poRes.error?.message ??
    saleItemsError

  const produk: RawProduk[] = (prodRes.data ?? []).map((p) => {
    const sup = p.suppliers as { nama?: string } | { nama?: string }[] | null
    const supplierNama = Array.isArray(sup) ? sup[0]?.nama ?? null : sup?.nama ?? null
    return {
      id: String(p.id),
      sku: String(p.sku),
      nama: String(p.nama),
      satuan: String(p.satuan),
      harga_beli: num(p.harga_beli),
      harga_jual: num(p.harga_jual),
      min_stock: num(p.min_stock),
      reorder_qty: num(p.reorder_qty),
      aktif: Boolean(p.aktif),
      supplier_nama: supplierNama,
    }
  })

  const batches: RawBatch[] = (batchRes.data ?? []).map((b) => ({
    id: String(b.id),
    product_id: String(b.product_id),
    qty: num(b.qty),
    tgl_kedaluwarsa: String(b.tgl_kedaluwarsa),
    tgl_masuk: b.tgl_masuk ? String(b.tgl_masuk) : undefined,
    harga_beli: b.harga_beli != null ? num(b.harga_beli) : null,
  }))

  const sales: RawSale[] = salesRows.map((s) => ({
    id: String(s.id),
    total: num(s.total),
    metode: String(s.metode),
    customer_id: s.customer_id ? String(s.customer_id) : null,
    created_at: String(s.created_at),
  }))

  const adjustments: RawAdjustment[] = (adjRes.data ?? []).map((a) => ({
    product_id: String(a.product_id),
    qty_sebelum: num(a.qty_sebelum),
    qty_sesudah: num(a.qty_sesudah),
    alasan: String(a.alasan),
    nilai: num(a.nilai),
    created_at: String(a.created_at),
  }))

  const customers: RawCustomer[] = (custRes.data ?? []).map((c) => ({
    id: String(c.id),
    nama: String(c.nama),
    tier: (c.tier === 'gold' || c.tier === 'silver' ? c.tier : 'reguler') as RawCustomer['tier'],
    aktif: Boolean(c.aktif),
    total_belanja: num(c.total_belanja),
    jumlah_transaksi: num(c.jumlah_transaksi),
    terakhir_belanja: c.terakhir_belanja ? String(c.terakhir_belanja) : null,
  }))

  const onOrder: RawOnOrder[] = []
  for (const po of poRes.data ?? []) {
    const items = (po.purchase_order_items ?? []) as Array<{
      product_id: string
      qty_pesan: number | string
      qty_diterima: number | string
    }>
    for (const it of items) {
      const sisa = Math.max(0, num(it.qty_pesan) - num(it.qty_diterima))
      if (sisa > 0) onOrder.push({ product_id: String(it.product_id), qty_sisa: sisa })
    }
  }

  const hasil = hitungAnalitik({
    rentang,
    hariIniWib: hariIniWib(),
    produk,
    batches,
    sales,
    saleItems,
    adjustments,
    customers,
    onOrder,
  })

  return { hasil, galat }
}
