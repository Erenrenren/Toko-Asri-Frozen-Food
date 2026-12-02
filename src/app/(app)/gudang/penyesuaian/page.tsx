import { createClient } from '@/lib/supabase/server'
import { expiryStatus, hariIniJakarta, type StatusKedaluwarsa } from '@/lib/expiry'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { Badge, Banner, BarisKosong, PageHeader, SectionTitle, Table, btnDangerCls, btnGhostCls, inputCls, nadaBatch } from '@/components/ui'
import { sesuaikanStok } from './actions'

const waktu = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })

const TEKS_BATCH: Record<StatusKedaluwarsa, string> = {
  aman: 'Aman',
  hampir: 'Hampir kedaluwarsa',
  kedaluwarsa: 'Kedaluwarsa',
}

export default async function PenyesuaianPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams
  const supabase = await createClient()
  const [{ data: batch }, { data: riwayat }] = await Promise.all([
    supabase.from('batches').select('id, kode_batch, qty, tgl_kedaluwarsa, products(nama, satuan), storage_locations(nama)')
      .gt('qty', 0).order('tgl_kedaluwarsa'),
    supabase.from('stock_adjustments')
      .select('id, qty_sebelum, qty_sesudah, alasan, catatan, nilai, created_at, batches(kode_batch), products(nama)')
      .order('created_at', { ascending: false }).limit(20),
  ])
  const hariIni = hariIniJakarta()
  return (
    <div className="space-y-8">
      <PageHeader
        title="Penyesuaian Stok"
        subtitle="Catat barang rusak, kedaluwarsa, hilang, atau koreksi stok opname. Setiap perubahan tersimpan di riwayat."
      />
      <Banner error={error} ok={ok} />

      <section className="space-y-4">
        <SectionTitle keterangan="Masukkan jumlah stok baru. Gunakan tombol bahaya hanya untuk batch yang sudah kedaluwarsa.">
          Sesuaikan batch
        </SectionTitle>
        <Table
          caption="Batch dengan stok tersedia"
          head={['Produk', 'Batch', 'Lokasi', 'Qty saat ini', 'Kedaluwarsa', 'Status batch', 'Penyesuaian']}
          minWidth={1120}
        >
          {(batch ?? []).length === 0 && <BarisKosong colSpan={7}>Tidak ada batch dengan stok tersedia.</BarisKosong>}
          {(batch ?? []).map((b) => {
            const prod = b.products as unknown as { nama: string; satuan: string } | null
            const lok = b.storage_locations as unknown as { nama: string } | null
            const statusBatch = expiryStatus(b.tgl_kedaluwarsa, hariIni)
            const kadaluarsa = statusBatch === 'kedaluwarsa'
            return (
              <tr key={b.id} className={kadaluarsa ? 'bg-status-error-soft/50' : ''}>
                <td className="px-4 py-2 font-medium">{prod?.nama ?? '–'}</td>
                <td className="px-4 py-2 text-caption">{b.kode_batch}</td>
                <td className="px-4 py-2">{lok?.nama ?? '–'}</td>
                <td className="px-4 py-2 tabular text-right">{b.qty} {prod?.satuan}</td>
                <td className="px-4 py-2 tabular text-right">{formatTanggal(b.tgl_kedaluwarsa)}</td>
                <td className="px-4 py-2"><Badge nada={nadaBatch(statusBatch)}>{TEKS_BATCH[statusBatch]}</Badge></td>
                <td className="px-4 py-2">
                  <div className="flex flex-col gap-2">
                    <form action={sesuaikanStok} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="batch_id" value={b.id} />
                      <input name="qty_baru" type="number" min={0} step={1} required placeholder="Qty baru" aria-label={`Qty baru ${b.kode_batch}`} className={inputCls + ' w-24 tabular text-right'} />
                      <select name="alasan" defaultValue={kadaluarsa ? 'kedaluwarsa' : 'rusak'} className={inputCls + ' w-32'} aria-label="Alasan">
                        <option value="rusak">Rusak</option>
                        <option value="kedaluwarsa">Kedaluwarsa</option>
                        <option value="hilang">Hilang</option>
                        <option value="koreksi">Koreksi</option>
                      </select>
                      <input name="catatan" placeholder="Catatan" className={inputCls + ' w-36'} aria-label="Catatan" />
                      <button className={btnGhostCls}>Simpan</button>
                    </form>
                    {kadaluarsa && (
                      <form action={sesuaikanStok}>
                        <input type="hidden" name="batch_id" value={b.id} />
                        <input type="hidden" name="qty_baru" value="0" />
                        <input type="hidden" name="alasan" value="kedaluwarsa" />
                        <button className={btnDangerCls}>Buang semua ({b.qty})</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </Table>
      </section>

      <section className="space-y-4">
        <SectionTitle keterangan="20 penyesuaian terakhir.">Riwayat penyesuaian</SectionTitle>
        <Table
          caption="Riwayat perubahan stok"
          head={['Waktu', 'Produk', 'Batch', 'Sebelum', 'Sesudah', 'Alasan', 'Nilai', 'Catatan']}
          minWidth={1040}
        >
          {(riwayat ?? []).length === 0 && <BarisKosong colSpan={8}>Belum ada penyesuaian.</BarisKosong>}
          {(riwayat ?? []).map((r) => {
            const nadaAlasan = r.alasan === 'kedaluwarsa' ? 'bahaya' : r.alasan === 'koreksi' ? 'info' : 'peringatan'
            const rugi = Number(r.nilai) > 0
            return (
              <tr key={r.id}>
                <td className="px-4 py-2 tabular text-right">{waktu.format(new Date(r.created_at))}</td>
                <td className="px-4 py-2">{(r.products as unknown as { nama: string } | null)?.nama ?? '–'}</td>
                <td className="px-4 py-2 text-caption">{(r.batches as unknown as { kode_batch: string } | null)?.kode_batch ?? '–'}</td>
                <td className="px-4 py-2 tabular text-right">{r.qty_sebelum}</td>
                <td className="px-4 py-2 tabular text-right">{r.qty_sesudah}</td>
                <td className="px-4 py-2"><Badge nada={nadaAlasan}>{r.alasan.charAt(0).toUpperCase() + r.alasan.slice(1)}</Badge></td>
                <td className={`px-4 py-2 tabular text-right font-semibold ${rugi ? 'text-status-error' : 'text-status-success'}`}>
                  {rugi ? '−' : '+'}{formatRupiah(Math.abs(Number(r.nilai)))}
                </td>
                <td className="px-4 py-2">{r.catatan ?? '–'}</td>
              </tr>
            )
          })}
        </Table>
      </section>
    </div>
  )
}
