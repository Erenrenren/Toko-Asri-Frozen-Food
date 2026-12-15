import { UserRoundX } from 'lucide-react'
import { Logo } from '@/components/logo'
import { logout } from '../login/actions'

export default function AkunBelumAktif() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg p-6 md:p-8">
      <div className="w-full max-w-md animate-fade-up space-y-8 text-center">
        <div className="flex justify-center"><Logo ukuran={44} /></div>
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
          <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-2xl bg-status-warning-soft text-status-warning"><UserRoundX className="size-7" /></span>
          <h1 className="mt-4 text-h1 text-text-primary">Akun belum diaktifkan</h1>
          <p className="mt-2 text-body-sm text-text-secondary">Akun Anda sudah terdaftar tetapi belum diberi peran (pemilik, kasir, atau staf gudang). Hubungi pemilik toko.</p>
          <form action={logout} className="mt-8">
            <button className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-surface px-6 text-label font-semibold text-text-primary transition hover:border-brand-300 hover:bg-action-soft hover:text-action-primary md:min-h-10">Keluar</button>
          </form>
        </div>
      </div>
    </main>
  )
}
