import { Snowflake } from 'lucide-react'

// Logo Toko Asri: kristal es pada kotak gradien brand + wordmark.
export function LogoMark({ ukuran = 40, className = '' }: { ukuran?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 text-white shadow-card ring-1 ring-white/25 ${className}`}
      style={{ width: ukuran, height: ukuran }}
    >
      <Snowflake style={{ width: ukuran * 0.56, height: ukuran * 0.56 }} strokeWidth={2.2} />
    </span>
  )
}

export function Logo({ ukuran = 40, teks = true, terang = false }: { ukuran?: number; teks?: boolean; terang?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark ukuran={ukuran} />
      {teks && (
        <span className="leading-tight">
          <span className={`block text-title font-bold tracking-tight ${terang ? 'text-white' : 'text-text-primary'}`}>Toko Asri</span>
          <span className={`block text-caption font-semibold uppercase tracking-[0.16em] ${terang ? 'text-brand-200' : 'text-text-secondary'}`}>Frozen food</span>
        </span>
      )}
    </span>
  )
}
