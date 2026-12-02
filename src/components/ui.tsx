import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { CircleAlert, CircleCheck, Inbox, LoaderCircle } from 'lucide-react'

/* ============================================================
   Primitif UI bersama Toko Asri
   ------------------------------------------------------------
   Aturan pakai:
   - Halaman memakai komponen/kelas di sini, bukan menulis ulang
     border/shadow/warna sendiri.
   - Warna status selalu lewat token (stock-*, batch-*, temp-*,
     order-*), bukan nilai hex.
   - Jarak utama mengikuti grid 8 pt: 8/16/24/32/40/48/64.
   ============================================================ */

const fokus =
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 focus-visible:border-brand-500'

const tombolDasar =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition ' +
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'

/* ---------- Kelas lama (dipertahankan agar halaman lain aman) ---------- */

export const inputCls =
  `block w-full rounded-xl border border-border bg-surface px-4 text-body-sm text-text-primary shadow-xs ` +
  `placeholder:text-text-secondary/70 transition min-h-12 md:min-h-11 ${fokus} ` +
  `disabled:bg-surface-muted disabled:text-text-secondary`

export const btnCls =
  tombolDasar + ' min-h-12 rounded-xl bg-action-primary px-5 text-label text-white shadow-xs hover:bg-action-primary-hover active:scale-[0.99] md:min-h-11'

export const btnGhostCls =
  tombolDasar + ' min-h-11 rounded-lg border border-border bg-surface px-3 text-caption text-text-primary hover:border-brand-300 hover:bg-action-soft hover:text-action-primary md:min-h-9'

export const btnSoftCls =
  tombolDasar + ' min-h-11 rounded-xl bg-action-soft px-4 text-label text-action-primary hover:bg-brand-100'

export const btnWaCls =
  tombolDasar + ' min-h-11 rounded-lg border border-mint-100 bg-mint-50 px-3 text-caption text-mint-700 hover:bg-mint-100 md:min-h-9'

export const btnDangerCls =
  tombolDasar + ' min-h-11 rounded-lg border border-status-error/25 bg-surface px-3 text-caption text-status-error hover:bg-status-error-soft md:min-h-9'

/* ---------- Tombol dengan varian lengkap ---------- */

type VarianTombol = 'primary' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'danger' | 'wa'
type UkuranTombol = 'sm' | 'md' | 'lg'

const VARIAN: Record<VarianTombol, string> = {
  primary: 'bg-action-primary text-white shadow-xs hover:bg-action-primary-hover',
  secondary: 'bg-ink-900 text-white shadow-xs hover:bg-ink-800',
  outline: 'border border-border bg-surface text-text-primary hover:border-brand-300 hover:bg-action-soft hover:text-action-primary',
  ghost: 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
  soft: 'bg-action-soft text-action-primary hover:bg-brand-100',
  danger: 'border border-status-error/25 bg-surface text-status-error hover:bg-status-error-soft',
  wa: 'border border-mint-100 bg-mint-50 text-mint-700 hover:bg-mint-100',
}

