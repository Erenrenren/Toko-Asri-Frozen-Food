import Link from 'next/link'
import { ArrowLeft, ClipboardList, LogIn, LogOut, ShoppingBag, UserPlus } from 'lucide-react'
import { Logo } from '@/components/logo'
import { Badge, btnGhostCls } from '@/components/ui'
import { getSessionProfile } from '@/lib/auth'
import { NAMA_PERAN } from '@/lib/nav'
import { logout } from '../login/actions'

export default async function TokoLayout({ children }: { children: React.ReactNode }) {
  const profil = await getSessionProfile()
  const isPengelola = profil && profil.peran !== 'pembeli'

  return (
    <div className="min-h-screen bg-ice">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/toko" aria-label="Katalog Toko Asri Frozen Food">
              <Logo ukuran={34} />
            </Link>
            <nav aria-label="Navigasi pembeli" className="hidden items-center gap-1 sm:flex">
              <Link
                href="/toko"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-800"
              >
                <ShoppingBag className="size-4 text-brand-600" /> Katalog
              </Link>
              {profil?.peran === 'pembeli' && (
                <Link
                  href="/toko/pesanan"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-800"
                >
                  <ClipboardList className="size-4 text-brand-600" /> Pesanan Saya
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {isPengelola ? (
              <Link href="/" className={btnGhostCls}>
                <ArrowLeft className="size-3.5" /> Panel Pengelola ({NAMA_PERAN[profil.peran]})
              </Link>
            ) : profil ? (
              <>
                <Link href="/toko/pesanan" className="sm:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                  <ClipboardList className="size-3.5 text-brand-600" /> Pesanan
                </Link>
                <div className="hidden items-center gap-2 text-right sm:flex">
                  <span className="text-xs font-semibold text-slate-800">{profil.nama}</span>
                  <Badge nada="info" titik={false}>Pembeli</Badge>
                </div>
                <form action={logout}>
                  <button type="submit" className={btnGhostCls} title="Keluar">
                    <LogOut className="size-3.5" /> <span className="hidden sm:inline">Keluar</span>
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className={btnGhostCls}>
                  <LogIn className="size-3.5" /> Masuk
                </Link>
                <Link
                  href="/daftar"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
                >
                  <UserPlus className="size-3.5" /> Daftar Pembeli
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>

      <footer className="mt-12 border-t border-slate-200/70 bg-white/70 py-5 text-center text-xs text-slate-500">
        Toko Asri Frozen Food · Fresh Quality, Frozen Convenience · Katalog &amp; Pemesanan Langsung Toko
      </footer>
    </div>
  )
}
