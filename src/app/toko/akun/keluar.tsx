'use client'
import { useEffect, useRef, useState } from 'react'
import { LogOut } from 'lucide-react'
import { btnDangerCls, btnGhostCls } from '@/components/ui'
import { logout } from '../../login/actions'

// Konfirmasi sebelum keluar, memakai <dialog> bawaan: fokus terkunci di dalam, Esc menutup.
// Tampil sebagai lembar bawah di HP dan kotak di tengah di layar lebar.
export function TombolKeluar() {
  const ref = useRef<HTMLDialogElement>(null)
  const [buka, setBuka] = useState(false)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (buka && !d.open) d.showModal()
    if (!buka && d.open) d.close()
  }, [buka])
  return (
    <>
      <button type="button" onClick={() => setBuka(true)} className={`${btnGhostCls} w-full text-red-700`}>
        <LogOut aria-hidden className="size-4" /> Keluar dari akun
      </button>
      <dialog
        ref={ref}
        onClose={() => setBuka(false)}
        aria-labelledby="judul-keluar"
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 shadow-float backdrop:bg-navy-800/50 sm:m-auto sm:max-w-sm sm:rounded-3xl"
      >
        <div className="space-y-4 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <span aria-hidden className="mx-auto block h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
          <h2 id="judul-keluar" className="text-lg font-bold text-slate-900">Keluar dari akun?</h2>
          <p className="text-sm text-slate-600">Isi keranjang tetap tersimpan di perangkat ini. Kamu bisa masuk lagi kapan saja.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => setBuka(false)} className={btnGhostCls}>Batal</button>
            <form action={logout}>
              <button type="submit" className={`${btnDangerCls} w-full`}>Ya, keluar</button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  )
}