const UKURAN: Record<UkuranTombol, string> = {
  sm: 'min-h-9 rounded-lg px-3 text-caption',
  md: 'min-h-12 rounded-xl px-5 text-label md:min-h-11',
  lg: 'min-h-14 rounded-xl px-6 text-body',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  ikon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: VarianTombol
  size?: UkuranTombol
  loading?: boolean
  ikon?: ReactNode
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${tombolDasar} ${VARIAN[variant]} ${UKURAN[size]} ${className}`}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : ikon}
      {children}
    </button>
  )
}

export function IconButton({
  label,
  variant = 'ghost',
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; variant?: VarianTombol }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`${tombolDasar} grid size-11 place-items-center rounded-xl md:size-10 ${VARIAN[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

/* ---------- Form ---------- */

export function Field({
  label, children, hint, error, htmlFor,
}: { label: string; children: ReactNode; hint?: string; error?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block space-y-1.5 text-label text-text-primary">
      <span>{label}</span>
      {children}
      {error ? <span className="flex items-start gap-1.5 text-caption font-medium text-status-error"><CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />{error}</span> : null}
      {!error && hint ? <span className="block text-caption font-normal text-text-secondary">{hint}</span> : null}
    </label>
  )
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputCls} ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${inputCls} ${className}`} {...props}>{children}</select>
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputCls} min-h-24 py-3 ${className}`} {...props} />
}

/* ---------- Pesan / alert ---------- */

export function Alert({ error, ok, judul, aksi }: { error?: string; ok?: string; judul?: string; aksi?: ReactNode }) {
  if (!error && !ok) return null
  const gagal = Boolean(error)
  return (
    <div
      role={gagal ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-body-sm animate-fade-in ${
        gagal
          ? 'border-status-error/25 bg-status-error-soft text-status-error'
          : 'border-mint-100 bg-mint-50 text-mint-700'
      }`}
    >
      {gagal ? <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" /> : <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />}
      <div className="min-w-0 flex-1">
        {judul && <p className="font-semibold">{judul}</p>}
        <p className={judul ? 'mt-0.5' : ''}>{error ?? ok}</p>
      </div>
      {aksi}
    </div>
  )
}

export const Banner = Alert

/* ---------- Header halaman ---------- */

export function PageHeader({
  title, subtitle, children, kembali,
}: { title: string; subtitle?: string; children?: ReactNode; kembali?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        {kembali}
        <h1 className="text-h1 text-text-primary">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-body-sm text-text-secondary">{subtitle}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function SectionTitle({ children, keterangan, aksi }: { children: ReactNode; keterangan?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-h2 text-text-primary">{children}</h2>
        {keterangan && <p className="mt-1 text-body-sm text-text-secondary">{keterangan}</p>}
      </div>
      {aksi}
    </div>
  )
}

/* ---------- Card & tabel ---------- */

export function Card({
  children, className = '', padat = false,
}: { children: ReactNode; className?: string; padat?: boolean }) {
  return (
    <div className={`rounded-2xl border border-border bg-surface shadow-card ${padat ? '' : 'p-4 md:p-6'} ${className}`}>
      {children}
    </div>
  )
}

export function Table({
  head, children, caption, minWidth = 720,
}: { head: string[]; children: ReactNode; caption?: string; minWidth?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      {caption && (
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 py-3 text-body-sm text-text-secondary md:px-6">
          <span>{caption}</span>
          <span className="hidden text-caption md:inline">Geser ke samping untuk melihat semua kolom →</span>
        </div>
      )}
      <div className="scrollbar-slim overflow-x-auto">
        <table className="w-full text-left text-body-sm" style={{ minWidth }}>
          <thead className="sticky top-0 z-10 bg-surface-muted/95 text-caption uppercase tracking-wide text-text-secondary backdrop-blur">
            <tr>
              {head.map((h, i) => (
                <th key={i} scope="col" className="h-12 whitespace-nowrap border-b border-border px-4 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70 [&>tr]:transition-colors [&>tr:hover]:bg-brand-50/50">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------- Lencana status ---------- */

export type NadaLencana =
  | 'netral' | 'info' | 'sukses' | 'peringatan' | 'bahaya' | 'emas'
  | 'stok-tersedia' | 'stok-terbatas' | 'stok-habis'
  | 'batch-aman' | 'batch-hampir' | 'batch-kedaluwarsa'
  | 'suhu-freezer' | 'suhu-chiller' | 'suhu-kering'
  | 'pesanan-menunggu' | 'pesanan-dibayar' | 'pesanan-diproses' | 'pesanan-selesai' | 'pesanan-dibatalkan'

const NADA: Record<NadaLencana, { badge: string; titik: string }> = {
  netral: { badge: 'bg-surface-muted text-text-secondary ring-border', titik: 'bg-text-secondary' },
  info: { badge: 'bg-status-info-soft text-status-info ring-status-info/20', titik: 'bg-status-info' },
  sukses: { badge: 'bg-status-success-soft text-status-success ring-status-success/20', titik: 'bg-status-success' },
  peringatan: { badge: 'bg-status-warning-soft text-status-warning ring-status-warning/20', titik: 'bg-status-warning' },
  bahaya: { badge: 'bg-status-error-soft text-status-error ring-status-error/20', titik: 'bg-status-error' },
  emas: { badge: 'bg-accent-warm-soft text-accent-warm ring-accent-warm/25', titik: 'bg-accent-warm' },
  'stok-tersedia': { badge: 'bg-stock-available-soft text-stock-available ring-stock-available/20', titik: 'bg-stock-available' },
  'stok-terbatas': { badge: 'bg-stock-low-soft text-stock-low ring-stock-low/20', titik: 'bg-stock-low' },
  'stok-habis': { badge: 'bg-stock-out-soft text-stock-out ring-stock-out/20', titik: 'bg-stock-out' },
  'batch-aman': { badge: 'bg-batch-safe-soft text-batch-safe ring-batch-safe/20', titik: 'bg-batch-safe' },
  'batch-hampir': { badge: 'bg-batch-soon-soft text-batch-soon ring-batch-soon/20', titik: 'bg-batch-soon' },
  'batch-kedaluwarsa': { badge: 'bg-batch-expired-soft text-batch-expired ring-batch-expired/20', titik: 'bg-batch-expired' },
  'suhu-freezer': { badge: 'bg-temp-freezer-soft text-temp-freezer ring-temp-freezer/20', titik: 'bg-temp-freezer' },
  'suhu-chiller': { badge: 'bg-temp-chiller-soft text-temp-chiller ring-temp-chiller/20', titik: 'bg-temp-chiller' },
  'suhu-kering': { badge: 'bg-temp-dry-soft text-temp-dry ring-temp-dry/20', titik: 'bg-temp-dry' },
  'pesanan-menunggu': { badge: 'bg-order-pending-soft text-order-pending ring-order-pending/20', titik: 'bg-order-pending' },
  'pesanan-dibayar': { badge: 'bg-order-paid-soft text-order-paid ring-order-paid/20', titik: 'bg-order-paid' },
  'pesanan-diproses': { badge: 'bg-order-processing-soft text-order-processing ring-order-processing/20', titik: 'bg-order-processing' },
  'pesanan-selesai': { badge: 'bg-order-done-soft text-order-done ring-order-done/20', titik: 'bg-order-done' },
  'pesanan-dibatalkan': { badge: 'bg-order-cancelled-soft text-order-cancelled ring-order-cancelled/20', titik: 'bg-order-cancelled' },
}

export function Badge({ nada = 'netral', children, titik = true, ikon }: { nada?: NadaLencana; children: ReactNode; titik?: boolean; ikon?: ReactNode }) {
  const n = NADA[nada]
  return (
    <span className={`inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-caption font-semibold ring-1 ring-inset ${n.badge}`}>
      {ikon ? <span aria-hidden className="shrink-0">{ikon}</span> : titik ? <span aria-hidden className={`size-1.5 rounded-full ${n.titik}`} /> : null}
      {children}
    </span>
  )
}

/* Pemetaan status domain → nada lencana (dipakai halaman SCM/ERP). */
export const nadaStok = (status: 'tersedia' | 'terbatas' | 'habis'): NadaLencana =>
  status === 'tersedia' ? 'stok-tersedia' : status === 'terbatas' ? 'stok-terbatas' : 'stok-habis'

export const nadaBatch = (status: 'aman' | 'hampir' | 'kedaluwarsa'): NadaLencana =>
  status === 'aman' ? 'batch-aman' : status === 'hampir' ? 'batch-hampir' : 'batch-kedaluwarsa'

export const nadaPesanan = (status: 'menunggu' | 'dibayar' | 'diproses' | 'selesai' | 'dibatalkan'): NadaLencana => ({
  menunggu: 'pesanan-menunggu', dibayar: 'pesanan-dibayar', diproses: 'pesanan-diproses',
  selesai: 'pesanan-selesai', dibatalkan: 'pesanan-dibatalkan',
})[status] as NadaLencana

const TIER: Record<'reguler' | 'silver' | 'gold', { nada: NadaLencana; label: string }> = {
  reguler: { nada: 'netral', label: 'Reguler' },
  silver: { nada: 'info', label: 'Silver' },
  gold: { nada: 'emas', label: 'Gold' },
}

export function LencanaTier({ tier }: { tier: 'reguler' | 'silver' | 'gold' }) {
  return <Badge nada={TIER[tier].nada}>{TIER[tier].label}</Badge>
}

/* ---------- Kosong & skeleton ---------- */

export function EmptyState({ judul, teks, ikon, children }: { judul: string; teks?: string; ikon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-action-soft text-action-primary">{ikon ?? <Inbox className="size-6" />}</span>
      <p className="text-title text-text-primary">{judul}</p>
      {teks && <p className="max-w-sm text-body-sm text-text-secondary">{teks}</p>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}

export function BarisKosong({ colSpan, children, ikon }: { colSpan: number; children: ReactNode; ikon?: ReactNode }) {
  return (
    <tr className="hover:!bg-transparent">
      <td colSpan={colSpan}><EmptyState judul={String(children)} ikon={ikon} /></td>
    </tr>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />
}

/* ---------- KPI & statistik ---------- */

export function KpiCard({
  judul, nilai, ikon, keterangan, nada = 'info', indeks = 0,
}: { judul: string; nilai: string; ikon: ReactNode; keterangan?: ReactNode; nada?: 'info' | 'sukses' | 'peringatan' | 'bahaya'; indeks?: number }) {
  const warna = {
    info: 'bg-action-soft text-action-primary',
    sukses: 'bg-stock-available-soft text-stock-available',
    peringatan: 'bg-stock-low-soft text-stock-low',
    bahaya: 'bg-stock-out-soft text-stock-out',
  }[nada]
  return (
    <div className="reveal group rounded-2xl border border-border bg-surface p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop md:p-6" style={{ '--i': indeks } as React.CSSProperties}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-caption font-semibold uppercase tracking-wide text-text-secondary">{judul}</div>
          <div className="tabular mt-2 truncate text-2xl font-bold tracking-tight text-text-primary md:text-[2rem] md:leading-10">{nilai}</div>
        </div>
        <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-xl transition group-hover:scale-105 ${warna}`}>{ikon}</span>
      </div>
      {keterangan && <div className="mt-2 text-caption text-text-secondary">{keterangan}</div>}
    </div>
  )
}

export const StatCard = KpiCard

export function Stat({ judul, children, nada = 'netral' }: { judul: ReactNode; children: ReactNode; nada?: 'netral' | 'sukses' | 'peringatan' | 'bahaya' }) {
  const warna = { netral: 'text-text-primary', sukses: 'text-stock-available', peringatan: 'text-stock-low', bahaya: 'text-stock-out' }[nada]
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop md:p-6">
      <div className="text-caption font-semibold uppercase tracking-wide text-text-secondary">{judul}</div>
      <div className={`tabular mt-2 text-2xl font-bold tracking-tight md:text-[2rem] md:leading-10 ${warna}`}>{children}</div>
    </div>
  )
}

