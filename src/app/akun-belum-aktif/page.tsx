import { ShoppingBag, UserRoundX } from 'lucide-react'
import { Logo } from '@/components/logo'
import { Banner, btnCls, btnGhostCls } from '@/components/ui'
import { aktifkanSebagaiPembeli, logout } from '../login/actions'

export default async function AkunBelumAktif({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  return (
    <main className="grid min-h-screen place-items-center bg-ice p-6">
      <div className="w-full max-w-md animate-fade-up space-y-6 text-center">
        <div className="flex justify-center"><Logo ukuran={44} /></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-card">
          <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-50 text-amber-600"><UserRoundX className="size-7" /></span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Akun belum memiliki peran</h1>
          <p className="mt-2 text-sm text-slate-600">
            Jika Anda adalah staf toko (pemilik, kasir, atau staf gudang), hubungi pemilik toko untuk aktivasi peran.
            Jika Anda adalah pembeli, aktifkan langsung sebagai akun pembeli di bawah ini.
          </p>
          <div className="mt-4 text-left"><Banner error={error} /></div>
          <div className="mt-6 flex flex-col gap-2.5">
            <form action={aktifkanSebagaiPembeli}>
              <button type="submit" className={`${btnCls} w-full`}>
                <ShoppingBag className="size-4" /> Aktifkan sebagai Akun Pembeli
              </button>
            </form>
            <form action={logout}>
              <button className={`${btnGhostCls} w-full justify-center py-2.5 text-sm`}>Keluar</button>
            </form>
          </div>
        </div>
      </div>
    </main>
  )
}
