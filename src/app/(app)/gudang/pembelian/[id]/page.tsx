import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { Badge, Banner, Card, PageHeader, SectionTitle, Table, btnCls, btnDangerCls, inputCls } from '@/components/ui'
import { terimaBarang, ubahStatusPo } from '../actions'
import { STATUS_PO } from '@/lib/po-status'

export default async function PoDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { id } = await params
  const { error, ok } = await searchParams
  const supabase = await createClient()
  const { data: po } = await supabase.from('purchase_orders')
    .select('id, status, created_at, suppliers(nama, telepon), purchase_order_items(id, qty_pesan, qty_diterima, harga_beli, products(nama, sku, satuan))')
    .eq('id', id).maybeSingle()
  if (!po) notFound()
  const { data: lokasi } = await supabase.from('storage_locations').select('id, nama, tipe, suhu_min, suhu_maks').order('nama')
  const items = (po.purchase_order_items as unknown as { id: string; qty_pesan: number; qty_diterima: number; harga_beli: number; products: { nama: string; sku: string; satuan: string } }[])
  const total = items.reduce((a, i) => a + i.qty_pesan * Number(i.harga_beli), 0)
  const st = STATUS_PO[po.status]
  const sup = po.suppliers as unknown as { nama: string; telepon: string | null }
  const adaTerima = items.some((i) => i.qty_diterima > 0)

  return (
    <div className="space-y-8">
      <PageHeader
        kembali={
          <Link href="/gudang/pembelian" className="inline-flex flex-wrap items-center gap-2 text-caption font-semibold text-action-primary hover:underline">
            <ArrowLeft aria-hidden className="size-4" />
            <span>Pembelian</span>
            <span aria-hidden className="text-text-secondary">/</span>
            <span>Detail PO</span>
          </Link>
        }
        title="Detail Pesanan Pembelian"
        subtitle={`Pemasok ${sup.nama} · Dibuat ${formatTanggal(po.created_at)}${sup.telepon ? ` · Telp ${sup.telepon}` : ''}`}
      >
        {po.status === 'draft' && (
          <form action={ubahStatusPo}>
            <input type="hidden" name="id" value={po.id} />
            <input type="hidden" name="status" value="dipesan" />
            <button className={btnCls}>Tandai sudah dipesan</button>
          </form>
        )}
        {(po.status === 'draft' || po.status === 'dipesan') && !adaTerima && (
          <form action={ubahStatusPo}>
            <input type="hidden" name="id" value={po.id} />
            <input type="hidden" name="status" value="dibatalkan" />
            <button className={btnDangerCls}>Batalkan PO</button>
          </form>
        )}
      </PageHeader>
      <Banner error={error} ok={ok} />

      <Card>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <div className="text-caption uppercase tracking-wide text-text-secondary">Pemasok</div>
            <div className="text-title text-text-primary">{sup.nama}</div>
            {sup.telepon && <div className="text-caption tabular text-text-secondary">{sup.telepon}</div>}
          </div>
          <div className="space-y-2">
            <div className="text-caption uppercase tracking-wide text-text-secondary">Status</div>
            <div><Badge nada={st.nada}>{st.teks}</Badge></div>
          </div>
          <div className="space-y-2">
            <div className="text-caption uppercase tracking-wide text-text-secondary">Total pesanan</div>
            <div className="text-title tabular text-text-primary">{formatRupiah(total)}</div>
          </div>
          <div className="space-y-2">
            <div className="text-caption uppercase tracking-wide text-text-secondary">Dibuat</div>
            <div className="text-title tabular text-text-primary">{formatTanggal(po.created_at)}</div>
          </div>
        </div>
      </Card>

      {po.status === 'dipesan' ? (
        <form action={terimaBarang} className="space-y-4">
          <input type="hidden" name="po_id" value={po.id} />
          <SectionTitle keterangan="Setiap penerimaan membentuk batch baru. Kode batch, lokasi, dan tanggal kedaluwarsa wajib diisi.">
            Penerimaan barang
          </SectionTitle>
          <Table
            caption="Penerimaan per item — boleh sebagian"
            head={['Produk', 'Dipesan', 'Sudah diterima', 'Diterima sekarang', 'Kode batch', 'Lokasi simpan', 'Kedaluwarsa']}
            minWidth={1120}
          >
            {items.map((i) => {
              const sisa = i.qty_pesan - i.qty_diterima
              return (
                <tr key={i.id}>
                  <td className="px-4 py-2">
                    <div className="flex flex-col gap-2">
                      <span className="font-medium">{i.products.nama}</span>
                      <span className="text-caption text-text-secondary">{i.products.sku} · {i.products.satuan}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 tabular text-right">{i.qty_pesan} {i.products.satuan}</td>
                  <td className="px-4 py-2 tabular text-right">{i.qty_diterima}</td>
                  {sisa > 0 ? (
                    <>
                      <td className="px-4 py-2">
                        <input type="hidden" name="item_id" value={i.id} />
                        <input name={`qty_${i.id}`} type="number" min="0" max={sisa} step="1" placeholder={`maks ${sisa}`} className={inputCls + ' w-24 tabular text-right'} />
                      </td>
                      <td className="px-4 py-2"><input name={`kode_${i.id}`} className={inputCls + ' w-32'} /></td>
                      <td className="px-4 py-2">
                        <select name={`lokasi_${i.id}`} className={inputCls}>
                          {(lokasi ?? []).map((l) => <option key={l.id} value={l.id}>{l.nama} ({l.suhu_min ?? '–'}/{l.suhu_maks ?? '–'}°C)</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2"><input name={`exp_${i.id}`} type="date" className={inputCls + ' tabular'} /></td>
                    </>
                  ) : (
                    <td colSpan={4} className="px-4 py-2"><Badge nada="sukses">Lengkap</Badge></td>
                  )}
                </tr>
              )
            })}
          </Table>
          <Card className="sticky bottom-4 z-20 flex flex-col gap-4 shadow-pop md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="text-title text-text-primary">Catat penerimaan</p>
              <p className="text-body-sm text-text-secondary">Periksa kembali jumlah, kode batch, lokasi, dan tanggal kedaluwarsa sebelum menyimpan.</p>
            </div>
            <button className={btnCls}>Catat penerimaan barang</button>
          </Card>
        </form>
      ) : (
        <section className="space-y-4">
          <SectionTitle keterangan="Rincian item dan subtotal sesuai pesanan.">Item pesanan</SectionTitle>
          <Table
            caption="Rincian item PO"
            head={['Produk', 'Dipesan', 'Diterima', 'Harga beli', 'Subtotal']}
            minWidth={720}
          >
            {items.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2 font-medium">{i.products.nama}</td>
                <td className="px-4 py-2 tabular text-right">{i.qty_pesan} {i.products.satuan}</td>
                <td className="px-4 py-2 tabular text-right">{i.qty_diterima}</td>
                <td className="px-4 py-2 tabular text-right">{formatRupiah(Number(i.harga_beli))}</td>
                <td className="px-4 py-2 tabular text-right font-medium">{formatRupiah(i.qty_pesan * Number(i.harga_beli))}</td>
              </tr>
            ))}
          </Table>
          <Card className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="text-caption uppercase tracking-wide text-text-secondary">Total pesanan</div>
            <div className="text-h2 tabular text-text-primary">{formatRupiah(total)}</div>
          </Card>
        </section>
      )}
    </div>
  )
}
