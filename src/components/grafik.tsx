import { ringkasRupiah, formatRupiah, formatTanggal } from '@/lib/format'
import { batasAtas, irisanDonat, jalurArea, jalurHalus, titikGaris } from '@/lib/grafik'
import { Card } from '@/components/ui'

export type TitikHarian = { tanggal: string; penjualan: number; laba_kotor: number }

// Grafik batang harian (penjualan dan laba kotor) tanpa pustaka: grid + sumbu Y ringkas, tooltip saat hover/fokus,
// batang tumbuh bertahap saat muncul (dinonaktifkan oleh prefers-reduced-motion). Dipakai Laporan Keuangan dan Dashboard.
export function GrafikHarian({ data, judul = 'Penjualan dan laba kotor per hari' }: { data: TitikHarian[]; judul?: string }) {
  const maks = batasAtas(Math.max(0, ...data.map((x) => x.penjualan)))
  const total = data.reduce((a, x) => a + x.penjualan, 0)
  const tick = [1, 0.5, 0]
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">{judul}</h2>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-500" />Penjualan</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-mint-600" />Laba kotor</span>
        </div>
      </div>
      <div role="img" aria-label={`Grafik batang penjualan harian, total ${formatRupiah(total)}`} className="relative">
        {/* grid + sumbu Y */}
        <div aria-hidden className="absolute inset-x-0 top-0 flex h-44 flex-col justify-between">
          {tick.map((t) => (
            <div key={t} className="flex items-center gap-2">
              <span className="tabular w-14 shrink-0 text-right text-[10px] text-slate-400">{ringkasRupiah(maks * t)}</span>
              <span className="h-px flex-1 bg-slate-200/70" />
            </div>
          ))}
        </div>
        <div className="relative flex h-44 items-end gap-1.5 pl-16">
          {data.map((x, i) => (
            <div key={x.tanggal} tabIndex={0} className="group/bar relative flex h-full min-w-2 flex-1 items-end gap-0.5 rounded-md outline-none focus-visible:bg-brand-50/60" title={`${formatTanggal(x.tanggal)}: penjualan ${formatRupiah(x.penjualan)}, laba kotor ${formatRupiah(x.laba_kotor)}`}>
              <div className="bar-grow w-full flex-1 rounded-t-md bg-gradient-to-t from-brand-600 to-brand-400 transition-[filter] group-hover/bar:brightness-110" style={{ height: `${(x.penjualan / maks) * 100}%`, '--i': i } as React.CSSProperties} />
              <div className="bar-grow w-full flex-1 rounded-t-md bg-gradient-to-t from-mint-700 to-mint-600/80 transition-[filter] group-hover/bar:brightness-110" style={{ height: `${(Math.max(x.laba_kotor, 0) / maks) * 100}%`, '--i': i } as React.CSSProperties} />
              <div aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max -translate-x-1/2 rounded-lg bg-ink-900 px-3 py-2 text-xs text-white shadow-pop group-hover/bar:block group-focus-visible/bar:block">
                <div className="font-semibold">{formatTanggal(x.tanggal)}</div>
                <div className="tabular text-brand-200">Penjualan {formatRupiah(x.penjualan)}</div>
                <div className="tabular text-mint-100">Laba kotor {formatRupiah(x.laba_kotor)}</div>
              </div>
            </div>
          ))}
        </div>
        <div aria-hidden className="mt-1.5 flex gap-1.5 pl-16">
          {data.map((x, i) => (
            <div key={x.tanggal} className={`min-w-2 flex-1 text-center text-[10px] text-slate-500 ${data.length > 16 && i % 2 === 1 ? 'hidden sm:block sm:invisible' : ''}`}>{x.tanggal.slice(8)}</div>
          ))}
        </div>
      </div>
    </Card>
  )
}

// ——— Grafik SVG buatan sendiri (tanpa pustaka) untuk dashboard ———

