import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah } from '@/lib/format'
import { Badge, Banner, BarisKosong, Card, Field, PageHeader, SectionTitle, Table, btnCls, btnGhostCls, inputCls } from '@/components/ui'
import { simpanProduk, ubahAktifProduk } from './actions'

type SP = { edit?: string; error?: string; ok?: string }

export default async function ProdukPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { edit, error, ok } = await searchParams
  const supabase = await createClient()
  const [{ data: produk }, { data: pemasok }] = await Promise.all([
    supabase.from('products').select('*, suppliers(nama)').order('nama'),
    supabase.from('suppliers').select('id, nama').eq('aktif', true).order('nama'),
  ])
  const p = produk?.find((x) => x.id === edit)
  return (
    <div className="space-y-8">
      <PageHeader
        title="Master Produk"
        subtitle="Kelola harga, pemasok, stok minimum, dan jumlah pesan ulang tiap produk."
      />
      <Banner error={error} ok={ok} />

      <Card>
        <div className="space-y-4">
          <SectionTitle keterangan="Field bertanda * wajib diisi.">
            {p ? 'Ubah produk' : 'Tambah produk'}
          </SectionTitle>
          <form action={simpanProduk} key={p?.id ?? 'baru'} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="id" defaultValue={p?.id ?? ''} />
            <Field label="SKU *"><input name="sku" required defaultValue={p?.sku} className={inputCls} /></Field>
            <div className="sm:col-span-2"><Field label="Nama produk *"><input name="nama" required defaultValue={p?.nama} className={inputCls} /></Field></div>
            <Field label="Satuan"><input name="satuan" defaultValue={p?.satuan ?? 'pcs'} className={inputCls} /></Field>
            <Field label="Pemasok">
              <select name="supplier_id" defaultValue={p?.supplier_id ?? ''} className={inputCls}>
                <option value="">— belum ada —</option>
                {(pemasok ?? []).map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
              </select>
            </Field>
            <Field label="Harga beli (Rp) *">
              <input name="harga_beli" type="number" min="0" step="1" required defaultValue={p?.harga_beli ?? 0} className={inputCls + ' tabular text-right'} />
            </Field>
            <Field label="Harga jual (Rp) *">
              <input name="harga_jual" type="number" min="0" step="1" required defaultValue={p?.harga_jual ?? 0} className={inputCls + ' tabular text-right'} />
            </Field>
            <Field label="Stok minimum *">
              <input name="min_stock" type="number" min="0" step="1" required defaultValue={p?.min_stock ?? 0} className={inputCls + ' tabular text-right'} />
            </Field>
            <Field label="Jumlah pesan ulang *">
              <input name="reorder_qty" type="number" min="1" step="1" required defaultValue={p?.reorder_qty ?? 1} className={inputCls + ' tabular text-right'} />
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
              <button className={btnCls}>{p ? 'Simpan perubahan' : 'Tambah produk'}</button>
              {p && <Link href="/gudang/produk" className={btnGhostCls + ' self-center'}>Batal</Link>}
            </div>
          </form>
        </div>
      </Card>

      <section className="space-y-4">
        <SectionTitle keterangan="Harga ditampilkan dalam Rupiah.">Daftar produk</SectionTitle>
        <Table
          caption="Seluruh produk, termasuk yang nonaktif"
          head={['SKU', 'Produk', 'Pemasok', 'Harga beli', 'Harga jual', 'Min / Pesan ulang', 'Status', 'Aksi']}
          minWidth={1040}
        >
          {(produk ?? []).length === 0 && <BarisKosong colSpan={8}>Belum ada produk terdaftar.</BarisKosong>}
          {(produk ?? []).map((x) => (
            <tr key={x.id} className={x.aktif ? '' : 'text-text-secondary'}>
              <td className="px-4 py-2 text-caption">{x.sku}</td>
              <td className="px-4 py-2 font-medium">{x.nama}</td>
              <td className="px-4 py-2">{x.suppliers?.nama ?? '–'}</td>
              <td className="px-4 py-2 tabular text-right">{formatRupiah(Number(x.harga_beli))}</td>
              <td className="px-4 py-2 tabular text-right">{formatRupiah(Number(x.harga_jual))}</td>
              <td className="px-4 py-2 tabular text-right">{x.min_stock} / {x.reorder_qty}</td>
              <td className="px-4 py-2"><Badge nada={x.aktif ? 'sukses' : 'netral'}>{x.aktif ? 'Aktif' : 'Nonaktif'}</Badge></td>
              <td className="px-4 py-2">
                <div className="flex flex-wrap gap-2">
                  <Link href={`/gudang/produk?edit=${x.id}`} className={btnGhostCls}>Ubah</Link>
                  <form action={ubahAktifProduk}>
                    <input type="hidden" name="id" value={x.id} />
                    <input type="hidden" name="aktif" value={String(!x.aktif)} />
                    <button className={btnGhostCls}>{x.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  )
}
