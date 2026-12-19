import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ClipboardList, Mail, MapPin, Phone } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getSessionProfile } from '@/lib/auth'
import { formatRupiah } from '@/lib/format'
import { RUPIAH_PER_POIN, kemajuanTier, labelTier, type Tier } from '@/lib/loyalty'
import { Card, LencanaTier } from '@/components/ui'
import { TombolKeluar } from './keluar'

export default async function AkunPembeliPage() {
  const profil = await getSessionProfile()
  if (!profil) redirect('/login')
  if (profil.peran !== 'pembeli') redirect('/')

  const supabase = await createClient()
  const [{ data: c }, { data: { user } }] = await Promise.all([
    supabase.from('customers').select('nama, telepon, alamat, poin, tier, total_belanja, jumlah_transaksi').eq('user_id', profil.userId).maybeSingle(),
    supabase.auth.getUser(),
  ])
  const poin = Number(c?.poin ?? 0)
  const tier = (c?.tier ?? 'reguler') as Tier
  const maju = kemajuanTier(poin)

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Card className="overflow-hidden !p-0">
        <div className="bg-gradient-to-br from-navy-800 to-navy-600 p-6 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-sky-200">Akun pembeli</p>
              <h1 className="truncate text-2xl font-extrabold">{c?.nama ?? profil.nama}</h1>
            </div>
            <LencanaTier tier={tier} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-xs text-sky-200">Poin</p>
              <p className="tabular text-xl font-extrabold">{poin}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-xs text-sky-200">Total belanja</p>
              <p className="tabular text-xl font-extrabold">{formatRupiah(Number(c?.total_belanja ?? 0))}</p>
            </div>
          </div>
          {maju.berikutnya ? (
            <div className="mt-4">
              <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={maju.persen} aria-valuemin={0} aria-valuemax={100} aria-label={`Kemajuan menuju ${labelTier(maju.berikutnya)}`}>
                <div className="h-full rounded-full bg-sky-300" style={{ width: `${maju.persen}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-sky-100">{maju.kurang} poin lagi menuju {labelTier(maju.berikutnya)}</p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-sky-100">Kamu sudah di tier tertinggi.</p>
          )}
        </div>
        <p className="px-6 py-3 text-xs text-slate-600">
          Setiap belanja {formatRupiah(RUPIAH_PER_POIN)} memberi 1 poin. Poin menentukan tier pelanggan.
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-bold text-slate-900">Data diri</h2>
        <dl className="space-y-3 text-sm">
          <div className="flex items-start gap-3"><Mail aria-hidden className="mt-0.5 size-4 text-brand-700" /><div><dt className="text-xs text-slate-600">Email</dt><dd className="font-medium text-slate-900">{user?.email ?? '–'}</dd></div></div>
          <div className="flex items-start gap-3"><Phone aria-hidden className="mt-0.5 size-4 text-brand-700" /><div><dt className="text-xs text-slate-600">WhatsApp</dt><dd className="font-medium text-slate-900">{c?.telepon ?? 'Belum diisi'}</dd></div></div>
          <div className="flex items-start gap-3"><MapPin aria-hidden className="mt-0.5 size-4 text-brand-700" /><div><dt className="text-xs text-slate-600">Alamat</dt><dd className="font-medium text-slate-900">{c?.alamat ?? 'Belum diisi'}</dd></div></div>
        </dl>
      </Card>

      <Card className="space-y-2">
        <Link href="/toko/pesanan" className="flex min-h-12 items-center justify-between rounded-xl px-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
          <span className="flex items-center gap-2.5"><ClipboardList aria-hidden className="size-4 text-brand-700" /> Pesanan saya</span>
          <span className="tabular text-slate-600">{Number(c?.jumlah_transaksi ?? 0)} transaksi</span>
        </Link>
        <TombolKeluar />
      </Card>
    </div>
  )
}
