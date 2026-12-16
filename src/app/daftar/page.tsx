import Link from 'next/link'
import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { Logo } from '@/components/logo'
import { Banner, Field, btnCls, inputCls } from '@/components/ui'
import { daftarPembeliAction } from '../login/actions'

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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
          >
            <ShoppingBag className="size-3.5" /> Katalog Toko
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Daftar Akun Pembeli</h1>
          <p className="mt-1 text-sm text-slate-500">
            Buat akun pembeli Toko Asri Frozen Food untuk memesan produk dan memantau status pesanan.
          </p>

          <div className="mt-4">
            <Banner error={error} />
          </div>

          <form action={daftarPembeliAction} className="mt-5 space-y-4">
            <Field label="Nama lengkap">
              <input name="nama" type="text" required placeholder="Contoh: Rina Kartika" className={inputCls} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required autoComplete="email" placeholder="nama@email.com" className={inputCls} />
            </Field>
            <Field label="Nomor WhatsApp / Telepon (opsional)">
              <input name="telepon" type="tel" placeholder="0812xxxxxxxx" className={inputCls} />
            </Field>
            <Field label="Alamat pengiriman default (opsional)">
              <input name="alamat" type="text" placeholder="Jl. Melati No. 10" className={inputCls} />
            </Field>
            <Field label="Kata sandi (minimal 6 karakter)">
              <input name="password" type="password" required minLength={6} autoComplete="new-password" placeholder="••••••••" className={inputCls} />
            </Field>
            <button type="submit" className={`${btnCls} w-full`}>
              Daftar &amp; Mulai Belanja
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>Sudah punya akun?</span>
            <Link href="/login" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
              <ArrowLeft className="size-3.5" /> Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
