import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Badge, Banner, BarisKosong, Card, Field, PageHeader, SectionTitle, Table, btnCls, btnGhostCls, inputCls } from '@/components/ui'
import { simpanPemasok, ubahAktifPemasok } from './actions'

type SP = { edit?: string; error?: string; ok?: string }

export default async function PemasokPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { edit, error, ok } = await searchParams
  const supabase = await createClient()
  const { data: daftar } = await supabase.from('suppliers').select('*').order('nama')
  const sedangDiubah = daftar?.find((s) => s.id === edit)
  return (
    <div className="space-y-8">
      <PageHeader
        title="Master Pemasok"
        subtitle="Data pemasok frozen food yang dipakai saat membuat pesanan pembelian."
      />
      <Banner error={error} ok={ok} />

      <Card>
        <div className="space-y-4">
          <SectionTitle keterangan="Field bertanda * wajib diisi.">
            {sedangDiubah ? 'Ubah pemasok' : 'Tambah pemasok'}
          </SectionTitle>
          <form action={simpanPemasok} key={sedangDiubah?.id ?? 'baru'} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" defaultValue={sedangDiubah?.id ?? ''} />
            <Field label="Nama pemasok *"><input name="nama" required defaultValue={sedangDiubah?.nama} className={inputCls} /></Field>
            <Field label="Nama kontak"><input name="kontak" defaultValue={sedangDiubah?.kontak ?? ''} className={inputCls} /></Field>
            <Field label="Telepon"><input name="telepon" inputMode="tel" defaultValue={sedangDiubah?.telepon ?? ''} className={inputCls + ' tabular'} /></Field>
            <Field label="Alamat"><input name="alamat" defaultValue={sedangDiubah?.alamat ?? ''} className={inputCls} /></Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button className={btnCls}>{sedangDiubah ? 'Simpan perubahan' : 'Tambah pemasok'}</button>
              {sedangDiubah && <Link href="/gudang/pemasok" className={btnGhostCls + ' self-center'}>Batal</Link>}
            </div>
          </form>
        </div>
      </Card>

      <section className="space-y-4">
        <SectionTitle keterangan="Nonaktifkan pemasok yang sudah tidak dipakai.">Daftar pemasok</SectionTitle>
        <Table
          caption="Seluruh pemasok"
          head={['Nama', 'Kontak', 'Telepon', 'Status', 'Aksi']}
          minWidth={720}
        >
          {(daftar ?? []).length === 0 && <BarisKosong colSpan={5}>Belum ada pemasok terdaftar.</BarisKosong>}
          {(daftar ?? []).map((s) => (
            <tr key={s.id} className={s.aktif ? '' : 'text-text-secondary'}>
              <td className="px-4 py-2 font-medium">{s.nama}</td>
              <td className="px-4 py-2">{s.kontak ?? '–'}</td>
              <td className="px-4 py-2 tabular">{s.telepon ?? '–'}</td>
              <td className="px-4 py-2"><Badge nada={s.aktif ? 'sukses' : 'netral'}>{s.aktif ? 'Aktif' : 'Nonaktif'}</Badge></td>
              <td className="px-4 py-2">
                <div className="flex flex-wrap gap-2">
                  <Link href={`/gudang/pemasok?edit=${s.id}`} className={btnGhostCls}>Ubah</Link>
                  <form action={ubahAktifPemasok}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="aktif" value={String(!s.aktif)} />
                    <button className={btnGhostCls}>{s.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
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
