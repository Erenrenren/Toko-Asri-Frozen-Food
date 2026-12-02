import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Mail, MapPin, Pencil, Phone, Star } from 'lucide-react'
import { getSessionProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import { kemajuanTier, labelTier, linkWhatsapp } from '@/lib/loyalty'
import { inisial } from '@/lib/nav'
import { Badge, BarisKosong, Card, LencanaTier, PageHeader, SectionTitle, Table, btnGhostCls, btnWaCls } from '@/components/ui'

const NAMA_METODE: Record<string, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }
const waktu = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })

type Riwayat = { sale_id: string; nomor: number; waktu: string; metode: string; total: number; poin: number; jumlah_item: number }
type Favorit = { product_id: string; nama: string; qty: number; total: number }

export default async function PelangganDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createClient()
  const profil = await getSessionProfile()
  const { data: c } = await supabase.from('customers').select('*').eq('id', id).maybeSingle()
  if (!c) notFound()
  const [r, f] = await Promise.all([
    supabase.rpc('riwayat_pelanggan', { p_customer: id, p_limit: 50 }),
    supabase.rpc('produk_favorit_pelanggan', { p_customer: id, p_limit: 5 }),
  ])
  const riwayat = ((r.data as Riwayat[] | null) ?? []).map((x) => ({ ...x, total: Number(x.total) }))
  const favorit = ((f.data as Favorit[] | null) ?? []).map((x) => ({ ...x, qty: Number(x.qty) }))
  const k = kemajuanTier(Number(c.total_belanja))
  const wa = linkWhatsapp(c.telepon, `Halo ${c.nama}, terima kasih sudah berbelanja di Toko Asri.`)
  const bisaBukaStruk = profil?.peran === 'pemilik'

  return (
    <div className="space-y-8">
      <PageHeader
        title={c.nama}
        subtitle={`Terdaftar ${formatTanggal(c.tgl_daftar)}`}
        kembali={
          <Link href="/pelanggan" className="inline-flex items-center gap-2 text-body-sm font-semibold text-action-primary hover:underline">
            <ArrowLeft aria-hidden className="size-4" />
            Semua pelanggan
          </Link>
        }
      >
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-action-soft text-title font-bold text-action-primary">
          {inisial(c.nama)}
        </span>
        <LencanaTier tier={c.tier} />
        <Badge nada={c.aktif ? 'sukses' : 'netral'}>{c.aktif ? 'Aktif' : 'Nonaktif'}</Badge>
        <Link href={`/pelanggan?edit=${c.id}`} className={btnGhostCls}>
          <Pencil aria-hidden className="size-4" />
          Ubah data
        </Link>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={btnWaCls}>WhatsApp</a>
        )}
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Total belanja</p>
          <p className="tabular mt-2 text-display text-text-primary">{formatRupiah(Number(c.total_belanja))}</p>
        </Card>
        <Card>
          <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Transaksi</p>
          <p className="tabular mt-2 text-h1 text-text-primary">{c.jumlah_transaksi}</p>
          <p className="mt-2 text-caption text-text-secondary">Transaksi tercatat</p>
        </Card>
        <Card>
          <p className="text-caption font-semibold uppercase tracking-wide text-text-secondary">Poin loyalitas</p>
          <p className="tabular mt-2 text-h1 text-text-primary">{c.poin}</p>
          <p className="mt-2 text-caption text-text-secondary">Poin yang tersedia</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-title text-text-primary">Informasi pelanggan</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <Phone aria-hidden className="mt-0.5 size-4 shrink-0 text-text-secondary" />
              <div className="min-w-0">
                <dt className="text-caption text-text-secondary">Telepon</dt>
                <dd className="tabular text-body-sm text-text-primary">{c.telepon ?? '–'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-text-secondary" />
              <div className="min-w-0">
                <dt className="text-caption text-text-secondary">Email</dt>
                <dd className="break-all text-body-sm text-text-primary">{c.email ?? '–'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2 sm:col-span-2">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-text-secondary" />
              <div className="min-w-0">
                <dt className="text-caption text-text-secondary">Alamat</dt>
                <dd className="text-body-sm text-text-primary">{c.alamat ?? '–'}</dd>
              </div>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-caption text-text-secondary">Belanja terakhir</dt>
              <dd className="tabular text-body-sm text-text-primary">{c.terakhir_belanja ? formatTanggal(c.terakhir_belanja) : '–'}</dd>
            </div>
          </dl>
          {c.catatan && (
            <p className="mt-4 rounded-xl bg-surface-muted p-4 text-body-sm text-text-secondary">
              <span className="font-semibold text-text-primary">Catatan:</span> {c.catatan}
            </p>
          )}
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-title text-text-primary">
            <Star aria-hidden className="size-4 text-action-primary" />
            Kemajuan tier
          </div>
          <p className="tabular mt-2 text-h1 text-text-primary">
            {c.poin}
            <span className="ml-2 text-body-sm font-normal text-text-secondary">poin</span>
          </p>
          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            aria-valuenow={k.persen}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Kemajuan menuju tier berikutnya"
          >
            <div className="h-full rounded-full bg-action-primary transition-[width] duration-700" style={{ width: `${k.persen}%` }} />
          </div>
          <p className="mt-4 text-body-sm text-text-secondary">
            {k.berikutnya ? `${formatRupiah(k.kurang)} lagi menuju ${labelTier(k.berikutnya)}` : 'Tier tertinggi tercapai'}
          </p>
        </Card>
      </div>

      <div className="space-y-4">
        <SectionTitle keterangan="Produk paling sering dibeli pelanggan ini.">Produk favorit</SectionTitle>
        <Table head={['Produk', 'Jumlah dibeli', 'Nilai']} caption="Produk favorit" minWidth={640}>
          {favorit.length === 0 && <BarisKosong colSpan={3}>Belum ada pembelian.</BarisKosong>}
          {favorit.map((p) => (
            <tr key={p.product_id}>
              <td className="px-4 py-2 font-medium text-text-primary">{p.nama}</td>
              <td className="tabular px-4 py-2 text-right">{p.qty}</td>
              <td className="tabular px-4 py-2 text-right font-semibold">{formatRupiah(Number(p.total))}</td>
            </tr>
          ))}
        </Table>
      </div>

      <div className="space-y-4">
        <SectionTitle keterangan="Transaksi terbaru pelanggan.">Riwayat belanja</SectionTitle>
        <Table head={['No.', 'Waktu', 'Metode', 'Item', 'Total', 'Poin', '']} caption="Riwayat transaksi" minWidth={880}>
          {riwayat.length === 0 && <BarisKosong colSpan={7}>Belum ada transaksi.</BarisKosong>}
          {riwayat.map((s) => (
            <tr key={s.sale_id}>
              <td className="tabular px-4 py-2 text-right font-mono text-caption">#{s.nomor}</td>
              <td className="tabular px-4 py-2 text-right">{waktu.format(new Date(s.waktu))}</td>
              <td className="px-4 py-2">{NAMA_METODE[s.metode]}</td>
              <td className="tabular px-4 py-2 text-right">{s.jumlah_item}</td>
              <td className="tabular px-4 py-2 text-right font-semibold">{formatRupiah(s.total)}</td>
              <td className="tabular px-4 py-2 text-right font-semibold text-status-success">+{s.poin}</td>
              <td className="px-4 py-2 text-right">
                {bisaBukaStruk && <Link href={`/kasir/riwayat/${s.sale_id}`} className="font-semibold text-action-primary hover:underline">Struk</Link>}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  )
}
