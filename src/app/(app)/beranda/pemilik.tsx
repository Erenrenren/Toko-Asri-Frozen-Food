import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  ArrowUpRight, Calculator, CircleDollarSign, ClipboardCheck, Clock, Coins, Lightbulb, PackageX,
  PiggyBank, Receipt, ShieldAlert, ShieldCheck, ShoppingCart, Truck, UserPlus, Users, Wallet,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah } from '@/lib/format'
import { perubahan, tindakanPerluDiambil, waktuRelatif } from '@/lib/dashboard'
import { labelAktivitas, labelTier } from '@/lib/loyalty'
import { rentangPeriode, type KodePeriode } from '@/lib/periode'
import { hitungSegmen, perluDihubungi, SEMUA_AKTIVITAS, SEMUA_TIER, type BarisSegmen } from '@/lib/segmen'
import { inisial } from '@/lib/nav'
import {
  Alert, Badge, EmptyState, KpiCard, LencanaTier, PageHeader, pilCls, SectionTitle, Table,
} from '@/components/ui'
import { GrafikHarian, type TitikHarian } from '@/components/grafik'
import { Tren } from '@/components/tren'
import { PerluTindakan } from '@/components/perlu-tindakan'

export const PERIODE: { kode: KodePeriode; label: string }[] = [
  { kode: 'hari-ini', label: 'Hari ini' },
  { kode: '7-hari', label: '7 hari' },
  { kode: '30-hari', label: '30 hari' },
  { kode: 'bulan-ini', label: 'Bulan ini' },
]

// Ikon dan warna aktivitas lintas modul (jenis berasal dari database; hanya tampilannya yang diatur di sini).
const AKTIVITAS: Record<string, { ikon: ReactNode; warna: string }> = {
  penjualan: { ikon: <ShoppingCart className="size-4" />, warna: 'bg-action-soft text-action-primary' },
  penyesuaian_stok: { ikon: <ClipboardCheck className="size-4" />, warna: 'bg-status-warning-soft text-status-warning' },
  saran_pembelian: { ikon: <Lightbulb className="size-4" />, warna: 'bg-stock-available-soft text-stock-available' },
  po_dibuat: { ikon: <Truck className="size-4" />, warna: 'bg-surface-muted text-text-secondary' },
  pelanggan_baru: { ikon: <UserPlus className="size-4" />, warna: 'bg-status-info-soft text-status-info' },
}

type Ringkasan = {
  penjualan: number; hpp: number; laba_kotor: number; transaksi: number; transaksi_member: number; rata_transaksi: number
  kerugian_stok: number; penjualan_sebelumnya: number; laba_sebelumnya: number; transaksi_sebelumnya: number; pelanggan_baru: number
}
type Stok = {
  nilai_persediaan: number; nilai_kedaluwarsa: number; produk_aktif: number; produk_di_bawah_minimum: number; produk_habis: number
  saran_terbuka: number; batch_hampir_kedaluwarsa: number; nilai_hampir_kedaluwarsa: number; batch_kedaluwarsa: number
  po_menunggu: number; nilai_po_menunggu: number
}
type Teratas = { customer_id: string; nama: string; tier: 'reguler' | 'silver' | 'gold'; transaksi: number; belanja: number; poin: number }
type Aktivitas = { waktu: string; jenis: string; judul: string; rincian: string; tautan: string }
type ProdukLaporan = { product_id: string; nama: string; qty_terjual: number; penjualan: number; laba_kotor: number }
type Integritas = { kode: string; nama: string; ok: boolean; jumlah_masalah: number; contoh: string }


const num = (v: unknown) => Number(v ?? 0)

function Panel({ judul, ikon, tautan, galat, children, className = '', indeks = 0 }: {
  judul: string; ikon?: ReactNode; tautan?: { href: string; label: string }; galat?: string; children: ReactNode; className?: string; indeks?: number
}) {
  return (
    <section className={`reveal min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-card md:p-6 ${className}`} style={{ '--i': indeks } as React.CSSProperties}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-title text-text-primary">
          {ikon && <span aria-hidden className="text-action-primary">{ikon}</span>}
          {judul}
        </h2>
        {tautan && (
          <Link href={tautan.href} className="inline-flex items-center gap-1 text-caption font-semibold text-action-primary transition hover:text-action-primary-hover hover:underline">
            {tautan.label}<ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        )}
      </div>
      {galat ? <Alert error={galat} /> : children}
    </section>
  )
}

