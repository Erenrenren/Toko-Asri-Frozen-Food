import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah } from '@/lib/format'
import { labelAktivitas, labelTier, linkWhatsapp } from '@/lib/loyalty'
import { hitungSegmen, perluDihubungi, saringSegmen, SEMUA_AKTIVITAS, SEMUA_TIER, type BarisSegmen } from '@/lib/segmen'
import { Badge, Banner, BarisKosong, Card, LencanaTier, PageHeader, SectionTitle, Table, btnGhostCls, btnWaCls, pilCls } from '@/components/ui'

const BATAS_DAFTAR = 200
const NADA_AKTIVITAS = {
  baru: 'info', aktif: 'sukses', berisiko: 'peringatan', tidak_aktif: 'bahaya',
} as const
const warnaSel = (n: number) => (n === 0 ? 'text-text-secondary' : 'font-semibold text-action-primary hover:underline')

export default async function SegmenPage({ searchParams }: { searchParams: Promise<{ tier?: string; aktivitas?: string }> }) {
  const { tier, aktivitas } = await searchParams
  const supabase = await createClient()
  const { data, error } = await supabase.from('pelanggan_segmen')
    .select('id, nama, telepon, tier, poin, total_belanja, jumlah_transaksi, hari_sejak_belanja, aktivitas').limit(5000)
  const semua: BarisSegmen[] = (data ?? []).map((r) => ({ ...r, total_belanja: Number(r.total_belanja), poin: Number(r.poin) })) as BarisSegmen[]
  const { perTier, perAktivitas, matriks } = hitungSegmen(semua)
  const hubungi = perluDihubungi(semua)
  const tampil = saringSegmen(semua, tier, aktivitas)
  const adaTier = SEMUA_TIER.includes(tier as never)
  const adaAktivitas = SEMUA_AKTIVITAS.includes(aktivitas as never)
  const terfilter = adaTier || adaAktivitas
  const url = (t: string, a: string) => `/pelanggan/segmen?tier=${t}&aktivitas=${a}`

  return (
    <div className="space-y-8">
      <PageHeader
        title="Segmentasi Pelanggan"
        subtitle="Tier berdasarkan total belanja; aktivitas berdasarkan belanja terakhir (WIB): aktif ≤ 30 hari, berisiko 31–90 hari, tidak aktif > 90 hari."
      />
      <Banner error={error?.message} />

      <div className="space-y-4">
        <SectionTitle keterangan="Jumlah pelanggan pada tiap kategori.">Ringkasan segmen</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {SEMUA_TIER.map((t) => (
            <Card key={t}>
              <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">{labelTier(t)}</p>
              <p className="tabular mt-2 text-h1 text-text-primary">{perTier[t]}</p>
            </Card>
          ))}
          {SEMUA_AKTIVITAS.map((a) => (
            <Card key={a}>
              <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">{labelAktivitas(a)}</p>
              <p className="tabular mt-2 text-h1 text-text-primary">{perAktivitas[a]}</p>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <SectionTitle keterangan="Klik angka untuk menyaring daftar pelanggan.">Tier × aktivitas</SectionTitle>
        <Table head={['Tier', ...SEMUA_AKTIVITAS.map(labelAktivitas)]} caption="Matriks segmen" minWidth={720}>
          {[...SEMUA_TIER].reverse().map((t) => (
            <tr key={t}>
              <td className="px-4 py-2"><LencanaTier tier={t} /></td>
              {SEMUA_AKTIVITAS.map((a) => (
                <td key={a} className="tabular px-4 py-2 text-right">
                  {matriks[t][a] > 0
                    ? <Link href={url(t, a)} className={warnaSel(matriks[t][a])}>{matriks[t][a]}</Link>
                    : <span className={warnaSel(0)}>0</span>}
                </td>
              ))}
            </tr>
          ))}
        </Table>
      </div>

      <Card>
        <div className="space-y-4">
          <div>
            <p className="text-label text-text-primary">Tier</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={url('', aktivitas ?? '')} className={pilCls(!adaTier) + ' min-h-11 w-full justify-center sm:min-h-10 sm:w-auto'}>Semua tier</Link>
              {SEMUA_TIER.map((t) => (
                <Link key={t} href={url(t, aktivitas ?? '')} className={pilCls(tier === t) + ' min-h-11 w-full justify-center sm:min-h-10 sm:w-auto'}>{labelTier(t)}</Link>
              ))}
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-label text-text-primary">Aktivitas</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={url(tier ?? '', '')} className={pilCls(!adaAktivitas) + ' min-h-11 w-full justify-center sm:min-h-10 sm:w-auto'}>Semua aktivitas</Link>
              {SEMUA_AKTIVITAS.map((a) => (
                <Link key={a} href={url(tier ?? '', a)} className={pilCls(aktivitas === a) + ' min-h-11 w-full justify-center sm:min-h-10 sm:w-auto'}>{labelAktivitas(a)}</Link>
              ))}
            </div>
          </div>
          {terfilter && (
            <div className="flex justify-end border-t border-border pt-4">
              <Link href="/pelanggan/segmen" className={btnGhostCls}>Hapus filter</Link>
            </div>
          )}
        </div>
      </Card>

      <div className="space-y-4">
        <SectionTitle keterangan="Silver/Gold yang mulai menjauh.">Perlu dihubungi</SectionTitle>
        <Table
          head={['Pelanggan', 'Tier', 'Aktivitas', 'Total belanja', 'Hari sejak belanja', 'Poin', '']}
          caption={`${hubungi.length} pelanggan prioritas`}
          minWidth={1040}
        >
          {hubungi.length === 0 && <BarisKosong colSpan={7}>Tidak ada pelanggan bernilai yang berisiko hilang.</BarisKosong>}
          {hubungi.map((p) => {
            const wa = linkWhatsapp(p.telepon, `Halo ${p.nama}, sudah lama tidak mampir ke Toko Asri. Anda masih punya ${p.poin} poin. Kami tunggu kunjungannya ya!`)
            return (
              <tr key={p.id}>
                <td className="px-4 py-2 font-medium">
                  <Link href={`/pelanggan/${p.id}`} className="text-action-primary hover:underline">{p.nama}</Link>
                </td>
                <td className="px-4 py-2"><LencanaTier tier={p.tier} /></td>
                <td className="px-4 py-2"><Badge nada={NADA_AKTIVITAS[p.aktivitas]}>{labelAktivitas(p.aktivitas)}</Badge></td>
                <td className="tabular px-4 py-2 text-right font-semibold">{formatRupiah(p.total_belanja)}</td>
                <td className="tabular px-4 py-2 text-right">{p.hari_sejak_belanja ?? '–'}</td>
                <td className="tabular px-4 py-2 text-right">{p.poin}</td>
                <td className="px-4 py-2 text-right">
                  {wa
                    ? <a href={wa} target="_blank" rel="noreferrer" className={btnWaCls}>WhatsApp</a>
                    : <span className="text-caption text-text-secondary">Tanpa telepon</span>}
                </td>
              </tr>
            )
          })}
        </Table>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-h2 text-text-primary">Daftar pelanggan{terfilter ? ' (disaring)' : ''}</h2>
          <p className="text-body-sm text-text-secondary">
            <span className="tabular font-semibold text-text-primary">{tampil.length}</span> pelanggan
          </p>
        </div>
        <Table head={['Pelanggan', 'Tier', 'Aktivitas', 'Total belanja', 'Transaksi', 'Hari sejak belanja']} caption="Daftar pelanggan" minWidth={880}>
          {tampil.length === 0 && <BarisKosong colSpan={6}>Tidak ada pelanggan pada segmen ini.</BarisKosong>}
          {tampil.slice(0, BATAS_DAFTAR).map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-2 font-medium">
                <Link href={`/pelanggan/${p.id}`} className="text-action-primary hover:underline">{p.nama}</Link>
              </td>
              <td className="px-4 py-2"><LencanaTier tier={p.tier} /></td>
              <td className="px-4 py-2"><Badge nada={NADA_AKTIVITAS[p.aktivitas]}>{labelAktivitas(p.aktivitas)}</Badge></td>
              <td className="tabular px-4 py-2 text-right font-semibold">{formatRupiah(p.total_belanja)}</td>
              <td className="tabular px-4 py-2 text-right">{p.jumlah_transaksi}</td>
              <td className="tabular px-4 py-2 text-right">{p.hari_sejak_belanja ?? '–'}</td>
            </tr>
          ))}
        </Table>
        {tampil.length > BATAS_DAFTAR && (
          <p className="text-body-sm text-status-warning">
            Menampilkan <span className="tabular font-semibold">{BATAS_DAFTAR}</span> dari <span className="tabular font-semibold">{tampil.length}</span> pelanggan. Gunakan filter untuk menyempitkan.
          </p>
        )}
      </div>
    </div>
  )
}
