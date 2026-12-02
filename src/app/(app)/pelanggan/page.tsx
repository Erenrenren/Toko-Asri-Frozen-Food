import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { bersihkanPencarian, polaTelepon } from '@/lib/pelanggan'
import { Badge, Banner, BarisKosong, Card, Field, LencanaTier, PageHeader, Table, btnCls, btnGhostCls, btnSoftCls, inputCls, pilCls } from '@/components/ui'
import { simpanPelanggan, ubahAktifPelanggan } from './actions'

type SP = { q?: string; tier?: string; edit?: string; error?: string; ok?: string }
const TIERS = ['reguler', 'silver', 'gold'] as const
const BATAS = 100

export default async function PelangganPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { q = '', tier, edit, error, ok } = await searchParams
  const supabase = await createClient()
  const cari = bersihkanPencarian(q)
  const filterTier = TIERS.find((t) => t === tier)

  let kueri = supabase.from('customers')
    .select('id, nama, telepon, email, alamat, catatan, aktif, poin, total_belanja, jumlah_transaksi, terakhir_belanja, tier')
    .order('nama').limit(BATAS)
  if (cari) {
    const tel = polaTelepon(cari)
    kueri = kueri.or(tel.length >= 3 ? `nama.ilike.%${cari}%,telepon.ilike.%${tel}%` : `nama.ilike.%${cari}%`)
  }
  if (filterTier) kueri = kueri.eq('tier', filterTier)
  const { data: daftar } = await kueri
  const sedangDiubah = edit
    ? (daftar ?? []).find((c) => c.id === edit) ?? (await supabase.from('customers').select('*').eq('id', edit).maybeSingle()).data
    : null

  const urlTier = (t?: string) => `/pelanggan?${new URLSearchParams({ ...(cari ? { q: cari } : {}), ...(t ? { tier: t } : {}) })}`
  return (
    <div className="space-y-8">
      <PageHeader
        title="Pelanggan"
        subtitle="Data pelanggan, poin, dan tier loyalitas. 1 poin per Rp10.000; Silver mulai Rp500.000, Gold mulai Rp2.000.000 total belanja."
      >
        <Link href={sedangDiubah ? '/pelanggan' : '#form-pelanggan'} className={btnCls}>
          <Plus aria-hidden className="size-4" />
          Tambah pelanggan
        </Link>
      </PageHeader>
      <Banner error={error} ok={ok} />

      <section id="form-pelanggan" className="scroll-mt-8">
        <Card>
          <div className="space-y-4">
            <div>
              <h2 className="text-h2 text-text-primary">{sedangDiubah ? 'Ubah pelanggan' : 'Tambah pelanggan'}</h2>
              <p className="mt-2 text-body-sm text-text-secondary">Kolom bertanda * wajib diisi.</p>
            </div>
            <form action={simpanPelanggan} key={sedangDiubah?.id ?? 'baru'} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="id" defaultValue={sedangDiubah?.id ?? ''} />
              <Field label="Nama *" htmlFor="pelanggan-nama">
                <input id="pelanggan-nama" name="nama" required defaultValue={sedangDiubah?.nama} className={inputCls} />
              </Field>
              <Field label="Telepon / WhatsApp" htmlFor="pelanggan-telepon">
                <input id="pelanggan-telepon" name="telepon" inputMode="tel" defaultValue={sedangDiubah?.telepon ?? ''} placeholder="0812…" className={inputCls} />
              </Field>
              <Field label="Email" htmlFor="pelanggan-email">
                <input id="pelanggan-email" name="email" type="email" defaultValue={sedangDiubah?.email ?? ''} className={inputCls} />
              </Field>
              <Field label="Alamat" htmlFor="pelanggan-alamat">
                <input id="pelanggan-alamat" name="alamat" defaultValue={sedangDiubah?.alamat ?? ''} className={inputCls} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Catatan" htmlFor="pelanggan-catatan">
                  <input id="pelanggan-catatan" name="catatan" defaultValue={sedangDiubah?.catatan ?? ''} className={inputCls} />
                </Field>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button className={btnSoftCls}>{sedangDiubah ? 'Simpan perubahan' : 'Tambah pelanggan'}</button>
                {sedangDiubah && <Link href="/pelanggan" className={btnGhostCls + ' self-center'}>Batal</Link>}
              </div>
            </form>
          </div>
        </Card>
      </section>

      <Card>
        <form className="flex flex-col gap-4 md:flex-row md:items-end">
          <div className="min-w-0 flex-1">
            <Field label="Cari nama atau telepon" htmlFor="pelanggan-cari">
              <input id="pelanggan-cari" name="q" defaultValue={cari} placeholder="Cari nama atau nomor telepon" className={inputCls} />
            </Field>
          </div>
          {filterTier && <input type="hidden" name="tier" value={filterTier} />}
          <button className={btnGhostCls}>
            <Search aria-hidden className="size-4" />
            Cari
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          {[undefined, ...TIERS].map((t) => (
            <Link key={t ?? 'semua'} href={urlTier(t)}
              className={pilCls(filterTier === t) + ' min-h-11 w-full justify-center sm:min-h-10 sm:w-auto'}>
              {t ? t[0].toUpperCase() + t.slice(1) : 'Semua tier'}
            </Link>
          ))}
        </div>
      </Card>

      <Table
        caption={`Daftar pelanggan · ${daftar?.length ?? 0} ditampilkan`}
        head={['Nama', 'Kontak', 'Tier', 'Poin', 'Total belanja', 'Transaksi', 'Terakhir belanja', 'Status', 'Aksi']}
        minWidth={1040}
      >
        {(daftar ?? []).length === 0 && (
          <BarisKosong colSpan={9}>
            {cari || filterTier
              ? 'Tidak ada pelanggan yang cocok dengan pencarian atau filter ini.'
              : 'Belum ada pelanggan. Tambahkan pelanggan pertama melalui form di atas.'}
          </BarisKosong>
        )}
        {(daftar ?? []).map((c) => (
          <tr key={c.id} className={c.aktif ? '' : 'text-text-secondary'}>
            <td className="px-4 py-2">
              <Link href={`/pelanggan/${c.id}`} className="font-semibold text-action-primary hover:underline">{c.nama}</Link>
            </td>
            <td className="px-4 py-2">
              <span className="tabular block">{c.telepon ?? '–'}</span>
              {c.email && <span className="block text-caption text-text-secondary">{c.email}</span>}
            </td>
            <td className="px-4 py-2"><LencanaTier tier={c.tier} /></td>
            <td className="tabular px-4 py-2 text-right">{c.poin}</td>
            <td className="tabular px-4 py-2 text-right font-semibold">{formatRupiah(Number(c.total_belanja))}</td>
            <td className="tabular px-4 py-2 text-right">{c.jumlah_transaksi}</td>
            <td className="tabular px-4 py-2 text-right">{c.terakhir_belanja ? formatTanggal(c.terakhir_belanja) : '–'}</td>
            <td className="px-4 py-2">
              <Badge nada={c.aktif ? 'sukses' : 'netral'}>{c.aktif ? 'Aktif' : 'Nonaktif'}</Badge>
            </td>
            <td className="px-4 py-2">
              <div className="flex flex-wrap justify-end gap-2">
                <Link href={`/pelanggan/${c.id}`} className={btnGhostCls}>Detail</Link>
                <Link href={`/pelanggan?edit=${c.id}`} className={btnGhostCls}>Ubah</Link>
                <form action={ubahAktifPelanggan}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="aktif" value={String(!c.aktif)} />
                  <button className={btnGhostCls}>{c.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                </form>
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {(daftar ?? []).length >= BATAS && (
        <p className="text-body-sm text-status-warning">
          Menampilkan <span className="tabular font-semibold">{BATAS}</span> pelanggan pertama. Persempit pencarian untuk melihat sisanya.
        </p>
      )}
    </div>
  )
}
