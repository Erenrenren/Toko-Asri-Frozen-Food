import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Banner, Badge, BarisKosong, Card, Field, PageHeader, SectionTitle, Table, btnCls, btnDangerCls, btnGhostCls, inputCls } from '@/components/ui'
import { hapusLokasi, simpanLokasi } from './actions'

type SP = { edit?: string; error?: string; ok?: string }

export default async function LokasiPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { edit, error, ok } = await searchParams
  const supabase = await createClient()
  const { data: daftar } = await supabase.from('storage_locations').select('*').order('nama')
  const l = daftar?.find((x) => x.id === edit)
  return (
    <div className="space-y-8">
      <PageHeader
        title="Lokasi Penyimpanan"
        subtitle="Freezer, chiller, dan rak beserta rentang suhunya (°C). Dipakai saat mencatat batch penerimaan."
      />
      <Banner error={error} ok={ok} />

      <Card>
        <div className="space-y-4">
          <SectionTitle keterangan="Field bertanda * wajib diisi.">
            {l ? 'Ubah lokasi' : 'Tambah lokasi'}
          </SectionTitle>
          <form action={simpanLokasi} key={l?.id ?? 'baru'} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="id" defaultValue={l?.id ?? ''} />
            <Field label="Nama *"><input name="nama" required defaultValue={l?.nama} className={inputCls} /></Field>
            <Field label="Tipe *">
              <select name="tipe" defaultValue={l?.tipe ?? 'freezer'} className={inputCls}>
                <option value="freezer">Freezer</option>
                <option value="chiller">Chiller</option>
                <option value="kering">Kering</option>
              </select>
            </Field>
            <Field label="Suhu min (°C)"><input name="suhu_min" type="number" step="0.1" defaultValue={l?.suhu_min ?? ''} className={inputCls + ' tabular text-right'} /></Field>
            <Field label="Suhu maks (°C)"><input name="suhu_maks" type="number" step="0.1" defaultValue={l?.suhu_maks ?? ''} className={inputCls + ' tabular text-right'} /></Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
              <button className={btnCls}>{l ? 'Simpan perubahan' : 'Tambah lokasi'}</button>
              {l && <Link href="/gudang/lokasi" className={btnGhostCls + ' self-center'}>Batal</Link>}
            </div>
          </form>
        </div>
      </Card>

      <section className="space-y-4">
        <SectionTitle keterangan="Suhu simpan ditandai dengan badge sesuai tipe lokasi.">Daftar lokasi simpan</SectionTitle>
        <Table
          caption="Lokasi penyimpanan gudang"
          head={['Nama', 'Tipe', 'Rentang suhu', 'Aksi']}
          minWidth={720}
        >
          {(daftar ?? []).length === 0 && <BarisKosong colSpan={4}>Belum ada lokasi simpan terdaftar.</BarisKosong>}
          {(daftar ?? []).map((x) => {
            const nadaSuhu = x.tipe === 'freezer' ? 'suhu-freezer' : x.tipe === 'chiller' ? 'suhu-chiller' : 'suhu-kering'
            const teksSuhu = x.tipe === 'freezer' ? 'Freezer' : x.tipe === 'chiller' ? 'Chiller' : 'Kering'
            return (
              <tr key={x.id}>
                <td className="px-4 py-2 font-medium">{x.nama}</td>
                <td className="px-4 py-2"><Badge nada={nadaSuhu}>{teksSuhu}</Badge></td>
                <td className="px-4 py-2 tabular text-right">{x.suhu_min ?? '–'} s/d {x.suhu_maks ?? '–'} °C</td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/gudang/lokasi?edit=${x.id}`} className={btnGhostCls}>Ubah</Link>
                    <form action={hapusLokasi}>
                      <input type="hidden" name="id" value={x.id} />
                      <button className={btnDangerCls}>Hapus</button>
                    </form>
                  </div>
                </td>
              </tr>
            )
          })}
        </Table>
      </section>
    </div>
  )
}
