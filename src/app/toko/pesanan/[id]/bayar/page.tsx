import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Info, Landmark, QrCode } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { formatRupiah } from '@/lib/format'
import { kodeAmbil } from '@/lib/pesanan'
import { Card, btnCls, btnGhostCls } from '@/components/ui'

// Langkah 2 dari 2. Aplikasi belum terhubung ke payment gateway (lihat src/lib/keterbatasan.ts),
// jadi halaman ini memberi instruksi bayar dan kode pesanan; staf mengonfirmasi pembayaran secara manual.
export default async function BayarPesananPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const profil = await getSessionProfile()
  if (!profil) redirect('/login')
  if (profil.peran !== 'pembeli') redirect('/pesanan')

  const supabase = await createClient()
  const { data: o } = await supabase
    .from('customer_orders')
    .select('id, nomor, metode_bayar, total, status')
    .eq('id', id)
    .eq('user_id', profil.userId)
    .maybeSingle()
  if (!o) notFound()

  const kode = kodeAmbil(Number(o.nomor), String(o.id))
  const qris = o.metode_bayar === 'qris'

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/toko/pesanan" aria-label="Ke pesanan saya" className="grid size-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Langkah 2 dari 2</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Pembayaran</h1>
        </div>
      </div>

      <Card className="overflow-hidden !p-0">
        <div className="bg-gradient-to-br from-navy-800 to-navy-600 p-6 text-center text-white">
          <p className="text-sm text-sky-200">Total yang harus dibayar</p>
          <p className="tabular mt-1 text-3xl font-extrabold">{formatRupiah(Number(o.total))}</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono text-sm font-bold tracking-wide">{kode}</p>
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              {qris ? <QrCode aria-hidden className="size-5" /> : <Landmark aria-hidden className="size-5" />}
            </span>
            <div>
              <p className="font-bold text-slate-900">{qris ? 'Bayar dengan QRIS toko' : 'Transfer ke rekening toko'}</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-700">
                {qris ? (
                  <>
                    <li>Pindai QRIS Toko Asri di kasir, atau minta kode QRIS ke staf lewat WhatsApp.</li>
                    <li>Masukkan nominal persis {formatRupiah(Number(o.total))}.</li>
                    <li>Tulis kode <strong className="font-mono">{kode}</strong> di catatan pembayaran.</li>
                  </>
                ) : (
                  <>
                    <li>Minta nomor rekening toko ke staf lewat WhatsApp atau saat konfirmasi pesanan.</li>
                    <li>Transfer nominal persis {formatRupiah(Number(o.total))}.</li>
                    <li>Kirim bukti transfer beserta kode <strong className="font-mono">{kode}</strong>.</li>
                  </>
                )}
              </ol>
            </div>
          </div>
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            Pembayaran dikonfirmasi manual oleh staf toko. Status pesanan berubah menjadi &ldquo;Sedang disiapkan&rdquo; setelah dicek.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/toko/pesanan" className={btnCls}>Lihat status pesanan</Link>
            <Link href="/toko" className={btnGhostCls}>Belanja lagi</Link>
          </div>
        </div>
      </Card>
    </div>
  )
}
