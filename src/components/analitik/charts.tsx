'use client'

import { useMemo, useState } from 'react'
import { Badge, Card, EmptyState, pilCls } from '@/components/ui'
import { formatRupiah, formatTanggal, ringkasRupiah } from '@/lib/format'
import { batasAtas } from '@/lib/grafik'
import {
  HARI_LABEL,
  SLOT_JAM,
  type PerformaProduk,
  type PrediksiStokProduk,
  type RingkasanHari,
  type RingkasanSlotJam,
  type SelHeatmap,
  type TitikProyeksi,
  type TitikTrenHarian,
} from '@/lib/analitik'

/* =====================================================================
 * 1. GRAFIK HISTORIS VS PROYEKSI PENJUALAN (SVG Interaktif 7/14/30 Hari)
 * ===================================================================== */
export function GrafikProyeksiPenjualan({
  harian,
  proyeksi,
  ringkasanProyeksi,
}: {
  harian: TitikTrenHarian[]
  proyeksi: TitikProyeksi[]
  ringkasanProyeksi: {
    total7Hari: number
    total14Hari: number
    total30Hari: number
    trenHarianRp: number
    arahTren: 'naik' | 'turun' | 'stabil'
    metode: string
  }
}) {
  const [horizon, setHorizon] = useState<7 | 14 | 30>(14)
  const [aktifIdx, setAktifIdx] = useState<number | null>(null)

  // Ambil maks 30 hari historis terakhir agar kurva mudah dibaca bersama proyeksi
  const histSlice = useMemo(() => harian.slice(-30), [harian])
  const projSlice = useMemo(() => proyeksi.slice(0, horizon), [proyeksi, horizon])

  const semuaTitik = useMemo(() => {
    const out: Array<{
      tanggal: string
      jenis: 'historis' | 'proyeksi'
      nilai: number
      bawah?: number
      atas?: number
      transaksi?: number
    }> = []
    for (const h of histSlice) {
      out.push({ tanggal: h.tanggal, jenis: 'historis', nilai: h.penjualan, transaksi: h.transaksi })
    }
    for (const p of projSlice) {
      out.push({
        tanggal: p.tanggal,
        jenis: 'proyeksi',
        nilai: p.prediksi,
        bawah: p.batasBawah,
        atas: p.batasAtas,
      })
    }
    return out
  }, [histSlice, projSlice])

  const maxNilai = useMemo(() => {
    const m = Math.max(0, ...semuaTitik.map((t) => t.atas ?? t.nilai))
    return batasAtas(m)
  }, [semuaTitik])

  const W = 760
  const H = 250
  const padL = 64
  const padR = 16
  const padT = 18
  const padB = 34
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  const xPos = (idx: number) =>
    semuaTitik.length <= 1 ? padL + plotW / 2 : padL + (idx / (semuaTitik.length - 1)) * plotW
  const yPos = (val: number) => padT + plotH - (Math.max(0, val) / maxNilai) * plotH

  const histEndIdx = Math.max(0, histSlice.length - 1)

  const histPath = histSlice
    .map((h, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(h.penjualan).toFixed(1)}`)
    .join(' ')

  const histArea =
    histSlice.length > 0
      ? `${histPath} L ${xPos(histEndIdx).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : ''

  const projPoints = projSlice.map((p, j) => ({
    x: xPos(histSlice.length + j),
    y: yPos(p.prediksi),
    yLow: yPos(p.batasBawah),
    yHigh: yPos(p.batasAtas),
  }))

  const projPath =
    projPoints.length > 0
      ? [
          histSlice.length > 0
            ? `M ${xPos(histEndIdx).toFixed(1)} ${yPos(histSlice[histEndIdx].penjualan).toFixed(1)}`
            : `M ${projPoints[0].x.toFixed(1)} ${projPoints[0].y.toFixed(1)}`,
          ...projPoints.map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        ].join(' ')
      : ''

  const bandPath =
    projPoints.length > 1
      ? [
          `M ${projPoints[0].x.toFixed(1)} ${projPoints[0].yHigh.toFixed(1)}`,
          ...projPoints.slice(1).map((pt) => `L ${pt.x.toFixed(1)} ${pt.yHigh.toFixed(1)}`),
          ...[...projPoints].reverse().map((pt) => `L ${pt.x.toFixed(1)} ${pt.yLow.toFixed(1)}`),
          'Z',
        ].join(' ')
      : ''

  const aktif = aktifIdx !== null ? semuaTitik[aktifIdx] : null
  const totalHorizon =
    horizon === 7 ? ringkasanProyeksi.total7Hari : horizon === 14 ? ringkasanProyeksi.total14Hari : ringkasanProyeksi.total30Hari

  const labelStep = Math.max(1, Math.ceil(semuaTitik.length / 8))

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">Historis vs Proyeksi Penjualan ({horizon} Hari ke Depan)</h3>
          <p className="mt-0.5 text-xs text-slate-500">{ringkasanProyeksi.metode}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([7, 14, 30] as const).map((h) => (
            <button key={h} type="button" onClick={() => setHorizon(h)} className={pilCls(horizon === h)}>
              +{h} hari
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ice px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-brand-600" /> Historis aktual
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-mint-600" /> Proyeksi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-mint-100 ring-1 ring-mint-600/30" /> Rentang estimasi
          </span>
        </div>
        <div className="tabular font-semibold text-slate-800">
          Estimasi {horizon} hari ke depan: <span className="text-mint-700">{formatRupiah(totalHorizon)}</span>
        </div>
      </div>

      {semuaTitik.length === 0 ? (
        <EmptyState judul="Belum ada data historis untuk diproyeksikan." />
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-64 w-full select-none overflow-visible"
            role="img"
            aria-label={`Grafik garis historis dan proyeksi penjualan ${horizon} hari ke depan`}
            onMouseLeave={() => setAktifIdx(null)}
          >
            <defs>
              <linearGradient id="histGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Garis grid horizontal */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t)
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray={t === 0 ? undefined : '3 3'} />
                  <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b" className="tabular">
                    {ringkasRupiah(maxNilai * t)}
                  </text>
                </g>
              )
            })}

            {/* Garis pemisah hari ini */}
            {histSlice.length > 0 && (
              <g>
                <line
                  x1={xPos(histEndIdx)}
                  y1={padT}
                  x2={xPos(histEndIdx)}
                  y2={padT + plotH}
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                />
                <text x={xPos(histEndIdx)} y={padT - 5} textAnchor="middle" fontSize="9.5" fill="#475569" fontWeight="600">
                  Batas Historis
                </text>
              </g>
            )}

            {/* Area historis */}
            {histArea && <path d={histArea} fill="url(#histGrad)" />}

            {/* Pita ketidakpastian proyeksi */}
            {bandPath && <path d={bandPath} fill="#10b981" fillOpacity="0.14" />}

            {/* Garis historis */}
            {histPath && <path d={histPath} fill="none" stroke="#0284c7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}

            {/* Garis proyeksi */}
            {projPath && (
              <path
                d={projPath}
                fill="none"
                stroke="#059669"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Label sumbu X (cegah tumpang tindih dengan label tanggal terakhir) */}
            {semuaTitik.map((t, i) => {
              const isAkhir = i === semuaTitik.length - 1
              const terlaluDekatAkhir = !isAkhir && semuaTitik.length - 1 - i < Math.max(2, Math.ceil(labelStep * 0.6))
              return isAkhir || (i % labelStep === 0 && !terlaluDekatAkhir) ? (
                <text key={t.tanggal} x={xPos(i)} y={H - 10} textAnchor="middle" fontSize="10" fill="#64748b">
                  {t.tanggal.slice(5)}
                </text>
              ) : null
            })}

            {/* Titik interaktif */}
            {semuaTitik.map((t, i) => {
              const cx = xPos(i)
              const cy = yPos(t.nilai)
              const isAktif = aktifIdx === i
              return (
                <g key={`${t.jenis}-${t.tanggal}`}>
                  {isAktif && (
                    <line x1={cx} y1={padT} x2={cx} y2={padT + plotH} stroke={t.jenis === 'proyeksi' ? '#059669' : '#0284c7'} strokeOpacity="0.35" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isAktif ? 5 : 2.5}
                    fill={t.jenis === 'proyeksi' ? '#059669' : '#0284c7'}
                    stroke="#ffffff"
                    strokeWidth={isAktif ? 2 : 1}
                  />
                  <rect
                    x={cx - plotW / Math.max(2, semuaTitik.length * 2)}
                    y={padT}
                    width={plotW / Math.max(1, semuaTitik.length)}
                    height={plotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setAktifIdx(i)}
                    onFocus={() => setAktifIdx(i)}
                    tabIndex={0}
                  />
                </g>
              )
            })}
          </svg>

          {/* Bar info titik aktif */}
          <div className="mt-2 flex min-h-9 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-600">
            {aktif ? (
              <>
                <span className="font-semibold text-slate-800">
                  {formatTanggal(aktif.tanggal)} · {aktif.jenis === 'proyeksi' ? 'Proyeksi' : 'Aktual'}
                </span>
                <span className="tabular font-semibold text-slate-900">
                  {formatRupiah(aktif.nilai)}
                  {aktif.jenis === 'proyeksi' && aktif.bawah !== undefined && aktif.atas !== undefined
                    ? ` (rentang ${ringkasRupiah(aktif.bawah)} – ${ringkasRupiah(aktif.atas)})`
                    : aktif.transaksi !== undefined
                      ? ` · ${aktif.transaksi} transaksi`
                      : ''}
                </span>
              </>
            ) : (
              <span>Arahkan kursor atau fokus ke titik grafik untuk melihat detail omzet per tanggal.</span>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

/* =====================================================================
 * 2. GRAFIK STOK SAAT INI VS ESTIMASI KEBUTUHAN STOK (14 Hari)
 * ===================================================================== */
export function GrafikStokVsKebutuhan({ prediksiStok }: { prediksiStok: PrediksiStokProduk[] }) {
  const [filter, setFilter] = useState<'prioritas' | 'semua'>('prioritas')

  const daftar = useMemo(() => {
    if (filter === 'semua') return prediksiStok.slice(0, 12)
    const urgent = prediksiStok.filter((p) => p.status === 'kritis' || p.status === 'waspada' || p.status === 'overstock')
    return (urgent.length > 0 ? urgent : prediksiStok).slice(0, 10)
  }, [prediksiStok, filter])

  const maxQty = Math.max(
    1,
    ...daftar.map((p) => Math.max(p.stokLayak + p.stokDipesan, p.kebutuhan14Hari, p.reorderPoint, p.minStock)),
  )

  const badgeStatus: Record<PrediksiStokProduk['status'], { nada: 'bahaya' | 'peringatan' | 'info' | 'sukses'; label: string }> = {
    kritis: { nada: 'bahaya', label: 'Kritis' },
    waspada: { nada: 'peringatan', label: 'Waspada' },
    overstock: { nada: 'info', label: 'Overstock' },
    aman: { nada: 'sukses', label: 'Aman' },
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">Stok Saat Ini vs Estimasi Kebutuhan 14 Hari</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Membandingkan stok layak (+ PO dipesan) terhadap kebutuhan permintaan 14 hari dan reorder point (garis vertikal).
          </p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setFilter('prioritas')} className={pilCls(filter === 'prioritas')}>
            Perlu Perhatian
          </button>
          <button type="button" onClick={() => setFilter('semua')} className={pilCls(filter === 'semua')}>
            Top 12 SKU
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-brand-600" /> Stok layak
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-brand-200" /> On-order (PO)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-amber-400" /> Estimasi butuh 14 hari
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-red-600" /> Reorder point
        </span>
      </div>

      {daftar.length === 0 ? (
        <EmptyState judul="Belum ada produk aktif untuk dianalisis." />
      ) : (
        <div className="space-y-3.5">
          {daftar.map((p) => {
            const stokPct = Math.min(100, (p.stokLayak / maxQty) * 100)
            const poPct = Math.min(100 - stokPct, (p.stokDipesan / maxQty) * 100)
            const butuhPct = Math.min(100, (p.kebutuhan14Hari / maxQty) * 100)
            const ropPct = Math.min(100, (p.reorderPoint / maxQty) * 100)
            const st = badgeStatus[p.status]
            return (
              <div key={p.productId} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{p.nama}</span>
                    <span className="ml-2 text-xs text-slate-400">{p.sku}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="tabular text-slate-600">
                      DoC: <strong>{p.daysOfCover !== null ? `${p.daysOfCover} hr` : '∞'}</strong>
                    </span>
                    <Badge nada={st.nada}>{st.label}</Badge>
                  </div>
                </div>

                {/* Baris 1: Stok Layak + On-Order + Marker Reorder Point */}
                <div className="relative h-3.5 w-full overflow-hidden rounded-md bg-slate-200/70" title={`Stok layak ${p.stokLayak}, PO ${p.stokDipesan}, ROP ${p.reorderPoint}`}>
                  <div className="flex h-full">
                    <div className="h-full bg-brand-600 transition-all" style={{ width: `${stokPct}%` }} />
                    {poPct > 0 && <div className="h-full bg-brand-300" style={{ width: `${poPct}%` }} />}
                  </div>
                  <div
                    aria-hidden
                    className="absolute inset-y-0 w-0.5 bg-red-600"
                    style={{ left: `${ropPct}%` }}
                  />
                </div>

                {/* Baris 2: Estimasi Kebutuhan 14 Hari */}
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-md bg-slate-200/50" title={`Estimasi kebutuhan 14 hari: ${p.kebutuhan14Hari} ${p.satuan}`}>
                  <div className="h-full rounded-md bg-amber-400 transition-all" style={{ width: `${butuhPct}%` }} />
                </div>

                <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
                  <span className="tabular">
                    Stok: <strong className="text-slate-700">{p.stokLayak}</strong>
                    {p.stokDipesan > 0 ? ` (+${p.stokDipesan} PO)` : ''} {p.satuan} · ROP: {p.reorderPoint}
                  </span>
                  <span className="tabular">
                    Butuh 14 hr: <strong className="text-slate-700">{p.kebutuhan14Hari}</strong> {p.satuan}
                    {p.saranRestockQty > 0 ? (
                      <span className="ml-1.5 font-semibold text-brand-700">· Saran restock +{p.saranRestockQty}</span>
                    ) : null}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

/* =====================================================================
 * 3. HEATMAP HARI × SLOT JAM TERSIBUK (WIB)
 * ===================================================================== */
export function HeatmapWaktuTransaksi({
  heatmap,
  perHari,
  perSlotJam,
  hariTersibuk,
  slotTersibuk,
}: {
  heatmap: SelHeatmap[]
  perHari: RingkasanHari[]
  perSlotJam: RingkasanSlotJam[]
  hariTersibuk: RingkasanHari | null
  slotTersibuk: RingkasanSlotJam | null
}) {
  const [pilihan, setPilihan] = useState<SelHeatmap | null>(null)
  const maxTrx = Math.max(1, ...heatmap.map((c) => c.transaksi))

  const kelasIntensitas = (n: number) => {
    if (n <= 0) return 'bg-slate-100 text-slate-400'
    const r = n / maxTrx
    if (r >= 0.8) return 'bg-brand-700 text-white font-semibold'
    if (r >= 0.55) return 'bg-brand-500 text-white font-semibold'
    if (r >= 0.3) return 'bg-brand-300 text-brand-950 font-medium'
    return 'bg-brand-100 text-brand-900'
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">Heatmap Hari & Jam Paling Ramai (WIB)</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Intensitas warna menunjukkan kepadatan transaksi; klik/arahkan ke sel untuk melihat omzet slot tersebut.
          </p>
        </div>
        {hariTersibuk && slotTersibuk && (
          <Badge nada="info">
            Puncak: {hariTersibuk.label} · {slotTersibuk.rentang} WIB
          </Badge>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[460px]">
          {/* Header slot jam */}
          <div className="mb-1.5 grid grid-cols-[72px_repeat(6,1fr)] gap-1.5 text-center text-[11px] font-medium text-slate-500">
            <div className="text-left">Hari</div>
            {SLOT_JAM.map((s, sIdx) => (
              <div key={s.rentang}>
                <div>{s.rentang}</div>
                <div className="text-[10px] text-slate-400">
                  {s.label} ({perSlotJam[sIdx]?.transaksi ?? 0})
                </div>
              </div>
            ))}
          </div>

          {/* Baris hari */}
          <div className="space-y-1.5">
            {HARI_LABEL.map((h, hIdx) => (
              <div key={h.label} className="grid grid-cols-[72px_repeat(6,1fr)] items-center gap-1.5">
                <div className="text-xs font-medium text-slate-700">
                  {h.singkat}{' '}
                  <span className="tabular text-[10px] text-slate-400">({perHari[hIdx]?.transaksi ?? 0})</span>
                </div>
                {SLOT_JAM.map((s, sIdx) => {
                  const sel = heatmap[hIdx * SLOT_JAM.length + sIdx] ?? {
                    hariIndex: hIdx,
                    slotIndex: sIdx,
                    transaksi: 0,
                    penjualan: 0,
                  }
                  const isAktif = pilihan?.hariIndex === hIdx && pilihan?.slotIndex === sIdx
                  return (
                    <button
                      key={`${hIdx}-${sIdx}`}
                      type="button"
                      onMouseEnter={() => setPilihan(sel)}
                      onClick={() => setPilihan(sel)}
                      className={`tabular flex h-9 items-center justify-center rounded-lg text-xs transition ${kelasIntensitas(sel.transaksi)} ${isAktif ? 'ring-2 ring-ink-900 ring-offset-1' : ''}`}
                      title={`${h.label} ${s.rentang} WIB: ${sel.transaksi} transaksi (${formatRupiah(sel.penjualan)})`}
                    >
                      {sel.transaksi}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-600">
        {pilihan ? (
          <>
            <span className="font-semibold text-slate-800">
              {HARI_LABEL[pilihan.hariIndex]?.label} · {SLOT_JAM[pilihan.slotIndex]?.label} ({SLOT_JAM[pilihan.slotIndex]?.rentang} WIB)
            </span>
            <span className="tabular font-semibold text-slate-900">
              {pilihan.transaksi} transaksi · {formatRupiah(pilihan.penjualan)}
            </span>
          </>
        ) : (
          <span>
            Slot tersibuk keseluruhan:{' '}
            <strong>
              {slotTersibuk ? `${slotTersibuk.label} (${slotTersibuk.rentang} WIB, ${slotTersibuk.transaksi} trx)` : 'Belum ada transaksi'}
            </strong>
          </span>
        )}
        <div className="hidden items-center gap-1 text-[10px] text-slate-400 sm:flex">
          <span>Sepi</span>
          <span className="size-2.5 rounded bg-slate-100" />
          <span className="size-2.5 rounded bg-brand-100" />
          <span className="size-2.5 rounded bg-brand-300" />
          <span className="size-2.5 rounded bg-brand-500" />
          <span className="size-2.5 rounded bg-brand-700" />
          <span>Ramai</span>
        </div>
      </div>
    </Card>
  )
}

/* =====================================================================
 * 4. GRAFIK TOP-SELLING (Toggle Omzet / Qty)
 * ===================================================================== */
export function GrafikRankingProduk({
  terlarisOmzet,
  terlarisQty,
}: {
  terlarisOmzet: PerformaProduk[]
  terlarisQty: PerformaProduk[]
}) {
  const [metrik, setMetrik] = useState<'omzet' | 'qty'>('omzet')
  const daftar = (metrik === 'omzet' ? terlarisOmzet : terlarisQty).slice(0, 7)
  const maks = Math.max(1, ...daftar.map((p) => (metrik === 'omzet' ? p.penjualan : p.qtyTerjual)))

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">Produk Terlaris (Top-Selling)</h3>
          <p className="mt-0.5 text-xs text-slate-500">Peringkat kontribusi SKU frozen food pada periode aktif.</p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setMetrik('omzet')} className={pilCls(metrik === 'omzet')}>
            Omzet
          </button>
          <button type="button" onClick={() => setMetrik('qty')} className={pilCls(metrik === 'qty')}>
            Qty Terjual
          </button>
        </div>
      </div>

      {daftar.length === 0 ? (
        <EmptyState judul="Belum ada penjualan produk pada periode ini." />
      ) : (
        <div className="space-y-3">
          {daftar.map((p, idx) => {
            const nilai = metrik === 'omzet' ? p.penjualan : p.qtyTerjual
            const pct = Math.max(4, (nilai / maks) * 100)
            return (
              <div key={p.productId}>
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-medium text-slate-800">
                    <span className="mr-1.5 text-slate-400">#{idx + 1}</span>
                    {p.nama}
                  </span>
                  <span className="tabular shrink-0 font-semibold text-slate-900">
                    {metrik === 'omzet' ? formatRupiah(p.penjualan) : `${p.qtyTerjual} ${p.satuan}`}
                    <span className="ml-1.5 font-normal text-slate-400">({p.porsiOmzetPct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
