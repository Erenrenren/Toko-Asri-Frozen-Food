'use client'
import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, Lock, Mail } from 'lucide-react'
import { login } from './actions'

const bingkai =
  'mt-1.5 flex min-h-[3.25rem] items-center gap-2.5 rounded-2xl border-[1.5px] bg-white pl-3.5 transition ' +
  'focus-within:border-brand-500 focus-within:shadow-glow'
const kolom =
  'kolom-masuk min-w-0 flex-1 border-0 bg-transparent py-3 text-[15px] font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400'

function TombolMasuk() {
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      className="mt-1 inline-flex min-h-[3.375rem] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-800 text-base font-extrabold text-white shadow-[0_14px_24px_-12px_rgb(3_105_161/0.9)] transition hover:from-brand-800 hover:to-brand-900 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
    >
      {pending ? <><LoaderCircle aria-hidden className="size-5 animate-spin" /> Memproses…</> : <>Masuk <ArrowRight aria-hidden className="size-5" /></>}
    </button>
  )
}

// Formulir tetap memakai Server Action `login` yang sama (logika autentikasi tidak diubah).
export function FormMasuk({ galat }: { galat?: string }) {
  const [lihat, setLihat] = useState(false)
  const salah = galat ? 'border-red-300' : 'border-slate-300'
  return (
    <form action={login} className="space-y-4">
      {galat && (
        <p id="galat-masuk" role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {galat}. Periksa lagi lalu coba ulang.
        </p>
      )}
      <label className="block text-sm font-semibold text-slate-700">
        Email
        <span className={`${bingkai} ${salah}`}>
          <Mail aria-hidden className="size-[1.125rem] shrink-0 text-slate-500" />
          <input name="email" type="email" required autoComplete="email" placeholder="nama@email.com" aria-describedby={galat ? 'galat-masuk' : undefined} className={`${kolom} pr-3.5`} />
        </span>
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Kata sandi
        <span className={`${bingkai} ${salah} pr-1`}>
          <Lock aria-hidden className="size-[1.125rem] shrink-0 text-slate-500" />
          <input name="password" type={lihat ? 'text' : 'password'} required autoComplete="current-password" placeholder="Kata sandi" aria-describedby={galat ? 'galat-masuk' : undefined} className={kolom} />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={lihat}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            {lihat ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        </span>
      </label>
      <TombolMasuk />
    </form>
  )
}
