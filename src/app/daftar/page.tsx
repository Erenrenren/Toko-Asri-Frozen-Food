import Link from 'next/link'
import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { Logo } from '@/components/logo'
import { Banner } from '@/components/ui'
import { FormDaftar } from './form-daftar'

export default async function DaftarPembeliPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams

  return (
    <main className="grid min-h-screen place-items-center bg-ice px-4 py-10">
      <div className="w-full max-w-md animate-fade-up space-y-6">
        <div className="flex items-center justify-between">
          <Logo ukuran={38} />
          <Link
            href="/toko"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            <ShoppingBag className="size-3.5" /> Katalog Toko
          </Link>
        </div>

        <div className="rounded-[1.25rem] border border-slate-200/70 bg-white p-6 shadow-card sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Pembeli baru</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Buat akun pembeli</h1>
          <p className="mt-1 text-sm text-slate-500">
            Buat akun pembeli Toko Asri Frozen Food untuk memesan produk dan memantau status pesanan.
          </p>

          <div className="mt-4">
            <Banner error={error} />
          </div>

          <div className="mt-5">
            <FormDaftar />
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>Sudah punya akun?</span>
            <Link href="/login" className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              <ArrowLeft className="size-3.5" /> Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
