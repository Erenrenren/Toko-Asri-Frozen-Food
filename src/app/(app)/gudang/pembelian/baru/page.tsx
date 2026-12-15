import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Banner, Card, EmptyState, Field, PageHeader, SectionTitle, Table, btnCls, inputCls } from '@/components/ui'
import { buatPo } from '../actions'

export default async function PoBaruPage({ searchParams }: { searchParams: Promise<{ supplier?: string; error?: string }> }) {
  const { supplier, error } = await searchParams
  const supabase = await createClient()
  const { data: pemasok } = await supabase.from('suppliers').select('id, nama').eq('aktif', true).order('nama')
  const { data: produk } = supplier
    ? await supabase.from('products').select('id, sku, nama, satuan, harga_beli, reorder_qty').eq('supplier_id', supplier).eq('aktif', true).order('nama')
    : { data: [] }

  return (
    <div className="space-y-8">
      <PageHeader
        kembali={
          <Link href="/gudang/pembelian" className="inline-flex items-center gap-2 text-caption font-semibold text-action-primary hover:underline">
            <ArrowLeft aria-hidden className="size-4" />
            Semua pesanan pembelian
          </Link>
        }
        title="Pesanan Pembelian Baru"
        subtitle="Pilih pemasok, lalu isi harga beli dan jumlah produk yang dipesan."
      />
      <Banner error={error} />

      <Card>
        <div className="space-y-4">
          <SectionTitle keterangan="Hanya pemasok aktif yang ditampilkan.">Langkah 1 · Pemasok</SectionTitle>
          <form className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Field label="Pemasok">
                <select name="supplier" defaultValue={supplier ?? ''} className={inputCls}>
                  <option value="">— pilih —</option>
                  {(pemasok ?? []).map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
                </select>
              </Field>
            </div>
            <button className={btnCls}>Tampilkan produk</button>
          </form>
        </div>
      </Card>

      {!supplier && (
        <Card>
          <EmptyState
            judul="Pemasok belum dipilih"
            teks="Pilih pemasok pada langkah pertama untuk melihat produk yang bisa dipesan."
          />
        </Card>
      )}

      {supplier && (produk ?? []).length === 0 && (
        <Card>
          <EmptyState
            judul="Belum ada produk aktif"
            teks="Pemasok ini belum memiliki produk aktif. Tambahkan produk terlebih dahulu."
          />
        </Card>
      )}

      {supplier && (produk ?? []).length > 0 && (
        <form action={buatPo} className="space-y-4">
          <input type="hidden" name="supplier_id" value={supplier} />
          <SectionTitle keterangan="Isi jumlah pesan untuk produk yang dibutuhkan. Field kosong tidak akan dipesan.">
            Langkah 2 · Item pesanan
          </SectionTitle>
          <Table
            caption="Produk aktif dari pemasok terpilih"
            head={['Produk', 'Harga beli (Rp)', 'Jumlah pesan']}
            minWidth={720}
          >
            {(produk ?? []).map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2">
                  <div className="flex flex-col gap-2">
                    <span className="font-medium">{p.nama}</span>
                    <span className="text-caption text-text-secondary">
                      {p.sku} · saran pesan ulang <span className="tabular">{p.reorder_qty} {p.satuan}</span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-2">
                  <input name={`harga_${p.id}`} type="number" min="0" step="1" defaultValue={Number(p.harga_beli)} className={inputCls + ' w-28 tabular text-right md:w-32'} />
                </td>
                <td className="px-4 py-2">
                  <input name={`qty_${p.id}`} type="number" min="0" step="1" placeholder="0" className={inputCls + ' w-28 tabular text-right md:w-32'} />
                </td>
              </tr>
            ))}
          </Table>
          <Card className="sticky bottom-4 z-20 flex flex-col gap-4 shadow-pop md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="text-title text-text-primary">Total pesanan</p>
              <p className="text-body-sm text-text-secondary">Total = Σ (harga beli × jumlah pesan). Angka final muncul setelah PO draft dibuat.</p>
            </div>
            <button className={btnCls}>Buat PO draft</button>
          </Card>
        </form>
      )}
    </div>
  )
}
