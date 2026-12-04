import { createClient } from '@/lib/supabase/server'
import { formatTanggal } from '@/lib/format'
import { Badge, Banner, BarisKosong, PageHeader, SectionTitle, Stat, Table, btnCls, btnGhostCls } from '@/components/ui'
import { abaikanSaran, bukaKembaliSaran, buatPoDariSaran } from './actions'

export default async function SaranPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams
  const supabase = await createClient()
  const { data: saran } = await supabase
    .from('purchase_suggestions')
    .select('id, qty_disarankan, created_at, product_id, products(nama, sku, satuan, min_stock, suppliers(nama))')
    .eq('status', 'terbuka').order('created_at')
  const { data: diabaikan } = await supabase
    .from('purchase_suggestions')
    .select('id, qty_disarankan, products(nama, satuan)')
    .eq('status', 'diabaikan').order('created_at')
  const ids = (saran ?? []).map((s) => s.product_id)
  const { data: batch } = ids.length
    ? await supabase.from('batches').select('product_id, qty').in('product_id', ids)
    : { data: [] as { product_id: string; qty: number }[] }
  const stok = new Map<string, number>()
  for (const b of batch ?? []) stok.set(b.product_id, (stok.get(b.product_id) ?? 0) + b.qty)

  const terbuka = saran ?? []
  const ditunda = diabaikan ?? []
  const totalQty = terbuka.reduce((a, s) => a + s.qty_disarankan, 0)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Saran Pembelian"
        subtitle="Produk yang stoknya mencapai atau berada di bawah minimum. Saran dibuat otomatis oleh sistem."
      />
      <Banner error={error} ok={ok} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat judul="Saran terbuka">{terbuka.length}</Stat>
        <Stat judul="Total qty disarankan" nada="peringatan">{totalQty}</Stat>
        <Stat judul="Saran diabaikan">{ditunda.length}</Stat>
      </div>

      <section className="space-y-4">
        <SectionTitle keterangan="Buat PO untuk saran yang ingin dipesan, atau abaikan sementara.">
          Saran terbuka
        </SectionTitle>
        <Table
          caption="Saran berdasarkan stok minimum"
          head={['Produk', 'Pemasok', 'Stok saat ini', 'Minimum', 'Disarankan pesan', 'Sejak', 'Aksi']}
          minWidth={960}
        >
          {terbuka.length === 0 && <BarisKosong colSpan={7}>Tidak ada saran: semua stok di atas minimum.</BarisKosong>}
          {terbuka.map((s) => {
            const p = s.products as unknown as { nama: string; satuan: string; min_stock: number; suppliers: { nama: string } | null }
            return (
              <tr key={s.id}>
                <td className="px-4 py-2 font-medium">{p.nama}</td>
                <td className="px-4 py-2">
                  {p.suppliers ? p.suppliers.nama : <Badge nada="bahaya">Belum ada pemasok</Badge>}
                </td>
                <td className="px-4 py-2 tabular text-right">{stok.get(s.product_id) ?? 0} {p.satuan}</td>
                <td className="px-4 py-2 tabular text-right">{p.min_stock}</td>
                <td className="px-4 py-2 tabular text-right font-semibold">{s.qty_disarankan} {p.satuan}</td>
                <td className="px-4 py-2 tabular text-right">{formatTanggal(s.created_at)}</td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-2">
                    <form action={buatPoDariSaran}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className={btnCls} disabled={!p.suppliers}>Buat PO</button>
                    </form>
                    <form action={abaikanSaran}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className={btnGhostCls}>Abaikan</button>
                    </form>
                  </div>
                </td>
              </tr>
            )
          })}
        </Table>
      </section>

      {ditunda.length > 0 && (
        <section className="space-y-4">
          <SectionTitle keterangan="Tidak muncul lagi sampai stok produk pulih di atas minimum.">
            Saran diabaikan
          </SectionTitle>
          <Table caption="Saran yang ditunda" head={['Produk', 'Disarankan pesan', 'Aksi']} minWidth={560}>
            {ditunda.map((s) => {
              const p = s.products as unknown as { nama: string; satuan: string }
              return (
                <tr key={s.id}>
                  <td className="px-4 py-2 font-medium">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.nama}
                      <Badge nada="netral">Diabaikan</Badge>
                    </div>
                  </td>
                  <td className="px-4 py-2 tabular text-right">{s.qty_disarankan} {p.satuan}</td>
                  <td className="px-4 py-2">
                    <form action={bukaKembaliSaran}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className={btnGhostCls}>Buka kembali</button>
                    </form>
                  </td>
                </tr>
              )
            })}
          </Table>
        </section>
      )}
    </div>
  )
}
