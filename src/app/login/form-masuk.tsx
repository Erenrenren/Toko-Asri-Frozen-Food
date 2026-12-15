'use client'
import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { CircleAlert, Eye, EyeOff, LoaderCircle, Lock, Mail } from 'lucide-react'
import { login } from './actions'

const kolom =
  'block min-h-12 w-full rounded-xl border border-border bg-surface py-2 pl-12 pr-4 text-body-sm text-text-primary shadow-xs transition md:min-h-10 ' +
  'placeholder:text-text-secondary/70 focus-visible:border-action-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 ' +
  'disabled:bg-surface-muted disabled:text-text-secondary'

function TombolMasuk() {
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      aria-busy={pending || undefined}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-action-primary px-6 text-label font-semibold text-white shadow-xs transition hover:bg-action-primary-hover active:scale-[0.99] disabled:cursor-wait disabled:opacity-70 disabled:active:scale-100 md:min-h-10"
    >
      {pending ? <><LoaderCircle aria-hidden className="size-4 animate-spin" /> Memproses…</> : 'Masuk'}
    </button>
  )
}

// Formulir tetap memakai Server Action `login` yang sama (logika autentikasi tidak diubah).
export function FormMasuk({ galat }: { galat?: string }) {
  const [lihat, setLihat] = useState(false)
  return (
    <form action={login} className="space-y-6">
      {galat && (
        <div role="alert" className="flex animate-fade-in items-start gap-4 rounded-xl border border-status-error/25 bg-status-error-soft px-4 py-2 text-body-sm text-status-error">
          <CircleAlert aria-hidden className="mt-1 size-5 shrink-0" />
          <p className="min-w-0 flex-1">{galat}</p>
        </div>
      )}
      <label className="block text-label text-text-primary">
        Email
        <span className="relative mt-2 block">
          <Mail aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-text-secondary" />
          <input name="email" type="email" required autoComplete="email" placeholder="nama@toko.id" className={kolom} />
        </span>
      </label>
      <label className="block text-label text-text-primary">
        Kata sandi
        <span className="relative mt-2 block">
          <Lock aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-text-secondary" />
          <input name="password" type={lihat ? 'text' : 'password'} required autoComplete="current-password" placeholder="••••••••" className={`${kolom} pr-12`} />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={lihat}
            className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-text-secondary transition hover:bg-surface-muted hover:text-text-primary md:size-10"
          >
            {lihat ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        </span>
      </label>
      <TombolMasuk />
    </form>
  )
}