/* ---------- Pil filter ---------- */

export const pilCls = (aktif: boolean) =>
  'inline-flex min-h-10 items-center rounded-full border px-4 text-label transition ' +
  (aktif
    ? 'border-action-primary bg-action-primary text-white shadow-xs'
    : 'border-border bg-surface text-text-secondary hover:border-brand-300 hover:bg-action-soft hover:text-action-primary')

/* ---------- Pagination (siap pakai untuk daftar panjang) ---------- */

export function Pagination({
  halaman, total, perHalaman = 20, buatHref,
}: { halaman: number; total: number; perHalaman?: number; buatHref: (halaman: number) => string }) {
  const jumlahHalaman = Math.max(1, Math.ceil(total / perHalaman))
  if (jumlahHalaman <= 1) return null
  const sebelumnya = Math.max(1, halaman - 1)
  const berikutnya = Math.min(jumlahHalaman, halaman + 1)
  return (
    <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center justify-between gap-3 text-body-sm text-text-secondary">
      <span>Halaman {halaman} dari {jumlahHalaman}</span>
      <div className="flex items-center gap-2">
        <a href={buatHref(sebelumnya)} aria-disabled={halaman === 1} className={btnGhostCls + (halaman === 1 ? ' pointer-events-none opacity-50' : '')}>Sebelumnya</a>
        <a href={buatHref(berikutnya)} aria-disabled={halaman === jumlahHalaman} className={btnGhostCls + (halaman === jumlahHalaman ? ' pointer-events-none opacity-50' : '')}>Berikutnya</a>
      </div>
    </nav>
  )
}
