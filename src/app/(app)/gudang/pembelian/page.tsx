import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { Badge, BarisKosong, PageHeader, SectionTitle, Stat, Table, btnCls } from '@/components/ui'
import { STATUS_PO } from '@/lib/po-status'

export default async function PembelianPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('purchase_orders')
    .select('id, status, created_at, suppliers(nama), purchase_order_items(qty_pesan, harga_beli)')
    .order('created_at', { ascending: false })

  const daftar = data ?? []
  const jumlah = (status: string) => daftar.filter((po) => po.status === status).length
  const totalSemua = daftar.reduce((akumulasi, po) => {
    const items = po.purchase_order_items as { qty_pesan: number; harga_beli: number }[]
    return akumulasi + items.reduce((a, i) => a + i.qty_pesan * Number(i.harga_beli), 0)
  }, 0)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Pesanan Pembelian"
        subtitle="Daftar pesanan ke pemasok dan status penerimaan barang."
      >
        <Link href="/gudang/pembelian/baru" className={btnCls}>PO baru</Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat judul="Total PO">{daftar.length}</Stat>
        <Stat judul="Menunggu barang" nada="peringatan">{jumlah('dipesan')}</Stat>
        <Stat judul="Sudah diterima" nada="sukses">{jumlah('diterima')}</Stat>
        <Stat judul="Total nilai PO">{formatRupiah(totalSemua)}</Stat>
      </div>

      <section className="space-y-4">
        <SectionTitle keterangan="Buka PO untuk melihat item dan mencatat penerimaan barang.">
          Daftar pesanan
        </SectionTitle>
        <Table
          caption="Pesanan pembelian terbaru"
          head={['Tanggal', 'Pemasok', 'Jumlah item', 'Total', 'Status', 'Aksi']}
          minWidth={760}
        >
          {daftar.length === 0 && <BarisKosong colSpan={6}>Belum ada pesanan pembelian.</BarisKosong>}
          {daftar.map((po) => {
            const items = po.purchase_order_items as { qty_pesan: number; harga_beli: number }[]
            const total = items.reduce((a, i) => a + i.qty_pesan * Number(i.harga_beli), 0)
            const st = STATUS_PO[po.status]
            return (
              <tr key={po.id}>
                <td className="px-4 py-2 tabular text-right">{formatTanggal(po.created_at)}</td>
                <td className="px-4 py-2 font-medium">{(po.suppliers as unknown as { nama: string })?.nama ?? '–'}</td>
                <td className="px-4 py-2 tabular text-right">{items.length}</td>
                <td className="px-4 py-2 tabular text-right font-medium">{formatRupiah(total)}</td>
                <td className="px-4 py-2"><Badge nada={st.nada}>{st.teks}</Badge></td>
                <td className="px-4 py-2">
                  <Link href={`/gudang/pembelian/${po.id}`} className="text-label font-semibold text-action-primary hover:underline">Buka</Link>
                </td>
              </tr>
            )
          })}
        </Table>
      </section>
    </div>
  )
}
