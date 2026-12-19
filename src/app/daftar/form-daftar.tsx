'use client'
import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { Field, inputCls } from '@/components/ui'
import { PilihWilayah } from '@/components/pilih-wilayah'
import { nilaiSandi } from '@/lib/sandi'
import { daftarPembeliAction } from '../login/actions'

const WARNA_METER = ['bg-slate-200', 'bg-red-600', 'bg-amber-500', 'bg-brand-600', 'bg-mint-600']
const WARNA_LABEL = ['text-slate-600', 'text-red-700', 'text-amber-800', 'text-brand-800', 'text-mint-700']

function TombolDaftar() {
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-800 text-[15px] font-bold text-white shadow-[0_14px_24px_-12px_rgb(3_105_161/0.9)] transition hover:from-brand-800 hover:to-brand-900 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
    >
      {pending ? <><LoaderCircle aria-hidden className="size-4 animate-spin" /> Mendaftarkan…</> : 'Daftar & mulai belanja'}
    </button>
  )
}

export function FormDaftar() {
  const [sandi, setSandi] = useState('')
  const [lihat, setLihat] = useState(false)
  const nilai = nilaiSandi(sandi)
  return (
    <form action={daftarPembeliAction} className="space-y-4">
      <Field label="Nama lengkap">
        <input name="nama" type="text" required autoComplete="name" placeholder="Contoh: Rina Kartika" className={inputCls} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" placeholder="nama@email.com" className={inputCls} />
      </Field>
      <Field label="Nomor WhatsApp (opsional)" petunjuk="Dipakai untuk kabar pesanan siap diambil.">
        <input name="telepon" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" className={inputCls} />
      </Field>

      <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-700">Alamat (opsional)</legend>
        <PilihWilayah />
        <Field label="Nama jalan dan nomor rumah">
          <input name="alamat" type="text" autoComplete="address-line1" placeholder="Jl. Melati No. 10, RT 02/RW 05" className={inputCls} />
        </Field>
      </fieldset>

      <label className="block text-sm font-semibold text-slate-700">
        Kata sandi
        <span className="relative mt-1.5 block">
          <input
            name="password"
            type={lihat ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
            aria-describedby="meter-sandi"
            className={`${inputCls} mt-0 pr-14`}
          />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={lihat}
            className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            {lihat ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        </span>
      </label>
      <div id="meter-sandi" aria-live="polite" className="-mt-1 space-y-1.5">
        <div className="grid grid-cols-4 gap-1.5" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1.5 rounded-full transition-colors ${i <= nilai.skor ? WARNA_METER[nilai.skor] : 'bg-slate-200'}`} />
          ))}
        </div>
        {sandi && (
          <p className="text-xs">
            <span className={`font-bold ${WARNA_LABEL[nilai.skor]}`}>{nilai.label}</span>
            {nilai.saran && <span className="text-slate-600"> · {nilai.saran}</span>}
          </p>
        )}
      </div>

      <TombolDaftar />
    </form>
  )
}