const Baris = ({ label, nilai, href }: { label: string; nilai: ReactNode; href?: string }) => {
  const isi = (
    <>
      <span className="min-w-0 text-body-sm text-text-secondary">{label}</span>
      <span className="tabular shrink-0 whitespace-nowrap text-right text-label font-semibold text-text-primary">{nilai}</span>
    </>
  )
  const cls = 'flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition hover:bg-action-soft/60'
  return href
    ? <Link href={href} className={cls}>{isi}</Link>
    : <div className={cls}>{isi}</div>
}

export async function BerandaPemilik({ periode, nama }: { periode: KodePeriode; nama: string }) {
  const supabase = await createClient()
  const { dari, sampai } = rentangPeriode(periode)
  // Grafik minimal 7 hari agar tidak hanya satu batang pada periode "hari ini"
  const grafik = periode === 'hari-ini' ? rentangPeriode('7-hari') : { dari, sampai }

  const [rg, st, hr, pr, tp, ak, ig, sg] = await Promise.all([
    supabase.rpc('dashboard_ringkasan', { p_dari: dari, p_sampai: sampai }),
    supabase.rpc('dashboard_stok'),
    supabase.rpc('laporan_keuangan', { p_dari: grafik.dari, p_sampai: grafik.sampai }),
    supabase.rpc('laporan_produk', { p_dari: dari, p_sampai: sampai }),
    supabase.rpc('pelanggan_teratas', { p_dari: dari, p_sampai: sampai, p_limit: 5 }),
    supabase.rpc('aktivitas_terbaru', { p_limit: 15 }),
    supabase.rpc('cek_integritas'),
    supabase.from('pelanggan_segmen').select('id, nama, telepon, tier, aktivitas, poin, total_belanja, jumlah_transaksi, hari_sejak_belanja').limit(5000),
  ])

  const r = (rg.data as Ringkasan[] | null)?.[0]
  const s = (st.data as Stok[] | null)?.[0]
  const harian: TitikHarian[] = ((hr.data as TitikHarian[] | null) ?? []).map((x) => ({ ...x, penjualan: num(x.penjualan), laba_kotor: num(x.laba_kotor) }))
  const produk = ((pr.data as ProdukLaporan[] | null) ?? []).slice(0, 5)
  const teratas = (tp.data as Teratas[] | null) ?? []
  const aktivitas = (ak.data as Aktivitas[] | null) ?? []
  const integritas = (ig.data as Integritas[] | null) ?? []
  const segmenRows: BarisSegmen[] = ((sg.data ?? []) as BarisSegmen[]).map((x) => ({ ...x, total_belanja: num(x.total_belanja), poin: num(x.poin) }))
  const { perTier, perAktivitas } = hitungSegmen(segmenRows)
  const hubungi = perluDihubungi(segmenRows)
  const integritasMasalah = integritas.filter((x) => !x.ok).length

  const tindakan = tindakanPerluDiambil({
    saranTerbuka: num(s?.saran_terbuka), batchKedaluwarsa: num(s?.batch_kedaluwarsa), batchHampir: num(s?.batch_hampir_kedaluwarsa),
    poMenunggu: num(s?.po_menunggu), pelangganPerluDihubungi: hubungi.length, produkHabis: num(s?.produk_habis), integritasMasalah,
  })
  const porsiMember = r && r.transaksi > 0 ? Math.round((r.transaksi_member / r.transaksi) * 100) : 0

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Halo, ${nama}`}
        subtitle={`Ringkasan toko · ${dari === sampai ? dari : `${dari} s/d ${sampai}`} (WIB)`}
      >
        <nav aria-label="Periode" className="flex flex-wrap gap-2">
          {PERIODE.map((x) => (
            <Link key={x.kode} href={`/?p=${x.kode}`} aria-current={periode === x.kode ? 'true' : undefined} className={pilCls(periode === x.kode)}>{x.label}</Link>
          ))}
        </nav>
      </PageHeader>

      <Alert error={rg.error?.message} />
      {r && (
        <section aria-label="Ringkasan penjualan" className="space-y-4">
          <SectionTitle>Ringkasan penjualan</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard indeks={1} judul="Penjualan" nilai={formatRupiah(num(r.penjualan))} ikon={<Wallet className="size-5" />}
              keterangan={<span className="inline-flex flex-wrap items-center gap-2"><Tren p={perubahan(num(r.penjualan), num(r.penjualan_sebelumnya))} />vs periode sebelumnya</span>} />
            <KpiCard indeks={2} judul="Laba kotor" nilai={formatRupiah(num(r.laba_kotor))} ikon={<Coins className="size-5" />} nada="sukses"
              keterangan={<span className="inline-flex flex-wrap items-center gap-2"><Tren p={perubahan(num(r.laba_kotor), num(r.laba_sebelumnya))} />vs periode sebelumnya</span>} />
            <KpiCard indeks={3} judul="Transaksi" nilai={String(r.transaksi)} ikon={<Receipt className="size-5" />}
              keterangan={<span className="inline-flex flex-wrap items-center gap-2"><Tren p={perubahan(r.transaksi, r.transaksi_sebelumnya)} />vs periode sebelumnya</span>} />
            <KpiCard indeks={4} judul="Rata-rata per transaksi" nilai={formatRupiah(num(r.rata_transaksi))} ikon={<Calculator className="size-5" />} />
            <KpiCard indeks={5} judul="Transaksi berpelanggan" nilai={`${porsiMember}%`} ikon={<Users className="size-5" />} keterangan={`${r.transaksi_member} dari ${r.transaksi} transaksi`} />
            <KpiCard indeks={6} judul="Pelanggan baru" nilai={String(r.pelanggan_baru)} ikon={<UserPlus className="size-5" />} />
            <KpiCard indeks={7} judul="Kerugian stok" nilai={formatRupiah(num(r.kerugian_stok))} ikon={<PackageX className="size-5" />} nada="bahaya" keterangan="Rusak, kedaluwarsa, hilang" />
            <KpiCard indeks={8} judul="Laba setelah kerugian" nilai={formatRupiah(num(r.laba_kotor) - num(r.kerugian_stok))} ikon={<PiggyBank className="size-5" />} nada={num(r.laba_kotor) - num(r.kerugian_stok) < 0 ? 'bahaya' : 'sukses'} />
          </div>
        </section>
      )}

      <PerluTindakan tindakan={tindakan} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <GrafikHarian data={harian} judul={`Penjualan dan laba kotor per hari (${grafik.dari === grafik.sampai ? grafik.dari : `${grafik.dari} s/d ${grafik.sampai}`})`} />
        </div>
        <Panel indeks={9} judul="Stok dan rantai pasok" ikon={<Truck className="size-4" />} tautan={{ href: '/gudang/inventori', label: 'Inventori' }} galat={st.error?.message}>
          {s && <div className="-mx-2 divide-y divide-border">
            <Baris label="Nilai persediaan (layak jual)" nilai={formatRupiah(num(s.nilai_persediaan))} />
            <Baris label="Nilai stok kedaluwarsa" nilai={formatRupiah(num(s.nilai_kedaluwarsa))} href="/gudang/penyesuaian" />
            <Baris label="Produk di bawah stok minimum" nilai={`${s.produk_di_bawah_minimum} dari ${s.produk_aktif}`} href="/gudang/saran" />
            <Baris label="Produk habis (stok layak 0)" nilai={s.produk_habis} href="/gudang/inventori" />
            <Baris label="Batch hampir kedaluwarsa (≤ 14 hari)" nilai={`${s.batch_hampir_kedaluwarsa} · ${formatRupiah(num(s.nilai_hampir_kedaluwarsa))}`} href="/gudang/inventori?f=hampir" />
            <Baris label="Pesanan pembelian menunggu" nilai={`${s.po_menunggu} · ${formatRupiah(num(s.nilai_po_menunggu))}`} href="/gudang/pembelian" />
          </div>}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel indeks={10} judul="Pelanggan" ikon={<Users className="size-4" />} tautan={{ href: '/pelanggan/segmen', label: 'Segmentasi' }} galat={sg.error?.message}>
          <div className="mb-4 flex flex-wrap gap-2">
            {SEMUA_TIER.map((t) => (
              <span key={t} className="rounded-full bg-surface-muted px-2 py-2 text-caption text-text-secondary">
                {labelTier(t)} <b className="tabular font-semibold text-text-primary">{perTier[t]}</b>
              </span>
            ))}
            {SEMUA_AKTIVITAS.map((a) => (
              <span key={a} className="rounded-full bg-action-soft px-2 py-2 text-caption text-action-primary">
                {labelAktivitas(a)} <b className="tabular font-semibold">{perAktivitas[a]}</b>
              </span>
            ))}
          </div>
          <h3 className="mb-2 text-caption font-semibold uppercase tracking-wide text-text-secondary">Teratas periode ini</h3>
          {tp.error ? <Alert error={tp.error.message} /> : teratas.length === 0 ? (
            <p className="py-4 text-body-sm text-text-secondary">Belum ada penjualan berpelanggan pada periode ini.</p>
          ) : (
            <ul className="divide-y divide-border">
              {teratas.map((t) => (
                <li key={t.customer_id} className="flex items-center gap-4 py-2">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-action-soft text-caption font-bold text-action-primary">{inisial(t.nama)}</span>
                  <span className="min-w-0 flex-1">
                    <Link href={`/pelanggan/${t.customer_id}`} className="block truncate text-body-sm font-semibold text-text-primary transition hover:text-action-primary">{t.nama}</Link>
                    <LencanaTier tier={t.tier} />
                  </span>
                  <span className="tabular text-right text-body-sm text-text-secondary">
                    {formatRupiah(num(t.belanja))}
                    <span className="block text-caption">{t.transaksi}×</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel indeks={11} className="lg:col-span-2" judul="Produk teratas berdasarkan laba kotor" ikon={<CircleDollarSign className="size-4" />} tautan={{ href: '/laporan', label: 'Laporan' }} galat={pr.error?.message}>
          {produk.length === 0 ? <EmptyState judul="Belum ada penjualan" teks="Produk terlaba muncul setelah ada transaksi pada periode ini." /> : (
            <Table head={['Produk', 'Terjual', 'Penjualan', 'Laba kotor']}>
              {produk.map((p) => (
                <tr key={p.product_id} className="odd:bg-surface-muted/40">
                  <td className="px-4 py-4 font-semibold text-text-primary">{p.nama}</td>
                  <td className="tabular px-4 py-4 text-right text-text-secondary">{num(p.qty_terjual)}</td>
                  <td className="tabular px-4 py-4 text-right text-text-primary">{formatRupiah(num(p.penjualan))}</td>
                  <td className="tabular px-4 py-4 text-right font-semibold text-stock-available">{formatRupiah(num(p.laba_kotor))}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel indeks={12} className="lg:col-span-2" judul="Aktivitas terbaru lintas modul" ikon={<Clock className="size-4" />} galat={ak.error?.message}>
          {aktivitas.length === 0 ? <EmptyState judul="Belum ada aktivitas" /> : (
            <Table head={['Aktivitas', 'Waktu']} minWidth={480}>
              {aktivitas.map((a, n) => (
                <tr key={n} className="odd:bg-surface-muted/40">
                  <td className="px-4 py-4">
                    <Link href={a.tautan} className="flex items-start gap-4 rounded-lg transition hover:text-action-primary">
                      <span aria-hidden className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${AKTIVITAS[a.jenis]?.warna ?? 'bg-surface-muted text-text-secondary'}`}>{AKTIVITAS[a.jenis]?.ikon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-body-sm font-semibold text-text-primary">{a.judul}</span>
                        <span className="block truncate text-body-sm text-text-secondary">{a.rincian}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="tabular whitespace-nowrap px-4 py-4 text-right text-caption text-text-secondary">{waktuRelatif(a.waktu)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <section id="integritas" aria-label="Integritas data" className="scroll-mt-24">
          <Panel indeks={13} judul="Integritas data" ikon={integritasMasalah > 0 ? <ShieldAlert className="size-4 text-status-error" /> : <ShieldCheck className="size-4 text-stock-available" />} galat={ig.error?.message}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-text-secondary">Poin, penjualan, stok, PO, dan saran saling cocok.</p>
              <Badge nada={integritasMasalah > 0 ? 'bahaya' : 'sukses'}>{integritas.length - integritasMasalah}/{integritas.length} lolos</Badge>
            </div>
            <ul className="space-y-2 text-body-sm">
              {integritas.map((x) => (
                <li key={x.kode} className={`flex items-start gap-2 rounded-lg px-2 py-2 ${x.ok ? 'text-text-secondary' : 'bg-status-error-soft text-status-error'}`}>
                  <span aria-hidden className={`mt-0.5 ${x.ok ? 'text-stock-available' : 'text-status-error'}`}>{x.ok ? '✓' : '✗'}</span>
                  <span>{x.nama}{!x.ok && <span className="block text-caption"><span className="tabular font-semibold">{x.jumlah_masalah}</span> masalah{x.contoh ? ` · contoh: ${x.contoh}` : ''}</span>}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      </div>
    </div>
  )
}
