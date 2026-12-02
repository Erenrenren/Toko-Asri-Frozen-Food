import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChevronRight, CircleAlert, Clock, Info, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { Tindakan } from '@/lib/dashboard'
import { Badge } from '@/components/ui'

const TINGKAT: Record<Tindakan['tingkat'], { ikon: ReactNode; warna: string; aksen: string; label: string }> = {
  mendesak: { ikon: <CircleAlert className="size-5" />, warna: 'bg-status-error-soft text-status-error', aksen: 'border-l-status-error', label: 'Mendesak' },
  perlu: { ikon: <Clock className="size-5" />, warna: 'bg-status-warning-soft text-status-warning', aksen: 'border-l-status-warning', label: 'Perlu' },
  info: { ikon: <Info className="size-5" />, warna: 'bg-status-info-soft text-status-info', aksen: 'border-l-status-info', label: 'Info' },
}

export function PerluTindakan({ tindakan }: { tindakan: Tindakan[] }) {
  if (tindakan.length === 0) {
    return (
      <section aria-label="Perlu tindakan" className="reveal flex items-center gap-4 rounded-2xl border border-mint-100 bg-gradient-to-r from-mint-50 to-surface p-5 shadow-card md:p-6">
        <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-surface text-mint-600 shadow-card"><ShieldCheck className="size-6" /></span>
        <div><h2 className="text-title text-text-primary">Semua beres</h2><p className="text-body-sm text-text-secondary">Tidak ada yang perlu ditindaklanjuti saat ini.</p></div>
      </section>
    )
  }
  const teratas = tindakan[0].tingkat
  return (
    <section aria-label="Perlu tindakan" className={`reveal rounded-2xl border border-border border-l-4 bg-surface p-4 shadow-card md:p-6 ${TINGKAT[teratas].aksen}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-h2 text-text-primary"><ShieldAlert aria-hidden className={teratas === 'mendesak' ? 'size-5 text-status-error' : 'size-5 text-status-warning'} />Perlu tindakan</h2>
        <Badge nada={teratas === 'mendesak' ? 'bahaya' : 'peringatan'}>{tindakan.length} hal</Badge>
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {tindakan.map((t) => (
          <li key={t.kode}>
            <Link href={t.tautan} className="group flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface-muted/50 p-3 text-body-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-surface hover:shadow-card">
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-lg ${TINGKAT[t.tingkat].warna}`}>{TINGKAT[t.tingkat].ikon}</span>
              <span className="flex-1 font-medium text-text-primary">{t.teks}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-text-secondary transition group-hover:translate-x-0.5 group-hover:text-action-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