// Sparkline kecil di kartu KPI. Dekoratif: angka utamanya sudah tertulis di kartu.
export function Sparkline({ nilai, warna = 'var(--color-brand-600)', className = '' }: { nilai: number[]; warna?: string; className?: string }) {
  const L = 120
  const T = 36
  if (nilai.length < 2) return null
  const t = titikGaris(nilai, L, T - 4)
  const id = `sp-${warna.replace(/[^a-z0-9]/gi, '')}`
  return (
    <svg aria-hidden viewBox={`0 -2 ${L} ${T}`} preserveAspectRatio="none" className={`h-9 w-full ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={warna} stopOpacity="0.28" />
          <stop offset="100%" stopColor={warna} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={jalurArea(t, T - 4)} fill={`url(#${id})`} />
      <path d={jalurHalus(t)} fill="none" stroke={warna} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

// Grafik area dua seri (penjualan dan laba kotor) dengan grid, sumbu, dan kolom sorot per hari (hover/fokus).
export function GrafikArea({ data, judul }: { data: TitikHarian[]; judul: string }) {
  const L = 640
  const T = 220
  const maks = batasAtas(Math.max(0, ...data.map((x) => x.penjualan)))
  const jual = titikGaris(data.map((x) => x.penjualan), L, T, maks)
  const laba = titikGaris(data.map((x) => Math.max(0, x.laba_kotor)), L, T, maks)
  const total = data.reduce((a, x) => a + x.penjualan, 0)
  const totalLaba = data.reduce((a, x) => a + x.laba_kotor, 0)
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">{judul}</h2>
          <p className="tabular mt-0.5 text-sm text-slate-600">Total {formatRupiah(total)} · laba kotor {formatRupiah(totalLaba)}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-1 w-4 rounded-full bg-brand-600" />Penjualan</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-1 w-4 rounded-full bg-mint-600" />Laba kotor</span>
        </div>
      </div>
      {data.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-600">Belum ada penjualan pada rentang ini.</p>
      ) : (
        <div className="flex gap-2">
          <div aria-hidden className="flex h-56 w-14 shrink-0 flex-col justify-between text-right text-xs text-slate-600">
            {[1, 0.5, 0].map((t) => <span key={t} className="tabular -translate-y-1/2 first:translate-y-0 last:translate-y-0">{ringkasRupiah(maks * t)}</span>)}
          </div>
          <div className="min-w-0 flex-1">
            <div role="img" aria-label={`Grafik area penjualan harian, total ${formatRupiah(total)}`} className="relative h-56">
              <svg viewBox={`0 0 ${L} ${T}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                <defs>
                  <linearGradient id="area-jual" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-600)" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="var(--color-brand-600)" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="area-laba" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-mint-600)" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="var(--color-mint-600)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((t) => <line key={t} x1="0" x2={L} y1={T * t} y2={T * t} stroke="#e2e8f0" strokeDasharray={t === 1 ? undefined : '4 6'} vectorEffect="non-scaling-stroke" />)}
                <path d={jalurArea(jual, T)} fill="url(#area-jual)" />
                <path d={jalurArea(laba, T)} fill="url(#area-laba)" />
                <path d={jalurHalus(jual)} fill="none" stroke="var(--color-brand-600)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <path d={jalurHalus(laba)} fill="none" stroke="var(--color-mint-600)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              <div className="absolute inset-0 flex">
                {data.map((x, i) => (
                  <div key={x.tanggal} tabIndex={0} className="group/kol relative h-full flex-1 outline-none" aria-label={`${formatTanggal(x.tanggal)}: penjualan ${formatRupiah(x.penjualan)}, laba kotor ${formatRupiah(x.laba_kotor)}`}>
                    <span aria-hidden className="absolute inset-y-0 left-1/2 hidden w-px bg-slate-300 group-hover/kol:block group-focus-visible/kol:block" />
                    <span aria-hidden className="absolute hidden size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600 shadow group-hover/kol:block group-focus-visible/kol:block" style={{ left: '50%', top: `${(jual[i][1] / T) * 100}%` }} />
                    <div aria-hidden className={`pointer-events-none absolute top-0 z-10 hidden w-max rounded-lg bg-navy-800 px-3 py-2 text-xs text-white shadow-pop group-hover/kol:block group-focus-visible/kol:block ${i > data.length / 2 ? 'right-1/2 mr-2' : 'left-1/2 ml-2'}`}>
                      <div className="font-semibold">{formatTanggal(x.tanggal)}</div>
                      <div className="tabular text-sky-200">Penjualan {formatRupiah(x.penjualan)}</div>
                      <div className="tabular text-mint-100">Laba kotor {formatRupiah(x.laba_kotor)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div aria-hidden className="mt-2 flex">
              {data.map((x, i) => (
                <span key={x.tanggal} className={`tabular flex-1 text-center text-xs text-slate-600 ${data.length > 10 && i % Math.ceil(data.length / 8) !== 0 ? 'invisible' : ''}`}>{x.tanggal.slice(8)}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}

const WARNA_DONAT = ['#0369a1', '#38bdf8', '#059669', '#f59e0b', '#7c3aed', '#64748b']

// Donat porsi penjualan per kategori. Legenda menyebut nama, persen, dan rupiah (tidak bergantung pada warna saja).
export function Donat({ data, judul }: { data: { label: string; nilai: number }[]; judul: string }) {
  const R = 52
  const urut = [...data].filter((d) => d.nilai > 0).sort((a, b) => b.nilai - a.nilai)
  const iris = irisanDonat(urut.map((d) => d.nilai), R)
  const total = urut.reduce((a, d) => a + d.nilai, 0)
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">{judul}</h2>
      {total === 0 ? (
        <p className="py-8 text-center text-sm text-slate-600">Belum ada penjualan pada periode ini.</p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
          <div className="relative size-40 shrink-0">
            <svg viewBox="0 0 140 140" className="size-full -rotate-90" role="img" aria-label={`Porsi penjualan per kategori, total ${formatRupiah(total)}`}>
              <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f5f9" strokeWidth="18" />
              {iris.map((x, i) => (
                <circle key={urut[i].label} cx="70" cy="70" r={R} fill="none" stroke={WARNA_DONAT[i % WARNA_DONAT.length]} strokeWidth="18"
                  strokeDasharray={`${Math.max(0, x.panjang - 1.5)} ${2 * Math.PI * R}`} strokeDashoffset={x.offset} />
              ))}
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div><div className="text-xs text-slate-600">Total</div><div className="tabular text-sm font-extrabold text-slate-900">{ringkasRupiah(total)}</div></div>
            </div>
          </div>
          <ul className="w-full space-y-2 text-sm">
            {urut.map((d, i) => (
              <li key={d.label} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ background: WARNA_DONAT[i % WARNA_DONAT.length] }} /><span className="truncate text-slate-800">{d.label}</span></span>
                <span className="tabular shrink-0 text-slate-600"><b className="text-slate-900">{iris[i].persen}%</b> · {ringkasRupiah(d.nilai)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
